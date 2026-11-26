[![Best Flight Game](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![Rank](https://make.fun/badge/best-flight-game-20261126-0057/Iruwae/best-flight-game-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![Reward](https://make.fun/badge/best-flight-game-20261126-0057/Iruwae/best-flight-game-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

# Golden Hour Ridge Run

A 3D flight game for the [best-flight-game-20261126-0057](https://make.fun/bounty/best-flight-game-20261126-0057)
bounty on make.fun — fly a little red prop plane through golden-hour mountain
country, thread glowing rings, drop supplies on the lakeside target, and bring
her home on the lit runway.

## How it plays

- **Ring Course** — fly 8 glowing rings in order against the clock.
- **Supply Drop** — drop a crate on the marked zone by the lake; the valley
  wind pushes it sideways, so lead the target.
- **Runway Landing** — take off, circle, and touch down under 150 km/h with
  fuel to spare. Hard impacts damage the airframe; a stall drops you out of
  the sky.

Throttle and pitch discipline matter: the flight model has lift, drag, a
stall below flying speed, fuel burn, and damage on rough touchdowns.

## Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ or W / S | Pitch |
| ← / → or A / D | Roll and turn |
| Shift / Ctrl | Throttle up / down |
| C | Cockpit / chase camera |
| Space | Drop crate (Supply Drop) / start |
| R | Restart |
| P | Pause |
| M | Mute |

Mouse drag looks around in the cockpit view. The cockpit has a lit
instrument panel — artificial horizon, altimeter, airspeed, heading compass
and fuel gauge — all drawn live from the flight state.

## The world

Procedural heightmap terrain (mountains, valleys, a river and a lake, fields
and a dirt road) with instanced trees and rocks, a lit runway with approach
lights, a gradient sky dome with a low sun, long shadows, drifting clouds and
distance haze — one warm golden-hour look throughout. Sound is synthesised
WebAudio only: engine hum follows throttle, wind follows speed, with a chime
for rings, a thud for landings and a sting for crashes.

## Running it

No network needed — every file lives under `game/`, including the vendored
minified three.js build. Serve the folder statically and open
`game/index.html`, e.g. `python3 -m http.server` from `game/`.

`?shot=chase|cockpit|valley|landing` loads a fixed deterministic scene for
screenshots. `main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page, HUD overlay and start screen
- `game/src/config.js` — all tuning constants
- `game/src/terrain.js` — heightmap, lake, river, trees, rocks, runway
- `game/src/sky.js` — sky dome, sun, clouds, haze
- `game/src/aircraft.js` — the built 3D plane
- `game/src/flight.js` — flight model
- `game/src/input.js` — keyboard and mouse
- `game/src/camera.js` — chase and cockpit cameras
- `game/src/hud.js` — DOM HUD and cockpit instruments
- `game/src/missions.js` — the three missions
- `game/src/audio.js` — synthesised sound
- `game/src/main.js` — loop and state machine
- `game/src/shots.js` — deterministic screenshot scenes
- `game/vendor/three.module.min.js` — vendored minified three.js
- `screenshots/` — four real renders of the game
- `main.ts` — the hand-in program
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged
