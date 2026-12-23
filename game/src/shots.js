// Deterministic screenshot scenes behind ?shot=start|play|item|finish&seed=1.
// Each scene plays the real simulation forward with an autopilot driver, so the
// frame is a moment the game itself produces, identical for a given seed.
import { STEP, LAPS } from './config.js';
import { SAMPLES, pointAt } from './track.js';
import { createRace, startCountdown, stepRace, aiControl, burstParticles } from './race.js';

function run(state, seconds, playerSkill = 1.0) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    const input = aiControl(state, state.karts[0], playerSkill);
    stepRace(state, input, STEP);
    if (state.phase === 'finish') break;
  }
}

export function stageShot(name, seed) {
  const state = createRace(seed);
  if (name === 'play') {
    startCountdown(state);
    run(state, 3.7); // countdown -> GO
    run(state, 21, 0.99); // into lap 2, pack still fighting
    // End on a drift so the frame shows smoke, sparks and the HUD drift meter.
    const player = state.karts[0];
    for (let i = 0; i < 55; i++) {
      const input = aiControl(state, player, 0.99);
      input.drift = true;
      input.steer = input.steer >= 0 ? Math.max(input.steer, 0.65) : Math.min(input.steer, -0.65);
      stepRace(state, input, STEP);
    }
    return state;
  }
  if (name === 'item') {
    startCountdown(state);
    run(state, 3.7);
    // Drive to a later item row (pack spread out), pick an item up for real,
    // then fire it just before the frame so its effect is on screen.
    for (let t = 0; t < 40 && !(state.time > 9 && state.karts[0].item); t += STEP) {
      stepRace(state, aiControl(state, state.karts[0], 0.99), STEP);
    }
    run(state, 0.25, 0.99); // item in the slot, pickup toast up, ? boxes in view
    return state;
  }
  if (name === 'finish') {
    startCountdown(state);
    state.phase = 'race';
    state.time = 74.2;
    // Stage the final metres of lap 3: player leading, rivals close behind.
    state.karts.forEach((kart, i) => {
      const back = 30 + i * 17;
      const slot = pointAt(LAPS * SAMPLES - back / 7.2, (i % 2 ? 40 : -40) + (i === 0 ? 40 : 0));
      kart.x = slot.x; kart.y = slot.y; kart.angle = slot.angle;
      kart.vx = Math.cos(slot.angle) * 405; kart.vy = Math.sin(slot.angle) * 405;
      kart.progress = LAPS * SAMPLES - back / 7.2;
      kart.sample = slot.index;
      kart.lap = LAPS;
      kart.lapStart = state.time - 24;
      kart.bestLap = 23.8;
    });
    state.karts[0].boost = 1.2;
    for (let i = 0; i < 200 && state.phase !== 'finish'; i++) {
      stepRace(state, aiControl(state, state.karts[0], 1.02), STEP);
    }
    // Confetti over the podium.
    for (let i = 0; i < 5; i++) {
      burstParticles(state, state.karts[0].x + (i - 2) * 130, state.karts[0].y - 150,
        ['#ffd23f', '#ff5d73', '#4fc3f7', '#35c759', '#9b5cff'][i], 26, 190);
    }
    run(state, 0.35, 1.0);
    return state;
  }
  // start (default): the grid under the gantry, countdown showing.
  startCountdown(state);
  state.countdown = 3.15;
  return state;
}
