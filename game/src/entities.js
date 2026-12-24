// Living things: villagers with names and lines, deer, rabbits and birds.
// They wander, graze and scatter — the valley feels inhabited, not staged.
import { makeRng, inWater } from './world.js';

export const VILLAGERS = [
  { name: 'Elder Mara', x: 962, y: 1318, home: [962, 1318], cloak: '#7a4a8c', elder: true,
    lines: ['The beacons have gone cold, courier. Gather five ember shards, wake the lighthouse, and carry the flame to the summit. The cart is yours — mind the river.'] },
  { name: 'Bram the Smith', x: 1030, y: 1420, home: [1030, 1420], cloak: '#8c5a3a',
    lines: ['That Brasshopper cart of yours? Steam, spite and good bearings. Press F beside her and she will carry you clear across the valley.'] },
  { name: 'Pippa the Baker', x: 790, y: 1330, home: [790, 1330], cloak: '#c46a7a',
    lines: ['Shards glow orange in the grass, dear. Five of them will wake any lamp. Take a bun for the road — no, truly, take two.'] },
  { name: 'Ranger Wren', x: 2620, y: 1180, home: [2620, 1180], cloak: '#4a7a52',
    lines: ['Pinewatch rewards the curious. Deer paths lead to shards, and every landmark you discover is marked on your map forever.'] },
  { name: 'Old Fenwick', x: 620, y: 640, home: [620, 640], cloak: '#5a6a8c',
    lines: ['Windmill has turned for ninety years. On a clear dusk you can see the Summit Beacon from my doorstep — if it were lit, mind.'] },
  { name: 'Dr. Sable', x: 2980, y: 560, home: [2980, 560], cloak: '#3a5a6e',
    lines: ['The brass lens does not look at stars, courier. It looks for fire. Align it once the lighthouse burns and it will point the way.'] },
  { name: 'Tomas the Digger', x: 2900, y: 2000, home: [2900, 2000], cloak: '#a87a3f',
    lines: ['Sunscar was a city of lanterns before the desert took it. Dig here long enough and the sand gives back a shard or two.'] },
];

export function makeAnimals(seed = 4242) {
  const rng = makeRng(seed);
  const animals = [];
  const herds = [[2400, 900], [1300, 1900], [700, 900], [2850, 1400], [1600, 600]];
  for (const [hx, hy] of herds)
    for (let i = 0; i < 4; i++)
      animals.push({ kind: 'deer', x: hx + (rng() - 0.5) * 260, y: hy + (rng() - 0.5) * 200,
        angle: rng() * 6.28, speed: 0, phase: rng() * 6.28, timer: rng() * 3 });
  for (let i = 0; i < 16; i++) {
    let x = 300 + rng() * 3000, y = 400 + rng() * 1900;
    while (inWater(x, y) || Math.hypot(x - 520, y - 2220) < 460) {
      x = 300 + rng() * 3000; y = 400 + rng() * 1900;
    }
    animals.push({ kind: 'rabbit', x, y,
      angle: rng() * 6.28, speed: 0, phase: rng() * 6.28, timer: rng() * 2 });
  }
  for (let i = 0; i < 9; i++)
    animals.push({ kind: 'bird', x: rng() * 3600, y: rng() * 2600,
      angle: rng() * 6.28, speed: 55 + rng() * 40, phase: rng() * 6.28, timer: 0 });
  return animals;
}

// Wander-and-graze brain. Deer and rabbits flee a sprinting courier or a
// fast cart; birds simply cross the sky on their own business.
export function updateAnimals(animals, player, dt, time) {
  for (const a of animals) {
    a.phase += dt * (a.kind === 'bird' ? 9 : 6);
    if (a.kind === 'bird') {
      a.x += Math.cos(a.angle) * a.speed * dt;
      a.y += Math.sin(a.angle) * a.speed * dt * 0.6;
      if (a.x < -80) a.x = 3680; if (a.x > 3680) a.x = -80;
      if (a.y < -80) a.y = 2680; if (a.y > 2680) a.y = -80;
      continue;
    }
    const threat = Math.hypot(player.x - a.x, player.y - a.y);
    const fleeing = threat < (player.inCart ? 190 : 120) && player.speed > 60;
    a.timer -= dt;
    if (fleeing) {
      a.angle = Math.atan2(a.y - player.y, a.x - player.x);
      a.speed = a.kind === 'deer' ? 215 : 165;
    } else if (a.timer <= 0) {
      a.timer = 1.6 + Math.random() * 3.2;
      a.angle = Math.random() * 6.28;
      a.speed = Math.random() < 0.55 ? 0 : 34; // graze, then amble
    } else if (!fleeing) a.speed = Math.max(0, a.speed - 300 * dt) || a.speed * 0.98;
    const nx = a.x + Math.cos(a.angle) * a.speed * dt;
    const ny = a.y + Math.sin(a.angle) * a.speed * dt;
    if (!inWater(nx, ny) && nx > 90 && nx < 3510 && ny > 110 && ny < 2510) { a.x = nx; a.y = ny; }
    else a.angle += 2.4;
    a.moving = a.speed > 8;
    a.fleeing = fleeing;
  }
}

export function updateVillagers(villagers, dt, time) {
  for (const v of villagers) {
    if (v.elder) { v.moving = false; continue; }
    v.timer = (v.timer ?? Math.random() * 4) - dt;
    if (v.timer <= 0) {
      v.timer = 3 + Math.random() * 5;
      v.tx = v.home[0] + (Math.random() - 0.5) * 190;
      v.ty = v.home[1] + (Math.random() - 0.5) * 150;
    }
    const dx = (v.tx ?? v.x) - v.x, dy = (v.ty ?? v.y) - v.y;
    const d = Math.hypot(dx, dy);
    v.moving = d > 6;
    if (v.moving) {
      v.angle = Math.atan2(dy, dx);
      v.x += (dx / d) * 46 * dt; v.y += (dy / d) * 46 * dt;
      v.phase = (v.phase ?? 0) + dt * 7;
    }
  }
}
