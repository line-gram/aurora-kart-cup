// Deterministic URL screenshot presets (?shot=grid|pack|boost|finish) using simulated race states.

import { PHYSICS, TOTAL_LAPS } from './config.js';
import { updateStandings } from './karts.js';
import { wrapZ } from './track.js';
import { resetRace, stepWorld, syncCamera } from './world.js';

const VALID_SHOTS = new Set(['grid', 'pack', 'boost', 'finish']);

export function getShotPreset() {
  const params = new URLSearchParams(window.location.search);
  const raw = (params.get('shot') || '').trim().toLowerCase();
  return VALID_SHOTS.has(raw) ? raw : null;
}

function stepFrames(world, frames, scriptedInput) {
  const dt = 1 / 60;
  for (let i = 0; i < frames; i++) {
    stepWorld(world, scriptedInput, null, dt);
  }
}

function placeKartAtDistance(world, kart, totalDistance, x, speed, bestLap) {
  const len = world.track.totalLength;
  kart.totalDistance = totalDistance;
  kart.z = wrapZ(totalDistance, len);
  kart.x = x;
  kart.speed = speed;
  kart.completedLaps = Math.max(0, Math.floor(totalDistance / len));
  kart.lap = Math.min(TOTAL_LAPS, kart.completedLaps + 1);
  kart.bestLap = bestLap;
  kart.lapStartTime = Math.max(0, world.raceTime - (totalDistance % len) / Math.max(5200, speed));
}

function setupGridShot(world) {
  resetRace(world, 'countdown', 10101);
  // Step ~1.05s of real countdown so '2' glows brightly with revving karts and falling snow.
  stepFrames(world, 63, { accel: false, brake: false, steer: 0, drift: false, useItem: false });
  world.skyOffset = 0.12;
  syncCamera(world, 1.0);
}

function setupPackShot(world) {
  resetRace(world, 'racing', 20202);
  const len = world.track.totalLength;
  const segLen = world.track.segmentLength;

  // Lap 2 rounding the glowing village bend approaching spinning item boxes at segment 84
  const baseDist = len + 69 * segLen;
  world.raceTime = 24.85;
  world.skyOffset = 0.85;

  const packLayout = [
    { id: 1, offset: 1760, x: -0.34, speed: 8350, bestLap: 18.62, shield: true },
    { id: 2, offset: 1240, x: 0.36, speed: 8220, bestLap: 18.78 },
    { id: 3, offset: 780, x: -0.42, speed: 8110, bestLap: 18.94 },
    { id: 4, offset: 410, x: 0.48, speed: 8040, bestLap: 19.05 },
    { id: 0, offset: 0, x: -0.52, speed: 8480, bestLap: 18.51, heldItem: 'turbo' },
    { id: 5, offset: -540, x: 0.25, speed: 7900, bestLap: 19.22 },
    { id: 6, offset: -1250, x: -0.35, speed: 7820, bestLap: 19.48 },
    { id: 7, offset: -2100, x: 0.12, speed: 7710, bestLap: 19.81 },
  ];

  for (const spec of packLayout) {
    const kart = world.karts.find((k) => k.id === spec.id);
    if (!kart) continue;
    placeKartAtDistance(world, kart, baseDist + spec.offset, spec.x, spec.speed, spec.bestLap);
    if (spec.heldItem) kart.heldItem = spec.heldItem;
    if (spec.shield) kart.shieldTimer = 8.0;
  }

  // Step 18 real simulation frames with player drifting right across the center of the icy track
  world.player.driftDir = 1;
  world.player.driftCharge = 0.92;
  world.player.driftTier = 1;
  stepFrames(world, 18, { accel: true, brake: false, steer: 0.45, drift: true, useItem: false });

  // Place an active homing snowball & glistening glacier slick visibly ahead in open lanes
  world.items.snowballs.push({
    id: 901,
    ownerId: 0,
    targetId: 1,
    z: wrapZ(world.player.z + 610, len),
    x: 0.14,
    speed: 13200,
    ttl: 5.0,
    spin: 1.4,
  });
  world.items.slicks.push({
    id: 902,
    ownerId: 1,
    z: wrapZ(world.player.z + 920, len),
    x: 0.64,
    radius: 0.28,
    ttl: 15.0,
    armDelay: 0,
  });
  stepFrames(world, 2, { accel: true, brake: false, steer: 0.45, drift: true, useItem: false });
  updateStandings(world);
  syncCamera(world, 1.0);
}

function setupBoostShot(world) {
  resetRace(world, 'racing', 30303);
  const len = world.track.totalLength;
  const segLen = world.track.segmentLength;

  // Lap 2 blasting straight onto boost pad at segment 186 while overtaking rivals
  const baseDist = len + 181 * segLen;
  world.raceTime = 31.42;
  world.skyOffset = 1.95;

  const layout = [
    { id: 1, offset: 1180, x: 0.36, speed: 8300, bestLap: 18.44 },
    { id: 2, offset: 640, x: -0.48, speed: 8220, bestLap: 18.59 },
    { id: 0, offset: 0, x: -0.22, speed: 11400, bestLap: 18.18, heldItem: 'snowball' },
    { id: 3, offset: -420, x: 0.42, speed: 8100, bestLap: 18.88 },
    { id: 4, offset: -1380, x: -0.2, speed: 8010, bestLap: 19.04 },
    { id: 5, offset: -2200, x: 0.16, speed: 7920, bestLap: 19.28 },
    { id: 6, offset: -3100, x: -0.3, speed: 7850, bestLap: 19.51 },
    { id: 7, offset: -4000, x: 0.28, speed: 7740, bestLap: 19.77 },
  ];

  for (const spec of layout) {
    const kart = world.karts.find((k) => k.id === spec.id);
    if (!kart) continue;
    placeKartAtDistance(world, kart, baseDist + spec.offset, spec.x, spec.speed, spec.bestLap);
    if (spec.heldItem) kart.heldItem = spec.heldItem;
  }

  world.player.boostTimer = 1.85;
  world.player.boostPower = 1.38;
  world.player.speed = PHYSICS.boostMaxSpeed * 0.96;
  world.fovBoost = 0.92;
  world.pushCallout('SUPER MINI-TURBO!', '#ffd84d');

  // Step 22 frames so boost flames, radial speed lines, and overtaking positions settle naturally
  stepFrames(world, 22, { accel: true, brake: false, steer: 0.25, drift: false, useItem: false });
  world.player.boostTimer = Math.max(world.player.boostTimer, 1.25);
  world.fovBoost = 0.95;
  updateStandings(world);
  syncCamera(world, 1.0);
}

function setupFinishShot(world) {
  resetRace(world, 'racing', 40404);
  const len = world.track.totalLength;
  const finishDist = TOTAL_LAPS * len;
  world.raceTime = 54.18;
  world.skyOffset = 0.05;

  const layout = [
    { id: 0, offset: -420, x: 0.04, speed: 9800, bestLap: 17.64 },
    { id: 1, offset: -1150, x: -0.34, speed: 8550, bestLap: 17.92 },
    { id: 2, offset: -1780, x: 0.36, speed: 8420, bestLap: 18.15 },
    { id: 3, offset: -2520, x: -0.18, speed: 8300, bestLap: 18.41 },
    { id: 4, offset: -3480, x: 0.28, speed: 8160, bestLap: 18.73 },
    { id: 5, offset: -4600, x: -0.38, speed: 8020, bestLap: 18.96 },
    { id: 6, offset: -5920, x: 0.14, speed: 7890, bestLap: 19.24 },
    { id: 7, offset: -7100, x: -0.22, speed: 7740, bestLap: 19.58 },
  ];

  for (const spec of layout) {
    const kart = world.karts.find((k) => k.id === spec.id);
    if (!kart) continue;
    placeKartAtDistance(world, kart, finishDist + spec.offset, spec.x, spec.speed, spec.bestLap);
  }

  world.player.boostTimer = 0.9;
  world.player.boostPower = 1.25;

  // Simulate crossing the checkered finish line naturally, then let confetti fall into frame
  const drive = { accel: true, brake: false, steer: 0, drift: false, useItem: false };
  for (let i = 0; i < 40 && world.mode !== 'finished'; i++) {
    stepWorld(world, drive, null, 1 / 60);
  }
  stepFrames(world, 34, drive);
  syncCamera(world, 1.0);
}

export function applyShotPreset(world, preset) {
  if (preset === 'grid') setupGridShot(world);
  else if (preset === 'pack') setupPackShot(world);
  else if (preset === 'boost') setupBoostShot(world);
  else if (preset === 'finish') setupFinishShot(world);
}
