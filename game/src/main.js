// Lanternwild — an open-world courier adventure.
// One continuous valley: walk its roads or drive the Brasshopper steam cart,
// follow the dotted route or wander, discover eight landmarks, gather ember
// shards and relight the beacons from Lake Lumen to the Summit.
import { WORLD, LANDMARKS, SHARD_SPOTS, HERB_SPOTS, SAVE_KEY } from './config.js';
import { buildScatter, paintTerrain, resolveCollisions, inWater, nearRoad } from './world.js';
import { VILLAGERS, makeAnimals, updateAnimals, updateVillagers } from './entities.js';
import { advanceQuests, currentQuest } from './quests.js';
import { makeInput } from './input.js';
import { ValleyAudio } from './audio.js';
import { drawScene } from './render.js';
import { drawHud, drawFullMap, drawTitle, drawHelp, drawVictory } from './hud.js';
import { applyShotPose } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new ValleyAudio();
const view = { w: innerWidth, h: innerHeight };
const scatter = buildScatter();
const terrain = paintTerrain(scatter);

function freshState() {
  return {
    mode: 'title', time: 0, day: 1, dayPhase: 0.34,
    player: { x: 880, y: 1416, vx: 0, vy: 0, angle: -0.5, speed: 0, phase: 0,
      stamina: 100, health: 100, inCart: false },
    cart: { x: 1086, y: 1368, vx: 0, vy: 0, angle: 0.1, speed: 0, wheel: 0 },
    cam: { x: 880, y: 1380, zoom: 0.92 },
    scatter, terrain,
    villagers: VILLAGERS.map((v) => ({ ...v, angle: 0.5, phase: Math.random() * 6 })),
    animals: makeAnimals(),
    shardSpots: SHARD_SPOTS.map(([x, y]) => ({ x, y, taken: false })),
    herbs: HERB_SPOTS.map(([x, y]) => ({ x, y, taken: false })),
    shards: 0, questIndex: 0,
    flags: { metElder: false, lighthouseLit: false, lensAligned: false, summitLit: false, won: false },
    discovered: new Set(['village']),
    waypoint: null, toast: null, dialogue: null, prompt: null,
    mapOpen: false, helpOpen: false, paused: false, frozen: false,
    particles: [], stats: { time: 0, distance: 0 },
    lastMapRect: null, stepTimer: 0, birdTimer: 4, splashToastAt: -9,
  };
}
let state = freshState();

const params = new URLSearchParams(location.search);
if (params.has('shot')) applyShotPose(state, params.get('shot'));

function toast(title, sub = null, seconds = 4.2) {
  state.toast = { title, sub, at: state.time, until: state.time + seconds };
  statusEl.textContent = sub ? `${title}. ${sub}` : title;
}
function burst(x, y, color, n = 22, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random());
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.9, maxLife: 0.9, size: 3 + Math.random() * 4, color, alpha: 0.9 });
  }
}
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      questIndex: state.questIndex, shards: state.shards, flags: state.flags,
      discovered: [...state.discovered],
      taken: state.shardSpots.map((s) => s.taken),
    }));
  } catch { /* private mode: the journey simply is not kept */ }
}
function checkQuests() {
  for (const done of advanceQuests(state)) {
    audio.questDone();
    const next = currentQuest(state);
    if (state.flags.won && state.mode === 'play') {
      state.mode = 'win';
      toast('♨ THE VALLEY IS LIT ♨', 'Every beacon burns again — well carried, courier.', 6);
    } else if (next) toast(`Task complete — ${done.title}`, `Next: ${next.text}`, 5);
    save();
  }
}

function nearestInteractable() {
  const p = state.player;
  if (p.inCart) return { kind: 'leave-cart', label: 'F — leave the Brasshopper cart' };
  const cartD = Math.hypot(state.cart.x - p.x, state.cart.y - p.y);
  if (cartD < 124) return { kind: 'board-cart', label: 'F — board the Brasshopper cart' };
  for (const v of state.villagers)
    if (Math.hypot(v.x - p.x, v.y - p.y) < 82)
      return { kind: 'talk', villager: v, label: `E — talk with ${v.name}` };
  const spots = [
    ['lighthouse', 'E — relight the lighthouse lamp'],
    ['observatory', 'E — align the brass lens'],
    ['summit', 'E — light the Summit Beacon'],
    ['windmill', 'E — read the windmill sign'],
    ['ruins', 'E — search the Sunscar Ruins'],
    ['forest', 'E — read the Pinewatch sign'],
  ];
  for (const [id, label] of spots) {
    const l = LANDMARKS.find((m) => m.id === id);
    if (Math.hypot(l.x - p.x, l.y + 40 - p.y) < 120) return { kind: id, landmark: l, label };
  }
  return null;
}

function interact() {
  if (state.dialogue) { state.dialogue = null; return; }
  const hit = nearestInteractable();
  if (!hit) return;
  const s = state;
  if (hit.kind === 'talk') {
    audio.talk();
    state.dialogue = { name: hit.villager.name, line: hit.villager.lines[0] };
    if (hit.villager.elder && !s.flags.metElder) {
      s.flags.metElder = true;
      burst(hit.villager.x, hit.villager.y - 40, '#ffd76b', 16, 90);
      checkQuests();
    }
  } else if (hit.kind === 'lighthouse') {
    if (s.flags.lighthouseLit) toast('Lake Lumen Lighthouse', 'Its lamp turns over the water, steady and bright.');
    else if (s.questIndex === 2) {
      s.flags.lighthouseLit = true; audio.beacon();
      burst(hit.landmark.x, hit.landmark.y - 112, '#ffd76b', 46, 190);
      toast('The lighthouse burns again', 'A beam sweeps Lake Lumen for the first time in nine winters.', 5.5);
      checkQuests();
    } else toast('A cold lamp', 'Elder Mara said five ember shards would wake it. Gather them first.');
  } else if (hit.kind === 'observatory') {
    if (s.flags.lensAligned) toast('Brass Observatory', 'The lens holds its line to the Summit Beacon.');
    else if (s.questIndex === 3) {
      s.flags.lensAligned = true; audio.beacon();
      burst(hit.landmark.x + 60, hit.landmark.y - 90, '#bfe3f2', 36, 160);
      toast('The brass lens aligns', 'A thread of light points west, to the Summit Beacon.', 5.5);
      checkQuests();
    } else toast('The lens is dark', 'It looks for fire. Light the lighthouse first, then align it.');
  } else if (hit.kind === 'summit') {
    if (s.flags.summitLit) toast('Summit Beacon', 'It burns above the whole valley. Home is easy to find now.');
    else if (s.questIndex === 4) {
      s.flags.summitLit = true; audio.beacon();
      burst(hit.landmark.x, hit.landmark.y, '#ff9a3c', 70, 240);
      checkQuests();
    } else toast('An unlit pyre', 'The flame must be carried here in order: shards, lighthouse, lens, then summit.');
  } else if (hit.landmark) {
    audio.talk();
    toast(hit.landmark.name, hit.landmark.blurb, 4.5);
  }
}

function boardOrLeave() {
  const p = state.player;
  if (p.inCart) {
    p.inCart = false;
    p.x = state.cart.x + Math.cos(state.cart.angle + Math.PI / 2) * 62;
    p.y = state.cart.y + Math.sin(state.cart.angle + Math.PI / 2) * 62;
    p.vx = p.vy = 0;
    audio.board(); audio.setEngine(false, 0);
    toast('On foot again', 'The Brasshopper waits where you leave her.');
  } else if (Math.hypot(state.cart.x - p.x, state.cart.y - p.y) < 136) {
    p.inCart = true; audio.board();
    toast('Brasshopper cart', 'WASD to drive — roads are fast, the river is not a road.');
  }
}

const input = makeInput(canvas, {
  onKey(key) {
    audio.ensure();
    if (state.mode === 'title' && (key === 'enter' || key === ' ')) {
      state.mode = 'play';
      toast('Lanternwick Village', 'Speak with Elder Mara — follow the dotted route.', 5);
      return;
    }
    if (state.mode === 'win' && key === 'enter') { state.mode = 'play'; return; }
    if (key === 'r') { const shot = params.get('shot'); state = freshState(); state.mode = 'play'; if (shot) applyShotPose(state, shot); return; }
    if (state.mode !== 'play') return;
    if (key === 'm' || key === 'tab') state.mapOpen = !state.mapOpen;
    else if (key === 'h') state.helpOpen = !state.helpOpen;
    else if (key === 'p') state.paused = !state.paused;
    else if (key === 'escape') { state.mapOpen = state.helpOpen = false; state.dialogue = null; }
    else if (key === 'e') interact();
    else if (key === 'f') boardOrLeave();
  },
  onClick(mx, my) {
    audio.ensure();
    if (state.mode === 'title') {
      state.mode = 'play';
      toast('Lanternwick Village', 'Speak with Elder Mara — follow the dotted route.', 5);
      return;
    }
    if (state.mode !== 'play') return;
    if (state.mapOpen && state.lastMapRect) {
      const r = state.lastMapRect;
      if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
        state.waypoint = {
          x: ((mx - r.x) / r.w) * WORLD.width,
          y: ((my - r.y) / r.h) * WORLD.height,
        };
        toast('Route waypoint set', 'The dotted route now leads there. Click again to move it.');
      }
      return;
    }
    // Click in the world: route there. Clicking near the task marker clears it.
    const wx = state.cam.x + (mx - view.w / 2) / state.cam.zoom;
    const wy = state.cam.y + (my - view.h / 2) / state.cam.zoom;
    state.waypoint = { x: Math.max(60, Math.min(WORLD.width - 60, wx)), y: Math.max(60, Math.min(WORLD.height - 60, wy)) };
    burst(state.waypoint.x, state.waypoint.y, '#ffd76b', 10, 70);
  },
  onWheel(dir) {
    state.cam.zoom = Math.max(0.52, Math.min(1.4, state.cam.zoom * (dir > 0 ? 0.9 : 1.11)));
  },
});

function updatePlayer(dt) {
  const p = state.player, axis = input.axis();
  if (p.inCart) return updateCart(dt, axis);
  const sprinting = input.sprinting() && axis.active && p.stamina > 1;
  const inRiver = inWater(p.x, p.y);
  const topSpeed = (sprinting ? 338 : 218) * (inRiver ? 0.45 : 1);
  const accel = axis.active ? 1500 : 1900;
  p.vx += (axis.x * topSpeed - p.vx) * Math.min(1, (accel / topSpeed) * dt * 2.2);
  p.vy += (axis.y * topSpeed - p.vy) * Math.min(1, (accel / topSpeed) * dt * 2.2);
  if (!axis.active && Math.hypot(p.vx, p.vy) < 6) p.vx = p.vy = 0;
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  const fixed = resolveCollisions(nx, ny, 17, scatter.colliders);
  state.stats.distance += Math.hypot(fixed.x - p.x, fixed.y - p.y);
  p.x = fixed.x; p.y = fixed.y;
  p.speed = Math.hypot(p.vx, p.vy);
  if (p.speed > 14) {
    p.angle = Math.atan2(p.vy, p.vx);
    p.phase += dt * (4 + p.speed / 26);
    state.stepTimer -= dt * p.speed;
    if (state.stepTimer <= 0) { state.stepTimer = 52; audio.step(inRiver); }
    if (inRiver && Math.random() < 0.35)
      state.particles.push({ x: p.x, y: p.y + 14, vx: (Math.random() - 0.5) * 60, vy: -70,
        life: 0.45, maxLife: 0.45, size: 3.4, color: '#bfe3f2', alpha: 0.85 });
  }
  p.stamina = Math.max(0, Math.min(100, p.stamina + (sprinting ? -26 : 17) * dt));
  p.health = Math.min(100, p.health + dt * 0.6);
}

function updateCart(dt, axis) {
  const c = state.cart, p = state.player;
  const onRoad = nearRoad(c.x, c.y, 52);
  const topSpeed = onRoad ? 452 : 318;
  // Heading eases toward the held direction; velocity keeps some of its old
  // line, so the cart drifts like a heavy little steam engine should.
  if (axis.active) {
    const target = Math.atan2(axis.y, axis.x);
    let diff = target - c.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    c.angle += diff * Math.min(1, dt * (2.1 + Math.abs(diff)));
    c.vx += Math.cos(c.angle) * 560 * dt;
    c.vy += Math.sin(c.angle) * 560 * dt;
  }
  const drag = axis.active ? 0.55 : 1.5;
  c.vx *= Math.exp(-drag * dt); c.vy *= Math.exp(-drag * dt);
  const speed = Math.hypot(c.vx, c.vy);
  if (speed > topSpeed) { c.vx *= topSpeed / speed; c.vy *= topSpeed / speed; }
  const nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
  if (inWater(nx, ny)) {
    c.vx *= -0.25; c.vy *= -0.25;
    if (state.time - state.splashToastAt > 5) {
      state.splashToastAt = state.time;
      toast('The cart cannot swim', 'Cross the River Senn at Stonebridge, on the main road.');
    }
    burst(nx, ny, '#bfe3f2', 18, 120);
  } else {
    const fixed = resolveCollisions(nx, ny, 34, scatter.colliders);
    state.stats.distance += Math.hypot(fixed.x - c.x, fixed.y - c.y);
    c.x = fixed.x; c.y = fixed.y;
  }
  c.speed = Math.hypot(c.vx, c.vy);
  c.wheel += (c.speed * dt) / 13;
  p.x = c.x; p.y = c.y; p.angle = c.angle; p.speed = c.speed;
  p.stamina = Math.min(100, p.stamina + 12 * dt);
  audio.setEngine(true, c.speed / 452);
  if (c.speed > 40 && Math.random() < 0.75) {
    const back = c.angle + Math.PI;
    state.particles.push({
      x: c.x + Math.cos(c.angle) * 40, y: c.y + Math.sin(c.angle) * 40 - 22,
      vx: Math.cos(back) * 40 + (Math.random() - 0.5) * 24, vy: -58 - Math.random() * 30,
      life: 1.25, maxLife: 1.25, size: 6 + Math.random() * 5,
      color: '#f4f0e6', alpha: 0.5, grow: true,
    });
  }
  if (!onRoad && c.speed > 190 && Math.random() < 0.4)
    state.particles.push({ x: c.x - Math.cos(c.angle) * 40, y: c.y + 20,
      vx: (Math.random() - 0.5) * 70, vy: -26, life: 0.7, maxLife: 0.7,
      size: 5, color: '#c9b088', alpha: 0.55, grow: true });
}

function updateWorld(dt) {
  const p = state.player;
  // Ember shards and herbs gather themselves as the courier passes.
  for (const s of state.shardSpots) {
    if (!s.taken && Math.hypot(s.x - p.x, s.y - p.y) < 52) {
      s.taken = true; state.shards++;
      audio.pickup(); burst(s.x, s.y - 16, '#ff9a3c', 26, 150);
      toast(`Ember shard gathered — ${state.shards} of 8`,
        state.questIndex === 1 ? `${Math.max(0, 5 - state.shards)} more will wake the lighthouse.` : 'Warm to the touch, like a held coal.');
      checkQuests(); save();
    }
  }
  for (const h of state.herbs) {
    if (!h.taken && Math.hypot(h.x - p.x, h.y - p.y) < 46) {
      h.taken = true; p.health = Math.min(100, p.health + 34); p.stamina = 100;
      audio.pickup(); burst(h.x, h.y - 18, '#8fd89a', 18, 110);
      toast('Moonherb gathered', 'Health and stamina restored.');
    }
  }
  // Discovery: first arrival at each landmark is named and mapped.
  for (const l of LANDMARKS) {
    if (!state.discovered.has(l.id) && Math.hypot(l.x - p.x, l.y - p.y) < 225) {
      state.discovered.add(l.id);
      audio.discover();
      toast(`Discovered — ${l.name}`, l.blurb, 5);
      burst(p.x, p.y - 30, '#ffd76b', 24, 130);
      save();
    }
  }
  if (state.waypoint && Math.hypot(state.waypoint.x - p.x, state.waypoint.y - p.y) < 56) {
    state.waypoint = null;
    toast('Waypoint reached', 'The route returns to your task.');
  }
  // Beacon sparks keep lit landmarks alive from across the valley.
  for (const [lit, l] of [[state.flags.summitLit, LANDMARKS[7]], [state.flags.lighthouseLit, LANDMARKS[2]]]) {
    if (lit && Math.random() < 0.5)
      state.particles.push({ x: l.x + (Math.random() - 0.5) * 22, y: l.y - 20,
        vx: (Math.random() - 0.5) * 26, vy: -66 - Math.random() * 44,
        life: 1.3, maxLife: 1.3, size: 3.6, color: '#ffb35c', alpha: 0.9 });
  }
  state.birdTimer -= dt;
  if (state.birdTimer <= 0) { state.birdTimer = 5 + Math.random() * 9; audio.bird(); }
  const hit = nearestInteractable();
  state.prompt = hit ? hit.label : null;
}

function update(dt) {
  state.time += dt;
  for (const part of state.frozen ? [] : state.particles) {
    part.life -= dt; part.x += part.vx * dt; part.y += part.vy * dt;
    part.vy += (part.grow ? -16 : 150) * dt;
  }
  state.particles = state.particles.filter((part) => part.life > 0);
  if (state.mode === 'title') {
    // A slow establishing pan over the village behind the title.
    state.cam.x = 980 + Math.sin(state.time * 0.07) * 190;
    state.cam.y = 1330 + Math.cos(state.time * 0.05) * 90;
    state.cam.zoom = 0.8;
    if (!state.frozen) { updateVillagers(state.villagers, dt, state.time); updateAnimals(state.animals, state.player, dt, state.time); }
    return;
  }
  if (state.mode !== 'play' || state.paused || state.mapOpen || state.helpOpen) return;
  state.stats.time += dt;
  state.dayPhase += dt / 540; // a full day in nine minutes
  if (state.dayPhase >= 1) { state.dayPhase -= 1; state.day++; toast(`Day ${state.day} dawns`, 'The valley wakes with you.'); }
  if (!state.frozen) {
    updatePlayer(dt);
    updateVillagers(state.villagers, dt, state.time);
    updateAnimals(state.animals, { ...state.player, speed: state.player.speed }, dt, state.time);
    updateWorld(dt);
  }
  // Camera: follows with lookahead toward travel, eased so it has weight.
  const focus = state.player.inCart ? state.cart : state.player;
  const lookX = focus.x + (focus.vx ?? 0) * 0.34, lookY = focus.y + (focus.vy ?? 0) * 0.34;
  const ease = state.frozen ? 1 : Math.min(1, dt * 3.4);
  if (!state.frozen) {
    state.cam.x += (lookX - state.cam.x) * ease;
    state.cam.y += (lookY - state.cam.y) * ease;
  }
  const vw = view.w / state.cam.zoom, vh = view.h / state.cam.zoom;
  state.cam.x = Math.max(vw / 2 - 120, Math.min(WORLD.width - vw / 2 + 120, state.cam.x));
  state.cam.y = Math.max(vh / 2 - 120, Math.min(WORLD.height - vh / 2 + 120, state.cam.y));
}

function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  view.w = innerWidth; view.h = innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawScene(ctx, state, view);
  if (state.mode === 'title') drawTitle(ctx, state, view);
  else {
    drawHud(ctx, state, view);
    if (state.mapOpen) state.lastMapRect = drawFullMap(ctx, state, view);
    if (state.helpOpen) drawHelp(ctx, state, view);
    if (state.mode === 'win') drawVictory(ctx, state, view);
    if (state.paused) {
      ctx.fillStyle = 'rgba(14,24,20,0.55)'; ctx.fillRect(0, 0, view.w, view.h);
      ctx.font = '700 40px Georgia, serif'; ctx.fillStyle = '#ffd76b';
      ctx.textAlign = 'center'; ctx.fillText('PAUSED — P to resume', view.w / 2, view.h / 2);
    }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
