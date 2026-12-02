// Drawing for Emberline Circuit: the world, the cars and the race effects.
// Everything is canvas vector art, no images — the dusk palette (deep green
// infield, warm asphalt, amber light) is the game's look, and each car is
// told apart by its silhouette, not just its colour.

import { CAR_LENGTH, CAR_WIDTH } from './physics.js';

// Pre-grown scenery, seeded so the same trees and stands appear every run.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildScenery(track) {
  const rand = mulberry32(20261202);
  const trees = [];
  const stands = [];
  for (let i = 0; i < 260; i++) {
    const x = 60 + rand() * 2480;
    const y = 60 + rand() * 1580;
    const near = nearestSample(track, x, y);
    if (near.dist < 150) continue; // keep the road and its runoff clear
    trees.push({ x, y, r: 12 + rand() * 14, shade: rand() });
  }
  // One grandstand on the outside of the main straight, facing the track.
  stands.push({ x: 1050, y: 1480, w: 420, h: 64, angle: 0 });
  return { trees, stands };
}

function nearestSample(track, x, y) {
  let best = Infinity;
  let bi = 0;
  const pts = track.points;
  for (let i = 0; i < pts.length; i += 4) {
    const dx = pts[i].x - x;
    const dy = pts[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < best) { best = d; bi = i; }
  }
  return { dist: Math.sqrt(best), index: bi };
}

export function drawWorld(ctx, state) {
  const { track, camera, tyreMarks, sparks } = state;
  const pts = track.points;
  ctx.save();
  ctx.translate(state.view.w / 2, state.view.h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Grass: deep dusk green with mown bands.
  ctx.fillStyle = '#2c5a2e';
  ctx.fillRect(camera.x - 1400, camera.y - 1000, 2800, 2000);
  ctx.fillStyle = '#2a552c';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(camera.x - 1400, camera.y - 1000 + i * 220, 2800, 110);
  }
  // Infield tyre wall and scattered trees.
  drawScenery(ctx, state);

  // The road: wide dark asphalt, pale edge lines, red-white kerbs on the
  // corners, a dashed centre line.
  drawRoad(ctx, track);

  // Start/finish gantry and the checkered line.
  drawStartLine(ctx, track);

  // Tyre marks left by drifting cars, fading with time.
  for (const m of tyreMarks) {
    ctx.strokeStyle = `rgba(12, 12, 14, ${m.life * 0.55})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }

  // Cars, slowest first so the leaders draw on top.
  const cars = [...state.cars].sort((a, b) => a.progress - b.progress);
  for (const car of cars) drawCar(ctx, car);

  // Scrape sparks and off-track dust.
  for (const s of sparks) {
    ctx.fillStyle = s.color;
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Speed lines at the screen edge when the player is flat out.
  if (state.player.speed > 380 && state.phase === 'race') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2;
    const v = state.view;
    for (let i = 0; i < 10; i++) {
      const y = ((i * 97 + state.raceTime * 900) % (v.h + 80)) - 40;
      const len = 30 + state.player.speed * 0.08;
      ctx.beginPath();
      ctx.moveTo(6, y);
      ctx.lineTo(6 + len, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(v.w - 6, y);
      ctx.lineTo(v.w - 6 - len, y);
      ctx.stroke();
    }
  }
}

function drawScenery(ctx, state) {
  const { scenery } = state;
  for (const t of scenery.trees) {
    ctx.fillStyle = t.shade > 0.5 ? '#1f4d24' : '#27632b';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a3f1e';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of scenery.stands) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = '#3a3f4a';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
    ctx.fillStyle = '#ffb020';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, 8);
    ctx.fillStyle = '#23262e';
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(-s.w / 2 + 12 + i * 58, -s.h / 2 + 16, 34, 12);
    }
    ctx.restore();
  }
}

function drawRoad(ctx, track) {
  const pts = track.points;
  const path = (offset) => {
    ctx.beginPath();
    for (let i = 0; i <= pts.length; i++) {
      const p = pts[i % pts.length];
      const nx = Math.cos(p.angle + Math.PI / 2) * offset;
      const ny = Math.sin(p.angle + Math.PI / 2) * offset;
      if (i === 0) ctx.moveTo(p.x + nx, p.y + ny);
      else ctx.lineTo(p.x + nx, p.y + ny);
    }
    ctx.closePath();
  };
  // Runoff apron, then asphalt.
  ctx.fillStyle = '#8a7f6a';
  path(track.halfWidth + 16);
  ctx.fill();
  ctx.fillStyle = '#33373e';
  path(track.halfWidth);
  ctx.fill();
  // Edge lines.
  ctx.strokeStyle = '#e8e4d8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    const nx = Math.cos(p.angle + Math.PI / 2) * (track.halfWidth - 5);
    const ny = Math.sin(p.angle + Math.PI / 2) * (track.halfWidth - 5);
    if (i === 0) ctx.moveTo(p.x + nx, p.y + ny);
    else ctx.lineTo(p.x + nx, p.y + ny);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    const nx = Math.cos(p.angle + Math.PI / 2) * -(track.halfWidth - 5);
    const ny = Math.sin(p.angle + Math.PI / 2) * -(track.halfWidth - 5);
    if (i === 0) ctx.moveTo(p.x + nx, p.y + ny);
    else ctx.lineTo(p.x + nx, p.y + ny);
  }
  ctx.closePath();
  ctx.stroke();
  // Kerbs on the corners: red and white blocks where the road bends hard.
  for (let i = 0; i < pts.length; i += 2) {
    const p = pts[i];
    if (Math.abs(p.curve) < 0.055) continue;
    const side = Math.sign(p.curve);
    const nx = Math.cos(p.angle + Math.PI / 2) * side * (track.halfWidth + 8);
    const ny = Math.sin(p.angle + Math.PI / 2) * side * (track.halfWidth + 8);
    ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? '#d23b2e' : '#f2ede0';
    ctx.save();
    ctx.translate(p.x + nx, p.y + ny);
    ctx.rotate(p.angle);
    ctx.fillRect(-7, -8, 14, 16);
    ctx.restore();
  }
  // Dashed centre line.
  ctx.strokeStyle = 'rgba(232, 228, 216, 0.5)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawStartLine(ctx, track) {
  const p = track.startPoint;
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  const hw = track.halfWidth;
  // Checkered line across the road.
  const cells = 10;
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 === 0 ? '#111' : '#f5f2e8';
      const along = -6 + j * 6;
      const across = -hw + (i * 2 * hw) / cells;
      ctx.save();
      ctx.translate(p.x + Math.cos(p.angle) * along + nx * across, p.y + Math.sin(p.angle) * along + ny * across);
      ctx.rotate(p.angle);
      ctx.fillRect(0, 0, 6, (2 * hw) / cells);
      ctx.restore();
    }
  }
  // Gantry posts and banner above the line.
  ctx.fillStyle = '#23262e';
  ctx.save();
  ctx.translate(p.x + nx * (hw + 14), p.y + ny * (hw + 14));
  ctx.rotate(p.angle);
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
  ctx.save();
  ctx.translate(p.x - nx * (hw + 14), p.y - ny * (hw + 14));
  ctx.rotate(p.angle);
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
  ctx.strokeStyle = '#ffb020';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(p.x + nx * (hw + 14), p.y + ny * (hw + 14));
  ctx.lineTo(p.x - nx * (hw + 14), p.y - ny * (hw + 14));
  ctx.stroke();
  ctx.fillStyle = '#ffb020';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.fillText('EMBERLINE', 0, -hw - 24);
  ctx.restore();
}

// One car, drawn by its silhouette: the open-wheeler has exposed wheels and
// a narrow nose, the coupe a long bonnet, the hatch a short tail, the pickup
// a bed, the GT a low wing, the compact a bubble roof.
export function drawCar(ctx, car) {
  const def = car.def;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const L = CAR_LENGTH;
  const W = CAR_WIDTH;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 3, L / 2 + 2, W / 2 + 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#14161a'; // tyres
  const wheel = (x, y, w, h) => ctx.fillRect(x - w / 2, y - h / 2, w, h);
  if (def.shape === 'wheeler') {
    wheel(-L / 2 + 4, -W / 2 - 2, 9, 5);
    wheel(-L / 2 + 4, W / 2 - 3, 9, 5);
    wheel(L / 2 - 6, -W / 2 - 2, 9, 5);
    wheel(L / 2 - 6, W / 2 - 3, 9, 5);
  } else {
    wheel(-L / 2 + 5, -W / 2 - 1, 8, 4);
    wheel(-L / 2 + 5, W / 2 - 3, 8, 4);
    wheel(L / 2 - 7, -W / 2 - 1, 8, 4);
    wheel(L / 2 - 7, W / 2 - 3, 8, 4);
  }
  ctx.fillStyle = def.color;
  ctx.strokeStyle = def.dark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (def.shape === 'wheeler') {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 8, -5);
    ctx.lineTo(-L / 2 + 10, -6);
    ctx.lineTo(-L / 2, -4);
    ctx.lineTo(-L / 2, 4);
    ctx.lineTo(-L / 2 + 10, 6);
    ctx.lineTo(L / 2 - 8, 5);
  } else if (def.shape === 'coupe') {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 4, -W / 2 + 2);
    ctx.lineTo(-L / 2 + 2, -W / 2 + 1);
    ctx.lineTo(-L / 2, -W / 2 + 4);
    ctx.lineTo(-L / 2, W / 2 - 4);
    ctx.lineTo(-L / 2 + 2, W / 2 - 1);
    ctx.lineTo(L / 2 - 4, W / 2 - 2);
  } else if (def.shape === 'hatch') {
    ctx.moveTo(L / 2 - 2, -W / 2 + 3);
    ctx.lineTo(-L / 2 + 6, -W / 2 + 1);
    ctx.lineTo(-L / 2, -W / 2 + 4);
    ctx.lineTo(-L / 2, W / 2 - 4);
    ctx.lineTo(-L / 2 + 6, W / 2 - 1);
    ctx.lineTo(L / 2 - 2, W / 2 - 3);
    ctx.lineTo(L / 2 + 2, 0);
  } else if (def.shape === 'pickup') {
    ctx.moveTo(L / 2, -W / 2 + 2);
    ctx.lineTo(L / 2 - 10, -W / 2);
    ctx.lineTo(-L / 2, -W / 2);
    ctx.lineTo(-L / 2, W / 2);
    ctx.lineTo(L / 2 - 10, W / 2);
    ctx.lineTo(L / 2, W / 2 - 2);
  } else if (def.shape === 'gt') {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 6, -W / 2 + 1);
    ctx.lineTo(-L / 2 + 4, -W / 2);
    ctx.lineTo(-L / 2 - 3, -W / 2 + 2);
    ctx.lineTo(-L / 2 - 3, W / 2 - 2);
    ctx.lineTo(-L / 2 + 4, W / 2);
    ctx.lineTo(L / 2 - 6, W / 2 - 1);
  } else { // compact
    ctx.moveTo(L / 2 - 2, -W / 2 + 4);
    ctx.lineTo(-L / 2 + 8, -W / 2 + 2);
    ctx.lineTo(-L / 2 + 2, -W / 2 + 5);
    ctx.lineTo(-L / 2 + 2, W / 2 - 5);
    ctx.lineTo(-L / 2 + 8, W / 2 - 2);
    ctx.lineTo(L / 2 - 2, W / 2 - 4);
    ctx.lineTo(L / 2 + 2, 0);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cockpit / cabin glass.
  ctx.fillStyle = '#1c2430';
  if (def.shape === 'wheeler') {
    ctx.beginPath();
    ctx.ellipse(-2, 0, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.shape === 'pickup') {
    ctx.fillRect(2, -W / 2 + 3, 10, W - 6);
  } else {
    ctx.beginPath();
    ctx.ellipse(-3, 0, 8, W / 2 - 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rear wing for the GT, number roundel for the player.
  if (def.shape === 'gt') {
    ctx.fillStyle = def.dark;
    ctx.fillRect(-L / 2 - 4, -W / 2 - 1, 4, W + 2);
  }
  if (car.isPlayer) {
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(-L / 2 + 8, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 7px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', -L / 2 + 8, 0.5);
  }
  ctx.restore();
}
