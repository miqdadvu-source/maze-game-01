// The descent: each level is bigger, darker, and better guarded than the
// last, for a stated reason the player can feel. Past the named levels the
// halls keep growing on the same curve.

const NAMED_LEVELS = [
  { name: 'Shallow Halls',   cols: 21, rows: 15, wardens: 1, embers: 8,  loops: 0.10, lantern: 4.2, parSeconds: 40 },
  { name: 'Tide Vaults',     cols: 25, rows: 17, wardens: 2, embers: 10, loops: 0.08, lantern: 3.9, parSeconds: 58 },
  { name: 'Ember Galleries', cols: 27, rows: 19, wardens: 2, embers: 12, loops: 0.07, lantern: 3.6, parSeconds: 78 },
  { name: 'Warden Deep',     cols: 31, rows: 21, wardens: 3, embers: 14, loops: 0.06, lantern: 3.3, parSeconds: 98 },
  { name: 'The Sunken Heart', cols: 35, rows: 23, wardens: 4, embers: 16, loops: 0.05, lantern: 3.0, parSeconds: 125 },
];

export function planForLevel(levelNumber) {
  if (levelNumber <= NAMED_LEVELS.length) {
    return { ...NAMED_LEVELS[levelNumber - 1] };
  }
  const extra = levelNumber - NAMED_LEVELS.length;
  const last = NAMED_LEVELS[NAMED_LEVELS.length - 1];
  return {
    name: 'Below the Heart ' + extra,
    cols: Math.min(45, last.cols + extra * 2),
    rows: Math.min(31, last.rows + extra * 2),
    wardens: Math.min(7, last.wardens + Math.ceil(extra / 2)),
    embers: last.embers + extra * 2,
    loops: Math.max(0.02, last.loops - extra * 0.005),
    lantern: Math.max(2.4, last.lantern - extra * 0.1),
    parSeconds: last.parSeconds + extra * 45,
  };
}

// Fixed seed per level: the same maze for everyone, so best times compare.
export function seedForLevel(levelNumber, mazeVariant) {
  return 20261212 + levelNumber * 7919 + mazeVariant * 104729;
}
