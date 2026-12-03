// One racing car: a drift-capable arcade physics step and its top-down drawing.
// Velocity is split into forward and lateral parts each step; grip bleeds the
// lateral part away, the handbrake bleeds it slowly so the car slides.
import { CAR, TRACK } from './config.js';
import { nearestSample, pointAt } from './track.js';

export function makeCar(spec, isPlayer) {
  return {
    name: spec.name,
    colour: spec.colour,
    roof: spec.roof,
    stripe: spec.stripe,
    skill: spec.skill,
    aggression: spec.aggression,
    isPlayer,
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0,
    steer: 0,
    sampleIndex: 0,
    s: 0, lateral: 0, onGrass: false,
    lap: 1, lapStart: 0, lastLap: 0, bestLap: 0,
    progress: 0, finished: false, finishTime: 0,
    slip: 0, scrape: 0,
    laneOffset: 0, lanePhase: Math.random() * Math.PI * 2,
  };
}

/** Place a car on the starting grid behind the line, two abreast. */
export function placeOnGrid(car, track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const s = track.length - 30 - row * 54;
  const lateral = col === 0 ? -24 : 24;
  const p = pointAt(track, s, lateral);
  car.x = p.x;
  car.y = p.y;
  car.angle = p.angle;
  car.vx = 0;
  car.vy = 0;
  const near = nearestSample(track, car.x, car.y, 0);
  car.sampleIndex = near.index;
  car.s = near.s;
  car.lateral = near.lateral;
  car.progress = near.s - track.length;
}

/**
 * Advance one car by dt. input: {throttle -1..1, steer -1..1, handbrake bool}.
 * Returns event flags: 1 = scraped the barrier, 2 = crossed the line (lap done).
 */
export function stepCar(car, track, input, dt, raceTime) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  let forward = car.vx * fx + car.vy * fy;
  let lateral = car.vx * rx + car.vy * ry;

  const topSpeed = CAR.topSpeed * (car.onGrass ? CAR.grassTopFactor : 1);
  if (input.throttle > 0) {
    forward += CAR.accel * input.throttle * dt * Math.max(0, 1 - forward / (topSpeed * 1.12));
  } else if (input.throttle < 0) {
    if (forward > 4) forward -= CAR.brake * dt;
    else forward = Math.max(-CAR.reverseSpeed, forward + CAR.accel * 0.55 * input.throttle * dt);
  }
  forward -= forward * CAR.drag * dt;
  forward -= Math.sign(forward) * Math.min(Math.abs(forward), CAR.rollingDrag * dt);
  if (car.onGrass) forward -= forward * CAR.grassDrag * dt;
  if (input.handbrake) forward -= forward * 1.4 * dt;

  const grip = input.handbrake ? CAR.driftGrip : CAR.grip;
  lateral -= lateral * Math.min(1, grip * dt);
  car.slip = Math.abs(lateral);

  const steerAuthority = Math.min(1, Math.abs(forward) / 90) * (input.handbrake ? 1.35 : 1);
  car.steer = input.steer;
  car.angle += input.steer * CAR.steerRate * steerAuthority * dt * (forward < 0 ? -1 : 1);

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * forward + -nfy * lateral;
  car.vy = nfy * forward + nfx * lateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  const prevS = car.s;
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.s = near.s;
  car.lateral = near.lateral;
  car.onGrass = Math.abs(near.lateral) > TRACK.halfWidth;

  let events = 0;
  if (Math.abs(near.lateral) > TRACK.barrier) {
    const sample = track.samples[near.index];
    const side = Math.sign(near.lateral);
    car.x = sample.x + sample.nx * side * TRACK.barrier;
    car.y = sample.y + sample.ny * side * TRACK.barrier;
    const intoWall = car.vx * sample.nx * side + car.vy * sample.ny * side;
    if (intoWall > 0) {
      car.vx -= sample.nx * side * intoWall * 1.35;
      car.vy -= sample.ny * side * intoWall * 1.35;
      car.vx *= 0.72;
      car.vy *= 0.72;
      if (intoWall > 40) events |= 1;
    }
    car.scrape = 0.25;
  } else if (car.scrape > 0) {
    car.scrape -= dt;
  }

  // Lap crossing: s wraps from near the end of the loop back to near zero.
  if (prevS > track.length * 0.8 && car.s < track.length * 0.2 && forward > 0) {
    events |= 2;
    if (raceTime > 2) {
      car.lastLap = raceTime - car.lapStart;
      if (car.bestLap === 0 || car.lastLap < car.bestLap) car.bestLap = car.lastLap;
      car.lapStart = raceTime;
    }
    car.lap += 1;
  }
  car.progress = (car.lap - 1) * track.length + car.s;
  return events;
}

/** Speed in world px/s, signed by forward motion. */
export function carSpeed(car) {
  return Math.hypot(car.vx, car.vy);
}

/** Draw the car top-down: shadow, body, stripes, roof, wheels, brake lights. */
export function drawCar(ctx, car, braking) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const L = CAR.length;
  const W = CAR.width;
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L * 0.52, W * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#15181d';
  const wheelY = W / 2 - 1;
  for (const [wx, wy] of [[L * 0.30, -wheelY], [L * 0.30, wheelY], [-L * 0.30, -wheelY], [-L * 0.30, wheelY]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate(car.steer * 0.42);
    ctx.fillRect(-4.5, -2.2, 9, 4.4);
    ctx.restore();
  }
  ctx.fillStyle = car.colour;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -W / 2, L, W, 6);
  ctx.fill();
  ctx.fillStyle = car.stripe;
  ctx.fillRect(-L / 2 + 3, -3, L - 8, 6);
  ctx.fillStyle = car.roof;
  ctx.beginPath();
  ctx.roundRect(-L * 0.16, -W * 0.36, L * 0.38, W * 0.72, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,225,255,0.85)';
  ctx.fillRect(L * 0.16, -W * 0.30, 4, W * 0.60);
  ctx.fillStyle = '#1b1e24';
  ctx.fillRect(-L / 2 - 2, -W / 2 + 1, 5, W - 2);
  if (braking) {
    ctx.fillStyle = '#ff2d20';
    ctx.fillRect(-L / 2 - 1, -W / 2 + 2, 3, 5);
    ctx.fillRect(-L / 2 - 1, W / 2 - 7, 3, 5);
  }
  if (car.isPlayer) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-L / 2 - 3, -W / 2 - 3, L + 6, W + 6, 8);
    ctx.stroke();
  }
  ctx.restore();
}
