// Keyboard and mouse: WASD/arrows to move, Shift to sprint, F to board the
// cart, E to talk and light beacons, M for the map, click to set a waypoint,
// wheel to zoom. One place owns every binding, and the help panel reads it.
export const BINDINGS = [
  ['W A S D / arrows', 'Walk (or steer the cart)'],
  ['Shift', 'Sprint — drains stamina'],
  ['F', 'Board / leave the Brasshopper cart'],
  ['E', 'Talk, gather, light a beacon'],
  ['M or Tab', 'Open the valley map'],
  ['Mouse click', 'Set a route waypoint'],
  ['Mouse wheel', 'Zoom the camera'],
  ['H', 'Help'], ['P', 'Pause'], ['R', 'Restart the journey'],
];

export function makeInput(canvas, hooks) {
  const input = { keys: new Set(), mouseX: 0, mouseY: 0, mouseDown: false };
  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (!e.repeat) hooks.onKey?.(k);
    input.keys.add(k);
  };
  const up = (e) => input.keys.delete(e.key.toLowerCase());
  const move = (e) => { input.mouseX = e.clientX; input.mouseY = e.clientY; };
  const click = (e) => { input.mouseDown = true; hooks.onClick?.(e.clientX, e.clientY); };
  const wheel = (e) => { e.preventDefault(); hooks.onWheel?.(Math.sign(e.deltaY)); };
  addEventListener('keydown', down);
  addEventListener('keyup', up);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', click);
  addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('wheel', wheel, { passive: false });
  input.axis = () => {
    const k = input.keys;
    let x = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
    let y = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
  };
  input.sprinting = () => input.keys.has('shift');
  return input;
}
