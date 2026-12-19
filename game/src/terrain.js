// The archipelago: an analytic heightfield (island bumps + value noise) so physics,
// rendering and the minimap all read the same ground truth, plus seeded scatter
// (trees, village houses, lighthouse, clouds) placed once at boot.
import { WORLD, RUNWAY, DROP_TARGET } from './config.js';
import { makeRandom, hash2 } from './random.js';

// Island centres with radius and peak height: a big home island west, a mountainous
// island north-east, and smaller islets so every heading shows recognisable terrain.
const ISLANDS = [
  { x: -2400, z: 1800, r: 2100, h: 240 },
  { x: 1900, z: -1900, r: 2300, h: 520 },
  { x: 600, z: 900, r: 1500, h: 210 },
  { x: -900, z: -2100, r: 1400, h: 300 },
  { x: 2900, z: 1600, r: 1200, h: 170 },
  { x: -3300, z: -900, r: 1100, h: 150 },
];

function smoothNoise(x, z, scale) {
  const gx = x / scale, gz = z / scale;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  const fx = gx - ix, fz = gz - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, WORLD.seed), b = hash2(ix + 1, iz, WORLD.seed);
  const c = hash2(ix, iz + 1, WORLD.seed), d = hash2(ix + 1, iz + 1, WORLD.seed);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

function flatten(h, x, z, cx, cz, radius, target) {
  const d = Math.hypot(x - cx, z - cz);
  if (d > radius) return h;
  const t = Math.max(0, (d / radius - 0.55) / 0.45);
  const blend = t * t * (3 - 2 * t);
  return target + (h - target) * blend;
}

/** Ground height in metres at world (x, z); negative is seabed. */
export function heightAt(x, z) {
  let h = -26;
  for (const isle of ISLANDS) {
    const d = Math.hypot(x - isle.x, z - isle.z) / isle.r;
    if (d < 1.6) h += isle.h * Math.exp(-d * d * 2.6);
  }
  const detail = (smoothNoise(x, z, 620) - 0.5) * 130 + (smoothNoise(x, z, 210) - 0.5) * 46;
  h += detail * Math.min(1, Math.max(0, (h + 30) / 160));
  // Flatten the airfield plateau and the mail village so landings and drops read fairly.
  h = flatten(h, x, z, RUNWAY.x, RUNWAY.z, 780, RUNWAY.elevation);
  // Approach corridor: a clear, gently graded valley along the runway axis so the
  // final approach is flyable from either end.
  {
    const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
    const s = Math.sin(RUNWAY.heading), c = Math.cos(RUNWAY.heading);
    const along = Math.abs(dx * s + dz * c), across = Math.abs(dx * c - dz * s);
    if (along < 2100 && across < 520) {
      const t = Math.max(across / 520, Math.max(0, (along - 1300) / 800));
      const blend = Math.min(1, Math.max(0, (t - 0.35) / 0.65));
      const smooth = blend * blend * (3 - 2 * blend);
      h = RUNWAY.elevation + (h - RUNWAY.elevation) * smooth;
    }
  }
  h = flatten(h, x, z, DROP_TARGET.x, DROP_TARGET.z, 420, 34);
  const edge = Math.max(Math.abs(x), Math.abs(z)) / (WORLD.size / 2);
  if (edge > 0.92) h -= (edge - 0.92) * 900;
  return h;
}

/** Colour band for a terrain height, dawn-lit. */
export function terrainColour(h, slope, jitter) {
  if (h < -14) return '#1d5f7a';
  if (h < 1.5) return '#3d93ad';
  if (h < 7) return '#e8d29a';
  if (h > 330) return '#f4f6f8';
  if (h > 235 || slope > 0.85) return jitter > 0.5 ? '#8a7f74' : '#7c7063';
  if (h > 120) return jitter > 0.45 ? '#2e6238' : '#356e40';
  return jitter > 0.5 ? '#5d9c59' : '#549254';
}

function scatter(count, accept) {
  const rand = makeRandom(WORLD.seed + count);
  const out = [];
  let guard = count * 30;
  while (out.length < count && guard-- > 0) {
    const x = (rand() - 0.5) * WORLD.size * 0.94;
    const z = (rand() - 0.5) * WORLD.size * 0.94;
    const item = accept(x, z, rand);
    if (item) out.push(item);
  }
  return out;
}

export const TREES = scatter(900, (x, z, rand) => {
  const h = heightAt(x, z);
  if (h < 9 || h > 230) return null;
  if (Math.hypot(x - RUNWAY.x, z - RUNWAY.z) < 620) return null;
  if (Math.hypot(x - DROP_TARGET.x, z - DROP_TARGET.z) < 260) return null;
  return { x, z, y: h, s: 0.8 + rand() * 0.9, tone: rand() };
});

export const HOUSES = (() => {
  const rand = makeRandom(WORLD.seed + 77);
  const out = [];
  for (let i = 0; i < 42; i++) {
    const a = rand() * Math.PI * 2, d = 130 + rand() * 300;
    const x = DROP_TARGET.x + Math.cos(a) * d, z = DROP_TARGET.z + Math.sin(a) * d;
    out.push({ x, z, y: heightAt(x, z), w: 16 + rand() * 14, hgt: 10 + rand() * 12, rot: rand() * Math.PI, tone: rand() });
  }
  // Airfield buildings beside the runway.
  for (let i = 0; i < 7; i++) {
    const along = -320 + i * 105;
    const x = RUNWAY.x + Math.sin(RUNWAY.heading) * along + Math.cos(RUNWAY.heading) * 95;
    const z = RUNWAY.z + Math.cos(RUNWAY.heading) * along - Math.sin(RUNWAY.heading) * 95;
    out.push({ x, z, y: RUNWAY.elevation, w: 30, hgt: 14 + (i % 3) * 5, rot: RUNWAY.heading, tone: rand() });
  }
  return out;
})();

export const LIGHTHOUSE = { x: -350, z: 3350 };
LIGHTHOUSE.y = Math.max(4, heightAt(LIGHTHOUSE.x, LIGHTHOUSE.z));

export const CLOUDS = scatter(70, (x, z, rand) => ({
  x, z, y: 620 + rand() * 420, s: 130 + rand() * 260, tone: rand(),
}));

/** Runway-local coordinates: along (m from centre, + in landing direction), across. */
export function runwayLocal(x, z) {
  const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
  const s = Math.sin(RUNWAY.heading), c = Math.cos(RUNWAY.heading);
  return { along: dx * s + dz * c, across: dx * c - dz * s };
}

export function onRunway(x, z) {
  const { along, across } = runwayLocal(x, z);
  return Math.abs(along) <= RUNWAY.length / 2 && Math.abs(across) <= RUNWAY.width / 2;
}
