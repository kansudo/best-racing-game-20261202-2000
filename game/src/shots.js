// Screenshot scenes for Emberline Circuit. Opening the game with
// ?shot=start, ?shot=race or ?shot=finish drops straight into a staged,
// deterministic moment of the race — the grid under the lights, a mid-race
// battle on lap 2, or the results screen — so the screenshots are real
// renders of the game's own code, taken in a browser.

import { gridSpot } from './physics.js';
import { pointAtS } from './track.js';

// Put a car at a lap fraction with a lateral offset, facing along the road.
function placeOnTrack(car, track, s, lateral, speed) {
  const p = pointAtS(track, s);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.speed = speed;
  car.velX = Math.cos(p.angle) * speed;
  car.velY = Math.sin(p.angle) * speed;
  car.trackIndex = track.points.indexOf(p);
  car.lastS = s;
  car.progress = (car.lap - 1) + s;
}

export function applyShot(state, shot) {
  const { track, cars, player } = state;
  state.shotMode = true;
  if (shot === 'start') {
    state.phase = 'countdown';
    state.countdownLights = 2;
    state.countdownGo = false;
    state.countdownT = 0;
    state.raceTime = 0;
    cars.forEach((car, i) => {
      const spot = gridSpot(track, i);
      car.x = spot.x;
      car.y = spot.y;
      car.angle = spot.angle;
      car.speed = 0;
      car.velX = 0;
      car.velY = 0;
      car.lap = 1;
      car.lastS = 0.99;
      car.progress = 0;
    });
    return;
  }
  if (shot === 'race') {
    state.phase = 'race';
    state.raceTime = 74.532;
    // A bunched mid-race fight: the player 3rd, two rivals just ahead, three
    // just behind, all on lap 2 through the S-bends.
    const spots = [
      { s: 0.415, lat: -18, speed: 380 },
      { s: 0.430, lat: 20, speed: 395 },
      { s: 0.408, lat: 6, speed: 375 },
      { s: 0.398, lat: -24, speed: 360 },
      { s: 0.390, lat: 24, speed: 355 },
      { s: 0.382, lat: 0, speed: 350 },
    ];
    // Order the cars by progress: rivals ahead of the player first.
    const order = [1, 2, 0, 3, 4, 5];
    cars.forEach((car, i) => {
      const spot = spots[order.indexOf(i)];
      car.lap = 2;
      car.lapStart = 38.1;
      car.bestLap = 36.214;
      car.lapTimes = [36.214];
      placeOnTrack(car, track, spot.s, spot.lat, spot.speed);
    });
    player.drifting = true; // a visible slide into the S-bend
    state.tyreMarks = [
      { x1: player.x - 90, y1: player.y + 26, x2: player.x - 30, y2: player.y + 18, life: 0.9 },
      { x1: player.x - 90, y1: player.y + 34, x2: player.x - 30, y2: player.y + 26, life: 0.9 },
    ];
    return;
  }
  if (shot === 'finish') {
    state.phase = 'finished';
    state.raceTime = 112.847;
    const spots = [
      { s: 0.06, lat: -10, speed: 120 },
      { s: 0.05, lat: 22, speed: 110 },
      { s: 0.045, lat: -26, speed: 100 },
      { s: 0.03, lat: 14, speed: 90 },
      { s: 0.02, lat: -16, speed: 80 },
      { s: 0.01, lat: 8, speed: 70 },
    ];
    cars.forEach((car, i) => {
      car.lap = 3;
      car.lapStart = 76.4;
      car.bestLap = 35.912;
      car.lapTimes = [36.214, 35.912];
      car.finished = true;
      placeOnTrack(car, track, spots[i].s, spots[i].lat, spots[i].speed);
    });
    player.bestLap = 35.912;
    state.topSpeed = 512;
    return;
  }
}
