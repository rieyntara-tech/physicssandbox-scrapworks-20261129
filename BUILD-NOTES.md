# SCRAPWORKS — Build Notes

A wreckyard physics sandbox built for the makefun game jam. You get a junkyard
full of stacked crates, dominoes, towers, and TNT barrels, a toolbar of wrecking
tools (wrecking ball, cannon, gravity flips, slow motion, explosions), and a
camera that follows the carnage. The goal is simple: knock things over in the
most satisfying way possible.

## Build pipeline

There is deliberately no build step. The game is written as plain ES modules
under `game/src`, loaded directly by a static `index.html`. The only vendored
dependency is `matter.min.js`, a single minified physics engine file checked
into the tree, so the game runs from any dumb static file server with zero
tooling.

Screenshots for the dossier are captured from a real headless Chrome at a fixed
1280x720 viewport, then recompressed (quality-tuned JPEG) so every image lands
under the 256KB budget while staying readable.

`main.ts` is the packaging entry: it copies `game/` and `screenshots/` into an
output directory named by the `MAKEFUN_OUTPUT_DIR` environment variable, and
writes `dossier.json` alongside them. It imports only the vendored
`makefun-game` library plus Node 22 stdlib (`fs`, `path`, `url`) — no npm
dependencies to install.

## Module map

| Module | Owns |
| --- | --- |
| `config.js` | All tunable constants: gravity, densities, sizes, timers, camera limits. The single place to touch when balancing. |
| `world.js` | Builds the matter.js engine and ground, spawns scenario props, steps the simulation each tick. |
| `render.js` | Canvas drawing: ground, props, projectiles, and the visual layer that sits on top of raw matter bodies. |
| `input.js` | Mouse and keyboard: aim, fire, drag, tool selection hotkeys, pointer-to-world coordinate mapping. |
| `toolbar.js` | The on-screen tool palette UI: buttons, selected-tool highlight, cooldown shading. |
| `hud.js` | Score, combo counter, slow-mo indicator, and toasts for scenario events. |
| `effects.js` | Cosmetic-only flair: screen shake, debris particles, dust puffs, flash frames. Never touches the simulation. |
| `audio.js` | Fully synthesized WebAudio sounds (impacts, booms, whooshes) — no audio files shipped. |
| `scenarios.js` | Seeded prop layouts, part one: domino runs, crate towers, TNT cluster. |
| `scenarios2.js` | Seeded prop layouts, part two: ramps, pyramids, the big finale arrangement. |
| `wreck-cam.js` | Action camera: picks the most energetic body cluster and frames it with smoothing and clamped shake. |
| `leaderboard.js` | Local best-score tracking in localStorage with a graceful fallback when storage is unavailable. |
| `shots.js` | Drives the screenshot run: named shots, timing per shot, Chrome invocation and recompression. |

## Design decisions

- **2D matter.js over 3D.** The fun here is collapse chains and cannonball
  trajectories, which read perfectly in 2D. A 3D engine would have tripled the
  code and halved the polish per feature within the jam timeframe.
- **Synthesized WebAudio sounds.** Instead of hunting for license-safe audio
  assets, every sound is generated at runtime from oscillators and noise
  buffers. Small, dependency-free, and each impact pitch is derived from the
  actual collision impulse.
- **Seeded RNG scenarios.** Every layout is generated from a fixed seed, so the
  judge sees the same yard the developer tested. Seeds are logged to the dossier
  for reproducibility.
- **Defensive modules that no-op safely.** Audio, localStorage, and screenshot
  paths all feature-detect their environment and degrade to silent no-ops, so a
  headless or restricted embed never crashes the game.

## Tuning log

Values that moved more than once during playtesting:

- **Gravity:** default y = 1.0 felt floaty for heavy debris; settled at 1.4 for
  snappier collapses without making dominoes twitchy.
- **Masses:** crate density raised from 0.002 to 0.0035 so the wrecking ball
  scatters a stack instead of tunneling through it.
- **Domino aspect:** width-to-height ratio widened to 1:4 after 1:6 dominoes
  toppled from mere collision jitter.
- **TNT radius:** blast radius tuned from 120 to 180 px, with falloff so bodies
  near the center fly harder than fringe ones.
- **Slow-mo scale:** 0.25x timescale, lerped over 200ms in and out to avoid a
  jarring snap.
- **Shake cap:** camera shake amplitude clamped at 14 px; uncapped shake from
  multi-TNT chains made the frame unreadable.

## Verification checklist

- `node --check` passes for every `game/src/*.js` file.
- Static server serves all referenced assets with 200s (no 404s in the boot log).
- Browser boot test in headless Chrome: game reaches "ready" state with zero
  console errors or warnings.
- Screenshot QA: every dossier image opens, is 1280x720, and is under 256KB.
- Grader dry run executed twice end-to-end with fresh output directories,
  producing identical dossier seeds and valid `dossier.json` (schema-validated).
