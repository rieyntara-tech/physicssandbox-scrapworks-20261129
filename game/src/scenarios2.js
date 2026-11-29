// SCRAPWORKS companion scenario pack #2 - "Rust Alley Sessions"
// Original layouts, tuned by hand. No dependencies; pure data + builder fns.

// ------------------------------------------------------------- seeded RNG
// mulberry32b: tiny 32-bit PRNG, returns () -> float in [0, 1).
export function mulberry32b(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------- spawners
// A wiggling line of dominoes snaking along z.
function spawnDominoSnake(yard, x0, z0, count, rand) {
  let x = x0;
  let z = z0;
  for (let i = 0; i < count; i++) {
    yard.add({
      type: 'domino',
      shape: 'box',
      size: [0.24, 1.5, 0.6],
      position: [x, 0.75, z],
      mass: 1.2,
      rotationY: Math.sin(i * 0.7) * 0.45 + (rand() - 0.5) * 0.12,
    });
    x += Math.sin(i * 0.7) * 0.9;
    z += 0.85;
  }
  return [x, z]; // hand the tail back so layouts can chain off it
}

// A brick wall of crates, staggered like masonry.
function spawnCrateWall(yard, x, z, rows, rand) {
  const S = 1.1;
  for (let r = 0; r < rows; r++) {
    const cols = 6 - (r % 2); // offset every other row
    const off = (r % 2) * S * 0.5;
    for (let c = 0; c < cols; c++) {
      yard.add({
        type: 'crate',
        shape: 'box',
        size: [S, S, S],
        position: [x + c * S + off - 2.5, S / 2 + r * S, z],
        mass: 3 + rand() * 2,
        rotationY: (rand() - 0.5) * 0.08,
      });
    }
  }
}

// A tidy tower: 2x2 footprint per level, shrinking toward the top.
function spawnCrateStack(yard, x, z, rand) {
  const S = 1.0;
  for (let lvl = 0; lvl < 4; lvl++) {
    const half = lvl < 3 ? S / 2 : S / 4;
    for (const [dx, dz] of [[-half, -half], [half, -half], [-half, half], [half, half]]) {
      yard.add({
        type: 'crate',
        shape: 'box',
        size: [S, S, S],
        position: [x + dx, S / 2 + lvl * S, z + dz],
        mass: 2.5,
        rotationY: (rand() - 0.5) * 0.05,
      });
    }
  }
}

// Classic billiards-style pyramid, rows increasing toward the player.
function spawnCratePyramid(yard, x, z, rows, rand) {
  const S = 1.0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= r; c++) {
      yard.add({
        type: 'crate',
        shape: 'box',
        size: [S, S, S],
        position: [x + c * S - r * S / 2, S / 2 + r * 0.02, z + r * S],
        mass: 2.8,
        rotationY: (rand() - 0.5) * 0.1,
      });
    }
  }
}

// Heavy anvils stacked like coins - tips over beautifully.
function spawnAnvilTower(yard, x, z, count, rand) {
  const H = 0.55;
  for (let i = 0; i < count; i++) {
    yard.add({
      type: 'anvil',
      shape: 'box',
      size: [1.3, H, 0.9],
      position: [x + (rand() - 0.5) * 0.12, H / 2 + i * H, z],
      mass: 14,
      rotationY: (rand() - 0.5) * 0.2,
    });
  }
}

// A big wrecking ball resting on a fixed ramp, ready to roll.
function spawnRampBall(yard, x, z, rotZ, height) {
  yard.add({
    type: 'ramp',
    shape: 'box',
    size: [6, 0.4, 3],
    position: [x, height, z],
    mass: 0,
    rotationZ: rotZ,
    static: true,
  });
  const topX = x - Math.sin(rotZ) * 2.4;
  const topY = height + Math.cos(rotZ) * 2.4 + 0.6;
  yard.add({
    type: 'ball',
    shape: 'sphere',
    size: [1.2, 1.2, 1.2],
    position: [topX, topY, z],
    mass: 40,
  });
}

// A row of TNT charges marching along x, each with a little position jitter.
export function spawnTntChain(yard, x0, z0, count, spacing, rand) {
  for (let i = 0; i < count; i++) {
    yard.add({
      type: 'tnt',
      shape: 'box',
      size: [1, 1, 1],
      position: [x0 + i * spacing + (rand() - 0.5) * 0.3, 0.5, z0 + (rand() - 0.5) * 0.3],
      mass: 2,
      rotationY: (rand() - 0.5) * 0.5,
    });
  }
}

// ------------------------------------------------------------- builders
function buildGauntletExtras(yard, seed, rng) {
  spawnDominoSnake(yard, -8, -10, 10, rng);
  spawnCrateWall(yard, -4, -4, 3, rng);
  spawnCratePyramid(yard, 5, 2, 3, rng);
  spawnAnvilTower(yard, 8, -7, 3, rng);
  yard.add({ // keystone TNT tucked behind the anvils
    type: 'tnt', shape: 'box', size: [1, 1, 1],
    position: [8, 0.5, -9.5], mass: 2, rotationY: rng() * 0.4,
  });
  spawnRampBall(yard, 0, 10, -0.22, 1.8);
}

function buildTntAlleyExtras(yard, seed, rng) {
  for (const [x, z] of [[-9, -6], [-3, 0], [3, 6], [9, 12]]) {
    yard.add({ type: 'tnt', shape: 'box', size: [1, 1, 1], position: [x, 0.5, z], mass: 2 });
  }
  spawnDominoSnake(yard, -10, -12, 12, rng);
  spawnCrateStack(yard, 6, -8, rng);
  spawnAnvilTower(yard, -7, 6, 4, rng);
  yard.add({ // chain trigger between crates and anvils
    type: 'tnt', shape: 'box', size: [1, 1, 1],
    position: [0, 0.5, 3], mass: 2, rotationY: rng() * 3,
  });
  spawnRampBall(yard, -1, -14, 0.18, 2.0);
}

function buildTowerFallExtras(yard, seed, rng) {
  spawnCrateStack(yard, -6, 0, rng);
  spawnCrateStack(yard, 6, 0, rng);
  spawnAnvilTower(yard, 0, -8, 5, rng);
  spawnCrateWall(yard, 0, 8, 4, rng);
  spawnCratePyramid(yard, 0, -2, 4, rng);
  yard.add({
    type: 'tnt', shape: 'box', size: [1, 1, 1],
    position: [0, 0.5, -10.5], mass: 2, rotationY: rng() * 0.6,
  });
  spawnRampBall(yard, 11, -6, -0.25, 2.2);
}

function buildWreckCourseExtras(yard, seed, rng) {
  spawnDominoSnake(yard, -12, -12, 14, rng);
  spawnCrateWall(yard, -6, -2, 2, rng);
  spawnAnvilTower(yard, -1, 2, 3, rng);
  spawnCratePyramid(yard, 4, 5, 3, rng);
  spawnCrateStack(yard, 9, 9, rng);
  for (const [x, z] of [[-8, -8], [2, 0], [8, 6]]) {
    yard.add({ type: 'tnt', shape: 'box', size: [1, 1, 1], position: [x, 0.5, z], mass: 2, rotationY: rng() });
  }
  spawnRampBall(yard, 0, -16, 0.2, 1.6);
}

// Two anvil towers flanking a cluster of TNT crates in a compact yard.
function buildSabotageExtras(yard, seed, rng) {
  spawnAnvilTower(yard, -8, 0, 4, rng);
  spawnAnvilTower(yard, 8, 0, 4, rng);
  for (const [x, z] of [[-2, -2], [2, -2], [-2, 2], [2, 2], [0, 0]]) {
    yard.add({
      type: 'tnt',
      shape: 'box',
      size: [1, 1, 1],
      position: [x, 0.5, z],
      mass: 2,
      rotationY: rng() * Math.PI,
    });
  }
  spawnTntChain(yard, -5, 7, 4, 2.4, rng);
  yard.add({
    type: 'crate',
    shape: 'box',
    size: [1, 1, 1],
    position: [0, 1.5, 0],
    mass: 2.5,
    rotationY: (rng() - 0.5) * 0.1,
  });
}

// ------------------------------------------------------------- pack
export const SCENARIOS2 = {
  gauntlet: {
    name: 'Gauntlet',
    description: 'Domino snake, crate wall and anvil gates - punch through all of it.',
    gravity: -9.81,
    bounds: { width: 40, depth: 40 },
    extras: buildGauntletExtras,
  },
  tntAlley: {
    name: 'TNT Alley',
    description: 'A straight lane lined with powder kegs. One spark, one long boom.',
    gravity: -9.81,
    bounds: { width: 30, depth: 60 },
    extras: buildTntAlleyExtras,
  },
  towerFall: {
    name: 'Tower Fall',
    description: 'Twin stacks around an anvil spire. Topple the middle and watch it cascade.',
    gravity: -9.81,
    bounds: { width: 36, depth: 36 },
    extras: buildTowerFallExtras,
  },
  wreckCourse: {
    name: 'Wreck Course',
    description: 'Obstacle gauntlet from end to end: dominoes, walls, pyramids and kegs.',
    gravity: -9.81,
    bounds: { width: 44, depth: 50 },
    extras: buildWreckCourseExtras,
  },
  sabotage: {
    name: 'Sabotage',
    description: 'A compact yard: twin anvil towers flanking a cache of TNT crates. Light the fuse.',
    gravity: -9.81,
    bounds: { width: 40, depth: 24 },
    extras: buildSabotageExtras,
  },
};
