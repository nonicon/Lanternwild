// World generation: seeded scatter, terrain pre-render, water and collision.
// Terrain is painted once onto an offscreen canvas; each frame only blits
// the visible slice, so the valley stays smooth on modest hardware.
import { WORLD, PALETTE, ROADS, RIVER, BRIDGE, LANDMARKS } from './config.js';

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function distToPolyline(px, py, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++)
    best = Math.min(best, distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]));
  return best;
}

export const onBridge = (x, y) => x > BRIDGE.x1 && x < BRIDGE.x2 && y > BRIDGE.y1 && y < BRIDGE.y2;
export const inWater = (x, y) => !onBridge(x, y) && distToPolyline(x, y, RIVER) < 78;
export const nearRoad = (x, y, pad = 46) => ROADS.some((r) => distToPolyline(x, y, r) < pad);

function regionAt(x, y) {
  if (y < 430 && x > 1150 && x < 2500) return 'snow';
  if (x > 2350 && y > 1650) return 'desert';
  if (x > 2250 && y < 1650) return 'forest';
  if (Math.hypot(x - 520, y - 2220) < 430) return 'shore';
  return 'meadow';
}

// Buildings: village cottages plus one structure per landmark.
export const BUILDINGS = [
  { x: 790, y: 1240, w: 120, h: 92, roof: '#a8503c', label: 'Bakery' },
  { x: 1010, y: 1220, w: 132, h: 96, roof: '#7a5aa0', label: 'Courier Hall' },
  { x: 800, y: 1460, w: 110, h: 86, roof: '#3f7a6a', label: 'Inn' },
  { x: 1030, y: 1480, w: 116, h: 88, roof: '#b07a35', label: 'Smithy' },
  { x: 900, y: 1120, w: 104, h: 82, roof: '#96503f', label: 'Elder’s House' },
  { x: 2620, y: 1240, w: 108, h: 84, roof: '#4a6a4f', label: 'Ranger Post' },
  { x: 2880, y: 1920, w: 120, h: 90, roof: '#b08a4a', label: 'Dig Camp' },
];

export function buildScatter(seed = 20261224) {
  const rng = makeRng(seed);
  const trees = [], rocks = [], flowers = [], tufts = [], cacti = [], reeds = [];
  const clearOf = (x, y) =>
    !nearRoad(x, y, 92) && !inWater(x, y) &&
    LANDMARKS.every((l) => Math.hypot(x - l.x, y - l.y) > 175) &&
    Math.hypot(x - 900, y - 1350) > 320 && Math.hypot(x - 1262, y - 1406) > 150 &&
    BUILDINGS.every((b) => Math.abs(x - b.x) > b.w / 2 + 46 || Math.abs(y - b.y) > b.h / 2 + 46);
  for (let i = 0; i < 2600; i++) {
    const x = 60 + rng() * (WORLD.width - 120), y = 60 + rng() * (WORLD.height - 120);
    const region = regionAt(x, y);
    const roll = rng();
    if (!clearOf(x, y)) continue;
    if (region === 'forest' && roll < 0.72) trees.push({ x, y, s: 0.9 + rng() * 0.9, pine: true, hue: rng() });
    else if (region === 'meadow' && roll < 0.20) trees.push({ x, y, s: 0.8 + rng() * 0.8, pine: false, hue: rng() });
    else if (region === 'desert' && roll < 0.16) cacti.push({ x, y, s: 0.7 + rng() * 0.7 });
    else if (region === 'snow' && roll < 0.30) trees.push({ x, y, s: 0.7 + rng() * 0.6, pine: true, hue: rng(), snowy: true });
    else if (roll < 0.30) rocks.push({ x, y, s: 0.4 + rng() * 0.65, rot: rng() * 6.28 });
  }
  for (let i = 0; i < 5200; i++) {
    const x = rng() * WORLD.width, y = rng() * WORLD.height;
    if (inWater(x, y) || nearRoad(x, y, 34)) continue;
    const region = regionAt(x, y);
    if (region === 'meadow' || region === 'forest') {
      if (rng() < 0.4) flowers.push({ x, y, c: ['#f2d06b', '#e88bb0', '#f4f0e0', '#b49ae0'][i % 4] });
      else tufts.push({ x, y, s: 0.7 + rng() * 0.8 });
    }
  }
  for (let i = 0; i < RIVER.length - 1; i++)
    for (let t = 0; t < 1; t += 0.06) {
      const x = RIVER[i][0] + (RIVER[i + 1][0] - RIVER[i][0]) * t;
      const y = RIVER[i][1] + (RIVER[i + 1][1] - RIVER[i][1]) * t;
      if (!onBridge(x, y)) reeds.push({ x: x - 86, y }, { x: x + 86, y: y + 14 });
    }
  const colliders = [
    ...trees.map((t) => ({ x: t.x, y: t.y, r: 16 * t.s })),
    ...rocks.map((r) => ({ x: r.x, y: r.y, r: 20 * r.s })),
    ...cacti.map((c) => ({ x: c.x, y: c.y, r: 14 * c.s })),
    ...BUILDINGS.map((b) => ({ x: b.x, y: b.y, r: Math.max(b.w, b.h) * 0.52 })),
  ];
  return { trees, rocks, flowers, tufts, cacti, reeds, colliders };
}

function paintPolyline(ctx, line, width, style) {
  ctx.strokeStyle = style; ctx.lineWidth = width;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

export function paintTerrain(scatter) {
  const c = document.createElement('canvas');
  c.width = WORLD.width; c.height = WORLD.height;
  const ctx = c.getContext('2d');
  const rng = makeRng(777);
  ctx.fillStyle = PALETTE.meadow; ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Biome washes with soft, overlapping ellipses so borders feel painted.
  const wash = (x, y, rx, ry, color, n) => {
    ctx.fillStyle = color;
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.ellipse(x + (rng() - 0.5) * rx, y + (rng() - 0.5) * ry,
        rx * (0.35 + rng() * 0.4), ry * (0.35 + rng() * 0.4), rng() * 3, 0, 6.29);
      ctx.fill();
    }
  };
  wash(2900, 800, 1500, 1500, '#55804e', 26);          // Pinewatch Forest floor
  wash(3050, 2180, 1250, 950, PALETTE.desert, 24);     // Sunscar desert
  wash(1800, 190, 1500, 520, PALETTE.snow, 22);        // Summit snowfield
  wash(700, 700, 1500, 1200, '#84b568', 18);           // bright western meadow
  wash(1500, 2200, 1600, 800, '#6f9e58', 16);          // southern pasture
  for (let i = 0; i < 900; i++) {                      // mottle
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,240,0.05)' : 'rgba(30,60,30,0.06)';
    ctx.beginPath();
    ctx.ellipse(rng() * WORLD.width, rng() * WORLD.height, 30 + rng() * 90, 16 + rng() * 44, rng() * 3, 0, 6.29);
    ctx.fill();
  }
  // Lake Lumen and the River Senn.
  const lake = ctx.createRadialGradient(520, 2220, 60, 520, 2220, 470);
  lake.addColorStop(0, PALETTE.waterLight); lake.addColorStop(0.8, PALETTE.water); lake.addColorStop(1, '#356e8f');
  ctx.fillStyle = lake;
  ctx.beginPath(); ctx.ellipse(520, 2220, 470, 340, -0.2, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(244,232,200,0.55)'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.ellipse(520, 2220, 472, 342, -0.2, 0, 6.29); ctx.stroke();
  paintPolyline(ctx, RIVER, 168, '#356e8f');
  paintPolyline(ctx, RIVER, 148, PALETTE.water);
  paintPolyline(ctx, RIVER, 92, PALETTE.waterLight);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 4; ctx.setLineDash([26, 34]);
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => (i ? ctx.lineTo(x - 26, y) : ctx.moveTo(x - 26, y)));
  ctx.stroke(); ctx.setLineDash([]);
  // Roads: dark edge, pale centre, wheel ruts.
  for (const road of ROADS) {
    paintPolyline(ctx, road, 62, PALETTE.roadEdge);
    paintPolyline(ctx, road, 50, PALETTE.road);
    paintPolyline(ctx, road, 34, '#d8bc8c');
  }
  // Village plaza and landmark clearings.
  ctx.fillStyle = '#d8bc8c';
  ctx.beginPath(); ctx.ellipse(900, 1350, 250, 205, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = PALETTE.roadEdge; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(900, 1350, 250, 205, 0, 0, 6.29); ctx.stroke();
  for (const l of LANDMARKS.slice(1)) {
    ctx.fillStyle = 'rgba(216,188,140,0.75)';
    ctx.beginPath(); ctx.ellipse(l.x, l.y + 26, 118, 74, 0, 0, 6.29); ctx.fill();
  }
  // Stonebridge deck over the river.
  ctx.fillStyle = '#9a958c';
  ctx.fillRect(BRIDGE.x1, BRIDGE.y1, BRIDGE.x2 - BRIDGE.x1, BRIDGE.y2 - BRIDGE.y1);
  ctx.strokeStyle = 'rgba(60,58,54,0.5)'; ctx.lineWidth = 3;
  for (let x = BRIDGE.x1 + 34; x < BRIDGE.x2; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, BRIDGE.y1); ctx.lineTo(x, BRIDGE.y2); ctx.stroke();
  }
  ctx.fillStyle = '#7c766c';
  ctx.fillRect(BRIDGE.x1, BRIDGE.y1 - 12, BRIDGE.x2 - BRIDGE.x1, 14);
  ctx.fillRect(BRIDGE.x1, BRIDGE.y2 - 2, BRIDGE.x2 - BRIDGE.x1, 14);
  // Ground detail baked in: flowers and grass tufts cost nothing per frame.
  for (const f of scatter.flowers) { ctx.fillStyle = f.c; ctx.fillRect(f.x - 2, f.y - 2, 4, 4); }
  ctx.strokeStyle = 'rgba(46,84,40,0.55)'; ctx.lineWidth = 2;
  for (const t of scatter.tufts) {
    ctx.beginPath();
    ctx.moveTo(t.x, t.y); ctx.lineTo(t.x - 4 * t.s, t.y - 9 * t.s);
    ctx.moveTo(t.x, t.y); ctx.lineTo(t.x + 4 * t.s, t.y - 10 * t.s);
    ctx.stroke();
  }
  // Mountain rim: the valley wall that bounds the world.
  const peaks = [];
  for (let x = -80; x < WORLD.width + 80; x += 150) peaks.push([x, 40 + rng() * 60], [x, WORLD.height - 40 - rng() * 60]);
  for (let y = 120; y < WORLD.height - 80; y += 170) peaks.push([36 + rng() * 40, y], [WORLD.width - 36 - rng() * 40, y]);
  for (const [x, y] of peaks) {
    const s = 90 + rng() * 80;
    ctx.fillStyle = '#7e7a8c';
    ctx.beginPath(); ctx.moveTo(x - s, y + s * 0.7); ctx.lineTo(x, y - s); ctx.lineTo(x + s, y + s * 0.7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2f5f6';
    ctx.beginPath(); ctx.moveTo(x - s * 0.34, y - s * 0.42); ctx.lineTo(x, y - s); ctx.lineTo(x + s * 0.34, y - s * 0.42);
    ctx.lineTo(x + s * 0.12, y - s * 0.3); ctx.lineTo(x, y - s * 0.44); ctx.lineTo(x - s * 0.14, y - s * 0.3); ctx.closePath(); ctx.fill();
  }
  return c;
}

// Push a circle out of every collider it overlaps; returns the corrected spot.
export function resolveCollisions(x, y, r, colliders) {
  for (const c of colliders) {
    const dx = x - c.x, dy = y - c.y;
    const d2 = dx * dx + dy * dy, min = r + c.r;
    if (d2 < min * min && d2 > 0.01) {
      const d = Math.sqrt(d2);
      x = c.x + (dx / d) * min; y = c.y + (dy / d) * min;
    }
  }
  return {
    x: Math.max(70, Math.min(WORLD.width - 70, x)),
    y: Math.max(80, Math.min(WORLD.height - 70, y)),
  };
}
