// Screenshot scenes behind ?shot=cover|drop|gate|land. Each stages a real flight
// state mid-sortie (same simulation, same renderer) so the frame is what playing
// the game looks like, and the same scene always gives the same frame.
import { createFlight } from './flight.js';

function aim(state, x, y, z, tx, tz) {
  state.pos = { x, y, z };
  state.prev = { ...state.pos };
  state.heading = Math.atan2(tx - x, tz - z);
  return state;
}

export function stageShot(name) {
  const state = createFlight();
  state.time = 74;
  if (name === 'drop') {
    aim(state, -40, 470, 700, 900, 1500);
    state.phase = 'drop';
    state.ringIndex = 5;
    state.ringsPassed = [0, 1, 2, 3, 4];
    state.score = 6800;
    state.fuel = 0.78; state.throttle = 0.58; state.speed = 64;
    state.pitch = 0.03; state.roll = 0.22;
    state.crateDropped = true;
    state.crate = { x: 270, y: 295, z: 990, vx: 8, vy: -7, vz: 7, age: 2.4, landed: false };
    state.message = 'Crate away — watch the parachute drift.';
    state.messageUntil = state.time + 9;
  } else if (name === 'gate') {
    aim(state, -380, 98, 2280, -700, 2600);
    state.phase = 'gate';
    state.ringIndex = 5;
    state.ringsPassed = [0, 1, 2, 3, 4];
    state.score = 8800;
    state.fuel = 0.55; state.throttle = 0.74; state.speed = 78;
    state.pitch = -0.04; state.roll = 0.34;
    state.message = 'Low over the lake — thread the gate.';
    state.messageUntil = state.time + 9;
  } else if (name === 'land') {
    aim(state, -2776, 212, 1842, -2600, 2400);
    state.phase = 'land';
    state.ringIndex = 5;
    state.ringsPassed = [0, 1, 2, 3, 4];
    state.score = 10300;
    state.fuel = 0.38; state.throttle = 0.34; state.speed = 44;
    state.pitch = -0.07; state.roll = -0.08; state.vy = -3.1;
    state.message = 'Final approach — runway ahead, ease her down.';
    state.messageUntil = state.time + 9;
  } else { // cover: banking toward the second ring over the coast
    aim(state, -845, 452, 315, -500, 100);
    state.heading += 0.1;
    state.phase = 'rings';
    state.ringIndex = 1;
    state.ringsPassed = [0];
    state.score = 1500;
    state.fuel = 0.9; state.throttle = 0.7; state.speed = 69;
    state.pitch = 0.06; state.roll = -0.38;
    state.message = 'Dead centre! +1500';
    state.messageUntil = state.time + 9;
  }
  return state;
}
