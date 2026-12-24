// Screenshot poses (?shot=cover|map|vehicle|summit): deterministic moments
// of real play, used to take the entry's screenshots in a headless browser.
// Each pose sets the same state a player would reach by playing there.
export function applyShotPose(state, name) {
  state.mode = 'play';
  state.frozen = true; // villagers and animals hold still for the camera
  const pose = (x, y, angle, zoom, dayPhase) => {
    state.player.x = x; state.player.y = y; state.player.angle = angle;
    state.player.phase = 1.1; state.player.speed = 0;
    state.cam.x = x; state.cam.y = y; state.cam.zoom = zoom;
    state.dayPhase = dayPhase;
  };
  if (name === 'cover') {
    // Leaving Lanternwick eastward: village, cart, road and route in frame.
    pose(1130, 1306, 0.08, 1.0, 0.38);
    state.cart.x = 1262; state.cart.y = 1406; state.cart.angle = -0.12;
    state.questIndex = 3; state.shards = 5;
    state.flags.metElder = true; state.flags.lighthouseLit = true;
    state.discovered = new Set(['village', 'windmill', 'lighthouse', 'bridge']);
    state.shardSpots.forEach((s, i) => { s.taken = i < 5; });
    state.cam.x = 1075; state.cam.y = 1320;
  } else if (name === 'map') {
    // Mid-crossing on Stonebridge with the full valley map open.
    pose(1950, 1350, 0, 0.85, 0.42);
    state.player.inCart = true;
    state.cart.x = 1950; state.cart.y = 1350; state.cart.angle = 0;
    state.questIndex = 3; state.shards = 5;
    state.flags.metElder = true; state.flags.lighthouseLit = true;
    state.discovered = new Set(['village', 'windmill', 'lighthouse', 'bridge', 'forest']);
    state.shardSpots.forEach((s, i) => { s.taken = i < 5; });
    state.mapOpen = true;
  } else if (name === 'vehicle') {
    // Driving the Brasshopper off Stonebridge toward Pinewatch Forest.
    pose(2380, 1336, 0, 0.82, 0.56);
    state.player.inCart = true;
    state.cart.x = 2380; state.cart.y = 1336; state.cart.angle = -0.05;
    state.cart.speed = 380; state.cart.wheel = 2.2;
    state.questIndex = 3; state.shards = 6;
    state.flags.metElder = true; state.flags.lighthouseLit = true;
    state.discovered = new Set(['village', 'windmill', 'lighthouse', 'bridge', 'forest']);
    state.shardSpots.forEach((s, i) => { s.taken = i < 6; });
    for (let i = 0; i < 13; i++)
      state.particles.push({
        x: 2380 - 46 - i * 24, y: 1296 - i * 4.5 + Math.sin(i * 1.7) * 7, vx: -30, vy: -46,
        life: 999, maxLife: 999, size: 8 + i * 1.5,
        color: '#f4f0e6', alpha: 0.34, grow: true,
      });
  } else if (name === 'summit') {
    // Dusk at the lit Summit Beacon, the valley spread out below.
    pose(1736, 398, -0.7, 0.95, 0.74);
    state.cart.x = 1552; state.cart.y = 528; state.cart.angle = 0.5;
    state.questIndex = 5; state.shards = 7;
    Object.assign(state.flags, {
      metElder: true, lighthouseLit: true, lensAligned: true, summitLit: true, won: true,
    });
    state.discovered = new Set(['village', 'windmill', 'lighthouse', 'bridge', 'forest', 'observatory', 'summit']);
    state.shardSpots.forEach((s, i) => { s.taken = i < 7; });
    state.toast = {
      title: '♨ THE VALLEY IS LIT ♨',
      sub: 'Every beacon burns again — well carried, courier.',
      at: state.time, until: state.time + 999,
    };
    state.cam.y = 388;
  }
  return state;
}
