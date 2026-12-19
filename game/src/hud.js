// Heads-up display and the lit instrument panel: altitude, speed and heading tapes,
// compass strip, mission banner, objective marker, minimap, and round gauges
// (attitude, airspeed, altimeter, fuel, hull, throttle, vertical speed).
import { PALETTE, FONT, RUNWAY, RINGS, DROP_TARGET, LAKE_GATE } from './config.js';
import { instruments, objectiveLabel, objectiveOf } from './flight.js';
import { heightAt } from './terrain.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(16,22,32,0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,220,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour = PALETTE.ink, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function gauge(ctx, cx, cy, r, label) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1219'; ctx.fill();
  ctx.strokeStyle = '#46586e'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r - 4, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,205,140,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, cx, cy + r * 0.7, Math.max(8, r * 0.19), PALETTE.muted, 'center', 700);
}

function needle(ctx, cx, cy, r, angle, colour = PALETTE.amber) {
  ctx.strokeStyle = colour; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * r * 0.18, cy - Math.sin(angle) * r * 0.18);
  ctx.lineTo(cx + Math.cos(angle) * r * 0.78, cy + Math.sin(angle) * r * 0.78);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#d8e2ec'; ctx.fill();
}

function drawAttitude(ctx, cx, cy, r, state) {
  gauge(ctx, cx, cy, r, 'ATT');
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll);
  const pitchPx = state.pitch * r * 1.5;
  ctx.fillStyle = '#4d84b8'; ctx.fillRect(-r, -r + pitchPx, r * 2, r);
  ctx.fillStyle = '#8a6b45'; ctx.fillRect(-r, pitchPx, r * 2, r);
  ctx.fillStyle = '#fff'; ctx.fillRect(-r, pitchPx - 1, r * 2, 2);
  ctx.restore();
  ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.55, cy); ctx.lineTo(cx - r * 0.16, cy);
  ctx.moveTo(cx + r * 0.16, cy); ctx.lineTo(cx + r * 0.55, cy);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.amber; ctx.fill();
}

function drawDial(ctx, cx, cy, r, label, value, min, max, ticks, format, dangerFrom) {
  gauge(ctx, cx, cy, r, label);
  for (let i = 0; i <= ticks; i++) {
    const a = Math.PI * 0.75 + (i / ticks) * Math.PI * 1.5;
    const v = min + (i / ticks) * (max - min);
    ctx.strokeStyle = dangerFrom !== undefined && v >= dangerFrom ? PALETTE.red : '#c9d6e2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
    ctx.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    ctx.stroke();
    text(ctx, format(v), cx + Math.cos(a) * r * 0.56, cy + Math.sin(a) * r * 0.56,
      Math.max(8, r * 0.2), PALETTE.muted, 'center', 600);
  }
  const t = Math.min(1, Math.max(0, (value - min) / (max - min)));
  needle(ctx, cx, cy, r, Math.PI * 0.75 + t * Math.PI * 1.5);
}

function drawBar(ctx, x, y, w, label, fraction, colour, valueText) {
  text(ctx, label, x, y, 11, PALETTE.muted, 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y + 9, w, 10, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x, y + 9, Math.max(6, w * Math.min(1, fraction)), 10, 5); ctx.fill();
  text(ctx, valueText, x + w, y, 11, PALETTE.ink, 'right', 700);
}

function drawCompass(ctx, cx, y, w, headingDeg) {
  panel(ctx, cx - w / 2, y - 17, w, 34, 8);
  const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  ctx.save();
  ctx.beginPath(); ctx.roundRect(cx - w / 2 + 4, y - 15, w - 8, 30, 7); ctx.clip();
  for (let mark = Math.ceil((headingDeg - 75) / 15) * 15; mark <= headingDeg + 75; mark += 15) {
    const d = mark - headingDeg;
    const deg = ((mark % 360) + 360) % 360;
    const x = cx + d * (w / 150);
    if (names[deg]) text(ctx, names[deg], x, y, 15, deg === 0 ? PALETTE.amber : PALETTE.ink, 'center', 800);
    else {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillRect(x - 1, y - 7, 2, 14);
    }
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(cx - 7, y - 19); ctx.lineTo(cx + 7, y - 19); ctx.lineTo(cx, y - 9);
  ctx.closePath(); ctx.fill();
}

function drawMinimap(ctx, x, y, r, state) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18,52,74,0.85)'; ctx.fill();
  ctx.strokeStyle = 'rgba(160,190,220,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r - 2, 0, Math.PI * 2); ctx.clip();
  const scale = (r * 2) / 9200;
  const toMap = (wx, wz) => [x + wx * scale, y - wz * scale];
  for (let gx = -4200; gx <= 4200; gx += 420) {
    for (let gz = -4200; gz <= 4200; gz += 420) {
      const h = heightAt(gx, gz);
      if (h < 2) continue;
      const [mx, my] = toMap(gx, gz);
      ctx.fillStyle = h > 300 ? '#cfd6da' : h > 130 ? '#3f7d4a' : '#5d9c59';
      ctx.beginPath(); ctx.arc(mx, my, 420 * scale * 0.72, 0, Math.PI * 2); ctx.fill();
    }
  }
  const mark = (wx, wz, colour, size = 4) => {
    const [mx, my] = toMap(wx, wz);
    ctx.beginPath(); ctx.arc(mx, my, size, 0, Math.PI * 2);
    ctx.fillStyle = colour; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
  };
  mark(RUNWAY.x, RUNWAY.z, '#ffffff', 5);
  RINGS.forEach((ring, i) => mark(ring.x, ring.z,
    state.ringsPassed.includes(i) ? PALETTE.green : i === state.ringIndex && state.phase === 'rings' ? PALETTE.amber : PALETTE.cyan, 3.5));
  mark(DROP_TARGET.x, DROP_TARGET.z, '#ff9d5c', 4.5);
  mark(LAKE_GATE.x, LAKE_GATE.z, PALETTE.cyan, 4);
  const [px, py] = toMap(state.pos.x, state.pos.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.heading);
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', x, y - r - 9, 12, PALETTE.muted, 'center', 800);
}

export function drawHud(ctx, state, width, height, scene) {
  const inst = instruments(state);
  // Top strip: the three numbers the bounty asks for, big and lit.
  panel(ctx, width / 2 - 298, 14, 596, 58, 12);
  const cell = (cx, label, value, unit, colour = PALETTE.ink) => {
    text(ctx, label, cx, 30, 11, PALETTE.muted, 'center', 800);
    text(ctx, value, cx - 14, 54, 27, colour, 'center', 800);
    text(ctx, unit, cx + 44, 58, 12, PALETTE.muted, 'left', 700);
  };
  cell(width / 2 - 192, 'ALTITUDE', String(inst.altitudeFt), 'ft');
  cell(width / 2, 'AIRSPEED', String(inst.speedKt), 'kt', state.stalled ? PALETTE.red : PALETTE.ink);
  cell(width / 2 + 192, 'HEADING', String(inst.headingDeg).padStart(3, '0') + '°', '');
  drawCompass(ctx, width / 2, 96, 340, inst.headingDeg);

  // Mission banner, score, clock.
  panel(ctx, 16, 14, 300, 74, 12);
  text(ctx, 'DAWN MAIL RUN', 34, 34, 12, PALETTE.amber, 'left', 800);
  text(ctx, objectiveLabel(state), 34, 58, 15, PALETTE.ink, 'left', 700);
  panel(ctx, width - 236, 14, 220, 74, 12);
  text(ctx, 'SCORE', width - 218, 34, 12, PALETTE.muted, 'left', 800);
  text(ctx, String(state.score), width - 218, 60, 26, PALETTE.ink, 'left', 800);
  const mm = String(Math.floor(state.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(state.time % 60)).padStart(2, '0');
  text(ctx, `${mm}:${ss}`, width - 34, 60, 18, PALETTE.muted, 'right', 700);
  drawMinimap(ctx, width - 104, 196, 82, state);

  // Objective marker with range, clamped to the screen edge when off-frame.
  if (scene?.objectiveScreen && state.phase !== 'done') {
    let { x, y } = scene.objectiveScreen;
    const off = x < 50 || x > width - 50 || y < 130 || y > height - 190;
    x = Math.min(width - 60, Math.max(60, x));
    y = Math.min(height - 200, Math.max(140, y));
    const pulse = 1 + Math.sin(state.time * 4) * 0.12;
    ctx.strokeStyle = PALETTE.amber; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, 17 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y - 26 * pulse); ctx.lineTo(x, y - 12);
    ctx.moveTo(x, y + 12); ctx.lineTo(x, y + 26 * pulse);
    ctx.moveTo(x - 26 * pulse, y); ctx.lineTo(x - 12, y);
    ctx.moveTo(x + 12, y); ctx.lineTo(x + 26 * pulse, y);
    ctx.stroke();
    const km = scene.objectiveDist >= 1000
      ? `${(scene.objectiveDist / 1000).toFixed(1)} km` : `${Math.round(scene.objectiveDist)} m`;
    panel(ctx, x - 44, y + 30, 88, 26, 7);
    text(ctx, km, x, y + 44, 14, PALETTE.amber, 'center', 800);
    if (off) text(ctx, 'objective', x, y - 38, 11, PALETTE.amber, 'center', 700);
  }

  // Centre message.
  if (state.message && state.time < state.messageUntil) {
    ctx.font = `700 21px ${FONT}`;
    const w = ctx.measureText(state.message).width + 44;
    panel(ctx, width / 2 - w / 2, height - 212, w, 42, 10);
    text(ctx, state.message, width / 2, height - 190, 21, '#ffe9b8', 'center', 700);
  }
  if (state.stalled && !state.outcome) {
    text(ctx, 'STALL — nose down, add throttle', width / 2, 150, 22, PALETTE.red, 'center', 800);
  }

  // Instrument panel along the bottom.
  const py = height - 148;
  panel(ctx, width / 2 - 430, py, 860, 134, 16);
  const cy = py + 64, r = 52;
  drawAttitude(ctx, width / 2 - 352, cy, r, state);
  drawDial(ctx, width / 2 - 228, cy, r, 'KT', inst.speedKt, 0, 240, 8,
    (v) => String(v / 10), 210);
  drawDial(ctx, width / 2 - 104, cy, r, 'ALT ×100FT', inst.altitudeFt / 100, 0, 50, 10,
    (v) => String(v / 10));
  drawDial(ctx, width / 2 + 20, cy, r, 'V/S', inst.verticalFpm / 100, -20, 20, 8,
    (v) => String(Math.abs(v) / 10));
  const bx = width / 2 + 108, bw = 196;
  drawBar(ctx, bx, py + 26, bw, 'FUEL', state.fuel,
    state.fuel < 0.18 ? PALETTE.red : PALETTE.amber, `${Math.round(state.fuel * 100)}%`);
  drawBar(ctx, bx, py + 66, bw, 'HULL', state.hull / 100,
    state.hull < 35 ? PALETTE.red : PALETTE.green, `${Math.round(state.hull)}%`);
  drawBar(ctx, bx, py + 106, bw, 'THROTTLE', state.throttle, PALETTE.cyan,
    state.engineOut ? 'OUT' : `${Math.round(state.throttle * 100)}%`);
  // Warning lamps.
  const lamps = [
    ['STALL', state.stalled, PALETTE.red],
    ['FUEL', state.fuel < 0.18, PALETTE.amber],
    ['CRATE', state.phase === 'drop' && !state.crateDropped, PALETTE.green],
  ];
  lamps.forEach(([label, lit, colour], i) => {
    const lx = width / 2 + 340, ly = py + 34 + i * 38;
    ctx.beginPath(); ctx.arc(lx, ly, 9, 0, Math.PI * 2);
    ctx.fillStyle = lit ? colour : 'rgba(255,255,255,0.12)'; ctx.fill();
    text(ctx, label, lx + 18, ly, 12, lit ? colour : PALETTE.muted, 'left', 800);
  });
}

export function drawTitle(ctx, state, width, height, best) {
  ctx.fillStyle = 'rgba(10,16,26,0.42)';
  ctx.fillRect(0, 0, width, height);
  const w = 640, h = 430, x = width / 2 - w / 2, y = height / 2 - h / 2 - 30;
  panel(ctx, x, y, w, h, 20);
  text(ctx, 'SKYLINE COURIER', width / 2, y + 62, 52, '#ffe9b8', 'center', 900);
  text(ctx, 'D A W N   R U N', width / 2, y + 108, 24, PALETTE.amber, 'center', 800);
  const lines = [
    'One mail plane, one island dawn, four jobs before the fuel runs dry:',
    'thread five rings, drop the crate on the village, skim the lake gate,',
    'then land her gently on the home runway.',
  ];
  lines.forEach((line, i) => text(ctx, line, width / 2, y + 152 + i * 26, 17, PALETTE.ink, 'center', 500));
  const controls = [
    ['← →  or  A / D', 'bank and turn'],
    ['↑ ↓', 'climb / descend'],
    ['W / S  or wheel', 'throttle'],
    ['SPACE', 'drop the mail crate'],
    ['mouse drag', 'steer gently'],
    ['P pause · M mute · R restart', ''],
  ];
  controls.forEach(([key, what], i) => {
    text(ctx, key, width / 2 - 40, y + 248 + i * 24, 15, PALETTE.cyan, 'right', 700);
    text(ctx, what, width / 2 - 22, y + 248 + i * 24, 15, PALETTE.muted, 'left', 500);
  });
  const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'Press ENTER or click to fly', width / 2, y + h - 34, 21, '#ffe9b8', 'center', 800);
  ctx.globalAlpha = 1;
  if (best > 0) text(ctx, `Best sortie: ${best}`, width / 2, y + h + 30, 16, PALETTE.muted, 'center', 700);
}

export function drawEnd(ctx, state, width, height, best) {
  ctx.fillStyle = 'rgba(10,16,26,0.5)';
  ctx.fillRect(0, 0, width, height);
  const w = 560, h = 380, x = width / 2 - w / 2, y = height / 2 - h / 2 - 40;
  panel(ctx, x, y, w, h, 20);
  const title = state.outcome === 'landed' ? 'MAIL DELIVERED'
    : state.outcome === 'ditched' ? 'DITCHED AT SEA' : 'SORTIE LOST';
  text(ctx, title, width / 2, y + 56, 42,
    state.outcome === 'landed' ? PALETTE.green : PALETTE.red, 'center', 900);
  const sub = state.outcome === 'landed' ? state.landingQuality
    : state.outcome === 'ditched' ? 'The crate floats. The pilot swims. The dawn keeps the rest.'
      : 'The island keeps another wreck — fly the next dawn smarter.';
  text(ctx, sub, width / 2, y + 98, 16, PALETTE.muted, 'center', 500);
  const rows = [
    ['Rings threaded', `${state.ringsPassed.length} / ${RINGS.length}`],
    ['Fuel remaining', `${Math.round(state.fuel * 100)}%`],
    ['Hull remaining', `${Math.round(state.hull)}%`],
    ['Sortie time', `${Math.floor(state.time / 60)}:${String(Math.floor(state.time % 60)).padStart(2, '0')}`],
    ['Best score', String(Math.max(best, state.score))],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 90, y + 146 + i * 32, 17, PALETTE.muted, 'left', 600);
    text(ctx, v, x + w - 90, y + 146 + i * 32, 17, PALETTE.ink, 'right', 800);
  });
  text(ctx, 'FINAL SCORE', width / 2, y + h - 78, 13, PALETTE.amber, 'center', 800);
  text(ctx, String(state.score), width / 2, y + h - 44, 40, '#ffe9b8', 'center', 900);
  text(ctx, 'Press ENTER or R to fly again', width / 2, y + h + 32, 18, PALETTE.ink, 'center', 700);
}

export function drawPause(ctx, width, height) {
  ctx.fillStyle = 'rgba(10,16,26,0.45)';
  ctx.fillRect(0, 0, width, height);
  text(ctx, 'PAUSED', width / 2, height / 2 - 16, 44, '#ffe9b8', 'center', 900);
  text(ctx, 'P to resume · R to restart', width / 2, height / 2 + 30, 18, PALETTE.ink, 'center', 600);
}
