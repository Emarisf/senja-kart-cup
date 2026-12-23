// Race simulation: kart physics with drifting, AI rivals, items you pick up,
// lap counting, live standings and the finish. Pure logic, no drawing.
import { KART, LAPS, RACERS, TRACK_HALF_WIDTH } from './config.js';
import { SAMPLES, pointAt, nearestOnTrack, surfaceAt, makeItemBoxes, BOOST_PADS } from './track.js';
import { makeRng, clamp, angleDiff } from './random.js';

export function createRace(seed = 1) {
  const rng = makeRng(seed * 7919 + 13);
  const karts = RACERS.map((racer, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    const back = 52 + row * 96; // grid slots behind the finish line
    const slot = pointAt(-back / 7.2, col === 0 ? -46 : 46);
    return {
      id: i, racer, isPlayer: i === 0,
      x: slot.x, y: slot.y, angle: slot.angle, vx: 0, vy: 0, steerVis: 0,
      progress: -back / 7.2, sample: slot.index, lap: 1, place: i + 1,
      item: null, itemTimer: 0, boost: 0, shield: 0, spin: 0, invuln: 0,
      drifting: false, driftCharge: 0, surface: 'road', speed: 0,
      finished: false, finishTime: 0, lapStart: 0, bestLap: 0, lastLap: 0,
      lane: (rng() - 0.5) * 120, wobble: rng() * Math.PI * 2,
    };
  });
  return {
    phase: 'menu', // menu | countdown | race | finish
    time: 0, countdown: 0, message: '', messageTime: 0,
    karts, boxes: makeItemBoxes(), peels: [], rockets: [], particles: [], skids: [],
    rng, seed, winner: null,
  };
}

export function startCountdown(state) {
  const fresh = createRace(state.seed);
  Object.assign(state, fresh, { phase: 'countdown', countdown: 3.6 });
}

function standings(state) {
  const order = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.place = i + 1; });
  return order;
}
export const raceStandings = standings;

function grantItem(state, kart) {
  const roll = state.rng();
  // Comeback weighting: leaders get defence, the back of the pack gets speed.
  const table = kart.place <= 2
    ? [['peel', 0.42], ['shield', 0.72], ['boost', 0.92], ['rocket', 1]]
    : kart.place <= 5
      ? [['boost', 0.34], ['shield', 0.58], ['peel', 0.8], ['rocket', 1]]
      : [['boost', 0.42], ['rocket', 0.78], ['shield', 0.92], ['peel', 1]];
  kart.item = table.find(([, edge]) => roll <= edge)[0];
  kart.itemTimer = 0.8 + state.rng() * 2.4; // AI holds it a beat before using
  if (kart.isPlayer) toast(state, `Picked up ${kart.item === 'boost' ? 'Turbo Jamu' : kart.item === 'shield' ? 'Bamboo Shield' : kart.item === 'peel' ? 'Mango Peel' : 'Paper Rocket'} — SPACE to use`);
}

function toast(state, text) { state.message = text; state.messageTime = 2.6; }

export function useItem(state, kart) {
  if (!kart.item || kart.spin > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'boost') { kart.boost = Math.max(kart.boost, 1.7); burst(state, kart.x, kart.y, '#ffb02e', 16, 130); }
  if (item === 'shield') kart.shield = 9;
  if (item === 'peel') {
    state.peels.push({
      x: kart.x - Math.cos(kart.angle) * 44, y: kart.y - Math.sin(kart.angle) * 44,
      owner: kart.id, age: 0,
    });
  }
  if (item === 'rocket') {
    const ahead = state.karts.filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    state.rockets.push({
      x: kart.x + Math.cos(kart.angle) * 40, y: kart.y + Math.sin(kart.angle) * 40,
      angle: kart.angle, owner: kart.id, target: ahead ? ahead.id : -1, life: 4.5,
    });
  }
}

function burst(state, x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = state.rng() * Math.PI * 2, v = speed * (0.3 + state.rng() * 0.8);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + state.rng() * 0.6, colour, size: 3 + state.rng() * 5 });
  }
}
export const burstParticles = burst;

function hitKart(state, kart) {
  if (kart.invuln > 0 || kart.finished) return;
  if (kart.shield > 0) {
    kart.shield = 0; kart.invuln = 1.2;
    burst(state, kart.x, kart.y, '#39d0c4', 18, 160);
    if (kart.isPlayer) toast(state, 'Shield blocked the hit!');
    return;
  }
  kart.spin = 1.15; kart.invuln = 2; kart.boost = 0; kart.driftCharge = 0;
  burst(state, kart.x, kart.y, '#ffffff', 14, 120);
  if (kart.isPlayer) toast(state, 'Spun out!');
}

/** AI / autopilot control for one kart: chase a point on the racing line. */
export function aiControl(state, kart, skillScale = 1) {
  const look = 16 + kart.speed * 0.055;
  let lane = kart.lane * 0.8 + Math.sin(state.time * 0.35 + kart.wobble) * 26;
  // Dodge mango peels just ahead.
  for (const peel of state.peels) {
    const dx = peel.x - kart.x, dy = peel.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (ahead > 0 && ahead < 150 && Math.abs(dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle)) < 46) lane += lane > 0 ? -62 : 62;
  }
  const target = pointAt(kart.sample + look, clamp(lane, -62, 62));
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const steer = clamp(angleDiff(want, kart.angle) * 2.4, -1, 1);
  // Brake for curvature ahead.
  const far = pointAt(kart.sample + 46);
  const bend = Math.abs(angleDiff(far.angle, kart.angle));
  const player = state.karts[0];
  const gap = (player.progress - kart.progress) / SAMPLES; // laps behind the player
  const rubber = kart.isPlayer ? 1 : clamp(1 + gap * 0.14, 0.94, 1.07);
  const topSpeed = KART.maxSpeed * kart.racer.skill * rubber * skillScale;
  const cornerSpeed = topSpeed * clamp(1.12 - bend * 0.85, 0.52, 1);
  const throttle = kart.speed < cornerSpeed ? 1 : 0;
  const brake = kart.speed > cornerSpeed + 55;
  const drift = Math.abs(steer) > 0.72 && kart.speed > 265;
  return { steer, throttle, brake, drift, useItem: false };
}

function stepKart(state, kart, input, dt) {
  const near = nearestOnTrack(kart.x, kart.y);
  kart.sample = near.index;
  kart.surface = surfaceAt(kart.x, kart.y, near);
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fSpeed = kart.vx * fx + kart.vy * fy;
  let lSpeed = kart.vx * -fy + kart.vy * fx;
  kart.speed = fSpeed;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 9 * Math.max(0.2, kart.spin);
    fSpeed *= Math.pow(0.12, dt); lSpeed *= Math.pow(0.12, dt);
  } else {
    const steerAuthority = clamp(Math.abs(fSpeed) / 150, 0, 1) * (fSpeed < 0 ? -1 : 1);
    kart.angle += input.steer * KART.turnRate * steerAuthority * dt * (input.drift ? 1.45 : 1);
    kart.steerVis = input.steer;
    const boosting = kart.boost > 0;
    let cap = boosting ? KART.boostMax : KART.maxSpeed * (kart.isPlayer ? 1 : kart.racer.skill * 1.03);
    if (kart.surface === 'grass' && !boosting) cap = KART.offroadMax;
    if (kart.surface === 'dirt' && !boosting) cap = KART.dirtMax;
    if (input.throttle > 0 && fSpeed < cap) fSpeed += (boosting ? KART.boostAccel : KART.accel) * input.throttle * dt;
    if (input.brake) fSpeed -= (fSpeed > 12 ? KART.brake : KART.accel * 0.55) * dt;
    fSpeed = Math.max(fSpeed, -KART.reverseMax);
    // Rolling drag pulls speed toward the surface cap.
    const drag = kart.surface === 'grass' ? 1.5 : 0.32;
    fSpeed -= fSpeed * drag * dt * (Math.abs(fSpeed) > cap ? 2.6 : 0.55);
    // Drifting: low lateral grip, charge a mini-turbo, release for boost.
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fSpeed > 190;
    if (wantDrift) {
      kart.drifting = true;
      kart.driftCharge += dt;
      if (state.rng() < 0.75) {
        state.particles.push({
          x: kart.x - fx * 20, y: kart.y - fy * 20,
          vx: -kart.vx * 0.25 + (state.rng() - 0.5) * 60, vy: -kart.vy * 0.25 + (state.rng() - 0.5) * 60,
          life: 0.45, colour: kart.driftCharge > 1.35 ? '#ff9f2e' : kart.driftCharge > 0.65 ? '#4fc3f7' : '#e8e8e8',
          size: 4 + state.rng() * 5,
        });
      }
      state.skids.push({ x: kart.x - fx * 18 - fy * 13, y: kart.y - fy * 18 + fx * 13, life: 5 });
      state.skids.push({ x: kart.x - fx * 18 + fy * 13, y: kart.y - fy * 18 - fx * 13, life: 5 });
      if (state.skids.length > 900) state.skids.splice(0, state.skids.length - 900);
    } else if (kart.drifting) {
      kart.drifting = false;
      if (kart.driftCharge > 0.65) {
        kart.boost = Math.max(kart.boost, kart.driftCharge > 1.35 ? 1.25 : 0.7);
        if (kart.isPlayer) toast(state, kart.driftCharge > 1.35 ? 'Super drift boost!' : 'Drift boost!');
      }
      kart.driftCharge = 0;
    }
    lSpeed *= Math.exp(-(kart.drifting ? KART.driftGrip : KART.grip) * dt);
  }

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fSpeed - nfy * lSpeed;
  kart.vy = nfy * fSpeed + nfx * lSpeed;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;

  // Soft barrier at the grass edge (the shortcut stays open).
  const after = nearestOnTrack(kart.x, kart.y);
  if (after.distance > TRACK_HALF_WIDTH + 78 && surfaceAt(kart.x, kart.y, after) === 'grass') {
    const c = pointAt(after.index, clamp(after.lateral, -TRACK_HALF_WIDTH - 78, TRACK_HALF_WIDTH + 78));
    kart.x = c.x; kart.y = c.y;
    kart.vx *= 0.55; kart.vy *= 0.55;
  }

  // Progress and laps, unwrapped from the nearest sample.
  let delta = after.index - kart.sample;
  if (delta > SAMPLES / 2) delta -= SAMPLES;
  if (delta < -SAMPLES / 2) delta += SAMPLES;
  kart.progress += clamp(delta, -6, 14);
  kart.sample = after.index;
  const lapNow = clamp(Math.floor(kart.progress / SAMPLES) + 1, 1, LAPS);
  if (lapNow > kart.lap && !kart.finished) {
    kart.lastLap = state.time - kart.lapStart;
    if (!kart.bestLap || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    kart.lapStart = state.time;
    kart.lap = lapNow;
    if (kart.isPlayer) toast(state, lapNow === LAPS ? 'Final lap!' : `Lap ${lapNow} of ${LAPS}`);
  }
  if (!kart.finished && kart.progress >= LAPS * SAMPLES) {
    kart.finished = true;
    kart.finishTime = state.time;
    kart.lastLap = state.time - kart.lapStart;
    if (!kart.bestLap || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    if (!state.winner) state.winner = kart;
    burst(state, kart.x, kart.y, '#ffd23f', 34, 220);
    if (kart.isPlayer) {
      state.phase = 'finish';
      toast(state, kart.place === 1 ? 'You crossed the finish first!' : `Finished ${kart.place} of ${state.karts.length}`);
    }
  }

  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.invuln = Math.max(0, kart.invuln - dt);
  if (kart.boost > 0 && state.rng() < 0.9) {
    state.particles.push({
      x: kart.x - nfx * 30, y: kart.y - nfy * 30,
      vx: -kart.vx * 0.35, vy: -kart.vy * 0.35, life: 0.3,
      colour: state.rng() < 0.5 ? '#ff7a29' : '#ffd23f', size: 6 + state.rng() * 7,
    });
  }
  // Boost pads.
  for (const pad of BOOST_PADS) {
    if (Math.hypot(pad.x - kart.x, pad.y - kart.y) < 52 && kart.boost < 0.9) {
      kart.boost = 0.95;
      if (kart.isPlayer) toast(state, 'Boost pad!');
    }
  }
  // Item boxes.
  for (const box of state.boxes) {
    if (box.active && !kart.item && Math.hypot(box.x - kart.x, box.y - kart.y) < 40) {
      box.active = false; box.respawn = 7;
      grantItem(state, kart);
      burst(state, box.x, box.y, '#7df9ff', 12, 120);
    }
  }
}

/** Advance the whole race one fixed step. `playerInput` drives kart 0. */
export function stepRace(state, playerInput, dt) {
  state.messageTime = Math.max(0, state.messageTime - dt);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const s of state.skids) s.life -= dt;
  state.skids = state.skids.filter((s) => s.life > 0);
  for (const box of state.boxes) {
    if (!box.active) { box.respawn -= dt; if (box.respawn <= 0) box.active = true; }
  }
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    if (state.countdown <= 0) { state.phase = 'race'; state.time = 0; toast(state, 'GO!'); }
    return;
  }
  if (state.phase !== 'race' && state.phase !== 'finish') return;
  state.time += dt;

  for (const kart of state.karts) {
    let input;
    if (kart.isPlayer && state.phase === 'race') input = playerInput;
    else input = aiControl(state, kart, kart.finished ? 0.82 : 1);
    if (input.useItem) useItem(state, kart);
    if (!kart.isPlayer && kart.item) {
      kart.itemTimer -= dt;
      if (kart.itemTimer <= 0) useItem(state, kart);
    }
    stepKart(state, kart, input, dt);
  }
  // Kart-to-kart bumps.
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0 && d < KART.radius * 2) {
        const push = (KART.radius * 2 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
          b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
        }
      }
    }
  }
  // Mango peels.
  for (const peel of state.peels) peel.age += dt;
  state.peels = state.peels.filter((peel) => {
    if (peel.age > 25) return false;
    for (const kart of state.karts) {
      if (kart.id === peel.owner && peel.age < 1.2) continue;
      if (Math.hypot(kart.x - peel.x, kart.y - peel.y) < 30) { hitKart(state, kart); return false; }
    }
    return true;
  });
  // Paper rockets home to their target.
  state.rockets = state.rockets.filter((rocket) => {
    rocket.life -= dt;
    if (rocket.life <= 0) return false;
    const target = state.karts[rocket.target];
    if (target && !target.finished) {
      const want = Math.atan2(target.y - rocket.y, target.x - rocket.x);
      rocket.angle += clamp(angleDiff(want, rocket.angle), -2.6 * dt, 2.6 * dt);
    }
    rocket.x += Math.cos(rocket.angle) * 640 * dt;
    rocket.y += Math.sin(rocket.angle) * 640 * dt;
    if (state.rng() < 0.9) {
      state.particles.push({ x: rocket.x, y: rocket.y, vx: 0, vy: 0, life: 0.35, colour: '#ffb3c0', size: 5 });
    }
    for (const kart of state.karts) {
      if (kart.id === rocket.owner) continue;
      if (Math.hypot(kart.x - rocket.x, kart.y - rocket.y) < 34) { hitKart(state, kart); return false; }
    }
    return true;
  });
  standings(state);
}

export function formatTime(seconds) {
  if (!seconds && seconds !== 0) return '--:--.-';
  const m = Math.floor(seconds / 60), s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
