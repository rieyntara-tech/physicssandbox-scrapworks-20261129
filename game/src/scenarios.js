/**
 * scenarios.js — scenario definitions and yard prop spawning.
 *
 * A scenario describes a playable area; its `extras` builder populates the
 * yard with destructible props (crate pyramids, domino arcs, anvil towers,
 * plank bridges) using a seeded RNG so layouts are reproducible.
 */

export const SCENARIOS = {
  yard: {
    name: 'The Yard',
    description: 'An open playground of crates, dominoes and contraptions.',
    gravity: -9.81,
    bounds: { width: 40, depth: 40 },
    extras: buildYardExtras,
  },
  demolition: {
    name: 'Demolition Row',
    description: 'A narrow strip packed with stacks begging to be toppled.',
    gravity: -9.81,
    bounds: { width: 60, depth: 20 },
    extras: buildYardExtras,
  },
};

/**
 * Build the destructible scenery for a yard.
 *
 * @param {object} yard - the live yard; props are added via yard.add(prop)
 * @param {number} seed - numeric seed for reproducible layouts
 * @param {function} [rng] - optional pre-seeded () => [0,1) generator
 */
export function buildYardExtras(yard, seed, rng) {
  const rand = rng || mulberry32(seed >>> 0);

  // Two crate pyramids of different heights.
  spawnCratePyramid(yard, -6, 0, 4, rand);
  spawnCratePyramid(yard, 8, -3, 3, rand);

  // One sweeping domino arc across the middle of the yard.
  spawnDominoArc(yard, 0, 6, 4, 24, rand);
}

/** Spawn a stepped pyramid of crates with apex at (x, z). */
export function spawnCratePyramid(yard, x, z, rows, rand) {
  const size = 1.0;
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    const y = size / 2 + row * size;
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * size;
      const jitter = (rand() - 0.5) * 0.05;
      yard.add({
        type: 'crate',
        shape: 'box',
        size: [size, size, size],
        position: [x + offset + jitter, y, z + jitter],
        mass: 2,
      });
    }
  }
}

/** Spawn an arc of dominoes centered at (x, z) with the given radius. */
export function spawnDominoArc(yard, x, z, radius, count, rand) {
  const height = 1.8;
  const thickness = 0.15;
  const width = 0.8;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const angle = Math.PI * (0.15 + 0.7 * t) + (rand() - 0.5) * 0.01;
    const px = x + Math.cos(angle) * radius;
    const pz = z + Math.sin(angle) * radius;
    yard.add({
      type: 'domino',
      shape: 'box',
      size: [thickness, height, width],
      position: [px, height / 2, pz],
      rotationY: -angle,
      mass: 0.5,
    });
  }
}

/** Deterministic 32-bit RNG (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MISSIONS = [
  {
    name: 'First Contact',
    goal: 'Knock over at least 10 dominoes in a single chain.',
    reward: { type: 'score', amount: 100 },
  },
  {
    name: 'Pyramid Scheming',
    goal: 'Collapse an entire crate pyramid in under 5 seconds.',
    reward: { type: 'score', amount: 250 },
  },
  {
    name: 'Clean Sweep',
    goal: 'Topple every prop in the yard within one minute.',
    reward: { type: 'unlock', item: 'wrecking-ball' },
  },
];
