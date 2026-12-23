// Senja Kart Cup — every tuning number, colour and racer in one place.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const LAPS = 3;
export const TRACK_HALF_WIDTH = 96;

export const KART = {
  radius: 24,
  maxSpeed: 438,
  accel: 315,
  brake: 520,
  reverseMax: 130,
  turnRate: 2.55,
  grip: 9.5,
  driftGrip: 2.1,
  offroadMax: 185,
  dirtMax: 305,
  boostMax: 585,
  boostAccel: 560,
};

export const ITEMS = {
  boost: { name: 'Turbo Jamu', icon: '»', colour: '#ffb02e', blurb: 'A fiery burst of speed' },
  shield: { name: 'Bamboo Shield', icon: '◉', colour: '#39d0c4', blurb: 'Blocks one hit' },
  peel: { name: 'Mango Peel', icon: '◐', colour: '#ffd23f', blurb: 'Drop it behind you' },
  rocket: { name: 'Paper Rocket', icon: '➤', colour: '#ff5d73', blurb: 'Homes to the kart ahead' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Original racers: name, kart paint, helmet, AI skill (player is index 0).
export const RACERS = [
  { name: 'YOU · Sinta', paint: '#ffcf3f', trim: '#e23b3b', helmet: '#fff3d6', skill: 1.0 },
  { name: 'Bima', paint: '#3f8cff', trim: '#123a7a', helmet: '#dbeafe', skill: 0.972 },
  { name: 'Rara', paint: '#ff5d8f', trim: '#7a1740', helmet: '#ffe3ee', skill: 0.958 },
  { name: 'Dimas', paint: '#35c759', trim: '#0f5c2a', helmet: '#dcffe4', skill: 0.949 },
  { name: 'Laras', paint: '#9b5cff', trim: '#3d1a7a', helmet: '#eadfff', skill: 0.941 },
  { name: 'Fajar', paint: '#ff7a29', trim: '#7a3205', helmet: '#ffe8d6', skill: 0.933 },
  { name: 'Intan', paint: '#19c2c2', trim: '#065a5a', helmet: '#d9ffff', skill: 0.926 },
  { name: 'Galih', paint: '#f2f2f2', trim: '#333a45', helmet: '#ffd23f', skill: 0.918 },
];

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'senja-kart-cup.best-time';
