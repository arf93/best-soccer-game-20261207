// Every tuning number, colour and name in one place. The playfield is a fixed
// 1280x480 logical area (the judge screenshots are 1280x480); the renderer
// scales it to the window, so no rule below depends on the screen size.

export const FIELD = {
  width: 1280,
  height: 480,
  // The pitch rectangle inside the frame (stands and HUD live outside it).
  pitchX: 56,
  pitchY: 52,
  pitchW: 1168,
  pitchH: 368,
  goalDepth: 26,
  goalMouth: 132,
};

export const STEP = 1 / 60; // Fixed simulation step: 60 updates a second.
export const MATCH_SECONDS = 90; // One real second = one match minute: 90' in 90 s.
export const GOAL_BANNER_SECONDS = 2.2;
export const KICKOFF_FREEZE = 0.8;

export const PLAYER = {
  radius: 13,
  speed: 205,
  sprintSpeed: 285,
  dribbleSpeed: 168,
  accel: 1500,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 18,
  tackleRange: 30,
  tackleCooldown: 0.9,
  trapRange: 26,
};

export const BALL = {
  radius: 8,
  friction: 0.62, // per second, exponential decay of speed
  maxSpeed: 780,
  shootSpeed: 640,
  passSpeed: 430,
  dribbleOffset: 20,
};

export const SHOOT_RANGE = 300;
export const AI_SHOOT_RANGE = 285;

export const HOME = {
  name: 'SENJA UNITED',
  short: 'SEN',
  color: '#e63946',
  dark: '#8f1d27',
  trim: '#f4c542',
  formation: '1-2-1-1',
  tactic: 'Menyerang — ARIEF target man',
  players: [
    { num: 1, name: 'GATOT', role: 'GK', x: 0.06, y: 0.5 },
    { num: 3, name: 'BAGAS', role: 'DF', x: 0.28, y: 0.28 },
    { num: 4, name: 'DEWA', role: 'DF', x: 0.28, y: 0.72 },
    { num: 8, name: 'RAKA', role: 'MF', x: 0.5, y: 0.5 },
    { num: 9, name: 'ARIEF', role: 'FW', x: 0.68, y: 0.5 },
  ],
};

export const AWAY = {
  name: 'GARUDA FC',
  short: 'GAR',
  color: '#2563eb',
  dark: '#173a7d',
  trim: '#7dd3fc',
  formation: '1-2-1-1',
  tactic: 'Pressing tinggi — BIMA memburu bola',
  players: [
    { num: 1, name: 'SLAMET', role: 'GK', x: 0.94, y: 0.5 },
    { num: 2, name: 'JOKO', role: 'DF', x: 0.72, y: 0.28 },
    { num: 5, name: 'AGUS', role: 'DF', x: 0.72, y: 0.72 },
    { num: 10, name: 'SENO', role: 'MF', x: 0.5, y: 0.5 },
    { num: 9, name: 'BIMA', role: 'FW', x: 0.32, y: 0.5 },
  ],
};

export const STADIUM = {
  name: 'Stadion Senja, Jakarta',
  attendance: 24318,
  weather: 'Cerah 27°C',
  grass: 'Rumput 96%',
  competition: 'SENJA CUP — FINAL',
  date: 'Senin, 7 Des 2026',
};

export const PALETTE = {
  backdrop: '#0d1526',
  stand: '#16213a',
  standDark: '#101a30',
  pitch: '#2e8b3a',
  pitchAlt: '#2a7f35',
  line: '#e8f5e9',
  hud: '#101a30',
  hudEdge: '#2b3a5c',
  text: '#f2f5fa',
  muted: '#9aa7c2',
  gold: '#f4c542',
  ball: '#ffffff',
  shadow: 'rgba(0,0,0,0.35)',
  banner: '#101a30',
  feed: '#e8ecf5',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'senja-cup.best';
