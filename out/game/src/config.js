// SCRAPWORKS — global tuning constants. One number per behaviour so the
// whole sandbox can be rebalanced from this file alone.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 800,
  gravityY: 1,
  // Spawn tool palette (order = toolbar order, key = 1..N shortcut).
  tools: [
    { id: 'grab',    label: 'GRAB',    key: '1', hint: 'drag & throw bodies' },
    { id: 'crate',   label: 'CRATE',   key: '2', hint: 'wooden crate 44x44' },
    { id: 'plank',   label: 'PLANK',   key: '3', hint: 'long timber 140x14' },
    { id: 'ball',    label: 'BALL',    key: '4', hint: 'heavy steel ball' },
    { id: 'barrel',  label: 'TNT',     key: '5', hint: 'explosive barrel' },
    { id: 'ragdoll', label: 'DUMMY',   key: '6', hint: 'crash-test dummy' },
    { id: 'anvil',   label: 'ANVIL',   key: '7', hint: 'dense anvil block' },
    { id: 'domino',  label: 'DOMINO',  key: '8', hint: 'thin tipping slab' },
  ],
  // Physics material presets per part id.
  parts: {
    crate:  { w: 44, h: 44, density: 0.0012, friction: 0.5, restitution: 0.05, color: '#b5773a', color2: '#8a5423' },
    plank:  { w: 140, h: 14, density: 0.0010, friction: 0.4, restitution: 0.1, color: '#d2a15c', color2: '#9c6f33' },
    ball:   { r: 21, density: 0.004, friction: 0.1, restitution: 0.45, color: '#9fb3c8', color2: '#5c7089' },
    barrel: { w: 34, h: 46, density: 0.0014, friction: 0.6, restitution: 0.05, color: '#d9483b', color2: '#8f2a22', explosive: true },
    anvil:  { w: 56, h: 34, density: 0.008, friction: 0.7, restitution: 0.02, color: '#5a616e', color2: '#31363f' },
    domino: { w: 12, h: 60, density: 0.002, friction: 0.55, restitution: 0.02, color: '#4d8fd3', color2: '#2c5c8f' },
  },
  explosion: {
    radius: 190,
    force: 0.42,        // impulse per unit distance falloff
    fuseMs: 900,        // TNT fuse before it blows
    chainDelayMs: 120,  // cascade delay when blast reaches another TNT
    shake: 26,
  },
  wreckMeterTarget: 100,  // metre percent to clear the yard
  slowmoScale: 0.28,      // engine timeScale while Space is held
  particleLimit: 420,
  maxBodies: 260,         // soft cap; oldest spawned parts recycle
};
