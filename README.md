# Aurora Kart Cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/line-gram/aurora-kart-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/line-gram/aurora-kart-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A pseudo-3D night-time arctic kart racer set beneath shimmering aurora skies over a frozen fjord village. Drift across icy blue tarmac flanked by red-and-white kerbs, glowing Nordic lanterns, snow-laden pines, and timber cabins as you battle 7 AI rivals across 3 high-speed laps.

Built for make.fun — best kart racer game bounty.

## How to Play

Serve the `game/` directory locally and open it in desktop Chrome:

```bash
node serve.ts
```

Then visit `http://localhost:8080`. Press **Start Race** (or hit **Enter** / **Space**) to launch into the 3-2-1-GO countdown from the 8-kart starting grid.

Complete 3 laps ahead of the pack. Hug corners, hold drift to charge mini-turbo boosts, hit glowing boost pads, collect item boxes, and look for the lantern-lit ice shortcut cutting across the inside of the hairpin!

## Controls

| Action | Keys / Input |
| --- | --- |
| Accelerate | `W` or `Arrow Up` |
| Brake / Reverse | `S` or `Arrow Down` |
| Steer Left / Right | `A` / `D` or `Arrow Left` / `Arrow Right` |
| Drift (charge mini-turbo) | Hold `Shift` or `Space` while steering |
| Use Held Item | `E`, `Ctrl`, or Left Mouse Click |
| Pause / Resume | `P` or `Escape` |
| Quick Restart | `R` |
| Toggle Audio Mute | `M` |

## Features

- **Pseudo-3D Road Engine**: Smooth closed-loop circuit with sweeping curves, hills, dips, parallax fjord mountains, animated aurora borealis ribbons, twinkling stars, and snow-dusted village props.
- **Drift & Mini-Turbo System**: Carve turns with `Shift` or `Space` to build Tier 1 (frost blue) and Tier 2 (aurora gold) drift sparks, releasing for a burst of mini-turbo speed.
- **5 Classic Kart Items**: Turbo Mushroom, Aurora Shield, Ice Slick, Homing Snowball, and Aurora Star — collected from spinning trackside item crystals by both player and AI rivals.
- **Hidden Hairpin Shortcut**: Spot the blue-lantern timber archway on the hairpin turn and cut across the packed-ice inner lane to shave valuable time off your lap.
- **7 Distinct AI Rivals**: Varied racing skill, mild rubber-banding, overtaking maneuvers, slick avoidance, and active item usage.
- **Full Race HUD**: Live position badge, lap counter, race timer, speedometer with boost/drift gauges, closed-loop minimap with racer dots, and real-time 8-racer standings tower.
- **Synthesized WebAudio**: Procedural engine pitch, drift crackles, boost whooshes, item chimes, countdown beeps, and victory jingle with zero external audio assets.
- **Deterministic Screenshot Presets**: Supports `?shot=grid`, `?shot=pack`, `?shot=boost`, and `?shot=finish` for reproducible captures of live gameplay states.
