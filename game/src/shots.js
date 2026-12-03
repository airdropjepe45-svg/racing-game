// Screenshot scenes behind ?shot=start|race|drift|finish. Each one plays the
// real race forward with the AI driving the player's car too, so the frame is
// what a real race looks like at that moment, seed for seed.
import { STEP } from './config.js';
import { PHASE_FINISHED, resetRace, startCountdown, stepRace } from './race.js';

const IDLE = { throttle: 0, steer: 0, handbrake: false };

function runSeconds(race, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepRace(race, IDLE, true);
}

/** Stage the named scene on a fresh race. Returns nothing; the race is ready to draw. */
export function stageShot(name, race) {
  resetRace(race);
  if (name === 'start') {
    startCountdown(race);
    runSeconds(race, 0.4);
    return;
  }
  startCountdown(race);
  if (name === 'drift') {
    // Run until the player is sliding hard through a corner, then freeze there.
    let bestSlip = 0;
    let bestAt = 0;
    for (let t = 0; t < 55; t += STEP) {
      stepRace(race, IDLE, true);
      const p = race.player;
      const speed = Math.hypot(p.vx, p.vy);
      if (t > 12 && !p.onGrass && speed > 150 && p.slip > bestSlip) {
        bestSlip = p.slip;
        bestAt = t;
      }
    }
    resetRace(race);
    startCountdown(race);
    runSeconds(race, bestAt);
    return;
  }
  if (name === 'finish') {
    for (let t = 0; t < 400 && race.phase !== PHASE_FINISHED; t += STEP) stepRace(race, IDLE, true);
    runSeconds(race, 2);
    return;
  }
  // race: the cover — mid-race action on lap two with the field around.
  runSeconds(race, 46);
}
