# SCRAPWORKS — Wreckyard Physics Sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rieyntara-tech/physicssandbox-scrapworks-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rieyntara-tech/physicssandbox-scrapworks-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A keyboard-and-mouse wreckyard physics sandbox built as a static, offline game (plain JS + vendored matter.js — no network requests, no build step needed to play).

- Play: serve `game/` with any static server and open `index.html`.
- 8 spawn tools (grab, crate, plank, ball, TNT, dummy, anvil, domino), 3 seeded wreckyards, wreck scoring, slow-mo wreck-cam, TNT chains, grab-and-throw physics.
- Screenshots in `screenshots/` (staged shots rendered by `index.html?shot=motion|collapse|build`).
- Design outline, controls and feature list: see [DOSSIER.md](DOSSIER.md).
- Rebuild hand-in artifacts: `MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed. See the full dossier for controls and features.
