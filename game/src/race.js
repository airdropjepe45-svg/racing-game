// The race itself: grid, countdown, laps, positions, finish order, particles.
// One fixed-step update drives every car, player and rivals alike.
import { FIELD, RACE, STEP } from './config.js';
import { buildCentreline, renderTrackCanvas } from './track.js';
import { carSpeed, makeCar, placeOnGrid, stepCar } from './car.js';
import { driveAI } from './ai.js';

export const PHASE_GRID = 'grid';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

export function createRace() {
  const track = buildCentreline();
  const cars = FIELD.map((spec, i) => {
    const car = makeCar(spec, i === 0);
    car.laneOffset = (i % 3 - 1) * 16;
    return car;
  });
  const race = {
    track,
    trackCanvas: renderTrackCanvas(track),
    cars,
    player: cars[0],
    phase: PHASE_GRID,
    time: 0,
    countdownLeft: RACE.countdown,
    particles: [],
    message: '',
    messageUntil: 0,
    finishOrder: [],
    seed: 1,
  };
  resetRace(race);
  return race;
}

export function resetRace(race) {
  race.phase = PHASE_GRID;
  race.time = 0;
  race.countdownLeft = RACE.countdown;
  race.particles.length = 0;
  race.message = '';
  race.finishOrder = [];
  race.cars.forEach((car, i) => {
    car.lap = 1;
    car.lapStart = 0;
    car.lastLap = 0;
    car.bestLap = 0;
    car.finished = false;
    car.finishTime = 0;
    placeOnGrid(car, race.track, i);
  });
}

export function startCountdown(race) {
  if (race.phase === PHASE_GRID) race.phase = PHASE_COUNTDOWN;
}

function spawnParticle(race, x, y, vx, vy, life, size, colour) {
  if (race.particles.length > 420) race.particles.shift();
  race.particles.push({ x, y, vx, vy, life, maxLife: life, size, colour });
}

function emitCarEffects(race, car, events, dt) {
  const speed = carSpeed(car);
  if (car.onGrass && speed > 60) {
    for (let i = 0; i < 2; i += 1) {
      spawnParticle(race, car.x - car.vx * 0.04, car.y - car.vy * 0.04,
        -car.vx * 0.25 + (Math.random() - 0.5) * 40, -car.vy * 0.25 + (Math.random() - 0.5) * 40,
        0.5 + Math.random() * 0.4, 3 + Math.random() * 4, 'rgba(150,120,70,0.55)');
    }
  }
  if (car.slip > 55 && speed > 120) {
    spawnParticle(race, car.x, car.y, -car.vx * 0.12, -car.vy * 0.12,
      0.7, 5 + Math.random() * 5, 'rgba(230,230,230,0.40)');
  }
  if (events & 1) {
    for (let i = 0; i < 7; i += 1) {
      spawnParticle(race, car.x, car.y,
        (Math.random() - 0.5) * 220, (Math.random() - 0.5) * 220,
        0.3 + Math.random() * 0.3, 2, 'rgba(255,190,60,0.9)');
    }
  }
  void dt;
}

function stepParticles(race, dt) {
  for (let i = race.particles.length - 1; i >= 0; i -= 1) {
    const p = race.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      race.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
  }
}

function separateCars(race) {
  const cars = race.cars;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 30;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (min - d) / 2;
      const ux = dx / d;
      const uy = dy / d;
      a.x -= ux * push;
      a.y -= uy * push;
      b.x += ux * push;
      b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        a.vx += ux * rel * 0.6;
        a.vy += uy * rel * 0.6;
        b.vx -= ux * rel * 0.6;
        b.vy -= uy * rel * 0.6;
      }
    }
  }
}

/** Current running order, best first; finished cars keep their finish order. */
export function standings(race) {
  return [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function playerPosition(race) {
  return standings(race).indexOf(race.player) + 1;
}

/**
 * Advance the race one fixed step. playerInput drives the player's car unless
 * autopilot is true (screenshot scenes), in which case the AI drives it too.
 */
export function stepRace(race, playerInput, autopilot = false) {
  const dt = STEP;
  if (race.phase === PHASE_GRID) {
    stepParticles(race, dt);
    return;
  }
  if (race.phase === PHASE_COUNTDOWN) {
    race.countdownLeft -= dt;
    if (race.countdownLeft <= 0) {
      race.phase = PHASE_RACING;
      race.time = 0;
      for (const car of race.cars) car.lapStart = 0;
      race.message = 'GO!';
      race.messageUntil = 1.1;
    }
    stepParticles(race, dt);
    return;
  }
  race.time += dt;
  const leaderProgress = Math.max(...race.cars.map((c) => c.progress));
  for (const car of race.cars) {
    if (car.finished) {
      // Finished cars roll to a stop off the racing line.
      const events = stepCar(car, race.track, { throttle: -0.4, steer: 0, handbrake: false }, dt, race.time);
      emitCarEffects(race, car, events, dt);
      continue;
    }
    const input = car.isPlayer && !autopilot
      ? playerInput
      : driveAI(car, race.track, leaderProgress, dt);
    const events = stepCar(car, race.track, input, dt, race.time);
    emitCarEffects(race, car, events, dt);
    if ((events & 2) && car.lap > RACE.laps && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
      race.finishOrder.push(car);
      if (car.isPlayer) {
        race.phase = PHASE_FINISHED;
        race.message = 'FINISH';
        race.messageUntil = race.time + 3;
      }
    }
    if (car.isPlayer && (events & 2) && car.lap === RACE.laps) {
      race.message = 'FINAL LAP';
      race.messageUntil = race.time + 2.2;
    }
  }
  separateCars(race);
  stepParticles(race, dt);
  if (race.phase === PHASE_FINISHED && race.finishOrder.length < race.cars.length) {
    // Keep the world alive behind the results panel until every car is home.
    if (race.finishOrder.length === race.cars.length) return;
  }
}
