// Chase-view software 3D renderer on a 2D canvas: dawn sky, seeded island terrain,
// sea, trees, village, lighthouse, clouds, rings, drop target, lake gate and runway.
// One painter's-algorithm pass, far to near, with distance haze toward the horizon.
import { VIEW, WORLD, RUNWAY, RINGS, DROP_TARGET, LAKE_GATE, PALETTE } from './config.js';
import { heightAt, terrainColour, TREES, HOUSES, LIGHTHOUSE, CLOUDS } from './terrain.js';
import { hash2 } from './random.js';
import { objectiveOf } from './flight.js';

function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
function cross(a, b) {
  return { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
}
function norm(a) { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; }

/** Camera rig: behind and above the plane, banking part-way with it so the horizon
 *  tilts but never fights the pilot. */
export function makeCamera(state, width, height) {
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  const cam = {
    x: state.pos.x - fx * 42,
    y: state.pos.y + 15 - Math.sin(state.pitch) * 30,
    z: state.pos.z - fz * 42,
  };
  const look = {
    x: state.pos.x + fx * 260,
    y: state.pos.y + Math.sin(state.pitch) * 260 - 18,
    z: state.pos.z + fz * 260,
  };
  const fwd = norm(sub(look, cam));
  let right = norm(cross(fwd, { x: 0, y: 1, z: 0 }));
  let up = cross(right, fwd);
  const bank = -state.roll * 0.42 + (state.shake ? Math.sin(state.time * 61) * 0.02 * state.shake : 0);
  const cb = Math.cos(bank), sb = Math.sin(bank);
  const r2 = { x: right.x * cb + up.x * sb, y: right.y * cb + up.y * sb, z: right.z * cb + up.z * sb };
  const u2 = { x: up.x * cb - right.x * sb, y: up.y * cb - right.y * sb, z: up.z * cb - right.z * sb };
  right = r2; up = u2;
  const focal = (height / 2) / Math.tan(VIEW.fov / 2);
  return {
    cam, fwd, right, up,
    project(p) {
      const d = sub(p, cam);
      const z = dot(d, fwd);
      if (z < 3) return null;
      return {
        x: width / 2 + (dot(d, right) / z) * focal,
        y: height / 2 - (dot(d, up) / z) * focal,
        z, scale: focal / z,
      };
    },
    depth(p) { return dot(sub(p, cam), fwd); },
  };
}

function poly(ctx, points, fill) {
  if (points.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function haze(colour, dist) {
  const t = Math.min(0.72, Math.max(0, (dist - 900) / 4200));
  if (t <= 0) return colour;
  const n = parseInt(colour.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const hr = 246, hg = 193, hb = 119;
  return `rgb(${Math.round(r + (hr - r) * t)},${Math.round(g + (hg - g) * t)},${Math.round(b + (hb - b) * t)})`;
}

function drawSky(ctx, camera, state, width, height) {
  const horizon = camera.project({
    x: state.pos.x + Math.sin(state.heading) * 8000, y: 0,
    z: state.pos.z + Math.cos(state.heading) * 8000,
  });
  const hy = horizon ? Math.min(height, Math.max(0, horizon.y)) : height * 0.55;
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, hy));
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, hy + 2);
  const sea = ctx.createLinearGradient(0, hy, 0, height);
  sea.addColorStop(0, '#4d9db4');
  sea.addColorStop(0.25, PALETTE.seaShallow);
  sea.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = sea;
  ctx.fillRect(0, hy, width, height - hy);
  // Low dawn sun ahead-left, with a soft halo.
  const sunDir = { x: state.pos.x + 5200, y: 620, z: state.pos.z - 6800 };
  const sun = camera.project(sunDir);
  if (sun && sun.x > -200 && sun.x < width + 200) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
    glow.addColorStop(0, 'rgba(255,233,184,0.95)');
    glow.addColorStop(0.18, 'rgba(255,205,130,0.55)');
    glow.addColorStop(1, 'rgba(255,205,130,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.sun; ctx.fill();
  }
  return hy;
}

function drawTerrain(ctx, camera, state) {
  const cell = WORLD.cell;
  const range = 17;
  const cx = Math.round(state.pos.x / cell), cz = Math.round(state.pos.z / cell);
  const quads = [];
  for (let i = -range; i < range; i++) {
    for (let j = -range; j < range; j++) {
      const x0 = (cx + i) * cell, z0 = (cz + j) * cell;
      const corners = [
        { x: x0, z: z0 }, { x: x0 + cell, z: z0 },
        { x: x0 + cell, z: z0 + cell }, { x: x0, z: z0 + cell },
      ].map((p) => ({ ...p, y: Math.max(-4, heightAt(p.x, p.z)) }));
      const mid = { x: x0 + cell / 2, y: 0, z: z0 + cell / 2 };
      mid.y = corners.reduce((s, c) => s + c.y, 0) / 4;
      const depth = camera.depth(mid);
      if (depth < -200 || depth > 5200) continue;
      quads.push({ corners, mid, depth, i: cx + i, j: cz + j });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);
  for (const q of quads) {
    const pts = q.corners.map((c) => camera.project(c));
    if (pts.every((p) => !p)) continue;
    const safe = pts.map((p, k) => p ?? camera.project({ ...q.corners[k], y: q.corners[k].y - 60 }));
    if (safe.some((p) => !p)) continue;
    const hs = q.corners.map((c) => c.y);
    const slope = (Math.max(...hs) - Math.min(...hs)) / cell;
    const jitter = hash2(q.i, q.j, 991);
    let colour = terrainColour(q.mid.y, slope, jitter);
    // Sun-facing shading from the east.
    const shade = Math.max(-0.16, Math.min(0.16, (hs[1] + hs[2] - hs[0] - hs[3]) / 900));
    poly(ctx, safe, haze(colour, q.depth));
    if (shade > 0.02) poly(ctx, safe, `rgba(255,214,150,${shade})`);
    else if (shade < -0.02) poly(ctx, safe, `rgba(20,34,60,${-shade})`);
  }
}

function drawRunway(ctx, camera, state) {
  const s = Math.sin(RUNWAY.heading), c = Math.cos(RUNWAY.heading);
  const corner = (along, across, lift = 1.2) => ({
    x: RUNWAY.x + s * along + c * across,
    y: RUNWAY.elevation + lift,
    z: RUNWAY.z + c * along - s * across,
  });
  const L = RUNWAY.length / 2, W = RUNWAY.width / 2;
  poly(ctx, [corner(-L - 30, -W - 16), corner(L + 30, -W - 16), corner(L + 30, W + 16), corner(-L - 30, W + 16)]
    .map((p) => camera.project(p)), '#6f7a5e');
  poly(ctx, [corner(-L, -W), corner(L, -W), corner(L, W), corner(-L, W)]
    .map((p) => camera.project(p)), PALETTE.runway);
  // Centreline dashes and threshold bars.
  ctx.fillStyle = PALETTE.marking;
  for (let a = -L + 40; a < L - 30; a += 90) {
    poly(ctx, [corner(a, -1.6, 1.8), corner(a + 42, -1.6, 1.8), corner(a + 42, 1.6, 1.8), corner(a, 1.6, 1.8)]
      .map((p) => camera.project(p)), PALETTE.marking);
  }
  for (const end of [-L + 14, L - 44]) {
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      poly(ctx, [corner(end, k * 5.4 - 1.7, 1.8), corner(end + 30, k * 5.4 - 1.7, 1.8),
        corner(end + 30, k * 5.4 + 1.7, 1.8), corner(end, k * 5.4 + 1.7, 1.8)]
        .map((p) => camera.project(p)), PALETTE.marking);
    }
  }
  // Edge lights, lit amber, and green threshold lights at the approach end.
  for (let a = -L; a <= L; a += 75) {
    for (const side of [-W - 4, W + 4]) {
      const p = camera.project(corner(a, side, 3));
      if (!p) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, p.scale * 2.2), 0, Math.PI * 2);
      ctx.fillStyle = a === -L ? PALETTE.green : PALETTE.amber; ctx.fill();
    }
  }
  if (state.phase === 'land') drawBeacon(ctx, camera, corner(-L + 60, 0, 2), PALETTE.green, state.time);
}

function drawBeacon(ctx, camera, base, colour, time) {
  const top = camera.project({ ...base, y: base.y + 260 });
  const foot = camera.project(base);
  if (!top || !foot) return;
  const pulse = 0.16 + 0.1 * Math.sin(time * 3.4);
  ctx.strokeStyle = colour;
  ctx.globalAlpha = pulse + 0.25;
  ctx.lineWidth = Math.max(2, foot.scale * 5);
  ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(top.x, top.y); ctx.stroke();
  ctx.globalAlpha = 1;
}

// Ring orientation: yaw from the approach direction, stored per ring at boot.
const RING_YAW = RINGS.map((ring, i) => {
  const from = i === 0 ? { x: -2950, z: 2950 } : RINGS[i - 1];
  return Math.atan2(ring.x - from.x, ring.z - from.z);
});

function ringPoints(ring, yaw) {
  const pts = [];
  const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    pts.push({
      x: ring.x + right.x * Math.cos(a) * ring.r,
      y: ring.y + Math.sin(a) * ring.r,
      z: ring.z + right.z * Math.cos(a) * ring.r,
    });
  }
  return pts;
}

function strokeRing(ctx, camera, ring, yaw, colour, widthM, glow) {
  const pts = ringPoints(ring, yaw).map((p) => camera.project(p));
  if (pts.some((p) => !p)) return null;
  if (glow) {
    ctx.strokeStyle = colour; ctx.globalAlpha = 0.28;
    ctx.lineWidth = Math.max(6, pts[0].scale * widthM * 2.6);
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, pts[0].scale * widthM);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  // Lit bulbs around the rim.
  ctx.fillStyle = '#fff6d8';
  for (let i = 0; i < 40; i += 4) {
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, Math.max(1.2, pts[i].scale * 1.7), 0, Math.PI * 2);
    ctx.fill();
  }
  return camera.project(ring);
}

function drawObjects(ctx, camera, state, width) {
  const items = [];
  for (const tree of TREES) {
    const d = camera.depth(tree);
    if (d > 30 && d < 3400) items.push({ d, kind: 'tree', o: tree });
  }
  for (const house of HOUSES) {
    const d = camera.depth(house);
    if (d > 30 && d < 4200) items.push({ d, kind: 'house', o: house });
  }
  const lhDepth = camera.depth(LIGHTHOUSE);
  if (lhDepth > 30 && lhDepth < 6000) items.push({ d: lhDepth, kind: 'lighthouse', o: LIGHTHOUSE });
  for (const cloud of CLOUDS) {
    const d = camera.depth(cloud);
    if (d > 750 && d < 7000) items.push({ d, kind: 'cloud', o: cloud });
  }
  items.sort((a, b) => b.d - a.d);
  for (const item of items) {
    const o = item.o;
    if (item.kind === 'cloud') {
      const p = camera.project(o);
      if (!p) continue;
      const w = o.s * p.scale;
      ctx.fillStyle = 'rgba(255,244,230,0.82)';
      for (const [ox, oy, r] of [[-0.42, 0.05, 0.34], [0, -0.1, 0.46], [0.44, 0.06, 0.36], [0.1, 0.14, 0.4]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, r * w, r * w * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(214,178,168,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + w * 0.12, w * 0.52, w * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'tree') {
      const base = camera.project({ x: o.x, y: o.y, z: o.z });
      const top = camera.project({ x: o.x, y: o.y + 26 * o.s, z: o.z });
      if (!base || !top) continue;
      const w = 11 * o.s * base.scale;
      ctx.fillStyle = o.tone > 0.5 ? '#24512e' : '#2e6238';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(base.x - w, base.y);
      ctx.lineTo(base.x + w, base.y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,205,140,0.35)';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(base.x + w, base.y);
      ctx.lineTo(base.x + w * 0.2, base.y);
      ctx.closePath(); ctx.fill();
    } else if (item.kind === 'house') {
      drawHouse(ctx, camera, o);
    } else {
      drawLighthouse(ctx, camera, o, state.time);
    }
  }
}

function drawHouse(ctx, camera, house) {
  const s = Math.sin(house.rot), c = Math.cos(house.rot);
  const corner = (dx, dy, dz) => camera.project({
    x: house.x + dx * c + dz * s, y: house.y + dy, z: house.z - dx * s + dz * c,
  });
  const w = house.w / 2, d = house.w * 0.38, h = house.hgt;
  const walls = house.tone > 0.6 ? '#e6d7bd' : house.tone > 0.3 ? '#d9c6a8' : '#cbb693';
  poly(ctx, [corner(-w, 0, d), corner(w, 0, d), corner(w, h, d), corner(-w, h, d)], walls);
  poly(ctx, [corner(w, 0, d), corner(w, 0, -d), corner(w, h, -d), corner(w, h, d)], '#b7a17e');
  poly(ctx, [corner(-w - 2, h, d + 2), corner(w + 2, h, d + 2), corner(0, h + h * 0.55, 0)], '#a34a38');
  poly(ctx, [corner(w + 2, h, d + 2), corner(w + 2, h, -d - 2), corner(0, h + h * 0.55, 0)], '#8c3e2f');
  const win = corner(0, h * 0.55, d + 0.4);
  if (win) {
    ctx.fillStyle = '#ffd98a';
    const r = Math.max(1.2, win.scale * 2.4);
    ctx.fillRect(win.x - r, win.y - r, r * 2, r * 2);
  }
}

function drawLighthouse(ctx, camera, lh, time) {
  const bands = 5, height = 64;
  for (let i = 0; i < bands; i++) {
    const y0 = lh.y + (height / bands) * i, y1 = lh.y + (height / bands) * (i + 1);
    const w0 = 9 - i * 0.9, w1 = 9 - (i + 1) * 0.9;
    poly(ctx, [
      camera.project({ x: lh.x - w0, y: y0, z: lh.z }),
      camera.project({ x: lh.x + w0, y: y0, z: lh.z }),
      camera.project({ x: lh.x + w1, y: y1, z: lh.z }),
      camera.project({ x: lh.x - w1, y: y1, z: lh.z }),
    ], i % 2 ? '#f2ede2' : '#c8452c');
  }
  const lamp = camera.project({ x: lh.x, y: lh.y + height + 5, z: lh.z });
  if (lamp) {
    const sweep = 0.35 + 0.3 * Math.sin(time * 1.7);
    ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(2, lamp.scale * 5), 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,236,170,${0.55 + sweep * 0.4})`; ctx.fill();
  }
}

function drawDropTarget(ctx, camera, state) {
  const groundY = Math.max(2, heightAt(DROP_TARGET.x, DROP_TARGET.z)) + 1.5;
  for (const [r, colour] of [[DROP_TARGET.r, '#f2f2ea'], [DROP_TARGET.r * 0.66, '#c8452c'], [DROP_TARGET.r * 0.35, '#ffd94d']]) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      pts.push(camera.project({
        x: DROP_TARGET.x + Math.cos(a) * r, y: groundY, z: DROP_TARGET.z + Math.sin(a) * r,
      }));
    }
    if (pts.some((p) => !p)) continue;
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(2, pts[0].scale * 4);
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }
  if (state.phase === 'drop') {
    drawBeacon(ctx, camera, { x: DROP_TARGET.x, y: groundY, z: DROP_TARGET.z }, PALETTE.amber, state.time);
  }
}

function drawCrate(ctx, camera, state) {
  const crate = state.crate;
  if (!crate) return;
  const p = camera.project(crate);
  if (!p) return;
  const s = Math.max(3, p.scale * 7);
  if (!crate.landed && crate.age > 0.9) {
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 1.9, s * 1.7, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.beginPath();
    ctx.arc(p.x, p.y - s * 1.9, s * 1.7, Math.PI * 1.18, Math.PI * 1.42);
    ctx.lineTo(p.x, p.y - s * 1.9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,30,30,0.6)'; ctx.lineWidth = 1;
    for (const ox of [-1.5, 0, 1.5]) {
      ctx.beginPath(); ctx.moveTo(p.x + ox * s, p.y - s * 1.9); ctx.lineTo(p.x, p.y - s * 0.4); ctx.stroke();
    }
  }
  ctx.fillStyle = '#9a6b3f';
  ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.strokeStyle = '#6e4a28'; ctx.lineWidth = Math.max(1, s * 0.12);
  ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s);
  ctx.beginPath();
  ctx.moveTo(p.x - s / 2, p.y - s / 2); ctx.lineTo(p.x + s / 2, p.y + s / 2);
  ctx.moveTo(p.x + s / 2, p.y - s / 2); ctx.lineTo(p.x - s / 2, p.y + s / 2);
  ctx.stroke();
}

/** Render the whole 3D scene; returns the objective's screen position for the HUD. */
export function renderScene(ctx, state, width, height) {
  const camera = makeCamera(state, width, height);
  drawSky(ctx, camera, state, width, height);
  drawTerrain(ctx, camera, state);
  drawRunway(ctx, camera, state);
  drawDropTarget(ctx, camera, state);
  drawObjects(ctx, camera, state, width);
  RINGS.forEach((ring, i) => {
    const done = state.ringsPassed.includes(i);
    const isNext = state.phase === 'rings' && i === state.ringIndex;
    strokeRing(ctx, camera, ring, RING_YAW[i],
      done ? PALETTE.ringDone : isNext ? PALETTE.ringNext : PALETTE.ringWaiting,
      isNext ? 3.4 : 2.2, isNext);
  });
  const gateYaw = Math.atan2(LAKE_GATE.x - DROP_TARGET.x, LAKE_GATE.z - DROP_TARGET.z);
  strokeRing(ctx, camera, LAKE_GATE, gateYaw,
    state.phase === 'gate' ? PALETTE.ringNext : PALETTE.cyan, 3, state.phase === 'gate');
  drawCrate(ctx, camera, state);
  const objective = objectiveOf(state);
  const screen = camera.project(objective);
  const dist = Math.hypot(objective.x - state.pos.x, objective.y - state.pos.y, objective.z - state.pos.z);
  return { camera, objectiveScreen: screen, objectiveDist: dist };
}
