// Boot: size the canvas, build the race, run the fixed-step loop with a
// camera that follows the player. Also handles the ?shot= screenshot scenes
// and a ?test=1 self-check that reports into the page.
import { STEP, VIEW, WORLD } from './config.js';
import { PHASE_FINISHED, PHASE_GRID, createRace, resetRace, startCountdown, stepRace } from './race.js';
import { drawFrame } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const race = createRace();
const camera = { x: 0, y: 0 };
let paused = false;

function updateCamera() {
  const p = race.player;
  const lookX = p.x + p.vx * 0.35 - VIEW.width / 2;
  const lookY = p.y + p.vy * 0.35 - VIEW.height / 2;
  camera.x += (lookX - camera.x) * 0.12;
  camera.y += (lookY - camera.y) * 0.12;
  camera.x = Math.max(-80, Math.min(WORLD.width - VIEW.width + 80, camera.x));
  camera.y = Math.max(-80, Math.min(WORLD.height - VIEW.height + 80, camera.y));
}

function snapCamera() {
  const p = race.player;
  camera.x = Math.max(-80, Math.min(WORLD.width - VIEW.width + 80, p.x - VIEW.width / 2));
  camera.y = Math.max(-80, Math.min(WORLD.height - VIEW.height + 80, p.y - VIEW.height / 2));
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, race);
  race.playerBraking = false;
  snapCamera();
  drawFrame(ctx, race, camera);
  document.title = `shot:${shot}:ready`;
} else if (params.get('test')) {
  const idle = { throttle: 0, steer: 0, handbrake: false };
  startCountdown(race);
  let maxProgress = 0;
  let sawLap2 = false;
  for (let t = 0; t < 240 && race.phase !== PHASE_FINISHED; t += STEP) {
    stepRace(race, idle, true);
    if (race.player.progress > maxProgress) maxProgress = race.player.progress;
    if (race.player.lap >= 2) sawLap2 = true;
  }
  const ok = maxProgress > 3000 && sawLap2;
  document.body.textContent = `TEST ${ok ? 'PASS' : 'FAIL'} progress=${Math.round(maxProgress)} lap2=${sawLap2} phase=${race.phase} time=${race.time.toFixed(1)}`;
  document.title = ok ? 'TEST PASS' : 'TEST FAIL';
} else {
  const input = createInput(canvas, {
    onStart() {
      if (race.phase === PHASE_GRID) startCountdown(race);
    },
    onRestart() {
      resetRace(race);
      startCountdown(race);
      snapCamera();
    },
    onPause() {
      paused = !paused;
    },
  });
  snapCamera();
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) {
      acc += elapsed;
      while (acc >= STEP) {
        race.playerBraking = input.throttle < 0;
        stepRace(race, input, false);
        acc -= STEP;
      }
    }
    updateCamera();
    drawFrame(ctx, race, camera);
    if (paused) {
      ctx.font = '800 40px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    }
  }
  requestAnimationFrame(frame);
}
