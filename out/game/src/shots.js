// Staged screenshot scenes (?shot=<name>): each scene builds a yard, runs a
// short scripted sequence deterministically from the seed, then freezes the
// frame the screenshot should capture. The page never needs a human press
// for any shot; the main loop just renders whatever stage is active.
import { CONFIG } from './config.js';
import { Yard } from './world.js';

const SCENES = {
  // 1) Cover: busy yard — tower being blasted, crates and debris mid-air,
  //    ragdoll flying, toolbar + HUD all visible.
  motion(ctx, ui, fx, seed) {
    const yard = new Yard(seed);
    // Warm the sim so initial settle looks natural, then pop the tower.
    runSteps(yard, 70);
    const H = CONFIG.canvasHeight;
    yard.explode(330, H - 260, { force: 0.45 });
    runSteps(yard, 7);
    yard.makePart('crate', 620, 90, 0.5);
    yard.makePart('ball', 700, 40, 0);
    yard.makePart('ball', 300, 200, 0);
    yard.makePart('barrel', 560, 160, 0.3);
    yard.makePart('crate', 260, 60, 0.9);
    // Mid-air debris train across the middle of the yard so the cover reads
    // as one violent moment, not a few floaters.
    yard.makePart('crate', 420, 300, -0.4);
    yard.makePart('plank', 500, 380, 0.5);
    yard.makePart('ball', 560, 300, 0);
    yard.makePart('domino', 470, 450, 0.8);
    yard.makePart('crate', 410, 520, -0.7);
    runSteps(yard, 5);
    fx.burst(330, H - 260, '#ffb347', 46, { speed: 9, size: 9, lift: 3 });
    fx.burst(330, H - 260, '#ff6b3d', 26, { speed: 12, size: 5, spark: true });
    fx.burst(330, H - 260, '#5a5a5a', 18, { speed: 4, size: 12, lift: 5, gravity: -0.06, life: 1.4 });
    fx.burst(640, 430, '#ffd76b', 14, { speed: 7, size: 6, lift: 2 });
    fx.shake = 18;
    fx.flash = 0.12;
    yard.cleared = false; // the cover shows the fight, not the trophy
    return { yard, ui: { ...ui, tool: 'barrel' } };
  },


  // 2) Mid-collapse: chain of TNT blowing both silos apart, crates mid-air.
  collapse(ctx, ui, fx, seed) {
    const yard = new Yard(seed);
    runSteps(yard, 60);
    const H = CONFIG.canvasHeight;
    // Plant extra TNT against both structures, then light the lot.
    yard.makePart('barrel', 300, H - 150, 0);
    yard.makePart('barrel', 360, H - 150, 0);
    yard.makePart('barrel', 850, H - 150, 0);
    yard.makePart('barrel', 910, H - 150, 0);
    runSteps(yard, 8);
    // Staged blast: make the structure tough so it collapses into flying
    // pieces instead of shattering away.
    for (const b of yard.parts) if (b.plugin) b.plugin.hp = 99999;
    yard.igniteAll();
    for (let i = 0; i < 62; i++) yard.step();
    runSteps(yard, 0);
    yard.makePart('crate', 380, 260, 0.6);
    yard.makePart('ball', 800, 180, 0);
    yard.makePart('crate', 900, 120, 0.3);
    runSteps(yard, 4);
    yard.cleared = false;
    fx.shake = 26;
    fx.flash = 0.25;
    fx.burst(640, 520, '#ff6b3d', 46, { speed: 10, spark: true });
    fx.burst(640, 520, '#ffb347', 30, { speed: 8, size: 8, lift: 2 });
    return { yard, ui: { ...ui, tool: 'grab' } };
  },

  // 3) The build: player's contraption — a domino run + ramp + wrecking ball
  //    the player stacked, captured right as it tips the first domino.
  build(ctx, ui, fx, seed) {
    const yard = new Yard(seed);
    runSteps(yard, 60);
    const H = CONFIG.canvasHeight;
    // Player-built structure: a plank ramp on crates feeding into dominoes.
    yard.makePart('crate', 180, H - 134, 0);
    yard.makePart('plank', 260, H - 176, -0.25);
    yard.makePart('ball', 150, H - 210, 0);
    for (let i = 0; i < 6; i++) yard.makePart('domino', 360 + i * 56, H - 92, 0);
    yard.makePart('anvil', 700, H - 160, 0);
    runSteps(yard, 34);
    return { yard, ui: { ...ui, tool: 'domino' } };
  },
};

function pickTarget(yard) {
  const live = yard.targets.filter((t) => yard.parts.includes(t));
  return live[0] || null;
}

function runSteps(yard, n) {
  for (let i = 0; i < n; i++) yard.step();
}

export function stageScene(query, seed) {
  const name = query || 'motion';
  return { name, make: SCENES[name] || SCENES.motion };
}
