// Central race simulation state, countdown, particles, camera smoothing, and announcements.

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COUNTDOWN_DURATION,
  PHYSICS,
  PLAYER_Z_OFFSET,
  TOTAL_LAPS,
  createRng,
} from './config.js';
import { createItemState, updateItems } from './items.js';
import {
  createKarts,
  resolveKartCollisions,
  updateAiKart,
  updatePlayerKart,
  updateStandings,
} from './karts.js';
import { buildTrack, segmentAtZ, wrapZ } from './track.js';

function createSnowfield(rng) {
  const flakes = [];
  for (let i = 0; i < 95; i++) {
    flakes.push({
      x: rng() * CANVAS_WIDTH,
      y: rng() * CANVAS_HEIGHT,
      r: 1.0 + rng() * 2.1,
      vy: 38 + rng() * 68,
      vx: -18 - rng() * 26,
      alpha: 0.28 + rng() * 0.52,
    });
  }
  return flakes;
}

function createStarfield(rng) {
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: rng(),
      y: 0.03 + rng() * 0.34,
      r: 0.7 + rng() * 1.4,
      phase: rng() * Math.PI * 2,
    });
  }
  return stars;
}

export function createWorld(seed = 20261222) {
  const rng = createRng(seed);
  const track = buildTrack();

  const world = {
    seed,
    rng,
    track,
    mode: 'title', // title | countdown | racing | paused | finished
    time: 0,
    raceTime: 0,
    countdownTimer: COUNTDOWN_DURATION,
    lastCountdownBeep: 4,
    goBannerTimer: 0,
    karts: [],
    player: null,
    standings: [],
    items: null,
    stars: createStarfield(createRng(1337)),
    snowflakes: createSnowfield(createRng(7331)),
    particles: [],
    confetti: [],
    callout: null,
    cameraX: 0,
    cameraZ: 0,
    cameraY: 0,
    cameraShake: 0,
    skyOffset: 0,
    fovBoost: 0,
    finishCallback: null,
    pushCallout(text, color = '#5df2d6') {
      world.callout = { text, color, timer: 1.55, maxTimer: 1.55 };
    },
    spawnParticle(x, z, color, kind = 'spark', life = 0.35) {
      if (world.particles.length > 160) world.particles.shift();
      world.particles.push({
        x,
        z: wrapZ(z, world.track.totalLength),
        vx: (world.rng() - 0.5) * 0.85,
        vy: 140 + world.rng() * 190,
        y: 25 + world.rng() * 45,
        color,
        kind,
        life,
        maxLife: life,
        size: kind === 'flame' ? 14 : kind === 'snow' ? 12 : 9,
      });
    },
    spawnBurst(x, z, color, count = 12) {
      for (let i = 0; i < count; i++) {
        world.spawnParticle(
          x + (world.rng() - 0.5) * 0.25,
          z + (world.rng() - 0.5) * 110,
          color,
          'spark',
          0.35 + world.rng() * 0.25
        );
      }
    },
    spawnConfettiBurst(count = 95) {
      const palette = ['#5df2d6', '#ffd84d', '#ff6b9d', '#69f59d', '#7de2ff', '#ffffff', '#b388ff'];
      for (let i = 0; i < count; i++) {
        world.confetti.push({
          x: world.rng() * CANVAS_WIDTH,
          y: -20 - world.rng() * 260,
          vx: (world.rng() - 0.5) * 140,
          vy: 120 + world.rng() * 190,
          w: 7 + world.rng() * 7,
          h: 4 + world.rng() * 5,
          angle: world.rng() * Math.PI * 2,
          spin: (world.rng() - 0.5) * 10,
          color: palette[Math.floor(world.rng() * palette.length)],
        });
      }
    },
    onPlayerFinished(audio) {
      world.mode = 'finished';
      updateStandings(world);
      // Estimate realistic finish times for any AI karts still on track
      const player = world.player;
      for (const k of world.karts) {
        if (!k.finished) {
          const remaining = Math.max(300, TOTAL_LAPS * world.track.totalLength - k.totalDistance);
          const estSpeed = Math.max(5800, k.speed);
          k.finishTime = world.raceTime + remaining / estSpeed;
          if (!Number.isFinite(k.bestLap)) {
            k.bestLap = (k.finishTime / TOTAL_LAPS) * (0.94 + world.rng() * 0.05);
          }
        }
      }
      updateStandings(world);
      world.spawnConfettiBurst(110);
      if (audio) {
        audio.playFinish(player.rank <= 3);
      }
      if (typeof world.finishCallback === 'function') {
        world.finishCallback(world);
      }
    },
  };

  resetRace(world, 'title');
  return world;
}

export function resetRace(world, nextMode = 'countdown', seed = world.seed) {
  world.rng = createRng(seed);
  world.mode = nextMode;
  world.raceTime = 0;
  world.countdownTimer = COUNTDOWN_DURATION;
  world.lastCountdownBeep = 4;
  world.goBannerTimer = 0;
  world.particles = [];
  world.confetti = [];
  world.callout = null;
  world.cameraShake = 0;
  world.fovBoost = 0;

  world.karts = createKarts(world.track);
  world.player = world.karts.find((k) => k.isPlayer) || world.karts[0];
  world.items = createItemState(world.track);
  updateStandings(world);
  syncCamera(world, 1.0);
}

export function syncCamera(world, blend = 0.25) {
  const player = world.player;
  const len = world.track.totalLength;
  const targetZ = wrapZ(player.z - PLAYER_Z_OFFSET, len);
  const camSeg = segmentAtZ(world.track, targetZ);

  world.cameraZ = targetZ;
  world.cameraX += (player.x * 0.82 - world.cameraX) * blend;
  world.cameraY += (camSeg.p1.world.y - world.cameraY) * Math.min(1, blend * 1.4);

  const isBoosting = player.boostTimer > 0 || player.starTimer > 0;
  const targetFov = isBoosting ? 1.0 : 0.0;
  world.fovBoost += (targetFov - world.fovBoost) * Math.min(1, blend * 0.7);
}

function updateEnvironmentParticles(world, dt) {
  const player = world.player;
  const speedShift = (player ? player.speed / PHYSICS.maxSpeed : 0.2) * 140;

  for (const flake of world.snowflakes) {
    flake.x += (flake.vx - (player ? player.steerVisual * 65 : 0)) * dt;
    flake.y += (flake.vy + speedShift * 0.45) * dt;
    if (flake.y > CANVAS_HEIGHT + 8) {
      flake.y = -8;
      flake.x = world.rng() * CANVAS_WIDTH;
    }
    if (flake.x < -10) flake.x = CANVAS_WIDTH + 10;
    if (flake.x > CANVAS_WIDTH + 10) flake.x = -10;
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy -= 420 * dt;
  }

  for (const c of world.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.angle += c.spin * dt;
    if (c.y > CANVAS_HEIGHT + 24) {
      c.y = -18;
      c.x = world.rng() * CANVAS_WIDTH;
    }
  }
}

export function stepWorld(world, input, audio, dt) {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  world.time += safeDt;

  if (world.callout) {
    world.callout.timer -= safeDt;
    if (world.callout.timer <= 0) world.callout = null;
  }

  if (world.goBannerTimer > 0) {
    world.goBannerTimer = Math.max(0, world.goBannerTimer - safeDt);
  }

  if (world.cameraShake > 0) {
    world.cameraShake = Math.max(0, world.cameraShake - safeDt * 34);
  }

  if (world.mode === 'paused') {
    if (audio) audio.updateEngine(0, false, false, false);
    return;
  }

  if (world.mode === 'title') {
    world.skyOffset += safeDt * 0.04;
    updateEnvironmentParticles(world, safeDt);
    for (const k of world.karts) {
      k.bouncePhase += safeDt * 5;
    }
    syncCamera(world, 0.2);
    if (audio) audio.updateEngine(0, false, false, false);
    return;
  }

  if (world.mode === 'countdown') {
    world.countdownTimer -= safeDt;
    const ceilSec = Math.ceil(world.countdownTimer);
    if (ceilSec < world.lastCountdownBeep && ceilSec >= 1 && ceilSec <= 3) {
      world.lastCountdownBeep = ceilSec;
      if (audio) audio.playCountdown(false);
    }

    for (const k of world.karts) {
      k.bouncePhase += safeDt * 12;
    }
    if (world.countdownTimer <= 0) {
      world.mode = 'racing';
      world.goBannerTimer = 1.05;
      if (audio) audio.playCountdown(true);
    }

    updateEnvironmentParticles(world, safeDt);
    syncCamera(world, 0.25);
    if (audio) audio.updateEngine(0.16, false, false, true);
    return;
  }

  if (world.mode === 'racing') {
    world.raceTime += safeDt;

    updatePlayerKart(world.player, input, world, audio, safeDt);
    for (const kart of world.karts) {
      if (!kart.isPlayer) {
        updateAiKart(kart, world, audio, safeDt, world.player);
      }
    }

    resolveKartCollisions(world, audio);
    updateItems(world, safeDt, audio);
    updateStandings(world);

    const seg = segmentAtZ(world.track, world.player.z);
    world.skyOffset += seg.curve * (world.player.speed / PHYSICS.maxSpeed) * safeDt * 0.24;

    updateEnvironmentParticles(world, safeDt);
    syncCamera(world, Math.min(1, safeDt * 9));

    if (audio) {
      audio.updateEngine(
        Math.abs(world.player.speed) / PHYSICS.maxSpeed,
        world.player.boostTimer > 0 || world.player.starTimer > 0,
        world.player.driftDir !== 0,
        true
      );
    }
    return;
  }

  if (world.mode === 'finished') {
    // Victory cool-down lap on autopilot while confetti falls
    for (const kart of world.karts) {
      updateAiKart(kart, world, null, safeDt, world.player);
    }
    const seg = segmentAtZ(world.track, world.player.z);
    world.skyOffset += seg.curve * (world.player.speed / PHYSICS.maxSpeed) * safeDt * 0.18;
    updateEnvironmentParticles(world, safeDt);
    syncCamera(world, Math.min(1, safeDt * 7));
    if (audio) audio.updateEngine(0.25, false, false, false);
  }
}
