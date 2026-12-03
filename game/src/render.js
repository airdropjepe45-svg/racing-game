// Drawing: a camera that follows the player over the pre-rendered circuit,
// the cars and particles, then the HUD — lap and position, race clock, a
// speedometer, a minimap — and the title, countdown and results screens.
import { COLOURS, KMH_PER_PX, RACE, VIEW } from './config.js';
import { carSpeed, drawCar } from './car.js';
import { PHASE_COUNTDOWN, PHASE_FINISHED, PHASE_GRID, playerPosition, standings } from './race.js';

export function formatTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLOURS.panel;
  ctx.strokeStyle = COLOURS.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function drawWorld(ctx, race, camera) {
  ctx.drawImage(race.trackCanvas, -camera.x, -camera.y);
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const car of race.cars) {
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    drawCar(ctx, car, car.isPlayer ? race.playerBraking : false);
    ctx.restore();
    if (!car.isPlayer) {
      ctx.font = '600 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillText(car.name, car.x - camera.x + 1, car.y - camera.y - 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(car.name, car.x - camera.x, car.y - camera.y - 21);
    }
  }
}

function drawMinimap(ctx, race) {
  const w = 224;
  const h = 156;
  const x = VIEW.width - w - 16;
  const y = 16;
  panel(ctx, x, y, w, h);
  const samples = race.track.samples;
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x > maxX) maxX = s.x;
    if (s.y > maxY) maxY = s.y;
  }
  const scale = Math.min((w - 24) / (maxX - minX), (h - 24) / (maxY - minY));
  const ox = x + (w - (maxX - minX) * scale) / 2;
  const oy = y + (h - (maxY - minY) * scale) / 2;
  const px = (wx) => ox + (wx - minX) * scale;
  const py = (wy) => oy + (wy - minY) * scale;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px(samples[0].x), py(samples[0].y));
  for (let i = 4; i < samples.length; i += 4) ctx.lineTo(px(samples[i].x), py(samples[i].y));
  ctx.closePath();
  ctx.stroke();
  const start = samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(start.x) - 3, py(start.y) - 3, 6, 6);
  for (const car of race.cars) {
    ctx.fillStyle = car.colour;
    ctx.strokeStyle = car.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.6)';
    ctx.lineWidth = car.isPlayer ? 2 : 1;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('APEX CIRCUIT', x + 10, y + h - 8);
}

function drawSpeedometer(ctx, race) {
  const cx = VIEW.width - 118;
  const cy = VIEW.height - 104;
  const r = 78;
  const speed = carSpeed(race.player);
  const kmh = Math.round(speed * KMH_PER_PX);
  const frac = Math.min(1, kmh / 200);
  ctx.fillStyle = COLOURS.panel;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
  ctx.fill();
  const startA = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, startA + sweep);
  ctx.stroke();
  ctx.strokeStyle = frac > 0.82 ? COLOURS.bad : COLOURS.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, startA + sweep * frac);
  ctx.stroke();
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.text;
  ctx.fillText(String(kmh), cx, cy + 8);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('km/h', cx, cy + 28);
}

function drawRaceHud(ctx, race) {
  const player = race.player;
  panel(ctx, 16, 16, 252, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOURS.text;
  ctx.font = '700 26px system-ui, sans-serif';
  const lapShown = Math.min(player.lap, RACE.laps);
  ctx.fillText(`LAP ${lapShown}/${RACE.laps}`, 30, 50);
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.accent;
  ctx.fillText(`P${playerPosition(race)}`, 196, 50);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.text;
  ctx.fillText(`TIME  ${formatTime(race.time)}`, 30, 76);
  ctx.fillText(`BEST  ${formatTime(player.bestLap)}`, 30, 98);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`LAST  ${formatTime(player.lastLap)}`, 150, 98);

  // Live order strip under the main panel.
  const order = standings(race);
  panel(ctx, 16, 130, 252, 26 + order.length * 21);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('ORDER', 30, 150);
  order.forEach((car, i) => {
    const y = 172 + i * 21;
    ctx.fillStyle = car.colour;
    ctx.fillRect(30, y - 10, 10, 10);
    ctx.fillStyle = car.isPlayer ? COLOURS.accent : COLOURS.text;
    ctx.fillText(`${i + 1}. ${car.name}`, 48, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `L${Math.min(car.lap, RACE.laps)}`, 254, y);
    ctx.textAlign = 'left';
  });

  drawMinimap(ctx, race);
  drawSpeedometer(ctx, race);

  if (race.message && race.time < race.messageUntil) {
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(race.message, VIEW.width / 2 + 2, 190);
    ctx.fillStyle = COLOURS.accent;
    ctx.fillText(race.message, VIEW.width / 2, 188);
  }
  if (player.onGrass && race.phase !== PHASE_FINISHED) {
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = COLOURS.bad;
    ctx.fillText('OFF TRACK', VIEW.width / 2, VIEW.height - 24);
  }
}

function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(8,10,16,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillText('APEX CIRCUIT', VIEW.width / 2 + 3, 236);
  ctx.fillStyle = COLOURS.accent;
  ctx.fillText('APEX CIRCUIT', VIEW.width / 2, 233);
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.text;
  ctx.fillText('Six cars. Three laps. One chequered flag.', VIEW.width / 2, 278);
  panel(ctx, VIEW.width / 2 - 250, 320, 500, 168);
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const lines = [
    'Drive        Arrow keys / WASD',
    'Handbrake    Space  (drift the hairpins)',
    'Restart      R        Pause   P',
    '',
    'Brake early for the hairpin, keep off the grass,',
    'and mind the rivals — they defend their line.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2 - 226, 356 + i * 24));
  ctx.textAlign = 'center';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.good;
  ctx.fillText('Press ENTER or click to race', VIEW.width / 2, 548);
  void race;
}

function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdownLeft - 0.2);
  const label = n >= 1 ? String(Math.min(3, n)) : 'GO!';
  ctx.font = '900 120px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(label, VIEW.width / 2 + 3, 300);
  ctx.fillStyle = label === 'GO!' ? COLOURS.good : COLOURS.accent;
  ctx.fillText(label, VIEW.width / 2, 297);
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(8,10,16,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const order = standings(race);
  const pos = playerPosition(race);
  ctx.textAlign = 'center';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.accent;
  ctx.fillText(pos === 1 ? 'VICTORY!' : `FINISHED P${pos}`, VIEW.width / 2, 180);
  panel(ctx, VIEW.width / 2 - 270, 220, 540, 60 + order.length * 34);
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('POS', VIEW.width / 2 - 240, 254);
  ctx.fillText('DRIVER', VIEW.width / 2 - 180, 254);
  ctx.fillText('TIME', VIEW.width / 2 + 90, 254);
  ctx.fillText('BEST LAP', VIEW.width / 2 + 180, 254);
  order.forEach((car, i) => {
    const y = 290 + i * 34;
    ctx.fillStyle = car.colour;
    ctx.fillRect(VIEW.width / 2 - 246, y - 13, 14, 14);
    ctx.fillStyle = car.isPlayer ? COLOURS.accent : COLOURS.text;
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(String(i + 1), VIEW.width / 2 - 222, y);
    ctx.fillText(car.name, VIEW.width / 2 - 180, y);
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : 'racing…', VIEW.width / 2 + 90, y);
    ctx.fillText(formatTime(car.bestLap), VIEW.width / 2 + 180, y);
  });
  ctx.textAlign = 'center';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillStyle = COLOURS.good;
  ctx.fillText('Press R to race again', VIEW.width / 2, 260 + order.length * 34 + 60);
}

/** Draw one full frame: world under the camera, then the HUD and screens. */
export function drawFrame(ctx, race, camera) {
  ctx.fillStyle = '#2c5a26';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawWorld(ctx, race, camera);
  if (race.phase === PHASE_GRID) {
    drawRaceHud(ctx, race);
    drawTitle(ctx, race);
  } else if (race.phase === PHASE_COUNTDOWN) {
    drawRaceHud(ctx, race);
    drawCountdown(ctx, race);
  } else if (race.phase === PHASE_FINISHED) {
    drawRaceHud(ctx, race);
    drawResults(ctx, race);
  } else {
    drawRaceHud(ctx, race);
  }
}
