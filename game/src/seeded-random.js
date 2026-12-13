// Deterministic seeded random numbers, so every level's maze is the same
// for every player and a replay really is a replay of the same halls.

export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    // mulberry32: small, fast, good enough for maze carving and placement.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomInt(random, low, highInclusive) {
  return low + Math.floor(random() * (highInclusive - low + 1));
}

export function shuffleInPlace(random, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

export function pickOne(random, list) {
  return list[Math.floor(random() * list.length)];
}
