# Button Harbor Curling Club

![competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)
![rank](https://make.fun/badge/best-curling-game-20261228-2125/jephanz/curling-game-20261229/rank.svg)
![reward](https://make.fun/badge/best-curling-game-20261228-2125/jephanz/curling-game-20261229/reward.svg)

A complete curling match in the browser, built for the
[make.fun](https://make.fun) best curling game bounty. You skip the Coral
rink against Marlowe of Teal over four ends on a harbour-night sheet:
draw to the button, guard the centre line, freeze, take out, peel — and
sweep like the end depends on it, because it does.

## How to play

- **Aim** with the mouse or arrow keys; the dotted line previews the curl.
- **Q / E** sets the handle — the stone bends late as it slows.
- **Hold Space or mouse** to charge weight (guard / draw / hit / peel
  zones are marked on the meter), release to throw.
- **Sweep** while your stone slides: hold Space or mouse and wiggle.
  Brooms cut the drag and straighten the line, leaving a brush trail.
- Closest stone to the button scores; every counter inside the opponent's
  best counts. The hammer (last stone) passes to the team that was scored
  on; a blanked end keeps it.
- **1–3** difficulty (Marlowe plans her shots by simulating the physics),
  **H** help, **P** pause, **M** mute, **R** restart.

Sound is synthesised with WebAudio — granite clacks, ice rumble, broom
swishes, harbour bells. No assets, no network: static files under `game/`.

## Run it

Serve the `game/` folder with any static server and open `index.html`,
or from the repository root:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Hand-in: `MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and
`screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/src/config.js` — rink geometry, teams, tuning
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring
- `game/src/ai.js` — Marlowe's shot search over the real physics
- `game/src/render.js` — sheet, house, stones, brush trail, scoreboard
- `game/src/audio.js` — WebAudio sound bank
- `game/src/main.js` — match flow, input, game loop

MIT licensed. Original name, art and sounds.
