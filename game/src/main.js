// Emberline Circuit: the game loop. Owns the race state — menu, countdown,
// racing, paused, finished — steps the player and the five rivals, keeps
// the camera on the player, and hands the world, the cars and the HUD to
// the renderer every frame.

import { createTrack } from './track.js';
import { createCar, stepCar, gridSpot, CAR_DEFS } from './physics.js';
import { createRivals, updateRival, racePosition, TOTAL_LAPS } from './opponents.js';
import { drawWorld, buildScenery } from './render.js';
import { drawHud } from './hud.js';
import { createAudio } from './audio.js';
import { createInput, insideButton } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const track = createTrack();
const scenery = buildScenery(track);
const audio = createAudio();
const input = createInput(canvas);

function freshCars() {
  const playerSpot = gridSpot(track, 0);
  const player = createCar(CAR_DEFS[0], playerSpot.x, playerSpot.y, playerSpot.angle);
  player.isPlayer = true;
  player.lastS = 0.99;
  const rivals = createRivals(track);
  return [player, ...rivals];
}

const state = {
  track,
  scenery,
  cars: freshCars(),
  player: null,
  phase: 'menu', // menu | countdown | race | paused | finished
  raceTime: 0,
  countdownT: 0,
  countdownLights: 0,
  countdownGo: false,
  position: 6,
  topSpeed: 0,
  tyreMarks: [],
  sparks: [],
  camera: { x: 0, y: 0, zoom: 1 },
  view: { w: 1280, h: 720 },
  shotMode: false,
  startButton: { x: 0, y: 0, w: 240, h: 56, label: 'Start race' },
  restartButton: { x: 0, y: 0, w: 240, h: 56, label: 'Race again' },
};
state.player = state.cars[0];

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w;
  canvas.height = h;
  state.view = { w, h };
  state.startButton.x = w / 2 - 120;
  state.startButton.y = h / 2 + 64;
  state.restartButton.x = w / 2 - 120;
  state.restartButton.y = h / 2 + 96;
}
window.addEventListener('resize', resize);
resize();

function startRace() {
  state.cars = freshCars();
  state.player = state.cars[0];
  state.tyreMarks = [];
  state.sparks = [];
  state.raceTime = 0;
  state.topSpeed = 0;
  state.position = 6;
  state.phase = 'countdown';
  state.countdownT = 0;
  state.countdownLights = 0;
  state.countdownGo = false;
  audio.ensure();
}

function finishRace() {
  state.phase = 'finished';
  state.player.finished = true;
  state.player.finishTime = state.raceTime;
}

input.onPause = () => {
  if (state.phase === 'race') state.phase = 'paused';
  else if (state.phase === 'paused') state.phase = 'race';
};
input.onRestart = () => {
  if (state.phase !== 'menu') startRace();
};
input.onAnyKey = () => {
  audio.ensure();
  if (state.phase === 'menu') startRace();
  else if (state.phase === 'finished') startRace();
};
input.onClick = (x, y) => {
  audio.ensure();
  if (state.phase === 'menu' && insideButton(x, y, state.startButton)) startRace();
  else if (state.phase === 'finished' && insideButton(x, y, state.restartButton)) startRace();
};

function step(dt) {
  const p = state.player;
  if (state.phase === 'countdown') {
    state.countdownT += dt;
    const lights = Math.min(3, Math.floor(state.countdownT / 0.7) + 1);
    if (lights !== state.countdownLights) {
      state.countdownLights = lights;
      audio.beep(false);
    }
    if (state.countdownT >= 2.1 && !state.countdownGo) {
      state.countdownGo = true;
      state.phase = 'race';
      audio.beep(true);
    }
    return;
  }
  if (state.phase !== 'race') return;

  state.raceTime += dt;
  const positions = racePosition(state.cars);
  state.position = positions.get(p);

  // Player.
  stepCar(p, input, track, dt, state.raceTime);
  state.topSpeed = Math.max(state.topSpeed, Math.abs(p.speed));
  if (p.lap > TOTAL_LAPS && !p.finished) finishRace();

  // Rivals.
  for (let i = 1; i < state.cars.length; i++) {
    const rival = state.cars[i];
    const rivalInput = updateRival(rival, track, p.progress);
    stepCar(rival, rivalInput, track, dt, state.raceTime);
    if (rival.lap > TOTAL_LAPS && !rival.finished) {
      rival.finished = true;
      rival.finishTime = state.raceTime;
    }
  }

  // Drift marks and scrape sparks, kept short so they read as fresh.
  for (const car of state.cars) {
    if (car.drifting) {
      const bx = car.x - Math.cos(car.angle) * 12;
      const by = car.y - Math.sin(car.angle) * 12;
      const px = Math.cos(car.angle + Math.PI / 2);
      const py = Math.sin(car.angle + Math.PI / 2);
      state.tyreMarks.push({ x1: bx + px * 7, y1: by + py * 7, x2: bx + px * 7 + car.velX * dt, y2: by + py * 7 + car.velY * dt, life: 1 });
      state.tyreMarks.push({ x1: bx - px * 7, y1: by - py * 7, x2: bx - px * 7 + car.velX * dt, y2: by - py * 7 + car.velY * dt, life: 1 });
    }
    if (car.scraping) {
      for (let k = 0; k < 2; k++) {
        state.sparks.push({
          x: car.x + (Math.random() - 0.5) * 20,
          y: car.y + (Math.random() - 0.5) * 20,
          color: Math.random() > 0.5 ? '#ffb020' : '#ffe9a8',
          life: 1,
        });
      }
    }
  }
  state.tyreMarks.forEach((m) => { m.life -= dt * 0.12; });
  state.tyreMarks = state.tyreMarks.filter((m) => m.life > 0).slice(-400);
  state.sparks.forEach((s) => { s.life -= dt * 3; });
  state.sparks = state.sparks.filter((s) => s.life > 0);

  audio.update(p.speed, p.drifting, p.scraping, true);
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  if (!state.shotMode) step(dt);

  // Camera: follow the player, a little ahead of the car, zooming out
  // slightly as speed rises so the road ahead stays visible.
  const p = state.player;
  const lookX = p.x + Math.cos(p.angle) * 90;
  const lookY = p.y + Math.sin(p.angle) * 90;
  state.camera.x += (lookX - state.camera.x) * Math.min(1, dt * 5);
  state.camera.y += (lookY - state.camera.y) * Math.min(1, dt * 5);
  const baseZoom = Math.min(state.view.w / 1500, state.view.h / 950);
  const speedZoom = 1 - Math.min(0.12, Math.abs(p.speed) * 0.0002);
  state.camera.zoom = baseZoom * speedZoom;

  drawWorld(ctx, state);
  drawHud(ctx, state);
  requestAnimationFrame(frame);
}

// A staged screenshot scene (?shot=start|race|finish) renders one frozen
// frame: place the cars, centre the camera on the player, draw once.
// Shot scenes use a closer zoom than open play so the cars and the track
// read at a glance in the screenshots.
const SHOT_ZOOM = { start: 1.3, race: 1.12, finish: 1.0 };
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  applyShot(state, shot);
  const p = state.player;
  state.camera.x = p.x + Math.cos(p.angle) * 90;
  state.camera.y = p.y + Math.sin(p.angle) * 90;
  const baseZoom = Math.min(state.view.w / 1500, state.view.h / 950);
  state.camera.zoom = baseZoom * (SHOT_ZOOM[shot] || 1);
  state.position = racePosition(state.cars).get(p);
  drawWorld(ctx, state);
  drawHud(ctx, state);
  window.__shotReady = true;
} else {
  window.__shotReady = true;
  requestAnimationFrame(frame);
}

// A small handle for play-testing in the browser console.
window.__ember = { state, startRace };
