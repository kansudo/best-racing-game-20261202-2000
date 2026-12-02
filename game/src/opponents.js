// Rival drivers for Emberline Circuit. Each AI steers toward a point ahead
// of it on the racing line, brakes for corners by their curvature, and runs
// its own pace — then rubber-banding pulls the field back together: a rival
// far ahead of the player eases off, one far behind finds a little extra, so
// the race stays close for all three laps instead of spreading out.

import { createCar, gridSpot, CAR_DEFS } from './physics.js';
import { pointAtS, curveAtS } from './track.js';

const TOTAL_LAPS = 3;

export function createRivals(track) {
  // Player takes def 0 (Ember); rivals take the other five defs.
  const defs = [1, 2, 3, 4, 5];
  return defs.map((d, i) => {
    const spot = gridSpot(track, i + 1);
    const car = createCar(CAR_DEFS[d], spot.x, spot.y, spot.angle);
    car.ai = true;
    car.raceOffset = (i - 2) * 14; // each rival holds its own line
    return car;
  });
}

// How fast this rival wants to go right now: slow for the corner ahead,
// faster on the straights, then rubber-banded toward the player.
function aiDesiredSpeed(car, track, playerProgress) {
  const ahead = curveAtS(track, car.progress - Math.floor(car.progress) + 0.045);
  const corner = Math.min(1, Math.abs(ahead) * 2.2);
  let want = car.def.top * (1 - 0.35 * corner);
  // Rubber band: the gap is measured in lap fractions, about 900 units each.
  // Rivals chase hard when they fall behind, and ease off only a little when
  // they pull ahead — the field stays close without handing anyone the win.
  const gap = playerProgress - car.progress;
  if (gap > 0.12) want *= 1.14; // rival well behind: chase hard
  else if (gap > 0.04) want *= 1.08; // rival behind: chase
  else if (gap < -0.12) want *= 0.93; // rival well ahead: ease off a little
  else if (gap < -0.04) want *= 0.97; // rival ahead: ease off slightly
  return want;
}

export function updateRival(car, track, playerProgress) {
  const s = ((car.progress - Math.floor(car.progress)) + 1) % 1;
  const lookAhead = 0.018 + Math.min(0.02, Math.abs(car.speed) * 0.00003);
  const target = pointAtS(track, s + lookAhead);
  const nx = Math.cos(target.angle + Math.PI / 2);
  const ny = Math.sin(target.angle + Math.PI / 2);
  const tx = target.x + nx * car.raceOffset;
  const ty = target.y + ny * car.raceOffset;

  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;

  const want = aiDesiredSpeed(car, track, playerProgress);
  const input = {
    up: car.speed < want,
    down: car.speed > want + 60,
    left: diff < -0.06,
    right: diff > 0.06,
  };
  // Gentle nudge away from the car directly ahead so rivals do not stack.
  return input;
}

export function racePosition(cars) {
  const order = [...cars].sort((a, b) => b.progress - a.progress);
  const pos = new Map();
  order.forEach((c, i) => pos.set(c, i + 1));
  return pos;
}

export { TOTAL_LAPS };
