// Scene rendering: terrain slice, route, landmarks, living things, the
// courier and the Brasshopper cart, then light. Everything is drawn with
// canvas shapes — the game ships no image files at all.
import { WORLD, PALETTE, LANDMARKS } from './config.js';
import { BUILDINGS } from './world.js';
import { questMarker } from './quests.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function shadow(ctx, x, y, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(24,38,28,${alpha})`;
  ctx.beginPath(); ctx.ellipse(x + rx * 0.35, y + ry * 0.4, rx, ry, 0, 0, TAU); ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function labelPill(ctx, x, y, text, scale = 1) {
  ctx.font = `600 ${Math.round(15 * scale)}px Georgia, serif`;
  const w = ctx.measureText(text).width + 22 * scale;
  ctx.fillStyle = 'rgba(32,48,42,0.78)';
  roundRect(ctx, x - w / 2, y - 13 * scale, w, 26 * scale, 13 * scale); ctx.fill();
  ctx.strokeStyle = 'rgba(244,232,200,0.65)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = PALETTE.parchment; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

// A hooded courier with cloak, scarf, satchel and a swinging lantern.
// `phase` drives the walk cycle; villagers reuse the same figure.
export function drawFigure(ctx, x, y, angle, phase, cloak, moving, opts = {}) {
  const s = opts.scale ?? 1;
  const bob = moving ? Math.abs(Math.sin(phase)) * 3 : Math.sin(phase * 0.4) * 0.8;
  shadow(ctx, x, y + 16 * s, 17 * s, 7 * s, 0.3);
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(s, s);
  const flip = Math.cos(angle) < -0.15 ? -1 : 1;
  ctx.scale(flip, 1);
  const stride = moving ? Math.sin(phase) * 9 : 0;
  ctx.strokeStyle = '#3a3430'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-3 + stride, 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 8); ctx.lineTo(4 - stride, 22); ctx.stroke();
  ctx.fillStyle = '#4a3826';
  ctx.fillRect(-7 + stride, 20, 9, 5); ctx.fillRect(1 - stride, 20, 9, 5);
  // Cloak body, tapering like a bell, with a lighter front panel.
  const grad = ctx.createLinearGradient(0, -26, 0, 16);
  grad.addColorStop(0, cloak); grad.addColorStop(1, shade(cloak, -34));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.bezierCurveTo(15, -24, 17, 2, 14, 15);
  ctx.quadraticCurveTo(0, 20, -14, 15);
  ctx.bezierCurveTo(-17, 2, -15, -24, 0, -28);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,232,200,0.85)';
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(6, 12); ctx.lineTo(-6, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.brass; ctx.fillRect(-7, 2, 14, 4); // belt
  // Satchel and swinging lantern arm.
  ctx.fillStyle = '#8a5f36'; roundRect(ctx, -17, -4, 11, 13, 3); ctx.fill();
  ctx.strokeStyle = cloak; ctx.lineWidth = 6;
  const swing = moving ? Math.sin(phase) * 5 : 0;
  ctx.beginPath(); ctx.moveTo(11, -14); ctx.lineTo(19, 2 + swing * 0.4); ctx.stroke();
  if (opts.lantern) {
    const lx = 21, ly = 8 + swing * 0.5;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    glow.addColorStop(0, 'rgba(255,190,90,0.75)'); glow.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(lx, ly, 46, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a3430'; ctx.fillRect(lx - 5, ly - 8, 10, 3);
    ctx.fillStyle = '#ffcf7a'; roundRect(ctx, lx - 5, ly - 5, 10, 12, 3); ctx.fill();
    ctx.strokeStyle = '#3a3430'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  // Head, hood and scarf.
  ctx.fillStyle = '#e8b98d'; ctx.beginPath(); ctx.arc(1, -30, 9.5, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(cloak, -18);
  ctx.beginPath(); ctx.arc(0, -32, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-12, -32); ctx.quadraticCurveTo(-16, -16, -9, -14);
  ctx.lineTo(-4, -26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d9534f';
  ctx.beginPath(); ctx.ellipse(0, -21, 10, 4.5, 0, 0, TAU); ctx.fill();
  const scarfWave = Math.sin(phase * 0.9) * 3;
  ctx.beginPath(); ctx.moveTo(-8, -21);
  ctx.quadraticCurveTo(-22, -18 + scarfWave, -26, -8 + scarfWave);
  ctx.quadraticCurveTo(-16, -8, -7, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c2622';
  ctx.beginPath(); ctx.arc(5, -30, 1.7, 0, TAU); ctx.fill();
  ctx.restore();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp(((n >> 8) & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

// The Brasshopper: a brass-boilered steam cart with a canvas canopy.
export function drawCart(ctx, cart, time, occupied) {
  const { x, y, angle } = cart;
  shadow(ctx, x, y + 22, 52, 16, 0.32);
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  // Wheels with spokes, turning with travel.
  for (const [wx, wy] of [[-30, -24], [30, -24], [-30, 24], [30, 24]]) {
    ctx.fillStyle = '#33302c'; ctx.beginPath(); ctx.arc(wx, wy, 13, 0, TAU); ctx.fill();
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const a = cart.wheel + (i * TAU) / 3;
      ctx.beginPath(); ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(a) * 11, wy + Math.sin(a) * 11); ctx.stroke();
    }
    ctx.fillStyle = PALETTE.brass; ctx.beginPath(); ctx.arc(wx, wy, 3.4, 0, TAU); ctx.fill();
  }
  // Wooden bed and rails.
  ctx.fillStyle = '#8a5f36'; roundRect(ctx, -48, -26, 96, 52, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.55)'; ctx.lineWidth = 2;
  for (let i = -36; i <= 36; i += 18) { ctx.beginPath(); ctx.moveTo(i, -24); ctx.lineTo(i, 24); ctx.stroke(); }
  // Brass boiler up front with a chimney.
  const boiler = ctx.createLinearGradient(18, -18, 18, 18);
  boiler.addColorStop(0, '#e3b45e'); boiler.addColorStop(0.5, PALETTE.brass); boiler.addColorStop(1, '#8a6425');
  ctx.fillStyle = boiler; roundRect(ctx, 16, -17, 34, 34, 12); ctx.fill();
  ctx.fillStyle = '#5a4632'; ctx.beginPath(); ctx.arc(50, 0, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a3430'; ctx.fillRect(38, -6, 7, -16);
  ctx.fillStyle = '#ffcf7a'; ctx.beginPath(); ctx.arc(54, -14, 4.5, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(54, 14, 4.5, 0, TAU); ctx.fill();
  // Canopy over the bench; the courier sits beneath it when driving.
  ctx.fillStyle = '#3f7a6a';
  ctx.beginPath(); ctx.ellipse(-22, 0, 30, 27, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.ellipse(-28, -8, 20, 13, -0.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#2c554a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(-22, 0, 30, 27, 0, 0, TAU); ctx.stroke();
  if (occupied) {
    ctx.fillStyle = '#e8b98d'; ctx.beginPath(); ctx.arc(-14, 0, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2e6e5e'; ctx.beginPath(); ctx.arc(-15, -2, 11, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
    ctx.fillStyle = '#d9534f'; ctx.beginPath(); ctx.ellipse(-13, 8, 9, 4, 0, 0, TAU); ctx.fill();
  }
  // Crates and a spare lantern in the back.
  ctx.fillStyle = '#a87a48'; ctx.fillRect(-46, -20, 15, 15); ctx.fillRect(-46, 6, 15, 15);
  ctx.strokeStyle = 'rgba(60,40,20,0.6)'; ctx.strokeRect(-46, -20, 15, 15); ctx.strokeRect(-46, 6, 15, 15);
  ctx.restore();
  if (!occupied) labelPill(ctx, x, y - 58, 'Brasshopper cart — press F', 0.92);
}

function drawTree(ctx, t, time) {
  shadow(ctx, t.x, t.y + 6, 26 * t.s, 9 * t.s, 0.2);
  ctx.fillStyle = '#6a4a30';
  ctx.fillRect(t.x - 4 * t.s, t.y - 14 * t.s, 8 * t.s, 18 * t.s);
  const sway = Math.sin(time * 0.8 + t.x * 0.01) * 1.6;
  if (t.pine) {
    const greens = t.snowy ? ['#3d6a58', '#4d7f6a', '#e8eef0'] : ['#2f5d3e', '#3c7350', '#4d8a5f'];
    for (let i = 0; i < 3; i++) {
      const w = (34 - i * 8) * t.s, top = t.y - (30 + i * 22) * t.s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(t.x - w + sway * i * 0.4, top + 30 * t.s);
      ctx.lineTo(t.x + sway * i * 0.4, top - 16 * t.s);
      ctx.lineTo(t.x + w + sway * i * 0.4, top + 30 * t.s);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const greens = ['#4d8a4a', '#5da354', '#74b866'];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + t.hue * 3;
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath();
      ctx.arc(t.x + Math.cos(a) * 17 * t.s + sway, t.y - 34 * t.s + Math.sin(a) * 11 * t.s, 21 * t.s, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#86c474';
    ctx.beginPath(); ctx.arc(t.x - 6 * t.s + sway, t.y - 44 * t.s, 15 * t.s, 0, TAU); ctx.fill();
    if (t.hue > 0.72) { // a few fruit trees in the meadow
      ctx.fillStyle = '#e07840';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(t.x + Math.cos(i * 2.4) * 20 * t.s, t.y - 32 * t.s + Math.sin(i * 2.4) * 13 * t.s, 3.2 * t.s, 0, TAU);
        ctx.fill();
      }
    }
  }
}

function drawBuilding(ctx, b, time) {
  shadow(ctx, b.x, b.y + b.h / 2, b.w * 0.55, 14, 0.25);
  ctx.fillStyle = '#f0e2c4';
  ctx.fillRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
  ctx.strokeStyle = 'rgba(90,70,45,0.5)'; ctx.lineWidth = 2;
  ctx.strokeRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h);
  // Roof: two slabs meeting at a ridge, with a chimney.
  ctx.fillStyle = b.roof;
  ctx.beginPath();
  ctx.moveTo(b.x - b.w / 2 - 12, b.y - b.h / 2 + 6);
  ctx.lineTo(b.x, b.y - b.h / 2 - 34);
  ctx.lineTo(b.x + b.w / 2 + 12, b.y - b.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(b.roof.startsWith('#') ? b.roof : '#888888', -26);
  ctx.beginPath();
  ctx.moveTo(b.x, b.y - b.h / 2 - 34);
  ctx.lineTo(b.x + b.w / 2 + 12, b.y - b.h / 2 + 6);
  ctx.lineTo(b.x, b.y - b.h / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a7a6a'; ctx.fillRect(b.x + b.w * 0.24, b.y - b.h / 2 - 30, 13, 24);
  // Door and warm windows.
  ctx.fillStyle = '#6a4a30'; roundRect(ctx, b.x - 11, b.y + b.h / 2 - 34, 22, 34, 8); ctx.fill();
  ctx.fillStyle = '#ffcf7a';
  for (const dx of [-b.w * 0.32, b.w * 0.32]) {
    ctx.fillRect(b.x + dx - 9, b.y - 4, 18, 16);
    ctx.strokeStyle = '#6a4a30'; ctx.lineWidth = 2; ctx.strokeRect(b.x + dx - 9, b.y - 4, 18, 16);
    ctx.beginPath(); ctx.moveTo(b.x + dx, b.y - 4); ctx.lineTo(b.x + dx, b.y + 12); ctx.stroke();
  }
  labelPill(ctx, b.x, b.y - b.h / 2 - 52, b.label, 0.85);
}

function drawLandmark(ctx, l, state) {
  const { x, y } = l, t = state.time;
  shadow(ctx, x, y + 34, 52, 15, 0.25);
  if (l.id === 'windmill') {
    ctx.fillStyle = '#e8dcc0';
    ctx.beginPath(); ctx.moveTo(x - 34, y + 44); ctx.lineTo(x - 20, y - 74); ctx.lineTo(x + 20, y - 74); ctx.lineTo(x + 34, y + 44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a5a3a';
    ctx.beginPath(); ctx.moveTo(x - 28, y - 74); ctx.lineTo(x, y - 108); ctx.lineTo(x + 28, y - 74); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(x, y - 66); ctx.rotate(t * 0.35);
    ctx.fillStyle = 'rgba(244,232,200,0.92)';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(TAU / 4);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, -14); ctx.lineTo(78, -20); ctx.lineTo(78, 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 2.4; ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.brass; ctx.beginPath(); ctx.arc(x, y - 66, 8, 0, TAU); ctx.fill();
  } else if (l.id === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f2ead8' : '#c14a3e';
      const w = 30 - i * 3.4, yy = y + 46 - i * 30;
      ctx.beginPath(); ctx.moveTo(x - w, yy); ctx.lineTo(x - w + 3, yy - 30); ctx.lineTo(x + w - 3, yy - 30); ctx.lineTo(x + w, yy); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#33302c'; ctx.fillRect(x - 17, y - 122, 34, 20);
    const lit = state.flags.lighthouseLit;
    ctx.fillStyle = lit ? '#ffe29a' : '#9aa4a8';
    ctx.beginPath(); ctx.arc(x, y - 112, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c14a3e';
    ctx.beginPath(); ctx.moveTo(x - 22, y - 122); ctx.lineTo(x, y - 148); ctx.lineTo(x + 22, y - 122); ctx.closePath(); ctx.fill();
    if (lit) {
      const a = t * 0.5;
      const beam = ctx.createLinearGradient(x, y - 112, x + Math.cos(a) * 520, y - 112 + Math.sin(a) * 190);
      beam.addColorStop(0, 'rgba(255,226,154,0.5)'); beam.addColorStop(1, 'rgba(255,226,154,0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(x, y - 112);
      ctx.lineTo(x + Math.cos(a - 0.09) * 520, y - 112 + Math.sin(a - 0.09) * 200);
      ctx.lineTo(x + Math.cos(a + 0.09) * 520, y - 112 + Math.sin(a + 0.09) * 200);
      ctx.closePath(); ctx.fill();
    }
  } else if (l.id === 'observatory') {
    ctx.fillStyle = '#d8cdb2'; ctx.fillRect(x - 52, y - 18, 104, 62);
    ctx.fillStyle = '#b09a72'; ctx.fillRect(x - 52, y - 18, 104, 10);
    const dome = ctx.createLinearGradient(x - 48, y - 90, x + 48, y - 20);
    dome.addColorStop(0, '#e3b45e'); dome.addColorStop(1, '#8a6425');
    ctx.fillStyle = dome;
    ctx.beginPath(); ctx.arc(x, y - 18, 50, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,64,25,0.6)'; ctx.lineWidth = 2.4;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(x, y - 18, 50, Math.PI + i * 0.5, Math.PI + i * 0.5 + 0.02); ctx.stroke(); }
    ctx.save(); ctx.translate(x + 6, y - 62); ctx.rotate(state.flags.lensAligned ? -0.7 : -0.35 + Math.sin(t * 0.4) * 0.06);
    ctx.fillStyle = '#5a4632'; roundRect(ctx, 0, -9, 86, 18, 8); ctx.fill();
    ctx.fillStyle = PALETTE.brass; ctx.fillRect(58, -11, 12, 22);
    ctx.fillStyle = '#bfe3f2'; ctx.beginPath(); ctx.arc(86, 0, 8, 0, TAU); ctx.fill();
    ctx.restore();
    if (state.flags.lensAligned) {
      ctx.strokeStyle = 'rgba(255,210,110,0.75)'; ctx.lineWidth = 3; ctx.setLineDash([4, 14]);
      ctx.beginPath(); ctx.moveTo(x + 70, y - 110); ctx.lineTo(1800, 300); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.fillStyle = '#6a4a30'; roundRect(ctx, x - 12, y + 10, 24, 34, 9); ctx.fill();
  } else if (l.id === 'ruins') {
    for (const [dx, h, tilt] of [[-78, 92, 0], [-34, 128, 0.02], [16, 74, -0.05], [62, 112, 0], [102, 58, 0.09]]) {
      ctx.save(); ctx.translate(x + dx, y + 44); ctx.rotate(tilt);
      ctx.fillStyle = '#d9c49a'; ctx.fillRect(-13, -h, 26, h);
      ctx.fillStyle = '#c4a878'; ctx.fillRect(-17, -h - 10, 34, 12); ctx.fillRect(-17, -8, 34, 10);
      ctx.strokeStyle = 'rgba(140,110,70,0.55)'; ctx.lineWidth = 2;
      for (let yy = -h + 16; yy < -12; yy += 18) { ctx.beginPath(); ctx.moveTo(-13, yy); ctx.lineTo(13, yy); ctx.stroke(); }
      ctx.restore();
    }
    ctx.fillStyle = '#cbb086';
    ctx.beginPath(); ctx.ellipse(x - 10, y + 52, 120, 20, 0, 0, TAU); ctx.fill();
  } else if (l.id === 'summit') {
    ctx.fillStyle = '#7e7a8c';
    ctx.beginPath(); ctx.moveTo(x - 110, y + 58); ctx.lineTo(x, y - 66); ctx.lineTo(x + 110, y + 58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2f5f6';
    ctx.beginPath(); ctx.moveTo(x - 42, y - 26); ctx.lineTo(x, y - 66); ctx.lineTo(x + 42, y - 26);
    ctx.lineTo(x + 16, y - 14); ctx.lineTo(x, y - 28); ctx.lineTo(x - 18, y - 14); ctx.closePath(); ctx.fill();
    // Beacon pyre on a stone ring.
    ctx.fillStyle = '#8d8a94';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 34, y + 34 + Math.sin(a) * 13, 9, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (const a of [-0.6, -0.2, 0.25, 0.65]) {
      ctx.beginPath(); ctx.moveTo(x - Math.sin(a) * 26, y + 40); ctx.lineTo(x + Math.sin(a) * 12, y - 2); ctx.stroke();
    }
    if (state.flags.summitLit) drawFlame(ctx, x, y + 6, 1.7, t);
    else {
      ctx.fillStyle = `rgba(255,170,80,${0.35 + Math.sin(t * 3) * 0.15})`;
      ctx.beginPath(); ctx.arc(x, y + 22, 7, 0, TAU); ctx.fill();
    }
    // Prayer flags strung to poles.
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = 'rgba(70,55,40,0.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y - 4);
      ctx.quadraticCurveTo(x + dir * 70, y + 26, x + dir * 138, y + 34); ctx.stroke();
      const cols = ['#d9534f', '#f2d06b', '#4a90c4', '#5da354', '#f4f0e0'];
      for (let i = 1; i < 7; i++) {
        const fx = x + dir * i * 20, fy = y + 4 + i * 4.4 + Math.sin(t * 2 + i) * 2;
        ctx.fillStyle = cols[i % 5];
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + dir * 13, fy + 3); ctx.lineTo(fx + dir * 4, fy + 15); ctx.closePath(); ctx.fill();
      }
    }
  } else if (l.id === 'bridge') {
    for (const dx of [-210, -70, 70, 210]) for (const dy of [-64, 64]) {
      ctx.fillStyle = '#4a4238'; ctx.fillRect(x + dx - 3, y + dy - 34, 6, 36);
      const glow = ctx.createRadialGradient(x + dx, y + dy - 40, 2, x + dx, y + dy - 40, 34);
      glow.addColorStop(0, 'rgba(255,200,100,0.8)'); glow.addColorStop(1, 'rgba(255,160,60,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + dx, y + dy - 40, 34, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffcf7a'; roundRect(ctx, x + dx - 6, y + dy - 48, 12, 15, 4); ctx.fill();
    }
  } else if (l.id === 'forest') {
    ctx.fillStyle = '#6a4a30'; ctx.fillRect(x - 4, y - 8, 8, 52);
    ctx.fillStyle = '#8a5f36'; roundRect(ctx, x - 58, y - 44, 116, 36, 7); ctx.fill();
    ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = PALETTE.parchment; ctx.font = '700 17px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PINEWATCH', x, y - 26);
  } else if (l.id === 'village') {
    // The village well and lantern ring at the plaza heart.
    ctx.fillStyle = '#9a958c'; ctx.beginPath(); ctx.ellipse(x, y + 8, 34, 17, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = PALETTE.water; ctx.beginPath(); ctx.ellipse(x, y + 6, 25, 12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6a4a30'; ctx.fillRect(x - 30, y - 44, 6, 48); ctx.fillRect(x + 24, y - 44, 6, 48);
    ctx.fillStyle = '#a8503c';
    ctx.beginPath(); ctx.moveTo(x - 42, y - 42); ctx.lineTo(x, y - 66); ctx.lineTo(x + 42, y - 42); ctx.closePath(); ctx.fill();
  }
  if (l.id !== 'village') labelPill(ctx, x, y - (l.id === 'lighthouse' ? 168 : l.id === 'windmill' ? 128 : 96), `${l.icon} ${l.name}`);
}

export function drawFlame(ctx, x, y, s, t) {
  const flicker = Math.sin(t * 11) * 0.12 + Math.sin(t * 23) * 0.06;
  const glow = ctx.createRadialGradient(x, y - 16 * s, 4, x, y - 16 * s, 120 * s);
  glow.addColorStop(0, 'rgba(255,190,90,0.65)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 16 * s, 120 * s, 0, TAU); ctx.fill();
  for (const [w, h, color] of [[26, 62, '#e85d2a'], [18, 48, '#ff9a3c'], [10, 32, '#ffd76b']]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w * s * 0.5, y);
    ctx.quadraticCurveTo(x - w * s * 0.55, y - h * s * 0.55, x + flicker * 22 * s, y - h * s);
    ctx.quadraticCurveTo(x + w * s * 0.55, y - h * s * 0.55, x + w * s * 0.5, y);
    ctx.quadraticCurveTo(x, y + 6 * s, x - w * s * 0.5, y);
    ctx.fill();
  }
}

function drawAnimal(ctx, a) {
  if (a.kind === 'bird') {
    shadow(ctx, a.x, a.y + 66, 13, 5, 0.16);
    const flap = Math.sin(a.phase) * 9;
    ctx.strokeStyle = '#33414e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x - 17, a.y - flap); ctx.quadraticCurveTo(a.x - 6, a.y + 3, a.x, a.y);
    ctx.quadraticCurveTo(a.x + 6, a.y + 3, a.x + 17, a.y - flap);
    ctx.stroke();
    ctx.fillStyle = '#46586a'; ctx.beginPath(); ctx.ellipse(a.x, a.y, 8, 4.4, 0, 0, TAU); ctx.fill();
    return;
  }
  shadow(ctx, a.x, a.y + 10, a.kind === 'deer' ? 24 : 11, 6, 0.24);
  ctx.save(); ctx.translate(a.x, a.y);
  ctx.scale(Math.cos(a.angle) < 0 ? -1 : 1, 1);
  const hop = a.moving ? Math.abs(Math.sin(a.phase)) * (a.kind === 'rabbit' ? 7 : 3) : 0;
  ctx.translate(0, -hop);
  if (a.kind === 'deer') {
    ctx.strokeStyle = '#8a6544'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    const stride = a.moving ? Math.sin(a.phase) * 8 : 0;
    for (const [lx, off] of [[-15, stride], [-9, -stride], [13, -stride], [18, stride]]) {
      ctx.beginPath(); ctx.moveTo(lx, 2); ctx.lineTo(lx + off, 17); ctx.stroke();
    }
    ctx.fillStyle = '#a67a50';
    ctx.beginPath(); ctx.ellipse(0, -6, 25, 13, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(244,232,200,0.8)';
    for (const [sx, sy] of [[-10, -10], [2, -4], [10, -12]]) { ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#a67a50'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(19, -12); ctx.lineTo(30, -26); ctx.stroke();
    ctx.fillStyle = '#b58558'; ctx.beginPath(); ctx.ellipse(34, -28, 9, 6, 0.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7a5a38'; ctx.lineWidth = 2.6;
    for (const dir of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(30, -33);
      ctx.lineTo(26 + dir * 3, -48); ctx.moveTo(28, -41); ctx.lineTo(20 + dir * 4, -47); ctx.stroke();
    }
    ctx.fillStyle = '#2c2622'; ctx.beginPath(); ctx.arc(38, -29, 1.8, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f4e8c8'; ctx.beginPath(); ctx.ellipse(-25, -10, 5, 7, 0.5, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = '#c9c2b8';
    ctx.beginPath(); ctx.ellipse(0, -4, 12, 8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -9, 6.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#c9c2b8'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(9, -14); ctx.lineTo(6, -27); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(13, -14); ctx.lineTo(14, -28); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-12, -6, 4.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2c2622'; ctx.beginPath(); ctx.arc(13, -10, 1.5, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// The dotted route to the current task: the single most important read in
// the game, so it is bright, animated and labelled with its distance.
function drawRoute(ctx, state) {
  const marker = questMarker(state);
  if (!marker) return;
  const p = state.player.inCart ? state.cart : state.player;
  const d = Math.hypot(marker.x - p.x, marker.y - p.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,214,110,0.95)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.setLineDash([2, 22]); ctx.lineDashOffset = -state.time * 46;
  ctx.beginPath(); ctx.moveTo(p.x, p.y - 8);
  const mx = (p.x + marker.x) / 2, my = (p.y + marker.y) / 2 - Math.min(90, d * 0.1);
  ctx.quadraticCurveTo(mx, my, marker.x, marker.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,70,20,0.55)'; ctx.lineWidth = 8;
  ctx.setLineDash([2, 22]); ctx.lineDashOffset = -state.time * 46 + 11;
  ctx.beginPath(); ctx.moveTo(p.x, p.y - 8); ctx.quadraticCurveTo(mx, my, marker.x, marker.y); ctx.stroke();
  ctx.setLineDash([]);
  const pulse = 1 + Math.sin(state.time * 4) * 0.14;
  ctx.translate(marker.x, marker.y - 34 - Math.sin(state.time * 2.6) * 6);
  ctx.scale(pulse, pulse); ctx.rotate(Math.PI / 4);
  ctx.fillStyle = PALETTE.ember; ctx.fillRect(-13, -13, 26, 26);
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3.4; ctx.strokeRect(-13, -13, 26, 26);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#fff8e6'; ctx.font = '700 19px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 1);
  ctx.restore();
  labelPill(ctx, marker.x, marker.y - 76, `${marker.label} · ${Math.round(d / 10)}m`);
}

export function drawScene(ctx, state, view) {
  const { cam } = state;
  const vw = view.w / cam.zoom, vh = view.h / cam.zoom;
  const left = cam.x - vw / 2, top = cam.y - vh / 2;
  ctx.fillStyle = '#4d7a4a'; ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-left, -top);
  ctx.drawImage(state.terrain, 0, 0);
  // Cloud shadows drifting over the valley.
  ctx.fillStyle = 'rgba(30,50,60,0.10)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 640 + state.time * 13) % (WORLD.width + 700)) - 350;
    const cy = 260 + i * 330 + Math.sin(state.time * 0.1 + i) * 40;
    ctx.beginPath(); ctx.ellipse(cx, cy, 240, 84, 0.3, 0, TAU); ctx.fill();
  }
  drawRoute(ctx, state);
  // Ember shards and healing herbs, glowing so they read at a glance.
  for (const s of state.shardSpots) {
    if (s.taken) continue;
    const bob = Math.sin(state.time * 2.4 + s.x) * 4;
    const glow = ctx.createRadialGradient(s.x, s.y - 14 + bob, 2, s.x, s.y - 14 + bob, 52);
    glow.addColorStop(0, 'rgba(255,170,70,0.75)'); glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(s.x, s.y - 14 + bob, 52, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(s.x, s.y - 16 + bob); ctx.rotate(Math.sin(state.time * 1.8 + s.y) * 0.24);
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(11, 4); ctx.lineTo(0, 16); ctx.lineTo(-11, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd76b';
    ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(11, 4); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const h of state.herbs) {
    if (h.taken) continue;
    ctx.strokeStyle = '#3f9e5f'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(h.x, h.y);
      ctx.quadraticCurveTo(h.x + i * 6, h.y - 14, h.x + i * 9, h.y - 24 - Math.abs(i) * -3); ctx.stroke();
    }
    ctx.fillStyle = '#b49ae0';
    ctx.beginPath(); ctx.arc(h.x, h.y - 26, 5.5, 0, TAU); ctx.fill();
  }
  // Y-sorted draw list: trees, rocks, buildings, landmarks, people, animals.
  const inView = (x, y, pad = 190) => x > left - pad && x < left + vw + pad && y > top - pad && y < top + vh + pad;
  const drawables = [];
  for (const t of state.scatter.trees) if (inView(t.x, t.y)) drawables.push([t.y, () => drawTree(ctx, t, state.time)]);
  for (const r of state.scatter.rocks) if (inView(r.x, r.y)) drawables.push([r.y, () => {
    shadow(ctx, r.x, r.y + 6, 22 * r.s, 8 * r.s, 0.22);
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot); ctx.scale(r.s, r.s);
    ctx.fillStyle = '#93909c';
    ctx.beginPath(); ctx.moveTo(-20, 8); ctx.lineTo(-12, -12); ctx.lineTo(6, -18); ctx.lineTo(20, -4); ctx.lineTo(16, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b3b0bc';
    ctx.beginPath(); ctx.moveTo(-12, -12); ctx.lineTo(6, -18); ctx.lineTo(10, -2); ctx.lineTo(-4, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }]);
  for (const c of state.scatter.cacti) if (inView(c.x, c.y)) drawables.push([c.y, () => {
    shadow(ctx, c.x, c.y + 6, 15 * c.s, 6 * c.s, 0.2);
    ctx.strokeStyle = '#4a8a52'; ctx.lineWidth = 11 * c.s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x, c.y - 44 * c.s); ctx.stroke();
    ctx.lineWidth = 8 * c.s;
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 26 * c.s); ctx.lineTo(c.x - 17 * c.s, c.y - 26 * c.s); ctx.lineTo(c.x - 17 * c.s, c.y - 40 * c.s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x, c.y - 18 * c.s); ctx.lineTo(c.x + 16 * c.s, c.y - 18 * c.s); ctx.lineTo(c.x + 16 * c.s, c.y - 32 * c.s); ctx.stroke();
    ctx.fillStyle = '#e88bb0'; ctx.beginPath(); ctx.arc(c.x, c.y - 48 * c.s, 5 * c.s, 0, TAU); ctx.fill();
  }]);
  for (const r of state.scatter.reeds) if (inView(r.x, r.y, 80)) drawables.push([r.y, () => {
    ctx.strokeStyle = '#5d8a52'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(r.x + i * 5, r.y);
      ctx.quadraticCurveTo(r.x + i * 8, r.y - 18, r.x + i * 11, r.y - 30); ctx.stroke();
    }
  }]);
  for (const b of BUILDINGS) if (inView(b.x, b.y, 260)) drawables.push([b.y + b.h / 2, () => drawBuilding(ctx, b, state.time)]);
  for (const l of LANDMARKS) if (inView(l.x, l.y, 340)) drawables.push([l.y + 44, () => drawLandmark(ctx, l, state)]);
  for (const v of state.villagers) if (inView(v.x, v.y)) drawables.push([v.y, () => {
    drawFigure(ctx, v.x, v.y, v.angle ?? 0.4, v.phase ?? state.time, v.cloak, v.moving, { scale: v.elder ? 1.06 : 0.98 });
    labelPill(ctx, v.x, v.y - 62, v.name, 0.82);
  }]);
  for (const a of state.animals) if (a.kind !== 'bird' && inView(a.x, a.y)) drawables.push([a.y, () => drawAnimal(ctx, a)]);
  drawables.push([state.cart.y + 24, () => drawCart(ctx, state.cart, state.time, state.player.inCart)]);
  if (!state.player.inCart)
    drawables.push([state.player.y, () => drawFigure(ctx, state.player.x, state.player.y,
      state.player.angle, state.player.phase, '#2e6e5e', state.player.speed > 12, { lantern: true, scale: 1.12 })]);
  drawables.sort((a, b) => a[0] - b[0]);
  for (const [, fn] of drawables) fn();
  // Particles: cart steam, beacon sparks, pickup bursts, splashes.
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1) * (p.alpha ?? 0.8);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.grow ? 1 + (1 - p.life / p.maxLife) * 2.2 : 1), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const a of state.animals) if (a.kind === 'bird' && inView(a.x, a.y, 120)) drawAnimal(ctx, a);
  ctx.restore();
  drawLight(ctx, state, view);
}

// Day cycle: dawn gold, noon clarity, dusk amber, lantern-lit night.
function drawLight(ctx, state, view) {
  const phase = state.dayPhase; // 0 dawn, 0.5 noon, 0.78 dusk, 1 midnight
  const darkness = phase < 0.62 ? 0.04 : phase < 0.8 ? (phase - 0.62) * 1.9 : 0.36 + (phase - 0.8) * 0.9;
  if (darkness > 0.03) {
    ctx.fillStyle = `rgba(24,30,66,${clamp(darkness, 0, 0.52)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (phase > 0.6 && phase < 0.86) { // dusk wash
    const grad = ctx.createLinearGradient(0, 0, 0, view.h);
    grad.addColorStop(0, 'rgba(255,140,70,0.16)'); grad.addColorStop(1, 'rgba(120,60,110,0.10)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, view.w, view.h);
  }
  const vig = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  vig.addColorStop(0, 'rgba(10,20,16,0)'); vig.addColorStop(1, 'rgba(10,20,16,0.34)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, view.w, view.h);
}
