/**
 * scenarios2.js — companion scenario pack for the wreckyard.
 *
 * Adds three more playable setups on top of scenarios.js: a domino gauntlet,
 * a TNT alley chain-reaction strip, and a falling tower finale. Same prop
 * API as scenarios.js (yard.add) with locally seeded RNG for determinism.
 */

export const SCENARIOS2 = {
  gauntlet: {
    name: 'Domino Gauntlet',
    description: 'A snaking domino course guarded by crate walls.',
    gravity: -9.81,
    bounds: { width: 70, depth: 24 },
    extras: buildGauntletExtras,
  },
  tntAlley: {
    name: 'TNT Alley',
    description: 'Two rows of crates wired with TNT — one nudge, total ruin.',
    gravity: -9.81,
    bounds: { width: 64, depth: 18 },
    extras: buildTntAlleyExtras,
  },
  towerFall: {
    name: 'Tower Fall',
    description: 'Three slim anvil towers; drop a ball, watch them go.',
    gravity: -9.81,
    bounds: { width: 40, depth: 40 },
    extras: buildTowerFallExtras,
  },
};

/** Seeded RNG so every restart of a scenario lays identical props. */
export function mulberry32b(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gauntlet: domino snake weaving between three crate walls. */
export function buildGauntletExtras(yard, seed, rng) {
  const rand = rng || mulberry32b(seed >>> 0);
  spawnDominoSnake(yard, -20, 0, 26, rand);
  spawnCrateWall(yard, -8, 0, 5, rand);
  spawnCrateWall(yard, 4, 2, 5, rand);
  spawnCrateWall(yard, 16, -2, 4, rand);
  spawnDominoSnake(yard, 24, 0, 10, rand);
}

/** TNT alley: alternating crate stacks and TNT charges down a strip. */
export function buildTntAlleyExtras(yard, seed, rng) {
  const rand = rng || mulberry32b(seed >>> 0);
  for (let i = 0; i < 6; i++) {
    const x = -18 + i * 7;
    spawnCrateStack(yard, x, -3, 3 + (i % 2), rand);
    yard.add({
      type: 'tnt',
      shape: 'box',
      size: [0.9, 0.9, 0.9],
      position: [x + 3.2, 0.45, 3 + (rand() - 0.5) * 0.2],
      mass: 1,
    });
    spawnCrateStack(yard, x, 3, 3 + ((i + 1) % 2), rand);
  }
}

/** Tower fall: three anvil towers plus a wrecking ball on a ramp. */
export function buildTowerFallExtras(yard, seed, rng) {
  const rand = rng || mulberry32b(seed >>> 0);
  spawnAnvilTower(yard, -6, 0, 5, rand);
  spawnAnvilTower(yard, 2, 2, 6, rand);
  spawnAnvilTower(yard, 9, -1, 4, rand);
  yard.add({
    type: 'ball',
    shape: 'sphere',
    size: [1.4, 1.4, 1.4],
    position: [-14, 6.5, 0],
    mass: 30,
  });
  yard.add({
    type: 'ramp',
    shape: 'box',
    size: [12, 0.4, 3],
    position: [-9, 3.2, 0],
    rotationZ: 0.42,
    mass: 0,
    static: true,
  });
}

/** A straight line of dominoes with a gentle sine wiggle. */
export function spawnDominoSnake(yard, x0, z0, count, rand) {
  const height = 1.8, thickness = 0.15, width = 0.8;
  for (let i = 0; i < count; i++) {
    const x = x0 + i * 1.1;
    const z = z0 + Math.sin(i * 0.6) * 2.2 + (rand() - 0.5) * 0.02;
    yard.add({
      type: 'domino',
      shape: 'box',
      size: [thickness, height, width],
      position: [x, height / 2, z],
      rotationY: Math.PI / 2,
      mass: 0.5,
    });
  }
}

/** A vertical wall of crates n wide and rows tall. */
export function spawnCrateWall(yard, x, z, rows, rand) {
  const size = 1.0;
  for (let row = 0; row < rows; row++) {
    for (let i = 0; i < 3; i++) {
      const jitter = (rand() - 0.5) * 0.04;
      yard.add({
        type: 'crate',
        shape: 'box',
        size: [size, size, size],
        position: [x + i * size, size / 2 + row * size, z + jitter],
        mass: 2,
      });
    }
  }
}

/** A single tall stack of crates. */
export function spawnCrateStack(yard, x, z, rows, rand) {
  const size = 1.0;
  for (let row = 0; row < rows; row++) {
    const jitter = (rand() - 0.5) * 0.05;
    yard.add({
      type: 'crate',
      shape: 'box',
      size: [size, size, size],
      position: [x + jitter, size / 2 + row * size, z + jitter],
      mass: 2,
    });
  }
}

/** A teetering tower of stacked anvils (heavy, narrow, satisfying). */
export function spawnAnvilTower(yard, x, z, count, rand) {
  const size = 1.1;
  for (let i = 0; i < count; i++) {
    const jitter = (rand() - 0.5) * 0.08;
    yard.add({
      type: 'anvil',
      shape: 'box',
      size: [size, size * 0.6, size],
      position: [x + jitter, size * 0.3 + i * size * 0.6, z + jitter],
      mass: 8,
    });
  }
}

// --- v2 additions: wreck course finale -----------------------------------

/** Scenario pack version marker (bumped when builders change). */
export const SCENARIO_PACK_VERSION = 2;

/**
 * Wreck Course: a sprint through crates into a domino field, ending at
 * a TNT keystone. Registered onto SCENARIOS2 at import time below.
 */
export function buildWreckCourseExtras(yard, seed, rng) {
  const rand = rng || mulberry32b(seed >>> 0);
  spawnCrateWall(yard, -14, 0, 3, rand);
  spawnCrateWall(yard, -7, 1, 4, rand);
  spawnDominoSnake(yard, -2, 0, 14, rand);
  spawnAnvilTower(yard, 8, -2, 4, rand);
  yard.add({
    type: 'tnt',
    shape: 'box',
    size: [0.9, 0.9, 0.9],
    position: [14, 0.45, 0],
    mass: 1,
  });
}

Object.assign(SCENARIOS2, {
  wreckCourse: {
    name: 'Wreck Course',
    description: 'Crates, dominoes, anvils and one TNT keystone to end the run.',
    gravity: -9.81,
    bounds: { width: 48, depth: 24 },
    extras: buildWreckCourseExtras,
  },
});
