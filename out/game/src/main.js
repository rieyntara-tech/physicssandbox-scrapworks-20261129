// Boot + main loop. Parses ?shot= and ?seed=, wires the yard to the canvas,
// the effects layer and the input handlers, then steps the simulation on a
// fixed 60Hz timestep. In shot mode it renders one staged frame and stops,
// so every screenshot is a deterministic render of the game's own code.
import { CONFIG } from './config.js';
import { Yard } from './world.js';
import { Effects } from './effects.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { setupInput } from './input.js';
import { buildToolbar } from './toolbar.js';
import { stageScene } from './shots.js';

const canvas = document.getElementById('yard');
const toolbarRoot = document.getElementById('toolbar');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = parseInt(params.get('seed') || '1337', 10) || 1337;

const ui = {
  tool: 'grab', slowmo: false, cursor: null, hoverBody: null,
  toolPreview: null, grabbing: false, grabBody: null, grabPoint: null, time: 0,
};
const fx = new Effects();

function selectTool(id) {
  ui.tool = id;
  toolbar.select(id);
}

function useToolAt(pos) {
  if (!pos) return;
  if (ui.tool === 'grab') return;
  const id = ui.tool === 'ragdoll' ? 'ragdoll' : ui.tool;
  const cfg = CONFIG.parts[id];
  const x = Math.max(30, Math.min(CONFIG.canvasWidth - 30, pos.x));
  const y = Math.max(30, pos.y);
  const body = yard.makePart(id, x, y, 0);
  fx.playSpawn();
  if (cfg && cfg.explosive) fx.burst(x, y, '#ffb347', 6, { speed: 2, size: 3, lift: 1 });
}

function explodeAt(pos) {
  if (!pos) return;
  yard.explode(pos.x, pos.y);
}

let toolbar;
const yardForInput = { get world() { return yard.world; }, bodyAt: (x, y) => yard.bodyAt(x, y) };
let yard = new Yard(seed);

toolbar = buildToolbar(toolbarRoot, selectTool, ui.tool);

setupInput(canvas, yardForInput, ui, {
  onGesture: () => fx.unlock(),
  onToolUse: useToolAt,
  onSelectTool: selectTool,
  onSlowmo: (on) => { ui.slowmo = on; },
  onExplodeAt: explodeAt,
  onIgniteAll: () => yard.igniteAll(),
  onNewYard: () => newGame(),
  onToggleMute: () => fx.toggleMute(),
});

function newGame() {
  const next = (yard.seed * 1664525 + 1013904223) >>> 0;
  yard = new Yard(next);
  yardForInput.bodyAt = (x, y) => yard.bodyAt(x, y);
  ui.grabbing = false; ui.grabBody = null;
  document.getElementById('scenario').textContent = yard.scenarioName;
}

const ctx = canvas.getContext('2d');
const stage = shotName ? stageScene(shotName, seed) : null;

if (stage) {
  // Staged frame: build the scene, render it once with HUD, freeze.
  const made = stage.make(ctx, ui, fx, seed);
  yard = made.yard;
  Object.assign(ui, made.ui, { tool: made.ui.tool || ui.tool });
  toolbar.select(ui.tool);
  const stats = yard.updateWreck();
  ui.time = 1200;
  // Advance the juice layer a few ticks so bursts bloom and flash decays
  // into a readable mid-action frame instead of a single spawn-point dot.
  for (let i = 0; i < 14; i++) fx.update(1 / 60);
  document.getElementById('scenario').textContent = yard.scenarioName;
  drawScene(ctx, yard, fx, ui);
  drawHud(ctx, stats, ui, yard, fx);
  window.__shotReady = true;
} else {
  document.getElementById('scenario').textContent = yard.scenarioName;
  let acc = 0;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(64, now - last);
    last = now;
    acc += dt;
    ui.time = now;
    const scale = ui.slowmo ? CONFIG.slowmoScale : 1;
    yard.engine.timing.timeScale = scale;
    let stats;
    while (acc >= 16.6667) {
      stats = yard.step(16.6667);
      acc -= 16.6667;
    }
    if (!stats) stats = yard.updateWreck();
    fx.update(dt / 1000);
    drawScene(ctx, yard, fx, ui);
    drawHud(ctx, stats, ui, yard, fx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
