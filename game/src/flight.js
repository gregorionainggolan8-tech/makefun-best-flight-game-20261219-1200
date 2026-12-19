// The flight model and the sortie: throttle/pitch/roll physics with stall, wind,
// fuel and hull, and the four-stage mission chain (rings, mail drop, lake gate,
// runway landing). Pure simulation: no canvas, no DOM, so it playtests headless.
import { PLANE, RINGS, DROP_TARGET, LAKE_GATE, RUNWAY, SCORE } from './config.js';
import { heightAt, onRunway, runwayLocal } from './terrain.js';

const START = { x: -2950, y: PLANE.startAltitude, z: 2950, heading: 2.25 };

// Ring facing: each ring's normal points along the approach from the previous mark,
// so a pass only counts flying through it the intended way.
function ringNormal(index) {
  const from = index === 0 ? START : RINGS[index - 1];
  const to = RINGS[index];
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  return { x: dx / len, y: dy / len, z: dz / len };
}
const NORMALS = RINGS.map((_, i) => ringNormal(i));

export function createFlight() {
  return {
    pos: { ...START }, prev: { ...START },
    heading: START.heading, pitch: 0.02, roll: 0,
    speed: PLANE.cruiseSpeed, throttle: 0.62, vy: 0,
    fuel: 1, hull: PLANE.hull, engineOut: false, stalled: false,
    phase: 'rings', ringIndex: 0, ringsPassed: [],
    crate: null, crateDropped: false,
    score: 0, time: 0, message: '', messageUntil: 0,
    outcome: null, // 'landed' | 'crashed' | 'ditched'
    scrapeCooldown: 0,
    landingQuality: '', shake: 0, wind: 0,
  };
}

export function objectiveOf(state) {
  if (state.phase === 'rings') return RINGS[state.ringIndex];
  if (state.phase === 'drop') return { x: DROP_TARGET.x, y: 420, z: DROP_TARGET.z };
  if (state.phase === 'gate') return LAKE_GATE;
  return { x: RUNWAY.x, y: RUNWAY.elevation + 30, z: RUNWAY.z };
}

export function objectiveLabel(state) {
  if (state.phase === 'rings') return `Thread ring ${state.ringIndex + 1} of ${RINGS.length}`;
  if (state.phase === 'drop') return 'Drop the crate — SPACE';
  if (state.phase === 'gate') return 'Skim the low lake gate';
  if (state.phase === 'land') return 'Land on the runway';
  return 'Sortie complete';
}

function say(state, text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function throughRing(state, ring, normal) {
  const side = (p) => (p.x - ring.x) * normal.x + (p.y - ring.y) * normal.y + (p.z - ring.z) * normal.z;
  const before = side(state.prev), after = side(state.pos);
  if (before === 0 || Math.sign(before) === Math.sign(after)) return -1;
  const t = before / (before - after);
  const cx = state.prev.x + (state.pos.x - state.prev.x) * t - ring.x;
  const cy = state.prev.y + (state.pos.y - state.prev.y) * t - ring.y;
  const cz = state.prev.z + (state.pos.z - state.prev.z) * t - ring.z;
  const radial = Math.hypot(cx, cy, cz);
  return radial <= ring.r ? radial : -1;
}

function stepCrate(state, dt, events) {
  const crate = state.crate;
  if (!crate || crate.landed) return;
  crate.age += dt;
  crate.vy -= 9.8 * dt;
  if (crate.age > 0.9) { // parachute opens: fall caps, forward speed bleeds off
    crate.vy = Math.max(crate.vy, -17);
    crate.vx *= Math.pow(0.35, dt); crate.vz *= Math.pow(0.35, dt);
  }
  crate.x += crate.vx * dt; crate.y += crate.vy * dt; crate.z += crate.vz * dt;
  const ground = Math.max(0, heightAt(crate.x, crate.z));
  if (crate.y <= ground + 2) {
    crate.y = ground + 2; crate.landed = true;
    const dist = Math.hypot(crate.x - DROP_TARGET.x, crate.z - DROP_TARGET.z);
    if (dist <= DROP_TARGET.r * 0.35) {
      state.score += SCORE.drop + SCORE.dropBullseye;
      say(state, `Bullseye! The crate lands in the village square. +${SCORE.drop + SCORE.dropBullseye}`);
      events.push('drop-bullseye');
    } else if (dist <= DROP_TARGET.r) {
      state.score += SCORE.drop;
      say(state, `Crate delivered to the village. +${SCORE.drop}`);
      events.push('drop-hit');
    } else {
      say(state, `The crate splashes down ${Math.round(dist)} m from the target. No points — fly on.`);
      events.push('drop-miss');
    }
    if (state.phase === 'drop') state.phase = 'gate';
  }
}

function finishLanding(state, events) {
  const { across } = runwayLocal(state.pos.x, state.pos.z);
  const headingDiff = state.heading - RUNWAY.heading;
  const headingErr = Math.abs(Math.atan2(Math.sin(headingDiff), Math.cos(headingDiff)));
  const aligned = Math.min(headingErr, Math.abs(headingErr - Math.PI)) < 0.35;
  const gentle = state.vy > -4.5 && state.speed < 58;
  state.outcome = 'landed';
  if (state.phase === 'land' && aligned) {
    state.score += SCORE.landing + (gentle ? SCORE.smoothLanding : 0);
    state.landingQuality = gentle ? 'Silk-smooth touchdown' : 'Firm arrival, wheels intact';
    events.push(gentle ? 'landing-smooth' : 'landing');
  } else {
    state.landingQuality = aligned ? 'Down early — the mail run was not finished' : 'Sideways arrival on the strip';
    events.push('landing-early');
  }
  state.score += Math.round(state.fuel * SCORE.fuelLeft * 10) + Math.round(state.hull * SCORE.hullLeft / 10);
  state.phase = 'done';
}

function groundContact(state, ground, events) {
  const overWater = ground < 1.5;
  if (!overWater && onRunway(state.pos.x, state.pos.z) && state.vy > -9 && state.speed < 78) {
    state.pos.y = RUNWAY.elevation + 2;
    finishLanding(state, events);
    return;
  }
  const impact = Math.abs(state.vy) + Math.max(0, state.speed - 55) * 0.5;
  if (overWater || impact > 26 || state.hull <= 0) {
    state.outcome = overWater ? 'ditched' : 'crashed';
    state.phase = 'done';
    events.push(state.outcome);
    return;
  }
  if (state.scrapeCooldown > 0) { // already bouncing clear: lift, no second charge
    state.pos.y = ground + 16;
    state.pitch = Math.max(state.pitch, 0.14);
    return;
  }
  // A survivable scrape: hull pays, the plane bounces back into the air.
  state.scrapeCooldown = 2.2;
  const damage = Math.round(10 + impact * 1.6);
  state.hull = Math.max(0, state.hull - damage);
  state.pos.y = ground + 14;
  state.pitch = Math.max(state.pitch, 0.12);
  state.speed = Math.max(PLANE.minSpeed + 6, state.speed * 0.82);
  state.shake = 1;
  say(state, `You clipped the ground — hull ${state.hull}%. Climb!`);
  events.push('scrape');
  if (state.hull <= 0) { state.outcome = 'crashed'; state.phase = 'done'; }
}

/**
 * Advance one fixed step. input: { pitch, roll, throttle, drop } with pitch/roll in
 * [-1, 1] (pitch +1 = nose up), throttle a delta, drop a one-step boolean.
 * Returns event names for sound and tests.
 */
export function stepFlight(state, input, dt) {
  const events = [];
  if (state.outcome) return events;
  state.time += dt;
  state.prev = { ...state.pos };

  state.throttle = Math.min(1, Math.max(0, state.throttle + input.throttle * PLANE.throttleRate * dt));
  if (state.fuel > 0) {
    state.fuel = Math.max(0, state.fuel - Math.pow(state.throttle, 1.6) * dt / PLANE.fuelSeconds);
    if (state.fuel === 0 && !state.engineOut) {
      state.engineOut = true;
      say(state, 'Fuel exhausted — you are a glider now. Reach the runway.', 4.5);
      events.push('fuel-out');
    }
  }

  const targetRoll = input.roll * PLANE.maxRoll;
  state.roll += Math.min(PLANE.rollRate * dt, Math.max(-PLANE.rollRate * dt, targetRoll - state.roll));
  state.pitch += input.pitch * PLANE.pitchRate * dt;
  state.pitch -= state.pitch * 0.22 * dt; // gentle stability toward level
  state.pitch = Math.min(PLANE.maxPitch, Math.max(-PLANE.maxPitch, state.pitch));

  const powered = state.engineOut ? 0 : state.throttle;
  const targetSpeed = 20 + powered * (PLANE.maxSpeed - 20);
  state.speed += ((targetSpeed - state.speed) * 0.22 - Math.sin(state.pitch) * 6.2) * dt;
  state.speed = Math.min(132, Math.max(11, state.speed));

  state.stalled = state.speed < PLANE.minSpeed;
  if (state.stalled) {
    state.pitch -= 1.05 * dt; // nose drops until speed returns
    events.push('stall');
  }
  state.heading += (9.8 * Math.tan(state.roll) / Math.max(30, state.speed)) * dt;

  // Dawn wind: a slow deterministic gust field pushing the plane sideways.
  state.wind = Math.sin(state.time * 0.13) * 3.2 + Math.sin(state.time * 0.041 + 2) * 2.4;
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  const flat = Math.cos(state.pitch) * state.speed;
  state.vy = Math.sin(state.pitch) * state.speed - (state.stalled ? (PLANE.minSpeed - state.speed) * 0.55 : 0);
  state.pos.x += (fx * flat + fz * state.wind) * dt;
  state.pos.z += (fz * flat - fx * state.wind) * dt;
  state.pos.y += state.vy * dt;
  state.pos.x = Math.min(4400, Math.max(-4400, state.pos.x));
  state.pos.z = Math.min(4400, Math.max(-4400, state.pos.z));
  state.pos.y = Math.min(1500, state.pos.y);
  state.shake = Math.max(0, state.shake - dt * 1.8);
  state.scrapeCooldown = Math.max(0, state.scrapeCooldown - dt);

  if (input.drop && !state.crateDropped && state.phase === 'drop') {
    state.crateDropped = true;
    state.crate = {
      x: state.pos.x, y: state.pos.y - 4, z: state.pos.z,
      vx: fx * flat, vy: state.vy, vz: fz * flat, age: 0, landed: false,
    };
    say(state, 'Crate away!');
    events.push('drop');
  }
  stepCrate(state, dt, events);

  if (state.phase === 'rings') {
    const radial = throughRing(state, RINGS[state.ringIndex], NORMALS[state.ringIndex]);
    if (radial >= 0) {
      const centre = radial <= RINGS[state.ringIndex].r * 0.35;
      const gained = SCORE.ring + (centre ? SCORE.ringCentre : 0);
      state.score += gained;
      state.ringsPassed.push(state.ringIndex);
      events.push(centre ? 'ring-centre' : 'ring');
      state.ringIndex += 1;
      if (state.ringIndex >= RINGS.length) {
        state.phase = 'drop';
        say(state, `All rings threaded. Now the village mail drop. +${gained}`, 4);
      } else {
        say(state, `${centre ? 'Dead centre!' : 'Through!'} +${gained}`);
      }
    }
  } else if (state.phase === 'gate') {
    const d = Math.hypot(state.pos.x - LAKE_GATE.x, state.pos.y - LAKE_GATE.y, state.pos.z - LAKE_GATE.z);
    if (d <= LAKE_GATE.r) {
      state.score += SCORE.gate;
      state.phase = 'land';
      say(state, `Lake gate skimmed at ${Math.round(state.pos.y)} m. Bring her home. +${SCORE.gate}`, 4);
      events.push('gate');
    }
  }

  const ground = heightAt(state.pos.x, state.pos.z);
  if (state.pos.y <= Math.max(ground, 0) + 2.5) groundContact(state, ground, events);
  return events;
}

/** HUD conversions: feet, knots, compass degrees. */
export function instruments(state) {
  return {
    altitudeFt: Math.max(0, Math.round(state.pos.y * 3.28084)),
    speedKt: Math.round(state.speed * 1.94384),
    headingDeg: Math.round(((state.heading * 180 / Math.PI) % 360 + 360) % 360),
    verticalFpm: Math.round(state.vy * 196.85),
  };
}
