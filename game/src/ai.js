// The rival drivers: each follows the racing line by aiming at a lookahead
// point on the centreline, brakes for the curvature ahead, keeps a personal
// lateral offset, and is rubber-banded a little so the field stays close.
import { CAR, TRACK } from './config.js';
import { pointAt } from './track.js';
import { carSpeed } from './car.js';

function angleDelta(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Curvature of the centreline averaged over the next stretch of road. */
function curvatureAhead(track, s, distance) {
  let total = 0;
  let count = 0;
  for (let d = 40; d < distance; d += 60) {
    total += pointAt(track, s + d).curve;
    count += 1;
  }
  return count ? total / count : 0;
}

/**
 * Produce one step of driving input for an AI car (or the player's autopilot
 * in screenshot scenes). leaderProgress is the race leader's progress, used
 * for the rubber band.
 */
export function driveAI(car, track, leaderProgress, dt) {
  const speed = carSpeed(car);
  car.lanePhase += dt * 0.11;
  const lane = car.laneOffset + Math.sin(car.lanePhase) * 10;
  const lookahead = 70 + speed * 0.85;
  const target = pointAt(track, car.s + lookahead, lane);
  const wanted = Math.atan2(target.y - car.y, target.x - car.x);
  const delta = angleDelta(wanted, car.angle);
  const steer = Math.max(-1, Math.min(1, delta * 2.1));

  const curve = curvatureAhead(track, car.s, 240 + speed * 0.7);
  let targetSpeed = CAR.topSpeed * car.skill * Math.max(0.34, 1 - curve * 1.55);
  const gap = leaderProgress - car.progress;
  if (gap > 500) targetSpeed *= 1.045;
  else if (gap < -500) targetSpeed *= 0.965;
  targetSpeed = Math.min(targetSpeed, CAR.topSpeed * 1.02);

  let throttle = 0;
  if (speed < targetSpeed - 6) throttle = 1;
  else if (speed > targetSpeed + 26) throttle = -1;
  const handbrake = Math.abs(delta) > 0.62 && speed > 190 && car.aggression > 0.55;
  return { throttle, steer, handbrake };
}
