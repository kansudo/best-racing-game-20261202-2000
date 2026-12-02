# Emberline Circuit

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/kansudo/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/kansudo/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down dusk grand prix for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000): three laps of the Emberline Circuit, six cars, one hairpin that punishes late braking.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). No network, no build step, vanilla JavaScript.

- **Drive:** ↑ / W accelerate, ↓ / S brake and reverse, ← → / A D steer. P pauses, R restarts, mouse clicks the menu buttons.
- **The race:** 3 laps, 6 cars. Grid start under countdown lights, then a bunched field — five AI rivals with their own pace who rubber-band to keep the race close all the way to the flag.
- **The circuit:** a long start straight, a tight hairpin, an S-bend and a fast sweeper. Brake early for the hairpin and carry speed through the S-bends; run wide and the grass drags you down, kiss the wall and you scrape sparks.
- **The feel:** drift slides leave tyre marks, speed lines streak the frame at full throttle, and a synthesised engine hum (WebAudio, no audio files) rises with your speed.
- **The readouts:** lap counter and position top left, speed in km/h and race time top right, a live minimap bottom right, best lap on the results screen.

## Structure

- `game/src/track.js` — the circuit: Catmull-Rom loop, centreline queries
- `game/src/physics.js` — car handling, drift, off-track drag, wall scrape, lap counting
- `game/src/opponents.js` — rival drivers, corner braking, rubber-banding
- `game/src/render.js` — canvas drawing: road, scenery, cars by silhouette, effects
- `game/src/hud.js` — lap, position, speed, timer, minimap, menus, results
- `game/src/audio.js` — synthesised engine and skid sounds (WebAudio)
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — staged screenshot scenes (`?shot=start|race|finish`)
- `game/src/main.js` — race state machine and game loop

Screenshots under `screenshots/` are real renders of the game's own code, taken in headless Chrome: the grid under the lights, a mid-race battle on lap 2, and the results screen.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
