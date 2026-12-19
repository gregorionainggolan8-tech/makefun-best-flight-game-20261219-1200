// The mail plane, drawn as a detailed chase-view sprite: tapered fuselage, high wing
// with struts and ailerons, tail feathers, spinning prop blur, lit cabin windows and
// wingtip vortices when she banks hard. Banking and pitch move her in frame.
import { PALETTE } from './config.js';

export function drawAircraft(ctx, state, width, height, input) {
  const cx = width / 2 + state.roll * 46;
  const cy = height * 0.56 - state.pitch * 120 + Math.sin(state.time * 7) * 1.6;
  const s = Math.min(width, height) / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-state.roll * 0.88);
  ctx.scale(s, s);

  // Wingtip vortices in a hard bank.
  if (Math.abs(state.roll) > 0.55) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 238, 6);
      ctx.quadraticCurveTo(side * 285, 34, side * 320, 88);
      ctx.stroke();
    }
  }

  // Tailplane and fin, behind the fuselage.
  ctx.fillStyle = PALETTE.planeWing;
  ctx.beginPath();
  ctx.moveTo(-78, 34); ctx.lineTo(78, 34); ctx.lineTo(58, 52); ctx.lineTo(-58, 52);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath();
  ctx.moveTo(-7, 40); ctx.lineTo(7, 40); ctx.lineTo(5, -34); ctx.lineTo(-16, -30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(0, -28, 4, 0, Math.PI * 2); ctx.fill();

  // Main wing with aileron deflection from roll input.
  const ail = (input?.roll ?? 0) * 12;
  const wing = (side) => {
    ctx.fillStyle = PALETTE.planeWing;
    ctx.beginPath();
    ctx.moveTo(side * 26, -6);
    ctx.lineTo(side * 244, 14);
    ctx.lineTo(side * 250, 30);
    ctx.lineTo(side * 30, 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.beginPath();
    ctx.moveTo(side * 196, 10 + (side > 0 ? ail : -ail) * 0.4);
    ctx.lineTo(side * 244, 14);
    ctx.lineTo(side * 250, 30);
    ctx.lineTo(side * 200, 24 + (side > 0 ? ail : -ail) * 0.4);
    ctx.closePath(); ctx.fill();
    // Nav light: red left, green right.
    ctx.beginPath(); ctx.arc(side * 247, 22, 5, 0, Math.PI * 2);
    ctx.fillStyle = side < 0 ? '#ff5040' : '#4dff88'; ctx.fill();
    // Lift strut.
    ctx.strokeStyle = 'rgba(90,80,64,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(side * 30, 62); ctx.lineTo(side * 128, 18); ctx.stroke();
  };
  wing(-1); wing(1);

  // Fuselage: rounded body tapering to the tail, dawn light on the spine.
  const body = ctx.createLinearGradient(-44, 0, 44, 0);
  body.addColorStop(0, '#b9ae97');
  body.addColorStop(0.38, PALETTE.planeBody);
  body.addColorStop(0.62, '#f4eedd');
  body.addColorStop(1, '#a89a80');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.bezierCurveTo(40, -88, 48, -30, 42, 28);
  ctx.bezierCurveTo(38, 66, 22, 88, 0, 92);
  ctx.bezierCurveTo(-22, 88, -38, 66, -42, 28);
  ctx.bezierCurveTo(-48, -30, -40, -88, 0, -96);
  ctx.closePath(); ctx.fill();

  // Cheatline stripe and registration-style tail band (original marks).
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.fillRect(-43, 30, 86, 11);
  ctx.fillStyle = '#2b4a7a';
  ctx.fillRect(-43, 44, 86, 5);

  // Cabin: glass canopy with lit instrument glow inside.
  const glass = ctx.createLinearGradient(0, -84, 0, -18);
  glass.addColorStop(0, '#bfe6f5');
  glass.addColorStop(0.55, '#5d93ad');
  glass.addColorStop(1, '#2e4a5e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.bezierCurveTo(27, -82, 33, -44, 29, -16);
  ctx.lineTo(-29, -16);
  ctx.bezierCurveTo(-33, -44, -27, -82, 0, -88);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,110,0.85)';
  for (const wx of [-16, 0, 16]) {
    ctx.beginPath(); ctx.arc(wx, -30, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-18, -78); ctx.quadraticCurveTo(-24, -48, -20, -24); ctx.stroke();

  // Side windows, warm lit.
  ctx.fillStyle = '#ffd98a';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(side * 40, -2 + i * 13, 4.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Propeller blur disc and spinner at the nose (top of frame in chase view).
  const propSpin = state.engineOut ? 0.25 : 0.55 + state.throttle * 0.45;
  ctx.fillStyle = `rgba(40,42,48,${0.16 * propSpin})`;
  ctx.beginPath(); ctx.ellipse(0, -100, 74, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(30,30,36,${0.5 * propSpin})`;
  ctx.lineWidth = 5;
  const blade = state.time * (state.engineOut ? 4 : 46);
  for (const off of [0, Math.PI]) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(blade + off) * 70, -100 + Math.sin(blade + off) * 11);
    ctx.lineTo(-Math.cos(blade + off) * 70, -100 - Math.sin(blade + off) * 11);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.planeTrim;
  ctx.beginPath(); ctx.ellipse(0, -98, 13, 10, 0, 0, Math.PI * 2); ctx.fill();

  // Fixed gear legs and wheel spats.
  ctx.strokeStyle = '#5a5040'; ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 26, 58); ctx.lineTo(side * 44, 96); ctx.stroke();
    ctx.fillStyle = '#33383f';
    ctx.beginPath(); ctx.ellipse(side * 46, 102, 10, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.beginPath(); ctx.ellipse(side * 46, 96, 10, 8, 0, Math.PI, 0); ctx.fill();
  }
  ctx.restore();
}
