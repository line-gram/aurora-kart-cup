// Central game constants, physics tuning, item definitions, and racer roster.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const ROAD_WIDTH = 1120;
export const SEGMENT_LENGTH = 220;
export const RUMBLE_LENGTH = 3;
export const TRACK_SEGMENTS = 720;

export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;
export const DRAW_DISTANCE = 175;
export const PLAYER_Z_OFFSET = 1200;

export const TOTAL_LAPS = 3;
export const COUNTDOWN_DURATION = 3.2;

export const PHYSICS = {
  maxSpeed: 8900,
  boostMaxSpeed: 12400,
  starMaxSpeed: 11800,
  reverseMaxSpeed: -2400,
  accel: 5400,
  boostAccel: 13500,
  brakeDecel: 9600,
  coastDecel: 2400,
  offroadDecel: 6400,
  offroadMaxSpeed: 4200,
  shortcutSpeedBonus: 1.07,
  steerSpeed: 2.15,
  driftSteerMult: 1.48,
  centrifugal: 0.31,
  driftChargeTier1: 0.72,
  driftChargeTier2: 1.55,
  miniTurbo1Time: 0.95,
  miniTurbo2Time: 1.75,
  boostPadTime: 1.25,
  turboItemTime: 2.1,
  starDuration: 6.5,
  shieldDuration: 14.0,
  spinDuration: 0.95,
  hitInvulnTime: 1.45,
  maxLateralX: 2.45,
};

export const ITEMS = {
  turbo: {
    id: 'turbo',
    name: 'Frost Turbo',
    shortName: 'TURBO',
    color: '#ff6b4a',
    accent: '#ffe380',
    glow: 'rgba(255, 122, 69, 0.55)',
  },
  shield: {
    id: 'shield',
    name: 'Aurora Shield',
    shortName: 'SHIELD',
    color: '#4de8ff',
    accent: '#c7f9ff',
    glow: 'rgba(77, 232, 255, 0.55)',
  },
  slick: {
    id: 'slick',
    name: 'Glacier Slick',
    shortName: 'SLICK',
    color: '#6f7cff',
    accent: '#c7d2ff',
    glow: 'rgba(111, 124, 255, 0.5)',
  },
  snowball: {
    id: 'snowball',
    name: 'Homing Snowball',
    shortName: 'SNOWBALL',
    color: '#93f2ff',
    accent: '#ffffff',
    glow: 'rgba(147, 242, 255, 0.6)',
  },
  star: {
    id: 'star',
    name: 'Aurora Star',
    shortName: 'STAR',
    color: '#ffd84d',
    accent: '#7df9d6',
    glow: 'rgba(255, 216, 77, 0.65)',
  },
};

export const ITEM_ORDER = ['turbo', 'shield', 'slick', 'snowball', 'star'];

export const RACERS = [
  {
    id: 0,
    name: 'Freja',
    tag: 'YOU',
    isPlayer: true,
    number: '01',
    bodyColor: '#22e3cf',
    trimColor: '#0c2947',
    helmetColor: '#f4fbff',
    visorColor: '#0a1f38',
    scarfColor: '#ff5c7c',
    skill: 1.0,
    aggression: 0.6,
    preferredLine: 0.0,
  },
  {
    id: 1,
    name: 'Soren',
    tag: 'NOR',
    isPlayer: false,
    number: '07',
    bodyColor: '#f04258',
    trimColor: '#2c1220',
    helmetColor: '#ffe066',
    visorColor: '#1d1c2e',
    scarfColor: '#fff0c2',
    skill: 0.995,
    aggression: 0.82,
    preferredLine: -0.22,
  },
  {
    id: 2,
    name: 'Astrid',
    tag: 'SWE',
    isPlayer: false,
    number: '12',
    bodyColor: '#ffb72b',
    trimColor: '#123648',
    helmetColor: '#1d273b',
    visorColor: '#69f59d',
    scarfColor: '#5df2d6',
    skill: 0.975,
    aggression: 0.68,
    preferredLine: 0.24,
  },
  {
    id: 3,
    name: 'Birk',
    tag: 'FIN',
    isPlayer: false,
    number: '24',
    bodyColor: '#36d97c',
    trimColor: '#0f3324',
    helmetColor: '#edf7ff',
    visorColor: '#122638',
    scarfColor: '#ffd45c',
    skill: 0.96,
    aggression: 0.55,
    preferredLine: -0.35,
  },
  {
    id: 4,
    name: 'Linnea',
    tag: 'ISL',
    isPlayer: false,
    number: '33',
    bodyColor: '#a066ff',
    trimColor: '#211547',
    helmetColor: '#ffc2f0',
    visorColor: '#1b1636',
    scarfColor: '#7de2ff',
    skill: 0.945,
    aggression: 0.74,
    preferredLine: 0.36,
  },
  {
    id: 5,
    name: 'Torvald',
    tag: 'DAN',
    isPlayer: false,
    number: '44',
    bodyColor: '#ff7733',
    trimColor: '#2d1c19',
    helmetColor: '#e9f2fa',
    visorColor: '#1a2030',
    scarfColor: '#ff4757',
    skill: 0.93,
    aggression: 0.85,
    preferredLine: -0.1,
  },
  {
    id: 6,
    name: 'Nora',
    tag: 'FRO',
    isPlayer: false,
    number: '58',
    bodyColor: '#3d8bff',
    trimColor: '#102145',
    helmetColor: '#7df9ff',
    visorColor: '#0b1830',
    scarfColor: '#ff6b9d',
    skill: 0.915,
    aggression: 0.5,
    preferredLine: 0.14,
  },
  {
    id: 7,
    name: 'Kael',
    tag: 'GRL',
    isPlayer: false,
    number: '88',
    bodyColor: '#ff4da6',
    trimColor: '#2e1131',
    helmetColor: '#fff3b0',
    visorColor: '#1f1229',
    scarfColor: '#69f59d',
    skill: 0.9,
    aggression: 0.65,
    preferredLine: -0.45,
  },
];

export function createRng(seed = 20261222) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function formatTime(seconds) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe * 100) % 100);
  return `${mins}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

export function ordinal(rank) {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `${rank}th`;
}
