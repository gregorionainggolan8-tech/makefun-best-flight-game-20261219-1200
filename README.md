# Skyline Courier: Dawn Run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/gregorionainggolan8-tech/makefun-best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/gregorionainggolan8-tech/makefun-best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Entry for the make.fun competition "Make the best flight game":
a complete, original flight game that plays offline in a desktop browser
from its own static files — no build step, no network request, no library.

One mail plane, one island dawn, four jobs before the fuel runs dry:
thread five glowing rings over the archipelago, drop the mail crate on the
village target (parachute and all), skim the low lake gate, then land
gently on the home runway. Throttle discipline matters — full power drinks
fuel, too little stalls the wing — and the hull pays for every scrape.
Chase view over seeded terrain with a lit instrument panel: attitude,
airspeed, altimeter, vertical speed, fuel, hull, throttle, compass,
minimap, and altitude / speed / heading on the HUD.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Controls: ←/→ or A/D bank, ↑/↓ climb and descend, W/S or mouse wheel
throttle, SPACE drops the crate, mouse drag steers, P pauses, M mutes,
R restarts.

## Layout

- `game/` — the playable game: `index.html` plus ES modules in `game/src/`
  (`config`, `terrain`, `flight`, `render3d`, `aircraft`, `hud`, `input`,
  `audio`, `shots`, `main`), one job each.
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with
  `vendor/makefun-game.ts`, unchanged from the kit.
- `screenshots/` — four real renders of the game (`?shot=cover|drop|gate|land`).
- `IDEAS.md` — the theme research behind the design.

Run the handover locally with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
