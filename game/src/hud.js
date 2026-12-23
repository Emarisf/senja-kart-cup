// Heads-up display and screens: lap counter, position, standings, minimap,
// item slot, speedometer, title menu, countdown and the finish podium.
import { VIEW, LAPS, ITEMS, FONT } from './config.js';
import { CENTRELINE, SAMPLES } from './track.js';
import { raceStandings, formatTime } from './race.js';
import { clamp } from './random.js';

const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

function panel(ctx, x, y, w, h, radius = 16) {
  ctx.fillStyle = 'rgba(16,20,34,0.72)';
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.fill(); ctx.stroke();
}
function text(ctx, value, x, y, size, colour = '#ffffff', align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(8,10,20,0.75)';
  ctx.strokeText(value, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

function drawMinimap(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h, 14);
  const sx = (wx) => x + 14 + (wx / 2650) * (w - 28);
  const sy = (wy) => y + 12 + (wy / 1850) * (h - 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 12) {
    const c = CENTRELINE[i % SAMPLES];
    if (i === 0) ctx.moveTo(sx(c.x), sy(c.y)); else ctx.lineTo(sx(c.x), sy(c.y));
  }
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#3d424f';
  ctx.lineWidth = 4;
  ctx.stroke();
  // Finish tick.
  const f = CENTRELINE[0];
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(sx(f.x) - 3, sy(f.y) - 8, 6, 16);
  for (const kart of state.karts) {
    ctx.fillStyle = kart.racer.paint;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.6)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

export function drawHud(ctx, state) {
  const player = state.karts[0];
  // Lap counter + race clock, top-left.
  panel(ctx, 22, 20, 252, 104);
  text(ctx, `LAP ${player.lap}/${LAPS}`, 44, 56, 44, '#ffd23f');
  text(ctx, formatTime(state.time), 44, 98, 27, '#ffffff');
  if (player.bestLap) text(ctx, `best ${formatTime(player.bestLap)}`, 158, 98, 19, '#9fe8ff');
  // Position, top-right, with the minimap beneath it.
  panel(ctx, VIEW.width - 274, 20, 252, 104);
  text(ctx, ORDINAL[player.place - 1], VIEW.width - 48, 56, 50, player.place === 1 ? '#ffd23f' : '#ffffff', 'right');
  text(ctx, `of ${state.karts.length} racers`, VIEW.width - 48, 99, 21, '#cfd8ff', 'right');
  drawMinimap(ctx, state, VIEW.width - 274, 138, 252, 172);
  // Live standings, left.
  const order = raceStandings(state);
  panel(ctx, 22, 140, 252, 30 + order.length * 27);
  text(ctx, 'STANDINGS', 44, 162, 18, '#9fe8ff');
  order.forEach((kart, i) => {
    const y = 192 + i * 27;
    ctx.fillStyle = kart.racer.paint;
    ctx.beginPath(); ctx.arc(52, y, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${i + 1}. ${kart.racer.name}`, 70, y, 19, kart.isPlayer ? '#ffd23f' : '#ffffff');
    if (kart.finished) text(ctx, '🏁', 252, y, 17, '#ffffff', 'right');
  });
  // Item slot, bottom-left: what you picked up and how to fire it.
  panel(ctx, 22, VIEW.height - 138, 252, 116);
  text(ctx, 'ITEM', 44, VIEW.height - 112, 18, '#9fe8ff');
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.colour;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(78, VIEW.height - 62, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(ctx, item.icon, 78, VIEW.height - 61, 32, '#ffffff', 'center');
    text(ctx, item.name, 120, VIEW.height - 76, 22, '#ffffff');
    text(ctx, 'SPACE / click', 120, VIEW.height - 48, 18, '#cfd8ff');
  } else {
    text(ctx, '?', 78, VIEW.height - 62, 40, 'rgba(255,255,255,0.45)', 'center');
    text(ctx, 'drive through', 120, VIEW.height - 76, 20, '#cfd8ff');
    text(ctx, 'a ? box', 120, VIEW.height - 48, 20, '#cfd8ff');
  }
  // Speedometer, bottom-right.
  const kmh = Math.round(Math.abs(player.speed) * 0.32);
  panel(ctx, VIEW.width - 274, VIEW.height - 138, 252, 116);
  const cx = VIEW.width - 196, cy = VIEW.height - 62;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.arc(cx, cy, 42, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = player.boost > 0 ? '#ff9f2e' : '#4fc3f7';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * clamp(kmh / 190, 0, 1));
  ctx.stroke();
  text(ctx, String(kmh), cx, cy - 4, 36, '#ffffff', 'center');
  text(ctx, 'km/h', cx, cy + 24, 16, '#cfd8ff', 'center');
  if (player.drifting || player.driftCharge > 0.1) {
    text(ctx, player.driftCharge > 1.35 ? 'DRIFT ★★' : player.driftCharge > 0.65 ? 'DRIFT ★' : 'DRIFT…',
      VIEW.width - 48, VIEW.height - 92, 22, player.driftCharge > 0.65 ? '#4fc3f7' : '#ffffff', 'right');
  }
  if (player.surface === 'grass' && state.phase === 'race') {
    text(ctx, 'OFF-ROAD!', VIEW.width / 2, VIEW.height - 46, 26, '#ffb02e', 'center');
  }
  // Centre toast (pickups, lap calls, boosts).
  if (state.message && state.messageTime > 0 && state.phase === 'race') {
    const alpha = clamp(state.messageTime, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    text(ctx, state.message, VIEW.width / 2, 86, 34, '#ffffff', 'center');
    ctx.restore();
  }
  if (state.phase === 'countdown') {
    const n = Math.ceil(state.countdown - 0.6);
    text(ctx, 'SENJA KART CUP', VIEW.width / 2, 74, 54, '#ffd23f', 'center');
    text(ctx, '3 laps · 8 racers · grab the ? boxes', VIEW.width / 2, 122, 25, '#ffffff', 'center');
    if (n >= 1 && n <= 3) text(ctx, String(n), VIEW.width / 2, 238, 104, '#ffffff', 'center');
    text(ctx, 'W/↑ gas · A D steer · SHIFT drift · SPACE item', VIEW.width / 2, VIEW.height - 40, 24, '#ffffff', 'center');
  }
}

export const START_BUTTON = { x: VIEW.width / 2 - 190, y: 468, w: 380, h: 84 };
export const AGAIN_BUTTON = { x: VIEW.width / 2 - 170, y: 548, w: 340, h: 72 };

function drawButton(ctx, button, label, time) {
  const pulse = 1 + Math.sin(time * 4) * 0.02;
  ctx.save();
  ctx.translate(button.x + button.w / 2, button.y + button.h / 2);
  ctx.scale(pulse, pulse);
  const grad = ctx.createLinearGradient(0, -button.h / 2, 0, button.h / 2);
  grad.addColorStop(0, '#ffb02e');
  grad.addColorStop(1, '#e23b3b');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-button.w / 2, -button.h / 2, button.w, button.h, 20); ctx.fill(); ctx.stroke();
  text(ctx, label, 0, 2, 38, '#ffffff', 'center');
  ctx.restore();
}

export function drawMenu(ctx, state, bestTime) {
  ctx.fillStyle = 'rgba(18,14,44,0.42)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, '🏁 SENJA KART CUP 🏁', VIEW.width / 2, 118, 76, '#ffd23f', 'center');
  text(ctx, 'Eight karts at dusk. Drift the hairpin, steal the dirt shortcut,', VIEW.width / 2, 182, 27, '#ffffff', 'center');
  text(ctx, 'fire a paper rocket — and cross the finish first.', VIEW.width / 2, 218, 27, '#ffffff', 'center');
  panel(ctx, VIEW.width / 2 - 400, 252, 800, 188, 20);
  const rows = [
    ['W A S D / arrows', 'drive & steer'],
    ['SHIFT (hold in a turn)', 'drift — release for a boost'],
    ['SPACE / right-click', 'use the item you picked up'],
    ['Mouse hold', 'gas + steer toward the pointer'],
    ['? boxes', 'Turbo Jamu · Bamboo Shield · Mango Peel · Paper Rocket'],
  ];
  rows.forEach(([key, what], i) => {
    text(ctx, key, VIEW.width / 2 - 368, 286 + i * 33, 23, '#ffd23f');
    text(ctx, what, VIEW.width / 2 - 40, 286 + i * 33, 23, '#ffffff');
  });
  drawButton(ctx, START_BUTTON, '▶  START RACE', state.time);
  if (bestTime) text(ctx, `Your best cup: ${formatTime(bestTime)}`, VIEW.width / 2, 592, 24, '#9fe8ff', 'center');
  text(ctx, 'P pause · R restart · M mute · fully offline', VIEW.width / 2, 640, 20, '#cfd8ff', 'center');
}

export function drawFinish(ctx, state) {
  for (let i = 0; i < 90; i++) {
    const seed = Math.sin(i * 127.1) * 43758.5453;
    const fx = (seed - Math.floor(seed)) * VIEW.width;
    const fall = ((state.time * (60 + (i % 5) * 22) + i * 53) % (VIEW.height + 40)) - 20;
    ctx.save();
    ctx.translate(fx, fall);
    ctx.rotate(state.time * 3 + i);
    ctx.fillStyle = ['#ffd23f', '#ff5d73', '#4fc3f7', '#35c759', '#9b5cff'][i % 5];
    ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  }
  const player = state.karts[0];
  const order = raceStandings(state);
  ctx.fillStyle = 'rgba(18,14,44,0.38)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, player.place === 1 ? '🏆 YOU WIN THE CUP!' : `🏁 FINISH — ${ORDINAL[player.place - 1]}`,
    VIEW.width / 2, 92, 62, '#ffd23f', 'center');
  text(ctx, `Your time ${formatTime(player.finishTime)} · best lap ${formatTime(player.bestLap)}`,
    VIEW.width / 2, 146, 27, '#ffffff', 'center');
  // Podium blocks with the top three karts' colours.
  const heights = [150, 104, 76];
  const slots = [1, 0, 2]; // draw 2nd, 1st, 3rd left-to-right
  slots.forEach((placeIdx, slot) => {
    const kart = order[placeIdx];
    if (!kart) return;
    const x = VIEW.width / 2 + (slot - 1) * 196;
    const h = heights[placeIdx];
    const base = 470;
    ctx.fillStyle = placeIdx === 0 ? '#f5b921' : placeIdx === 1 ? '#c9d2e0' : '#cd7f45';
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x - 86, base - h, 172, h, 12); ctx.fill(); ctx.stroke();
    text(ctx, String(placeIdx + 1), x, base - h / 2, 54, '#40260a', 'center');
    ctx.fillStyle = kart.racer.paint;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, base - h - 46, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(ctx, String(kart.id + 1), x, base - h - 45, 30, '#ffffff', 'center');
    text(ctx, kart.racer.name, x, base - h - 98, 24, kart.isPlayer ? '#ffd23f' : '#ffffff', 'center');
  });
  // Full results strip.
  panel(ctx, VIEW.width / 2 - 430, 486, 860, 52, 14);
  const strip = order.map((kart, i) => `${i + 1}. ${kart.racer.name.replace('YOU · ', '')}`).join('   ');
  text(ctx, strip, VIEW.width / 2, 513, 21, '#ffffff', 'center');
  drawButton(ctx, AGAIN_BUTTON, '↻  RACE AGAIN', state.time);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,10,26,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, '⏸ PAUSED', VIEW.width / 2, VIEW.height / 2 - 30, 64, '#ffffff', 'center');
  text(ctx, 'P / Esc to resume · R to restart', VIEW.width / 2, VIEW.height / 2 + 34, 26, '#cfd8ff', 'center');
}
