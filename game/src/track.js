// The circuit: a closed Catmull-Rom spline through hand-placed control points,
// sampled into a centreline with arc length, tangent, normal and curvature.
// The whole track (grass, asphalt, kerbs, start line, scenery) is pre-rendered
// once onto an offscreen canvas the size of the world.
import { COLOURS, TRACK, WORLD } from './config.js';

/** Control points of the Apex Circuit loop, clockwise from the start straight. */
const CONTROL = [
  [520, 1480], [1080, 1520], [1660, 1500], [2100, 1380], [2260, 1080],
  [2040, 840], [2140, 570], [1920, 350], [1520, 300], [1260, 470],
  [1060, 300], [720, 310], [450, 510], [360, 850], [530, 1140], [430, 1370],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled centreline: [{x, y, tx, ty, nx, ny, s, curve}], plus total length. */
export function buildCentreline() {
  const raw = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = CONTROL[(i + n - 1) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const steps = Math.max(8, Math.round(segLen / TRACK.sampleGap));
    for (let j = 0; j < steps; j += 1) raw.push(catmull(p0, p1, p2, p3, j / steps));
  }
  const samples = [];
  let length = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const [x, y] = raw[i];
    const [px, py] = raw[(i + raw.length - 1) % raw.length];
    length += Math.hypot(x - px, y - py);
    samples.push({ x, y, s: length, tx: 0, ty: 0, nx: 0, ny: 0, curve: 0 });
  }
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[(i + samples.length - 1) % samples.length];
    const b = samples[(i + 1) % samples.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const m = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / m;
    samples[i].ty = dy / m;
    samples[i].nx = -dy / m;
    samples[i].ny = dx / m;
  }
  for (let i = 0; i < samples.length; i += 1) {
    const a = samples[(i + samples.length - 6) % samples.length];
    const b = samples[(i + 6) % samples.length];
    const dot = Math.max(-1, Math.min(1, a.tx * b.tx + a.ty * b.ty));
    samples[i].curve = Math.acos(dot);
  }
  return { samples, length };
}

/** Point on the centreline at arc length s (wraps), with an optional lateral offset. */
export function pointAt(track, s, lateral = 0) {
  const samples = track.samples;
  const wrapped = ((s % track.length) + track.length) % track.length;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s < wrapped) lo = mid + 1;
    else hi = mid;
  }
  const b = samples[lo];
  const a = samples[(lo + samples.length - 1) % samples.length];
  const span = (b.s - a.s + track.length) % track.length || 1;
  const t = ((wrapped - a.s + track.length) % track.length) / span;
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const tx = a.tx + (b.tx - a.tx) * t;
  const ty = a.ty + (b.ty - a.ty) * t;
  const m = Math.hypot(tx, ty) || 1;
  return {
    x: x + (-ty / m) * lateral,
    y: y + (tx / m) * lateral,
    tx: tx / m,
    ty: ty / m,
    angle: Math.atan2(ty, tx),
    curve: a.curve + (b.curve - a.curve) * t,
  };
}

/** Nearest centreline sample to (x, y), searching a window around hintIndex. */
export function nearestSample(track, x, y, hintIndex) {
  const samples = track.samples;
  const n = samples.length;
  let best = hintIndex;
  let bestD = Infinity;
  for (let k = -48; k <= 48; k += 1) {
    const i = (((hintIndex + k) % n) + n) % n;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  const s = samples[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index: best, s: s.s, lateral, distance: Math.sqrt(bestD) };
}

/** Deterministic scatter helper so the scenery is the same every load. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function tracePath(ctx, samples) {
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i += 1) ctx.lineTo(samples[i].x, samples[i].y);
  ctx.closePath();
}

/** Pre-render the whole circuit and its scenery onto one world-sized canvas. */
export function renderTrackCanvas(track) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const ctx = canvas.getContext('2d');
  const rand = seeded(20261204);
  const samples = track.samples;

  ctx.fillStyle = COLOURS.grass;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = rand() > 0.5 ? COLOURS.grassDark : '#579e47';
    ctx.globalAlpha = 0.25 + rand() * 0.3;
    const r = 14 + rand() * 46;
    ctx.beginPath();
    ctx.ellipse(rand() * WORLD.width, rand() * WORLD.height, r, r * 0.6, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Run-off apron, kerbs, then asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  tracePath(ctx, samples);
  ctx.strokeStyle = '#8a8f96';
  ctx.lineWidth = TRACK.halfWidth * 2 + 34;
  ctx.stroke();
  tracePath(ctx, samples);
  ctx.strokeStyle = COLOURS.kerbWhite;
  ctx.lineWidth = TRACK.halfWidth * 2 + 16;
  ctx.stroke();
  tracePath(ctx, samples);
  ctx.strokeStyle = COLOURS.kerbRed;
  ctx.lineWidth = TRACK.halfWidth * 2 + 16;
  ctx.setLineDash([26, 26]);
  ctx.stroke();
  ctx.setLineDash([]);
  tracePath(ctx, samples);
  ctx.strokeStyle = COLOURS.asphalt;
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  tracePath(ctx, samples);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.setLineDash([18, 22]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Start / finish line: a chequered band across the track at s = 0.
  const start = pointAt(track, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const cell = 9;
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < Math.floor((TRACK.halfWidth * 2) / cell); col += 1) {
      ctx.fillStyle = (row + col) % 2 ? '#14161a' : '#f4f4f4';
      ctx.fillRect(row * cell - cell, -TRACK.halfWidth + col * cell, cell, cell);
    }
  }
  ctx.restore();

  // Tyre stacks on the outside of the tightest corners.
  const tight = [...samples].sort((a, b) => b.curve - a.curve).slice(0, 26);
  for (const s of tight) {
    if (rand() > 0.75) continue;
    const side = rand() > 0.5 ? 1 : -1;
    const tx = s.x + s.nx * side * (TRACK.halfWidth + 26);
    const ty = s.y + s.ny * side * (TRACK.halfWidth + 26);
    for (let ring = 0; ring < 3; ring += 1) {
      ctx.fillStyle = ring % 2 ? '#c73a30' : '#e8e8e8';
      ctx.beginPath();
      ctx.arc(tx, ty, 11 - ring * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Trees and bushes scattered clear of the racing surface.
  for (let i = 0; i < 240; i += 1) {
    const x = rand() * WORLD.width;
    const y = rand() * WORLD.height;
    let clear = true;
    for (let j = 0; j < samples.length; j += 7) {
      const dx = samples[j].x - x;
      const dy = samples[j].y - y;
      if (dx * dx + dy * dy < 120 * 120) { clear = false; break; }
    }
    if (!clear) continue;
    const r = 10 + rand() * 18;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 5, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rand() > 0.4 ? '#2f6b2c' : '#3a7d33';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grandstand and pit boxes along the start straight.
  const stand = pointAt(track, 60, -(TRACK.halfWidth + 95));
  ctx.save();
  ctx.translate(stand.x, stand.y);
  ctx.rotate(stand.angle);
  ctx.fillStyle = '#5b6470';
  ctx.fillRect(-150, -34, 300, 68);
  ctx.fillStyle = '#39404a';
  ctx.fillRect(-150, -34, 300, 12);
  for (let i = 0; i < 260; i += 1) {
    ctx.fillStyle = ['#e8e3d8', '#ffb02e', '#3a7de0', '#e0453a'][Math.floor(rand() * 4)];
    ctx.fillRect(-144 + rand() * 288, -18 + rand() * 44, 4, 4);
  }
  ctx.restore();
  const pits = pointAt(track, 340, TRACK.halfWidth + 80);
  ctx.save();
  ctx.translate(pits.x, pits.y);
  ctx.rotate(pits.angle);
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(-120, -22, 240, 44);
  ctx.fillStyle = '#2c313a';
  for (let i = 0; i < 6; i += 1) ctx.fillRect(-112 + i * 40, -16, 30, 32);
  ctx.restore();

  return canvas;
}
