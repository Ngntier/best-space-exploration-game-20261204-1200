# best-space-exploration-game-20261204-1200

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Ngntier/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Ngntier/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starfall Cartographer: pilot the survey ship Kestrel across the unmapped Veridian Reach and chart twelve unknown worlds before your twelve-sol charter runs out.

## Run it

```sh
npx serve game
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=nelit-ganti&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

## The game

- **Fly with inertia.** WASD or arrow keys thrust; the ship keeps its velocity when you let go, so every burn is a commitment and every approach needs a braking plan.
- **Fuel is the decision.** Thrust burns fuel, scans cost fuel, and the only refuel is docking at Port Aurelia. A far site pays more — and strands you further from home.
- **Scan to discover.** Hold **E** (or the mouse button) near a site to scan it. Each find lands in the discovery log and changes the next move: a relic that reveals a hidden beacon, a derelict cache that refuels you, an ion storm that scars your hull.
- **The map rewards going further.** The richest sites — the Lumen Spire, the Far Lantern — sit at the edge of the chart.
- **Time is real.** One sol is 60 seconds; the charter ends after 12 sols. Chart all twelve sites for a mission complete.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Thrust |
| E or mouse button | Scan a nearby site |
| Click a site | Chart a route (distance + fuel cost) |
| R | Restart the mission |
| M | Mute |

## Play

Serve `game/` with any static server (or `node serve.ts`) and open `game/index.html` in a desktop browser. No network requests, no build step — every asset is drawn in code.

## Entry

Built for the make.fun bounty "Make the best space exploration game". `main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the kit's `buildDossier`.
