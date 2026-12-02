// Car physics for Emberline Circuit: arcade handling with a real difference
// between braking early and braking late. A car has speed along its heading,
// steering that bites harder the slower you go, drift when you throw it into
// a corner too fast, grip loss and drag on the grass, and a wall scrape that
// costs speed and throws sparks.

import { nearestOnTrack, pointAtS } from './track.js';

export const CAR_LENGTH = 34;
export const CAR_WIDTH = 18;

// Distinct cars: different top speed, acceleration and grip, so each plays
// differently and the field spreads out on merit, not on looks alone.
export const CAR_DEFS = [
  { name: 'Ember', color: '#ffb020', dark: '#c47a00', top: 520, accel: 300, grip: 3.4, shape: 'wheeler' },
  { name: 'Crimson GT', color: '#e5484d', dark: '#8f1d20', top: 505, accel: 285, grip: 3.2, shape: 'coupe' },
  { name: 'Azure', color: '#3e9bff', dark: '#1c5cb8', top: 495, accel: 295, grip: 3.5, shape: 'hatch' },
  { name: 'Jade', color: '#3ddc84', dark: '#1d7a44', top: 485, accel: 310, grip: 3.1, shape: 'pickup' },
  { name: 'Violet', color: '#9b7bff', dark: '#5b3fd4', top: 515, accel: 275, grip: 3.0, shape: 'gt' },
  { name: 'Coral', color: '#ff7a59', dark: '#b83a1e', top: 490, accel: 300, grip: 3.6, shape: 'compact' },
];

export function createCar(def, x, y, angle) {
  return {
    def,
    x, y, angle,
    speed: 0,
    velX: 0, velY: 0,
    steer: 0,
    drifting: false,
    offTrack: false,
    scraping: false,
    trackIndex: 0,
    lap: 1,
    progress: 0, // laps completed * 1 + s along the lap
    lastS: 0,
    checkpoint: false, // passed the far side of the lap
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    distance: 0,
  };
}

export function stepCar(car, input, track, dt, raceTime) {
  const def = car.def;

  // Throttle and brake.
  if (input.up) car.speed += def.accel * dt;
  if (input.down) {
    if (car.speed > 20) car.speed -= 520 * dt; // brake
    else car.speed -= 160 * dt; // reverse, capped below
  }
  if (!input.up && !input.down) car.speed -= Math.sign(car.speed) * 60 * dt;
  if (car.speed > def.top) car.speed = def.top;
  if (car.speed < -140) car.speed = -140;
  if (Math.abs(car.speed) < 4 && !input.up && !input.down) car.speed = 0;

  // Steering: full lock at low speed, gentle at full speed; drift when the
  // wheel is hard over at speed — the back steps out and the car slides.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 220);
  const steerTarget = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  car.steer += (steerTarget - car.steer) * Math.min(1, dt * 10);
  const steerAuthority = (3.0 - 1.5 * speedFactor) * def.grip / 3.3;
  let turnRate = car.steer * steerAuthority * (car.speed >= 0 ? 1 : -1);
  if (car.drifting) turnRate *= 1.35; // a slide rotates the car harder
  car.angle += turnRate * dt * Math.min(1, Math.abs(car.speed) / 60 + 0.25);

  const hardCorner = Math.abs(car.steer) > 0.75 && Math.abs(car.speed) > 300;
  car.drifting = hardCorner;
  const slide = car.drifting ? 0.86 : 0.97; // drift keeps more sideways velocity

  // Velocity: mostly along the heading, with a little of the old velocity
  // kept sideways so a drift visibly slides.
  const dirX = Math.cos(car.angle);
  const dirY = Math.sin(car.angle);
  const fwd = car.velX * dirX + car.velY * dirY;
  const latX = car.velX - fwd * dirX;
  const latY = car.velY - fwd * dirY;
  const newFwd = fwd + (car.speed - fwd) * Math.min(1, dt * (car.drifting ? 5 : 11));
  car.velX = dirX * newFwd + latX * Math.pow(slide, dt * 60);
  car.velY = dirY * newFwd + latY * Math.pow(slide, dt * 60);

  car.x += car.velX * dt;
  car.y += car.velY * dt;
  car.distance += Math.hypot(car.velX, car.velY) * dt;

  // Track position: on the road, on the grass, or scraping the wall.
  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  const absLat = Math.abs(near.lateral);
  car.offTrack = absLat > track.halfWidth;
  if (car.offTrack) {
    // Grass drags hard; the wall stops you.
    car.speed *= Math.pow(0.35, dt);
    car.velX *= Math.pow(0.45, dt);
    car.velY *= Math.pow(0.45, dt);
    const wallAt = track.halfWidth + 26;
    if (absLat > wallAt) {
      car.scraping = true;
      const p = near.point;
      const nx = Math.cos(p.angle + Math.PI / 2);
      const ny = Math.sin(p.angle + Math.PI / 2);
      const side = Math.sign(near.lateral) || 1;
      car.x = p.x + nx * side * wallAt;
      car.y = p.y + ny * side * wallAt;
      const intoWall = car.velX * nx * side + car.velY * ny * side;
      if (intoWall > 0) {
        car.velX -= nx * side * intoWall * 1.4;
        car.velY -= ny * side * intoWall * 1.4;
        car.speed *= 0.82;
      }
    } else {
      car.scraping = false;
    }
  } else {
    car.scraping = false;
  }

  // Lap counting: crossing the start line only counts after the car has
  // passed the far side of the circuit (checkpoint), so cutting the loop
  // across the infield never scores a lap.
  const s = near.s;
  if (s > 0.45 && s < 0.55) car.checkpoint = true;
  if (car.lastS > 0.72 && s < 0.28) {
    if (car.checkpoint) {
      car.checkpoint = false;
      car.lap += 1;
      const lapTime = raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lapStart = raceTime;
    }
  }
  car.lastS = s;
  car.progress = (car.lap - 1) + s;
  return near;
}

// Place a car on the grid: slot 0 at the front, two cars per row.
export function gridSpot(track, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  const back = 0.995 - row * 0.012;
  const p = pointAtS(track, back);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  return {
    x: p.x + nx * side * 26,
    y: p.y + ny * side * 26,
    angle: p.angle,
  };
}
