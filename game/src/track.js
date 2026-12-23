// The Senja circuit: a closed Catmull-Rom spline, its shortcut, item rows,
// boost pads and the deterministic scenery scatter around it.
import { TRACK_HALF_WIDTH } from './config.js';
import { makeRng, clamp } from './random.js';

// Control points of the loop, start/finish on the south straight heading east.
const CONTROL = [
  [700, 1500], [1150, 1525], [1600, 1460], [1950, 1520], [2280, 1380],
  [2385, 1080], [2180, 860], [2285, 600], [2050, 380], [1720, 475],
  [1480, 300], [1150, 385], [980, 625], [700, 560], [470, 760],
  [565, 1045], [380, 1280], [450, 1500],
];
export const SAMPLES = 900;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t
    + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2
    + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

export const CENTRELINE = [];
for (let i = 0; i < SAMPLES; i++) {
  const f = (i / SAMPLES) * CONTROL.length;
  const k = Math.floor(f), t = f - k;
  const p = (j) => CONTROL[(k + j + CONTROL.length) % CONTROL.length];
  const [x, y] = catmull(p(-1), p(0), p(1), p(2), t);
  CENTRELINE.push({ x, y, tx: 1, ty: 0, nx: 0, ny: 1 });
}
for (let i = 0; i < SAMPLES; i++) {
  const a = CENTRELINE[(i - 1 + SAMPLES) % SAMPLES];
  const b = CENTRELINE[(i + 1) % SAMPLES];
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const c = CENTRELINE[i];
  c.tx = dx / len; c.ty = dy / len; c.nx = -c.ty; c.ny = c.tx;
}
export const TRACK_LENGTH = CENTRELINE.reduce((sum, c, i) => {
  const n = CENTRELINE[(i + 1) % SAMPLES];
  return sum + Math.hypot(n.x - c.x, n.y - c.y);
}, 0);

/** Point on the circuit at fractional sample `s` (wraps), shifted sideways by `lateral`. */
export function pointAt(s, lateral = 0) {
  const i = ((Math.round(s) % SAMPLES) + SAMPLES) % SAMPLES;
  const c = CENTRELINE[i];
  return { x: c.x + c.nx * lateral, y: c.y + c.ny * lateral, angle: Math.atan2(c.ty, c.tx), index: i };
}

/** Nearest centreline sample to (x, y): index plus signed lateral distance. */
export function nearestOnTrack(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < SAMPLES; i++) {
    const c = CENTRELINE[i];
    const d = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  const c = CENTRELINE[best];
  const lateral = (x - c.x) * c.nx + (y - c.y) * c.ny;
  return { index: best, lateral, distance: Math.sqrt(bestD) };
}

// The dirt shortcut cuts the west hairpin: find the samples nearest its two ends.
function nearestIndexTo(x, y) { return nearestOnTrack(x, y).index; }
export const SHORTCUT = {
  from: pointAt(nearestIndexTo(980, 625)),
  to: pointAt(nearestIndexTo(565, 1045)),
  halfWidth: 58,
};
export function distanceToShortcut(x, y) {
  const { from: a, to: b } = SHORTCUT;
  const abx = b.x - a.x, aby = b.y - a.y;
  const t = clamp(((x - a.x) * abx + (y - a.y) * aby) / (abx * abx + aby * aby), 0, 1);
  return Math.hypot(x - (a.x + abx * t), y - (a.y + aby * t));
}

/** Surface under a point: 'road' | 'dirt' (shortcut) | 'grass'. */
export function surfaceAt(x, y, near) {
  if (near.distance <= TRACK_HALF_WIDTH) return 'road';
  if (distanceToShortcut(x, y) <= SHORTCUT.halfWidth) return 'dirt';
  return 'grass';
}

// Item-box rows and boost pads, placed by circuit fraction.
export const ITEM_ROWS = [0.07, 0.29, 0.51, 0.73, 0.91];
export function makeItemBoxes() {
  const boxes = [];
  for (const frac of ITEM_ROWS) {
    for (const lateral of [-56, 0, 56]) {
      const p = pointAt(frac * SAMPLES, lateral);
      boxes.push({ x: p.x, y: p.y, active: true, respawn: 0, phase: frac * 17 + lateral });
    }
  }
  return boxes;
}
export const BOOST_PADS = [0.19, 0.62, 0.84].map((frac) => {
  const p = pointAt(frac * SAMPLES, 0);
  return { x: p.x, y: p.y, angle: p.angle };
});

// Scenery: trees and flower drifts scattered clear of the road and shortcut.
export const TREES = [];
export const FLOWERS = [];
{
  const rng = makeRng(20261223);
  let guard = 0;
  while (TREES.length < 170 && guard++ < 6000) {
    const x = 60 + rng() * 2520, y = 60 + rng() * 1720;
    if (nearestOnTrack(x, y).distance < TRACK_HALF_WIDTH + 62) continue;
    if (distanceToShortcut(x, y) < 105) continue;
    if (Math.hypot(x - 1400, (y - 950) * 1.7) < 330) continue; // keep the lake clear
    TREES.push({ x, y, r: 26 + rng() * 30, tone: rng() });
  }
  guard = 0;
  while (FLOWERS.length < 260 && guard++ < 6000) {
    const x = 40 + rng() * 2560, y = 40 + rng() * 1760;
    if (nearestOnTrack(x, y).distance < TRACK_HALF_WIDTH + 16) continue;
    FLOWERS.push({ x, y, tone: rng() });
  }
}
export const LAKE = { x: 1400, y: 950, rx: 300, ry: 165 };
export const GRANDSTAND = { x: 760, y: 1665 };
