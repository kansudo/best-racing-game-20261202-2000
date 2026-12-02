// The interface for Emberline Circuit, drawn on the canvas so it sits in
// every screenshot exactly as the player sees it. It stays off the road:
// lap and position top left, speed and time top right, the minimap bottom
// right, controls bottom left. Big numerals, sentence case, amber on dark.

import { TOTAL_LAPS } from './opponents.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16, 18, 24, 0.78)';
  ctx.strokeStyle = 'rgba(255, 176, 32, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function fmtTime(t) {
  if (!t || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function drawHud(ctx, state) {
  const v = state.view;
  const p = state.player;
  ctx.textBaseline = 'alphabetic';

  // Top left: lap and position.
  panel(ctx, 14, 14, 168, 74);
  ctx.fillStyle = '#ffb020';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Lap', 28, 36);
  ctx.fillStyle = '#fff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`${Math.min(p.lap, TOTAL_LAPS)} / ${TOTAL_LAPS}`, 26, 68);
  ctx.fillStyle = '#ffb020';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('Position', 108, 36);
  ctx.fillStyle = '#fff';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(`${state.position}${ordinal(state.position)}`, 106, 68);

  // Top right: speed, race time, best lap.
  panel(ctx, v.w - 214, 14, 200, 110);
  ctx.fillStyle = '#ffb020';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('Speed', v.w - 200, 36);
  ctx.fillStyle = '#fff';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(Math.abs(p.speed) * 0.62)}`, v.w - 62, 68);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffb020';
  ctx.fillText('km/h', v.w - 28, 68);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`Time ${fmtTime(state.raceTime)}`, v.w - 200, 94);
  ctx.fillText(`Best lap ${fmtTime(p.bestLap)}`, v.w - 200, 110);

  // Bottom right: minimap of the circuit with the cars as dots.
  drawMinimap(ctx, state);

  // Bottom left: controls, only while racing.
  if (state.phase === 'race' || state.phase === 'countdown') {
    ctx.fillStyle = 'rgba(16, 18, 24, 0.6)';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillStyle = '#c8ccd4';
    ctx.fillText('↑ accelerate · ↓ brake · ← → steer · P pause · R restart', 16, v.h - 16);
  }

  // Countdown lights.
  if (state.phase === 'countdown') {
    const n = state.countdownLights;
    const cx = v.w / 2;
    const cy = v.h / 2 - 120;
    panel(ctx, cx - 108, cy - 34, 216, 68);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(cx - 64 + i * 64, cy, 20, 0, Math.PI * 2);
      ctx.fillStyle = i < n ? '#ff3b30' : '#3a3f4a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.stroke();
    }
    if (state.countdownGo) {
      ctx.fillStyle = '#3ddc84';
      ctx.font = '800 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GO!', cx, cy + 96);
    }
  }

  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'paused') drawPaused(ctx, state);
  if (state.phase === 'finished') drawResults(ctx, state);
}

function ordinal(n) {
  return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
}

function drawMinimap(ctx, state) {
  const v = state.view;
  const w = 190;
  const h = 124;
  const x = v.w - w - 14;
  const y = v.h - h - 14;
  panel(ctx, x, y, w, h);
  const sx = w / 2600;
  const sy = h / 1700;
  const s = Math.min(sx, sy) * 0.92;
  const ox = x + (w - 2600 * s) / 2;
  const oy = y + (h - 1700 * s) / 2;
  ctx.strokeStyle = '#e8e4d8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  const pts = state.track.points;
  for (let i = 0; i <= pts.length; i += 4) {
    const p = pts[i % pts.length];
    if (i === 0) ctx.moveTo(ox + p.x * s, oy + p.y * s);
    else ctx.lineTo(ox + p.x * s, oy + p.y * s);
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.isPlayer ? '#ffb020' : car.def.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function drawMenu(ctx, state) {
  const v = state.view;
  ctx.fillStyle = 'rgba(10, 12, 16, 0.62)';
  ctx.fillRect(0, 0, v.w, v.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb020';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('EMBERLINE', v.w / 2, v.h / 2 - 96);
  ctx.fillStyle = '#fff';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText('CIRCUIT', v.w / 2, v.h / 2 - 38);
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillText('Three laps, six cars, one hairpin that punishes late braking.', v.w / 2, v.h / 2 + 2);
  ctx.fillText('Beat the field — brake early into the hairpin, carry speed through the S-bends.', v.w / 2, v.h / 2 + 28);
  drawButton(ctx, state.startButton);
  ctx.fillStyle = '#8a8f9a';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Arrow keys or WASD to drive · P pause · R restart · click Start race', v.w / 2, v.h / 2 + 132);
}

function drawPaused(ctx, state) {
  const v = state.view;
  ctx.fillStyle = 'rgba(10, 12, 16, 0.6)';
  ctx.fillRect(0, 0, v.w, v.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillText('Paused', v.w / 2, v.h / 2 - 20);
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillText('Press P to keep racing, or R to restart the race.', v.w / 2, v.h / 2 + 12);
}

function drawResults(ctx, state) {
  const v = state.view;
  const p = state.player;
  ctx.fillStyle = 'rgba(10, 12, 16, 0.66)';
  ctx.fillRect(0, 0, v.w, v.h);
  panel(ctx, v.w / 2 - 260, v.h / 2 - 150, 520, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb020';
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText('Race complete', v.w / 2, v.h / 2 - 104);
  ctx.fillStyle = '#fff';
  ctx.font = '800 56px system-ui, sans-serif';
  ctx.fillText(`P${state.position} of 6`, v.w / 2, v.h / 2 - 44);
  ctx.fillStyle = '#c8ccd4';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(`Total time  ${fmtTime(state.raceTime)}`, v.w / 2, v.h / 2 - 6);
  ctx.fillText(`Best lap  ${fmtTime(p.bestLap)}`, v.w / 2, v.h / 2 + 22);
  ctx.fillText(`Top speed  ${Math.round(state.topSpeed * 0.62)} km/h`, v.w / 2, v.h / 2 + 50);
  drawButton(ctx, state.restartButton);
}

export function drawButton(ctx, btn) {
  ctx.fillStyle = '#ffb020';
  ctx.strokeStyle = '#c47a00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#17130a';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}
