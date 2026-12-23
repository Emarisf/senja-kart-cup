// Senja Kart Cup — boot, fixed-step loop, screens and the screenshot hook.
import { VIEW, STEP, BEST_KEY } from './config.js';
import { createRace, startCountdown, stepRace } from './race.js';
import { makeCamera, updateCamera, drawWorld } from './render.js';
import { drawHud, drawMenu, drawFinish, drawPaused, START_BUTTON, AGAIN_BUTTON } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');

let state = shot ? stageShot(shot, seed) : createRace(seed);
const camera = makeCamera();
updateCamera(camera, state, 0);
if (shot === 'start') camera.zoom = 0.74;
if (shot === 'finish') camera.zoom = 0.86;
let paused = false;
let bestTime = Number(localStorage.getItem(BEST_KEY)) || 0;
let lastPhase = state.phase;
let lastCount = Math.ceil(state.countdown);
let announcedItem = null;
const audio = createAudio();

function inButton(button, x, y) {
  return x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h;
}
function beginRace() {
  audio.unlock();
  startCountdown(state);
  paused = false;
  updateCamera(camera, state, 0);
  status.textContent = 'Race starting. Three laps, eight racers.';
}
const controls = createInput(canvas, {
  onKey(key) {
    audio.unlock();
    if (key === 'm') audio.toggleMute();
    if (key === 'p' || key === 'escape') {
      if (state.phase === 'race' || state.phase === 'countdown') paused = !paused;
    }
    if (key === 'r' && state.phase !== 'menu') beginRace();
    if (key === 'enter' && (state.phase === 'menu' || state.phase === 'finish')) beginRace();
  },
  onPointer(x, y) {
    audio.unlock();
    if (state.phase === 'menu' && inButton(START_BUTTON, x, y)) beginRace();
    else if (state.phase === 'finish' && inButton(AGAIN_BUTTON, x, y)) beginRace();
  },
});

function onPhaseChange() {
  if (state.phase === lastPhase) return;
  if (state.phase === 'race') { audio.beep(true); status.textContent = 'Go! Lap 1 of 3.'; }
  if (state.phase === 'finish') {
    audio.fanfare();
    const player = state.karts[0];
    if (player.finishTime && (!bestTime || player.finishTime < bestTime)) {
      bestTime = player.finishTime;
      localStorage.setItem(BEST_KEY, String(bestTime));
    }
    status.textContent = `Finished ${player.place} of ${state.karts.length}.`;
  }
  lastPhase = state.phase;
}

let accumulator = 0;
let previous = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let elapsed = Math.min(0.1, (now - previous) / 1000);
  previous = now;
  if (shot) elapsed = 0; // screenshot scenes hold their staged frame
  if (!paused && elapsed > 0) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      const input = controls.poll(state.karts[0].angle, VIEW.width, VIEW.height);
      stepRace(state, input, STEP);
      accumulator -= STEP;
    }
    if (state.phase === 'menu') state.time += elapsed; // menu scenery stays alive
    updateCamera(camera, state, elapsed);
    onPhaseChange();
    const count = Math.ceil(state.countdown - 0.6);
    if (state.phase === 'countdown' && count !== lastCount && count >= 1 && count <= 3) {
      audio.beep(false);
      lastCount = count;
    }
    const player = state.karts[0];
    if (player.item && player.item !== announcedItem) { audio.pickup(); announcedItem = player.item; }
    if (!player.item) announcedItem = null;
    audio.engine(Math.min(1, Math.abs(player.speed) / 560), state.phase === 'race');
  }
  drawWorld(ctx, state, camera, VIEW.width, VIEW.height);
  if (state.phase === 'menu') drawMenu(ctx, state, bestTime);
  else {
    drawHud(ctx, state);
    if (state.phase === 'finish') drawFinish(ctx, state);
  }
  if (paused) drawPaused(ctx);
  if (!window.__TEST__?.ready) {
    const player = state.karts[0];
    window.__TEST__ = {
      ready: true,
      state: {
        phase: state.phase, lap: player.lap, place: player.place,
        speed: Math.round(player.speed), item: player.item,
        time: Math.round(state.time * 10) / 10,
        karts: state.karts.map((k) => ({ name: k.racer.name, place: k.place, lap: k.lap })),
      },
    };
  }
}
requestAnimationFrame(frame);
