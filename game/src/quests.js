// The courier's task chain: one clear objective at a time, always marked
// on the compass, the minimap, the full map and by a dotted route in-world.
import { LANDMARKS } from './config.js';

const at = (id) => LANDMARKS.find((l) => l.id === id);

export const QUESTS = [
  {
    title: 'A Cold Valley',
    text: 'Speak with Elder Mara in Lanternwick Village',
    marker: () => ({ x: 962, y: 1318, label: 'Elder Mara' }),
    done: (s) => s.flags.metElder,
  },
  {
    title: 'Embers for the Lamp',
    text: 'Gather ember shards from the wilds',
    progress: (s) => `${Math.min(s.shards, 5)} / 5 shards`,
    marker: (s) => {
      const next = s.shardSpots.find((p) => !p.taken);
      return next ? { x: next.x, y: next.y, label: 'Ember shard' } : null;
    },
    done: (s) => s.shards >= 5,
  },
  {
    title: 'Light over Lake Lumen',
    text: 'Carry the embers to the lighthouse and relight its lamp',
    marker: () => ({ x: at('lighthouse').x, y: at('lighthouse').y + 60, label: 'Lighthouse' }),
    done: (s) => s.flags.lighthouseLit,
  },
  {
    title: 'The Brass Lens',
    text: 'Align the observatory lens so it can find the summit flame',
    marker: () => ({ x: at('observatory').x, y: at('observatory').y + 60, label: 'Observatory' }),
    done: (s) => s.flags.lensAligned,
  },
  {
    title: 'Carry the Flame Home',
    text: 'Climb to the Summit Beacon and set the valley alight',
    marker: () => ({ x: at('summit').x, y: at('summit').y + 40, label: 'Summit Beacon' }),
    done: (s) => s.flags.summitLit,
  },
];

export function currentQuest(state) {
  return state.questIndex < QUESTS.length ? QUESTS[state.questIndex] : null;
}

export function questMarker(state) {
  if (state.waypoint) return { ...state.waypoint, label: 'Your waypoint' };
  const q = currentQuest(state);
  return q ? q.marker(state) : null;
}

// Advance the chain whenever the current task's condition is met; the caller
// turns each returned quest into a toast, a chime and a journal entry.
export function advanceQuests(state) {
  const finished = [];
  while (state.questIndex < QUESTS.length && QUESTS[state.questIndex].done(state)) {
    finished.push(QUESTS[state.questIndex]);
    state.questIndex++;
    if (state.questIndex >= QUESTS.length) state.flags.won = true;
  }
  return finished;
}
