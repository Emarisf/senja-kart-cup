// World rendering: dusk grass, the circuit with kerbs, shortcut, scenery,
// item boxes, hazards and the karts themselves. All vector, no image files.
import { TRACK_HALF_WIDTH, ITEMS } from './config.js';
import { CENTRELINE, SAMPLES, SHORTCUT, TREES, FLOWERS, LAKE, GRANDSTAND, BOOST_PADS, pointAt } from './track.js';
import { hash2, clamp } from './random.js';

export function makeCamera() { return { x: 700, y: 1500, zoom: 0.92 }; }

export function updateCamera(camera, state, dt) {
  const player = state.karts[0];
  const look = 90;
  const tx = player.x + Math.cos(player.angle) * look;
  const ty = player.y + Math.sin(player.angle) * look;
  const k = dt === 0 ? 1 : 1 - Math.exp(-4.2 * dt);
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
  const speedZoom = 0.98 - clamp(Math.abs(player.speed) / 620, 0, 1) * 0.16;
  camera.zoom += ((state.phase === 'menu' ? 0.78 : speedZoom) - camera.zoom) * (dt === 0 ? 1 : 1 - Math.exp(-2 * dt));
}

function traceCentreline(ctx) {
  ctx.beginPath();
  for (let i = 0; i <= SAMPLES; i += 2) {
    const c = CENTRELINE[i % SAMPLES];
    if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
  }
  ctx.closePath();
}

function drawGround(ctx, view) {
  const grad = ctx.createLinearGradient(view.x, view.y, view.x + view.w, view.y + view.h);
  grad.addColorStop(0, '#4d8f3f');
  grad.addColorStop(0.55, '#5da34a');
  grad.addColorStop(1, '#477f3c');
  ctx.fillStyle = grad;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  // Mow stripes + speckle, deterministic per world cell.
  const cell = 150;
  const x0 = Math.floor(view.x / cell), x1 = Math.ceil((view.x + view.w) / cell);
  const y0 = Math.floor(view.y / cell), y1 = Math.ceil((view.y + view.h) / cell);
  for (let gx = x0; gx <= x1; gx++) {
    for (let gy = y0; gy <= y1; gy++) {
      if ((gx + gy) % 2 === 0) {
        ctx.fillStyle = 'rgba(255,255,220,0.055)';
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
      }
      ctx.fillStyle = hash2(gx, gy) > 0.5 ? 'rgba(0,60,0,0.10)' : 'rgba(255,255,200,0.07)';
      for (let s = 0; s < 5; s++) {
        const px = gx * cell + hash2(gx * 7 + s, gy) * cell;
        const py = gy * cell + hash2(gx, gy * 11 + s) * cell;
        ctx.fillRect(px, py, 7, 3);
      }
    }
  }
  // The lake in the infield.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, -0.18, 0, Math.PI * 2);
  const water = ctx.createRadialGradient(LAKE.x - 80, LAKE.y - 50, 40, LAKE.x, LAKE.y, LAKE.rx);
  water.addColorStop(0, '#7fd4e8');
  water.addColorStop(1, '#2b7fa8');
  ctx.fillStyle = water;
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#e6d29a';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const y = LAKE.y - 90 + i * 30;
    ctx.beginPath();
    ctx.moveTo(LAKE.x - 190 + (i % 3) * 60, y);
    ctx.quadraticCurveTo(LAKE.x - 60, y - 9, LAKE.x + 90 + (i % 2) * 70, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawShortcut(ctx) {
  const { from: a, to: b } = SHORTCUT;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = SHORTCUT.halfWidth * 2 + 22;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = '#c49a63';
  ctx.lineWidth = SHORTCUT.halfWidth * 2;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,30,0.45)';
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 30]);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.setLineDash([]);
  // Signpost at the entrance.
  ctx.translate(a.x + 70, a.y - 84);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(-4, 0, 8, 54);
  ctx.fillStyle = '#ffcf3f';
  ctx.strokeStyle = '#5c3a10';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-88, -44, 176, 46, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#40260a';
  ctx.font = '900 25px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT →', 0, -20);
  ctx.restore();
}

function drawTrack(ctx) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Long dusk shadow, kerbs, asphalt.
  ctx.translate(16, 22);
  ctx.strokeStyle = 'rgba(20,40,15,0.35)';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 40;
  traceCentreline(ctx); ctx.stroke();
  ctx.translate(-16, -22);
  ctx.strokeStyle = '#f4f1e8';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 34;
  traceCentreline(ctx); ctx.stroke();
  ctx.strokeStyle = '#d63b3b';
  ctx.setLineDash([46, 46]);
  traceCentreline(ctx); ctx.stroke();
  ctx.setLineDash([]);
  const asphalt = ctx.createLinearGradient(0, 200, 0, 1700);
  asphalt.addColorStop(0, '#4a4f5e');
  asphalt.addColorStop(0.5, '#3d424f');
  asphalt.addColorStop(1, '#464b59');
  ctx.strokeStyle = asphalt;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  traceCentreline(ctx); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 44;
  traceCentreline(ctx); ctx.stroke();
  // Edge lines and centre dashes.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i <= SAMPLES; i += 3) {
      const c = CENTRELINE[i % SAMPLES];
      const x = c.x + c.nx * side * (TRACK_HALF_WIDTH - 8);
      const y = c.y + c.ny * side * (TRACK_HALF_WIDTH - 8);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,230,150,0.75)';
  ctx.lineWidth = 6;
  ctx.setLineDash([34, 42]);
  traceCentreline(ctx); ctx.stroke();
  ctx.setLineDash([]);
  drawFinishLine(ctx);
  ctx.restore();
}

function drawFinishLine(ctx) {
  const start = pointAt(0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const rows = 3, cols = 10, w = (TRACK_HALF_WIDTH * 2) / cols, h = 15;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14161c' : '#ffffff';
      ctx.fillRect(-rows * h / 2 + r * h, -TRACK_HALF_WIDTH + c * w, h, w);
    }
  }
  // Start gantry: posts, banner, bunting.
  ctx.fillStyle = '#2b3040';
  ctx.fillRect(-12, -TRACK_HALF_WIDTH - 58, 24, 58);
  ctx.fillRect(-12, TRACK_HALF_WIDTH, 24, 58);
  ctx.fillStyle = '#e23b3b';
  ctx.globalAlpha = 0.94;
  ctx.beginPath(); ctx.roundRect(-21, -TRACK_HALF_WIDTH - 46, 42, TRACK_HALF_WIDTH * 2 + 92, 12); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('★ SENJA KART CUP ★', 0, 2);
  ctx.restore();
  ctx.restore();
}

function drawScenery(ctx, view, time) {
  // Flower drifts.
  for (const f of FLOWERS) {
    if (f.x < view.x - 30 || f.x > view.x + view.w + 30 || f.y < view.y - 30 || f.y > view.y + view.h + 30) continue;
    ctx.fillStyle = f.tone > 0.66 ? '#ffd9ec' : f.tone > 0.33 ? '#fff3a6' : '#ffffff';
    ctx.beginPath(); ctx.arc(f.x, f.y, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9f2e';
    ctx.beginPath(); ctx.arc(f.x, f.y, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // Grandstand south of the start straight.
  if (GRANDSTAND.x > view.x - 420 && GRANDSTAND.x < view.x + view.w + 420
    && GRANDSTAND.y > view.y - 240 && GRANDSTAND.y < view.y + view.h + 240) {
    ctx.save();
    ctx.translate(GRANDSTAND.x, GRANDSTAND.y);
    ctx.fillStyle = 'rgba(20,40,15,0.3)';
    ctx.beginPath(); ctx.roundRect(-252, -52, 520, 138, 16); ctx.fill();
    ctx.fillStyle = '#7a4a2b';
    ctx.beginPath(); ctx.roundRect(-268, -70, 520, 138, 16); ctx.fill();
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 34; i++) {
        const h = hash2(i * 3 + row, row * 17);
        ctx.fillStyle = ['#ff5d73', '#ffd23f', '#4fc3f7', '#ffffff', '#9b5cff'][Math.floor(h * 5)];
        ctx.beginPath();
        ctx.arc(-238 + i * 14.5, -42 + row * 27 + Math.sin(time * 5 + i) * 2.2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#123a7a';
    ctx.beginPath(); ctx.roundRect(-268, 62, 520, 40, 10); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SENJA KART CUP · 3 LAPS · 8 RACERS', -8, 83);
    ctx.restore();
  }
  // Tyre stacks on corner outsides.
  for (let i = 0; i < SAMPLES; i += 68) {
    const c = CENTRELINE[i];
    const bend = CENTRELINE[(i + 30) % SAMPLES];
    const side = Math.sign((bend.x - c.x) * c.nx + (bend.y - c.y) * c.ny) || 1;
    const x = c.x - c.nx * side * (TRACK_HALF_WIDTH + 42);
    const y = c.y - c.ny * side * (TRACK_HALF_WIDTH + 42);
    if (x < view.x - 60 || x > view.x + view.w + 60 || y < view.y - 60 || y > view.y + view.h + 60) continue;
    for (let t = 0; t < 3; t++) {
      ctx.fillStyle = t % 2 ? '#f4f1e8' : '#d63b3b';
      ctx.beginPath(); ctx.arc(x + (t - 1) * 17, y + (t % 2) * 8, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22252e';
      ctx.beginPath(); ctx.arc(x + (t - 1) * 17, y + (t % 2) * 8, 6.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Trees with long dusk shadows.
  for (const tree of TREES) {
    if (tree.x < view.x - 90 || tree.x > view.x + view.w + 90 || tree.y < view.y - 90 || tree.y > view.y + view.h + 90) continue;
    ctx.fillStyle = 'rgba(20,45,18,0.35)';
    ctx.beginPath(); ctx.ellipse(tree.x + tree.r * 0.85, tree.y + tree.r * 0.55, tree.r * 1.05, tree.r * 0.62, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(tree.x - 4, tree.y - 4, 8, 16);
    const greens = ['#2e6b34', '#357a3a', '#2a5f30', '#3f8a42'];
    for (let blob = 0; blob < 4; blob++) {
      const a = tree.tone * 9 + blob * 1.7;
      ctx.fillStyle = greens[(blob + Math.floor(tree.tone * 4)) % 4];
      ctx.beginPath();
      ctx.arc(tree.x + Math.cos(a) * tree.r * 0.38, tree.y + Math.sin(a) * tree.r * 0.32 - 6, tree.r * (0.62 - blob * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,190,90,0.35)';
    ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.3, tree.y - tree.r * 0.42, tree.r * 0.34, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBoostPads(ctx, time) {
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(20,30,50,0.55)';
    ctx.beginPath(); ctx.roundRect(-44, -58, 88, 116, 12); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const glow = 0.55 + 0.45 * Math.sin(time * 7 - i * 1.4);
      ctx.strokeStyle = `rgba(64,224,255,${glow})`;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-26 + i * 26, -38);
      ctx.lineTo(-4 + i * 26, 0);
      ctx.lineTo(-26 + i * 26, 38);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawItemBoxes(ctx, state) {
  for (const box of state.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(state.time * 3.4 + box.phase) * 5;
    const spin = state.time * 2.2 + box.phase;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 26 - bob, 24, 8, 0, 0, Math.PI * 2); ctx.fill();
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
    halo.addColorStop(0, 'rgba(125,249,255,0.55)');
    halo.addColorStop(1, 'rgba(125,249,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(spin) * 0.35);
    const squash = 0.72 + Math.abs(Math.cos(spin)) * 0.28;
    ctx.scale(squash, 1);
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, '#b8fbff');
    grad.addColorStop(0.5, '#39c6e8');
    grad.addColorStop(1, '#1b7fd4');
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#eaffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.roundRect(-24, -24, 48, 48, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawHazards(ctx, state) {
  for (const peel of state.peels) {
    ctx.save();
    ctx.translate(peel.x, peel.y);
    ctx.rotate(peel.age * 0.4);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 6, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.fillStyle = i % 2 ? '#ffd23f' : '#f5b921';
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 13, Math.sin(a) * 13, 14, 7, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff9f2e';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const rocket of state.rockets) {
    ctx.save();
    ctx.translate(rocket.x, rocket.y);
    ctx.rotate(rocket.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(-8, -11); ctx.lineTo(-18, 0); ctx.lineTo(-8, 11);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath();
    ctx.moveTo(26, 0); ctx.lineTo(6, -8); ctx.lineTo(6, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-16, 0); ctx.lineTo(-34 - Math.sin(state.time * 40) * 6, -6); ctx.lineTo(-34, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

export function drawKart(ctx, kart, time) {
  const { paint, trim, helmet } = kart.racer;
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow + shield bubble under/over the kart.
  ctx.fillStyle = 'rgba(10,20,10,0.38)';
  ctx.beginPath(); ctx.ellipse(9, 13, 30, 19, kart.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);
  if (kart.boost > 0) {
    const flame = 26 + Math.sin(time * 46 + kart.id) * 9;
    const grad = ctx.createLinearGradient(-24, 0, -24 - flame - 18, 0);
    grad.addColorStop(0, '#fff3a6');
    grad.addColorStop(0.45, '#ff9f2e');
    grad.addColorStop(1, 'rgba(255,70,40,0)');
    ctx.fillStyle = grad;
    for (const side of [-10, 10]) {
      ctx.beginPath();
      ctx.moveTo(-24, side - 6);
      ctx.lineTo(-24 - flame - 16, side);
      ctx.lineTo(-24, side + 6);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels (front pair steers).
  ctx.fillStyle = '#171a21';
  for (const [wx, wy, front] of [[17, -20, 1], [17, 20, 1], [-17, -21, 0], [-17, 21, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis * 0.42);
    ctx.beginPath(); ctx.roundRect(-11, -6.5, 22, 13, 5); ctx.fill();
    ctx.fillStyle = '#8b93a3';
    ctx.beginPath(); ctx.arc(0, 0, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#171a21';
    ctx.restore();
  }
  // Body: nose, side pods, seat, spoiler.
  ctx.fillStyle = paint;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(31, 0);
  ctx.quadraticCurveTo(30, -15, 14, -17);
  ctx.lineTo(-16, -19);
  ctx.quadraticCurveTo(-27, -18, -27, -8);
  ctx.lineTo(-27, 8);
  ctx.quadraticCurveTo(-27, 18, -16, 19);
  ctx.lineTo(14, 17);
  ctx.quadraticCurveTo(30, 15, 31, 0);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = trim;
  ctx.beginPath(); ctx.roundRect(6, -6, 24, 12, 6); ctx.fill(); // nose stripe
  ctx.beginPath(); ctx.roundRect(-30, -23, 9, 46, 4); ctx.fill(); // spoiler
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '900 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.id + 1), 17, 0.5);
  // Seat + driver helmet with visor.
  ctx.fillStyle = '#232733';
  ctx.beginPath(); ctx.roundRect(-18, -13, 24, 26, 8); ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath(); ctx.arc(-6, 0, 12.5, 0, Math.PI * 2); ctx.fill(); // shoulders
  ctx.fillStyle = helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.stroke();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.ellipse(2.5, 0, 5.5, 8, 0, 0, Math.PI * 2); ctx.fill(); // visor
  ctx.fillStyle = paint;
  ctx.beginPath(); ctx.arc(-7, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  // Held item badge.
  if (kart.item) {
    ctx.rotate(-kart.angle);
    ctx.fillStyle = ITEMS[kart.item].colour;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(24, -30, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 15px "Trebuchet MS", sans-serif';
    ctx.fillText(ITEMS[kart.item].icon, 24, -29);
  }
  ctx.restore();
  if (kart.shield > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = `rgba(57,208,196,${0.65 + Math.sin(time * 6) * 0.25})`;
    ctx.fillStyle = 'rgba(57,208,196,0.14)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (kart.isPlayer) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 52 + Math.sin(time * 4) * 3);
    ctx.fillStyle = '#ffcf3f';
    ctx.strokeStyle = '#7a4a00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(-11, -4); ctx.lineTo(11, -4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.font = '900 17px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText('YOU', 0, -12);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('YOU', 0, -12);
    ctx.restore();
  }
}

/** Draw the whole world through the camera. */
export function drawWorld(ctx, state, camera, viewW, viewH) {
  const view = {
    x: camera.x - viewW / 2 / camera.zoom,
    y: camera.y - viewH / 2 / camera.zoom,
    w: viewW / camera.zoom,
    h: viewH / camera.zoom,
  };
  ctx.save();
  ctx.translate(viewW / 2, viewH / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  drawGround(ctx, view);
  drawShortcut(ctx);
  drawTrack(ctx);
  // Skid marks.
  ctx.strokeStyle = 'rgba(15,15,20,0.4)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const s of state.skids) {
    ctx.globalAlpha = clamp(s.life / 5, 0, 1) * 0.55;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + 3, s.y + 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  drawBoostPads(ctx, state.time);
  drawScenery(ctx, view, state.time);
  drawItemBoxes(ctx, state);
  drawHazards(ctx, state);
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, state.time);
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life * 1.6, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // Warm dusk grade + vignette over the world (HUD draws after this).
  const grade = ctx.createLinearGradient(0, 0, viewW, viewH);
  grade.addColorStop(0, 'rgba(255,150,60,0.10)');
  grade.addColorStop(0.6, 'rgba(255,90,90,0.04)');
  grade.addColorStop(1, 'rgba(40,30,90,0.13)');
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, viewW, viewH);
  const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,8,30,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}
