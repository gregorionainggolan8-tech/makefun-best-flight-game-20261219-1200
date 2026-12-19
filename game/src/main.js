// Skyline Courier: Dawn Run — boot, fixed-step loop, and screen flow
// (title → flying → paused → sortie report). Rendering lives in render3d.js,
// aircraft.js and hud.js; the simulation in flight.js.
import { STEP, BEST_KEY } from './config.js';
import { createFlight, stepFlight } from './flight.js';
import { renderScene } from './render3d.js';
import { drawAircraft } from './aircraft.js';
import { drawHud, drawTitle, drawEnd, drawPause } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let width = 1280, height = 720;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  width = window.innerWidth; height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { best = 0; }

let state = createFlight();
let screen = 'title'; // title | flying | paused | end
let endTimer = 0;
const audio = createAudio();

function startSortie() {
  state = createFlight();
  screen = 'flying';
  endTimer = 0;
  audio.start();
  status.textContent = 'Sortie started. Thread the first ring.';
}

const input = createInput(canvas, {
  onConfirm() {
    if (screen === 'title' || screen === 'end') startSortie();
  },
  onPause() {
    if (screen === 'flying') screen = 'paused';
    else if (screen === 'paused') screen = 'flying';
  },
  onRestart() { if (screen !== 'title') startSortie(); },
  onMute() { audio.toggleMute(); },
  onPointer() {
    audio.start();
    if (screen === 'title' || screen === 'end') startSortie();
  },
});

if (shot) {
  // Screenshot mode: one staged frame, no loop, no audio.
  state = stageShot(shot);
  const scene = renderScene(ctx, state, width, height);
  drawAircraft(ctx, state, width, height, { roll: state.roll });
  drawHud(ctx, state, width, height, scene);
  status.textContent = `Screenshot scene ${shot}`;
} else {
  let last = performance.now();
  let accumulator = 0;
  let lastInput = { pitch: 0, roll: 0, throttle: 0, drop: false };

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;

    if (screen === 'title') {
      // Slow scenic drift behind the title: the plane flies herself in a wide bank.
      state.time += elapsed;
      state.heading += elapsed * 0.05;
      state.roll = -0.3;
      state.pitch = 0.03;
      const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
      state.pos.x += fx * 40 * elapsed;
      state.pos.z += fz * 40 * elapsed;
      state.pos.y = 430 + Math.sin(state.time * 0.4) * 24;
      state.speed = 62;
    } else if (screen === 'flying') {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        lastInput = input.sample(width, height);
        const events = stepFlight(state, lastInput, STEP);
        for (const event of events) audio.event(event);
        if (state.outcome) {
          endTimer += STEP;
          if (endTimer > 1.4) {
            screen = 'end';
            if (state.score > best) {
              best = state.score;
              try { localStorage.setItem(BEST_KEY, String(best)); } catch { /* private mode */ }
            }
            status.textContent = `Sortie over. Final score ${state.score}.`;
          }
        }
      }
    }

    const scene = renderScene(ctx, state, width, height);
    drawAircraft(ctx, state, width, height, lastInput);
    if (screen !== 'title') drawHud(ctx, state, width, height, scene);
    if (screen === 'title') drawTitle(ctx, state, width, height, best);
    if (screen === 'paused') drawPause(ctx, width, height);
    if (screen === 'end') drawEnd(ctx, state, width, height, best);
    audio.update(state, screen === 'flying');
  }
  requestAnimationFrame(frame);
}
