# SCRAPWORKS — Wreckyard Physics Sandbox

**SCRAPWORKS — Wreckyard Physics Sandbox: spawn it, stack it, wreck it.** A keyboard-and-mouse physics sandbox played in desktop Chrome, built as plain static files (no build step, no network requests — every script, sound and font ships under `game/`).

## Design outline

You run a scrapyard. Three yards (SCRAP ALLEY, DOMINO ALLEY, CRANE YARD) are seeded scenes of stacked crates, plank frames, domino runs, TNT chains, anvils and ragdoll dummies, with three marked targets each. The loop is simple and deep: **spawn parts → stack or chain them → wreck them → get scored**. A wreck meter and wreck score reward you for taking the yard's targets down, and slow-mo lets you watch a collapse unfold frame by frame.

- **Effects with force:** every impact and blast pays off visually — debris bursts, sparks, smoke plumes, screen shake and flash drive a single juice layer (`effects.js`), so chaos always reads.
- **Fair chaos:** parts use per-material mass, friction and restitution (crates, planks, balls, dominoes, anvils, ragdolls), so stacks topple the way you expect; the sim is deterministic per seed.

## Controls

| Key / mouse | Action |
| --- | --- |
| `1`–`8` | Pick a tool: grab, crate, plank, ball, TNT, dummy, anvil, domino |
| Click / drag | Spawn the selected part, or grab and throw existing bodies |
| `X` | Blast near the cursor |
| `C` | Ignite TNT under the cursor |
| `Space` | Toggle slow-mo |
| `R` | Rebuild the yard (new seed) |
| `M` | Mute |

## Features

1. **8 spawnable tools** — grab, crate, plank, ball, TNT, ragdoll dummy, anvil and domino, each with its own material feel.
2. **3 seeded wreckyards** with distinct puzzles (domino runs, TNT chains, crane stacks) and 3 targets each.
3. **Wreck score + wreck meter** scoring system that rewards tearing targets down.
4. **Real-time debris, spark, smoke, shake and flash effects** on every impact and blast.
5. **Slow-motion wreck-cam** (Space) for watching collapses mid-flight.
6. **Grab-and-throw physics** — drag any body with the mouse and fling it.
7. **TNT chain reactions** — ignite one charge and watch chains propagate.
8. **Deterministic per-seed yards** (`R` reseeds) so every scene is reproducible.
9. **Original art, sound and music** — everything generated and vendored under `game/`, zero network calls.
10. **Staged shot mode** (`?shot=motion|collapse|build`) used to render the screenshots in `screenshots/` from the game's own code.

## Source layout

`game/index.html` + one file per job: `config.js`, `world.js` (simulation), `render.js`, `effects.js`, `hud.js`, `input.js`, `toolbar.js`, `shots.js`, `rng.js`, `main.js`. The dossier text lists them in load order.

## Reproduce

- Play: serve `game/` with any static server and open `index.html` in desktop Chrome.
- Screenshots: `index.html?shot=motion|collapse|build`.
- Hand-in artifacts: `MAKEFUN_OUTPUT_DIR=out node main.ts` → `out/game/`, `out/screenshots/`, `out/dossier.json`.
