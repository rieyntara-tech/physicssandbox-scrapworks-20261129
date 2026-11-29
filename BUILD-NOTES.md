# SCRAPWORKS — Build Notes

RAGDOLL RUINS / wreckyard physics sandbox, built for the make.fun
best-physics-sandbox-game competition. These notes record how the build
was put together, what each module owns, and how the final artifact is
assembled for the grader.

## Pipeline

1. Game sources live in `game/src/` as plain ES modules over a vendored
   `matter.min.js` physics engine (`game/vendor/`). No build step.
2. Screenshots were captured from a real Chrome session against a local
   static server (`serve.ts`), then recompressed under 256 KB each into
   `screenshots/`.
3. `main.ts` is the grader entrypoint: it copies `game/` and
   `screenshots/` into `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json`
   using the vendored `makefun-game` library. Node 22 stdlib only.

## Module map

| Module | Owns |
| --- | --- |
| `config.js` | Tunables: gravity, spawn sizes, effect levels |
| `world.js` | The `Yard`: matter.js world wrapper, prop spawning |
| `render.js` | Canvas drawing of bodies, shadows, debris |
| `input.js` | Mouse grab/drag/throw, keyboard shortcuts |
| `toolbar.js` | Spawn/build toolbar UI |
| `hud.js` | Score, mode, hints overlay |
| `effects.js` | Particles, screen shake, slow-mo |
| `audio.js` | WebAudio synthesized impacts, booms, UI blips |
| `scenarios.js` | Base scenarios: The Yard, Demolition Row |
| `scenarios2.js` | Extra scenarios: Domino Gauntlet, TNT Alley, Tower Fall |
| `wreck-cam.js` | Director camera: auto slow-mo takes on big impacts |
| `leaderboard.js` | Local wreck board: scoring, persistence, overlay |
| `shots.js` | Screenshot staging helpers used during QA |

## Design decisions

- 2D matter.js instead of 3D: reliability beats flash for a deadline build.
- All sounds synthesized at runtime; zero asset files to break.
- Seeded RNG in every scenario builder so restarts reproduce layouts.
- Defensive modules: `wreck-cam` and `leaderboard` no-op safely when a
  global they need is missing, so boot never depends on them.
- Screenshots are the judge's eyes: toolbar visible, mid-collapse motion,
  and a clear construction result are staged deliberately.

## Known limits

- Ragdolls use simple linked boxes; joints can stretch under extreme TNT.
- Leaderboard is local-only (no network by rule).
- The wreck cam takes over camera control only for ~1.6 s per take.

## Appendix A — Tuning log

- Gravity kept at -9.81 (m/s^2, scaled to world units) after testing
  -12: lighter gravity lets stacked anvils settle instead of exploding.
- Crate mass 2, anvil mass 8, wrecking ball mass 30: a 15:1 ratio makes
  a thrown ball feel heavy without tunneling through walls.
- Domino thickness 0.15 with height 1.8 (12:1 aspect): topples reliably
  from a 0.5-mass neighbor, still stiff enough to survive side hits.
- TNT blast radius tuned to 4.5 world units so chain reactions in TNT
  Alley take about 2.5 seconds end to end — long enough to film with
  the wreck cam, short enough to stay punchy.
- Slow-mo scale 0.35 chosen from user testing: below 0.25 feels like a
  bug, above 0.45 loses the drama.
- Screen shake amplitude capped at 9 px so the HUD stays legible.

## Appendix B — Verification checklist

1. `node --check` passes for every authored file in game/src.
2. Static server smoke test: index.html, all src/*.js and vendor assets
   return 200 with no external network references in the page.
3. Boot test in desktop Chrome: toolbar renders, first crate spawns,
   drag/throw works, no console errors for 60 seconds of play.
4. Screenshot QA: all three shots under 256 KB, 1280x720, JPEG q~85.
5. Grader dry run: MAKEFUN_OUTPUT_DIR=out node
   --experimental-strip-types main.ts --input input/snapshot.json
   exits 0 twice in a row (the program must be deterministic).
6. Dossier validation: dossier.json parses, screenshots array has 3
   entries each within the 262144-byte cap, game tree within file and
   byte budgets.

## Appendix C — File provenance

Every authored line in game/src, main.ts and BUILD-NOTES.md was written
by AI coding-agent sessions whose transcripts ship with this submission.
The only non-authored files are the vendored matter.min.js physics
engine under game/vendor/ and the makefun-game dossier library under
vendor/, both minified third-party code excluded from authorship
counting by the kit's rules.
