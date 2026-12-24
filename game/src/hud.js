// Heads-up display: quest journal, compass, minimap, the full valley map,
// dialogue, toasts and the title / help / victory screens. Parchment panels
// with brass trim keep every read legible over bright terrain.
import { WORLD, PALETTE, LANDMARKS, ROADS, RIVER } from './config.js';
import { currentQuest, questMarker } from './quests.js';
import { BINDINGS } from './input.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(28,42,36,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(201,151,63,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(244,232,200,0.25)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 11); ctx.stroke();
}
function text(ctx, str, x, y, size, color = PALETTE.parchment, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxWidth, size, color, lineHeight = size * 1.35) {
  ctx.font = `600 ${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, yy, size, color); line = word; yy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color);
  return yy + lineHeight;
}

function drawQuestPanel(ctx, state) {
  const q = currentQuest(state);
  panel(ctx, 16, 16, 348, q ? 118 : 92);
  text(ctx, '✦ LANTERNWILD', 34, 40, 21, '#ffd76b', 'left', 700);
  text(ctx, `Day ${state.day} · ${clockLabel(state.dayPhase)}`, 346, 40, 14, 'rgba(244,232,200,0.75)', 'right');
  if (q) {
    text(ctx, `TASK ${state.questIndex + 1} OF 5 — ${q.title.toUpperCase()}`, 34, 68, 13, '#ffb35c');
    wrap(ctx, q.text, 34, 90, 312, 16, PALETTE.parchment, 20);
    if (q.progress) text(ctx, q.progress(state), 346, 68, 15, '#ffd76b', 'right', 700);
  } else {
    wrap(ctx, 'The valley is lit. Roam free, courier — every road is yours.', 34, 76, 312, 16, PALETTE.parchment, 20);
  }
}

export function clockLabel(phase) {
  if (phase < 0.18) return 'Dawn';
  if (phase < 0.45) return 'Morning';
  if (phase < 0.62) return 'Afternoon';
  if (phase < 0.8) return 'Dusk';
  return 'Night';
}

function drawBars(ctx, state, view) {
  const p = state.player;
  const y = view.h - 64;
  panel(ctx, 16, y - 12, 282, 58, 0.82);
  text(ctx, '♥', 34, y + 6, 17, '#e86a6a');
  bar(ctx, 54, y - 1, 150, 13, p.health / 100, '#e86a6a');
  text(ctx, `${Math.round(p.health)}`, 214, y + 6, 14);
  text(ctx, '⚡', 34, y + 30, 15, '#ffd76b');
  bar(ctx, 54, y + 23, 150, 13, p.stamina / 100, '#f2c14e');
  text(ctx, p.inCart ? 'DRIVING' : 'ON FOOT', 214, y + 30, 12.5, '#9fd8b4', 'left', 700);
  // Satchel: shards, discoveries, distance.
  panel(ctx, view.w - 268, view.h - 76, 252, 58, 0.82);
  text(ctx, `◆ ${state.shards} shards`, view.w - 248, view.h - 54, 16, '#ffb35c');
  text(ctx, `⌂ ${state.discovered.size} / ${LANDMARKS.length} places`, view.w - 248, view.h - 30, 15);
  text(ctx, `${(state.stats.distance / 1000).toFixed(1)} km`, view.w - 36, view.h - 42, 15, 'rgba(244,232,200,0.8)', 'right');
}
function bar(ctx, x, y, w, h, ratio, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (ratio > 0.01) { ctx.beginPath(); ctx.roundRect(x, y, w * clamp(ratio, 0, 1), h, h / 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(244,232,200,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.stroke();
}

// Compass ribbon: cardinal points slide past, the task marker rides it too.
function drawCompass(ctx, state, view) {
  const w = Math.min(460, view.w * 0.42), x = view.w / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 38, 0.8);
  const p = state.player.inCart ? state.cart : state.player;
  const facing = state.player.inCart ? state.cart.angle : state.player.angle;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 4, w - 12, 30, 10); ctx.clip();
  const dirs = [['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4],
    ['W', Math.PI], ['NW', -3 * Math.PI / 4], ['N', -Math.PI / 2], ['NE', -Math.PI / 4]];
  for (const [label, angle] of dirs) {
    let rel = angle - facing;
    while (rel > Math.PI) rel -= TAU;
    while (rel < -Math.PI) rel += TAU;
    if (Math.abs(rel) > 1.25) continue;
    const cx = view.w / 2 + rel * (w / 2.5);
    text(ctx, label, cx, y + 20, label.length === 1 ? 17 : 13,
      label === 'N' ? '#ffd76b' : 'rgba(244,232,200,0.85)', 'center', 700);
  }
  const marker = questMarker(state);
  if (marker) {
    let rel = Math.atan2(marker.y - p.y, marker.x - p.x) - facing;
    while (rel > Math.PI) rel -= TAU;
    while (rel < -Math.PI) rel += TAU;
    const cx = view.w / 2 + clamp(rel, -1.2, 1.2) * (w / 2.5);
    ctx.save(); ctx.translate(cx, y + 20); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = PALETTE.ember; ctx.fillRect(-7, -7, 14, 14);
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2; ctx.strokeRect(-7, -7, 14, 14);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd76b';
  ctx.beginPath(); ctx.moveTo(view.w / 2 - 6, y + 38); ctx.lineTo(view.w / 2 + 6, y + 38); ctx.lineTo(view.w / 2, y + 47); ctx.closePath(); ctx.fill();
}

// The minimap is a true miniature of the valley: same roads, river, lake,
// landmarks and task marker, so it teaches the world it depicts.
export function drawMapCanvas(ctx, state, x, y, w, h, detailed) {
  const sx = w / WORLD.width, sy = h / WORLD.height;
  const px = (wx) => x + wx * sx, py = (wy) => y + wy * sy;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, detailed ? 16 : 12); ctx.clip();
  ctx.fillStyle = '#7ba75e'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#55804e'; ctx.fillRect(px(2250), y, w - (2250 * sx), 1650 * sy);
  ctx.fillStyle = PALETTE.desert; ctx.fillRect(px(2350), py(1650), w, h);
  ctx.fillStyle = PALETTE.snow; ctx.fillRect(px(1150), y, 1350 * sx, 430 * sy);
  ctx.fillStyle = PALETTE.water;
  ctx.beginPath(); ctx.ellipse(px(520), py(2220), 470 * sx, 340 * sy, -0.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = PALETTE.water; ctx.lineWidth = Math.max(3, 120 * sx);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); RIVER.forEach(([rx, ry], i) => (i ? ctx.lineTo(px(rx), py(ry)) : ctx.moveTo(px(rx), py(ry)))); ctx.stroke();
  ctx.strokeStyle = '#e3cda0'; ctx.lineWidth = detailed ? 4.5 : 2.6;
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => (i ? ctx.lineTo(px(rx), py(ry)) : ctx.moveTo(px(rx), py(ry))));
    ctx.stroke();
  }
  const marker = questMarker(state);
  const p = state.player.inCart ? state.cart : state.player;
  if (marker) {
    ctx.strokeStyle = 'rgba(255,180,80,0.95)'; ctx.lineWidth = detailed ? 3.4 : 2.2;
    ctx.setLineDash([6, 7]); ctx.lineDashOffset = -state.time * 22;
    ctx.beginPath(); ctx.moveTo(px(p.x), py(p.y)); ctx.lineTo(px(marker.x), py(marker.y)); ctx.stroke();
    ctx.setLineDash([]);
    ctx.save(); ctx.translate(px(marker.x), py(marker.y)); ctx.rotate(Math.PI / 4);
    const s = detailed ? 11 : 8;
    ctx.fillStyle = PALETTE.ember; ctx.fillRect(-s / 1.4, -s / 1.4, s * 1.4, s * 1.4);
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2; ctx.strokeRect(-s / 1.4, -s / 1.4, s * 1.4, s * 1.4);
    ctx.restore();
  }
  for (const l of LANDMARKS) {
    const known = state.discovered.has(l.id);
    ctx.fillStyle = known ? '#fff3d6' : 'rgba(255,243,214,0.45)';
    ctx.beginPath(); ctx.arc(px(l.x), py(l.y), detailed ? 6 : 4, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(32,48,42,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
    if (detailed) {
      const label = `${l.icon} ${l.name}`;
      ctx.font = '700 15px Georgia, serif';
      const lw = ctx.measureText(label).width + 16;
      ctx.fillStyle = 'rgba(28,42,36,0.72)';
      ctx.beginPath(); ctx.roundRect(px(l.x) - lw / 2, py(l.y) - 29, lw, 24, 12); ctx.fill();
      text(ctx, label, px(l.x), py(l.y) - 17, 15, known ? PALETTE.parchment : 'rgba(244,232,200,0.6)', 'center', 700);
    }
  }
  if (!state.player.inCart) {
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath(); ctx.arc(px(state.cart.x), py(state.cart.y), detailed ? 6 : 4.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#20302a'; ctx.stroke();
    if (detailed) text(ctx, 'Cart', px(state.cart.x), py(state.cart.y) - 15, 13, '#ffd76b', 'center', 700);
  }
  // Player arrow.
  ctx.save(); ctx.translate(px(p.x), py(p.y));
  ctx.rotate(state.player.inCart ? state.cart.angle : state.player.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(detailed ? 13 : 10, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#20302a'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(201,151,63,0.9)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, detailed ? 16 : 12); ctx.stroke();
}

function drawMinimap(ctx, state, view) {
  const w = 252, h = 182, x = view.w - w - 16, y = 16;
  panel(ctx, x - 8, y - 8, w + 16, h + 40, 0.85);
  drawMapCanvas(ctx, state, x, y, w, h, false);
  text(ctx, 'LANTERN VALLEY', x + 2, y + h + 17, 13, '#ffd76b', 'left', 700);
  text(ctx, 'M — full map', x + w, y + h + 17, 11.5, 'rgba(244,232,200,0.65)', 'right');
}

export function drawFullMap(ctx, state, view) {
  ctx.fillStyle = 'rgba(16,26,22,0.78)'; ctx.fillRect(0, 0, view.w, view.h);
  const w = Math.min(view.w - 90, (view.h - 150) * (WORLD.width / WORLD.height));
  const h = w * (WORLD.height / WORLD.width);
  const x = (view.w - w) / 2, y = (view.h - h) / 2 + 16;
  panel(ctx, x - 18, y - 58, w + 36, h + 96, 0.94);
  text(ctx, '✦  THE LANTERN VALLEY  ✦', view.w / 2, y - 34, 27, '#ffd76b', 'center', 700);
  drawMapCanvas(ctx, state, x, y, w, h, true);
  const q = currentQuest(state);
  text(ctx, q ? `Task: ${q.text}` : 'The valley is lit — roam free.',
    view.w / 2, y + h + 24, 16, PALETTE.parchment, 'center');
  text(ctx, 'Click the map to set a route waypoint · M to close',
    view.w / 2, y + h + 46, 13.5, 'rgba(244,232,200,0.7)', 'center');
  return { x, y, w, h };
}

function drawToast(ctx, state, view) {
  if (!state.toast || state.time > state.toast.until) return;
  const t = state.toast;
  const fade = clamp((t.until - state.time) / 0.6, 0, 1) * clamp((state.time - t.at) / 0.25, 0, 1);
  ctx.save(); ctx.globalAlpha = fade;
  const w = Math.min(560, view.w - 60);
  panel(ctx, view.w / 2 - w / 2, 96, w, t.sub ? 84 : 58, 0.92);
  text(ctx, t.title, view.w / 2, 96 + (t.sub ? 28 : 29), 21, '#ffd76b', 'center', 700);
  if (t.sub) text(ctx, t.sub, view.w / 2, 96 + 58, 15.5, PALETTE.parchment, 'center');
  ctx.restore();
}

function drawDialogue(ctx, state, view) {
  if (!state.dialogue) return;
  const w = Math.min(720, view.w - 60), h = 118;
  const x = view.w / 2 - w / 2, y = view.h - h - 92;
  panel(ctx, x, y, w, h, 0.95);
  text(ctx, state.dialogue.name, x + 28, y + 30, 19, '#ffd76b', 'left', 700);
  wrap(ctx, state.dialogue.line, x + 28, y + 60, w - 56, 16.5, PALETTE.parchment, 22);
  text(ctx, 'E — close', x + w - 24, y + h - 20, 13, 'rgba(244,232,200,0.65)', 'right');
}

export function drawHud(ctx, state, view) {
  drawQuestPanel(ctx, state);
  drawCompass(ctx, state, view);
  drawMinimap(ctx, state, view);
  drawBars(ctx, state, view);
  drawToast(ctx, state, view);
  drawDialogue(ctx, state, view);
  if (state.prompt && !state.dialogue) {
    const w = ctx.measureText(state.prompt).width;
    ctx.font = '700 17px Georgia, serif';
    const tw = ctx.measureText(state.prompt).width + 44;
    panel(ctx, view.w / 2 - tw / 2, view.h - 148, tw, 42, 0.92);
    text(ctx, state.prompt, view.w / 2, view.h - 127, 17, '#ffd76b', 'center', 700);
    void w;
  }
  text(ctx, 'WASD move · Shift sprint · F cart · E interact · M map · H help',
    view.w / 2, view.h - 20, 13.5, 'rgba(244,232,200,0.82)', 'center');
}

export function drawTitle(ctx, state, view) {
  ctx.fillStyle = 'rgba(14,24,20,0.42)'; ctx.fillRect(0, 0, view.w, view.h);
  const cx = view.w / 2;
  text(ctx, '✦', cx, view.h * 0.2, 34, '#ffd76b', 'center');
  text(ctx, 'LANTERNWILD', cx, view.h * 0.2 + 62, 74, '#fff3d6', 'center', 700);
  text(ctx, 'An open-world courier adventure', cx, view.h * 0.2 + 112, 23, '#ffd76b', 'center');
  const lines = [
    'The beacons of the Lantern Valley have gone cold.',
    'Walk its roads or drive the Brasshopper cart, gather ember shards,',
    'wake the lighthouse, align the brass lens, and carry the flame',
    'to the Summit Beacon — by whatever route you choose.',
  ];
  lines.forEach((line, i) => text(ctx, line, cx, view.h * 0.2 + 162 + i * 27, 17.5, PALETTE.parchment, 'center'));
  const pulse = 0.75 + Math.sin(state.time * 3) * 0.25;
  ctx.save(); ctx.globalAlpha = pulse;
  panel(ctx, cx - 190, view.h * 0.2 + 292, 380, 54, 0.92);
  text(ctx, 'Press ENTER or click to begin', cx, view.h * 0.2 + 319, 20, '#ffd76b', 'center', 700);
  ctx.restore();
  text(ctx, 'WASD move · Shift sprint · F board cart · E interact · M map · Click sets a waypoint',
    cx, view.h - 42, 15, 'rgba(244,232,200,0.9)', 'center');
}

export function drawHelp(ctx, state, view) {
  ctx.fillStyle = 'rgba(14,24,20,0.66)'; ctx.fillRect(0, 0, view.w, view.h);
  const w = 520, h = 470, x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.96);
  text(ctx, 'HOW TO COURIER', view.w / 2, y + 42, 26, '#ffd76b', 'center', 700);
  BINDINGS.forEach(([key, what], i) => {
    text(ctx, key, x + 44, y + 92 + i * 34, 16, '#ffd76b', 'left', 700);
    text(ctx, what, x + 236, y + 92 + i * 34, 16, PALETTE.parchment);
  });
  wrap(ctx, 'Follow the dotted route to your task, or ignore it and explore: every landmark you discover is marked on your map, deer paths hide ember shards, and the cart is faster than any road is long. Wading the River Senn is slow and the cart cannot swim — take Stonebridge.',
    x + 44, y + 92 + BINDINGS.length * 34 + 8, w - 88, 15, 'rgba(244,232,200,0.88)', 21);
}

export function drawVictory(ctx, state, view) {
  ctx.fillStyle = 'rgba(20,18,40,0.45)'; ctx.fillRect(0, 0, view.w, view.h);
  const w = 600, h = 360, x = view.w / 2 - w / 2, y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.95);
  text(ctx, '♨ THE VALLEY IS LIT ♨', view.w / 2, y + 58, 34, '#ffd76b', 'center', 700);
  wrap(ctx, 'From the lighthouse to the summit, every beacon burns again — and every road home is easy to find. Well carried, courier.',
    x + 52, y + 108, w - 104, 17, PALETTE.parchment, 24);
  const mins = Math.floor(state.stats.time / 60), secs = Math.floor(state.stats.time % 60);
  const rows = [
    ['Journey time', `${mins}m ${String(secs).padStart(2, '0')}s`],
    ['Landmarks discovered', `${state.discovered.size} of ${LANDMARKS.length}`],
    ['Ember shards gathered', `${state.shards} of 8`],
    ['Distance travelled', `${(state.stats.distance / 1000).toFixed(1)} km`],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 70, y + 186 + i * 34, 16.5, 'rgba(244,232,200,0.85)');
    text(ctx, v, x + w - 70, y + 186 + i * 34, 16.5, '#ffd76b', 'right', 700);
  });
  text(ctx, 'ENTER — keep roaming · R — new journey', view.w / 2, y + h - 30, 15, 'rgba(244,232,200,0.8)', 'center');
}
