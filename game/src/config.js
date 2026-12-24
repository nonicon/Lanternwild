// Lanternwild: shared world constants, landmarks and palette.
// The whole valley is one continuous map, crossed on foot or by steam cart.

export const WORLD = { width: 3600, height: 2600 };
export const SAVE_KEY = 'lanternwild-save-v1';

export const PALETTE = {
  meadow: '#79a95c', meadowDark: '#67935050', forestFloor: '#4d7a4a',
  desert: '#d9b878', snow: '#e8eef0', rock: '#8d8a94', water: '#3e7fa8',
  waterLight: '#6fb3cf', road: '#c9a877', roadEdge: '#a9885c',
  ink: '#20302a', parchment: '#f4e8c8', brass: '#c9973f', ember: '#ff9a3c',
};

// Every named place the courier can discover. The map, compass, route marker
// and discovery toasts all read from this one table, so they always agree.
export const LANDMARKS = [
  { id: 'village',    name: 'Lanternwick Village', x: 900,  y: 1350, icon: '⌂', blurb: 'Home of the lantern couriers.' },
  { id: 'windmill',   name: 'Willow Windmill',     x: 620,  y: 520,  icon: '✦', blurb: 'It grinds grain and gossip alike.' },
  { id: 'lighthouse', name: 'Lake Lumen Lighthouse', x: 520, y: 2020, icon: '♜', blurb: 'Its lamp has slept for nine winters.' },
  { id: 'bridge',     name: 'Stonebridge Crossing', x: 1950, y: 1350, icon: '⌒', blurb: 'The only dry way over the River Senn.' },
  { id: 'forest',     name: 'Pinewatch Forest',    x: 2620, y: 1050, icon: '♣', blurb: 'Deer paths and older, quieter paths.' },
  { id: 'observatory',name: 'Brass Observatory',   x: 3050, y: 470,  icon: '◎', blurb: 'A lens that reads the weather of stars.' },
  { id: 'ruins',      name: 'Sunscar Ruins',       x: 3020, y: 2070, icon: '♟', blurb: 'A city the desert is slowly remembering.' },
  { id: 'summit',     name: 'Summit Beacon',       x: 1800, y: 300,  icon: '♨', blurb: 'When it burns, the whole valley can see home.' },
];

// The road network: one main east-west route plus spurs to every landmark.
// Drawn on the terrain, echoed on the map, and used to keep scatter clear.
export const ROADS = [
  [[240, 1350], [900, 1350], [1450, 1330], [1950, 1350], [2450, 1340], [3020, 1500], [3020, 2070]],
  [[900, 1350], [760, 940], [620, 560]],
  [[900, 1350], [720, 1720], [560, 1980]],
  [[2450, 1340], [2620, 1050], [2920, 700], [3050, 500]],
  [[1450, 1330], [1620, 900], [1800, 360]],
  [[620, 560], [1200, 420], [1800, 340], [2500, 400], [3050, 470]],
];

// The River Senn, north to south. Wading slows the courier; the cart cannot swim.
export const RIVER = [
  [1980, -60], [1900, 350], [2020, 760], [1930, 1100], [1950, 1350],
  [2050, 1720], [1940, 2100], [2020, 2460], [1960, 2680],
];
export const BRIDGE = { x1: 1720, x2: 2180, y1: 1296, y2: 1404 };

export const SHARD_SPOTS = [
  [1120, 1120], [640, 760], [1500, 1620], [2380, 1180],
  [2780, 820], [3180, 1760], [1240, 420], [760, 2180],
];
export const HERB_SPOTS = [
  [1040, 1520], [480, 1180], [1680, 980], [2560, 1520], [2880, 560], [1420, 2240],
];
