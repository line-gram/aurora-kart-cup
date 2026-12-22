// Kart physics, player drift/boost controls, AI racing logic, collisions, and standings.

import { PHYSICS, RACERS, TOTAL_LAPS, clamp } from './config.js';
import { activateItem, applyKartSpinHit } from './items.js';
import { isOnShortcut, segmentAtZ, trackProgressDelta, wrapZ } from './track.js';

const GRID_OFFSETS = [
  { dist: -260, x: -0.38 },
  { dist: -430, x: 0.38 },
  { dist: -690, x: -0.38 },
  { dist: -860, x: 0.38 },
  { dist: -1120, x: -0.38 },
  { dist: -1290, x: 0.38 },
  { dist: -1550, x: -0.38 },
  { dist: -1720, x: 0.34 },
];

export function createKarts(track) {
  // Place AI in slots 0..6 and the player in slot 7 so all 7 rivals line up ahead on the grid.
  const order = [1, 2, 3, 4, 5, 6, 7, 0];
  return order.map((racerIndex, gridSlot) => {
    const def = RACERS[racerIndex];
    const slot = GRID_OFFSETS[gridSlot];
    return {
      id: def.id,
      name: def.name,
      tag: def.tag,
      isPlayer: def.isPlayer,
      number: def.number,
      bodyColor: def.bodyColor,
      trimColor: def.trimColor,
      helmetColor: def.helmetColor,
      visorColor: def.visorColor,
      scarfColor: def.scarfColor,
      skill: def.skill,
      aggression: def.aggression,
      preferredLine: def.preferredLine,
      z: wrapZ(slot.dist, track.totalLength),
      x: slot.x,
      speed: 0,
      steerVisual: 0,
      driftDir: 0,
      driftCharge: 0,
      driftTier: 0,
      boostTimer: 0,
      boostPower: 1.0,
      shieldTimer: 0,
      starTimer: 0,
      spinTimer: 0,
      spinDuration: PHYSICS.spinDuration,
      invulnTimer: 0,
      heldItem: null,
      aiItemCooldown: 2.5,
      aiTargetX: slot.x,
      aiShortcutBias: def.skill > 0.95 ? 0.55 : 0.2,
      onOffroad: false,
      onKerb: false,
      onShortcut: false,
      wasOnShortcut: false,
      padCooldown: 0,
      totalDistance: slot.dist,
      completedLaps: 0,
      lap: 1,
      lapStartTime: 0,
      bestLap: Infinity,
      finished: false,
      finishTime: 0,
      rank: gridSlot + 1,
      bouncePhase: gridSlot * 0.8,
    };
  });
}

function tickTimers(kart, dt) {
  if (kart.boostTimer > 0) {
    kart.boostTimer = Math.max(0, kart.boostTimer - dt);
    if (kart.boostTimer === 0) kart.boostPower = 1.0;
  }
  if (kart.shieldTimer > 0) kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
  if (kart.starTimer > 0) kart.starTimer = Math.max(0, kart.starTimer - dt);
  if (kart.spinTimer > 0) kart.spinTimer = Math.max(0, kart.spinTimer - dt);
  if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
  if (kart.padCooldown > 0) kart.padCooldown = Math.max(0, kart.padCooldown - dt);
  kart.bouncePhase += dt * (4 + Math.abs(kart.speed) / 850);
}

function applyTrackSurfaceAndPads(kart, seg, world, audio, dt) {
  const inCut = isOnShortcut(seg, kart.x);
  const absX = Math.abs(kart.x);
  const isImmune = kart.boostTimer > 0 || kart.starTimer > 0;

  kart.onShortcut = inCut;
  kart.onKerb = !inCut && absX > 0.94 && absX <= 1.18;
  kart.onOffroad = !inCut && absX > 1.16;

  if (inCut && !kart.wasOnShortcut && kart.isPlayer && kart.speed > 2500) {
    world.pushCallout('ICE SHORTCUT!', '#5df2d6');
  }
  kart.wasOnShortcut = inCut;

  // Off-road deep snow slows karts unless boosting or invincible
  if (kart.onOffroad && !isImmune) {
    if (kart.speed > PHYSICS.offroadMaxSpeed) {
      kart.speed = Math.max(PHYSICS.offroadMaxSpeed, kart.speed - PHYSICS.offroadDecel * dt);
    }
    if (kart.speed > 1200 && world.rng() < 0.65) {
      world.spawnParticle(kart.x + (world.rng() - 0.5) * 0.25, kart.z - 80, '#e8f6ff', 'snow', 0.38);
    }
  }

  // Kerb vibration on player camera
  if (kart.onKerb && kart.isPlayer && kart.speed > 2400) {
    world.cameraShake = Math.max(world.cameraShake, 2.4);
  }

  // Boost pad activation
  if (seg.boostPad && kart.padCooldown <= 0) {
    const pad = seg.boostPad;
    if (Math.abs(kart.x - pad.x) < pad.width) {
      kart.padCooldown = 0.55;
      kart.boostTimer = Math.max(kart.boostTimer, PHYSICS.boostPadTime);
      kart.boostPower = Math.max(kart.boostPower, 1.36);
      kart.speed = Math.max(kart.speed, PHYSICS.boostMaxSpeed * 0.9);
      if (kart.isPlayer) {
        if (audio) audio.playBoost(2);
        world.pushCallout('BOOST PAD!', '#5df2d6');
        world.cameraShake = Math.max(world.cameraShake, 6);
      }
      world.spawnBurst(kart.x, kart.z, '#5df2d6', 12);
    }
  }
}

export function updatePlayerKart(kart, input, world, audio, dt) {
  tickTimers(kart, dt);
  const seg = segmentAtZ(world.track, kart.z);

  if (input.useItem && kart.heldItem && kart.spinTimer <= 0) {
    activateItem(world, kart, audio);
  }

  // Handle active spin-out (single clean 360 spin with gradual slowdown)
  if (kart.spinTimer > 0) {
    kart.speed = Math.max(0, kart.speed - 2800 * dt);
    kart.steerVisual *= 0.85;
    advanceKartPosition(kart, seg, world, audio, dt);
    return;
  }

  const boosting = kart.boostTimer > 0;
  const starActive = kart.starTimer > 0;
  let topSpeed = PHYSICS.maxSpeed;
  if (starActive) topSpeed = Math.max(topSpeed, PHYSICS.starMaxSpeed);
  if (boosting) topSpeed = Math.max(topSpeed, PHYSICS.maxSpeed * kart.boostPower);
  if (kart.onShortcut) topSpeed *= PHYSICS.shortcutSpeedBonus;

  // Longitudinal acceleration / braking / reverse
  if (boosting) {
    kart.speed = Math.min(topSpeed, kart.speed + PHYSICS.boostAccel * dt);
  } else if (input.accel) {
    const accelFactor = 1 - clamp(kart.speed / (topSpeed * 1.12), 0, 0.72);
    kart.speed = Math.min(topSpeed, kart.speed + PHYSICS.accel * (0.42 + accelFactor) * dt);
  } else if (input.brake) {
    if (kart.speed > 0) {
      kart.speed = Math.max(0, kart.speed - PHYSICS.brakeDecel * dt);
    } else {
      kart.speed = Math.max(PHYSICS.reverseMaxSpeed, kart.speed - PHYSICS.accel * 0.55 * dt);
    }
  } else {
    if (kart.speed > 0) {
      kart.speed = Math.max(0, kart.speed - PHYSICS.coastDecel * dt);
    } else if (kart.speed < 0) {
      kart.speed = Math.min(0, kart.speed + PHYSICS.coastDecel * 1.4 * dt);
    }
  }

  // Drift engagement, charge buildup, and mini-turbo release
  const speedRatio = clamp(Math.abs(kart.speed) / PHYSICS.maxSpeed, 0, 1.35);
  const canDrift = input.drift && kart.speed > 3200 && !kart.onOffroad;

  if (canDrift && kart.driftDir === 0 && input.steer !== 0) {
    kart.driftDir = Math.sign(input.steer);
    kart.driftCharge = 0;
    kart.driftTier = 0;
  }

  if (kart.driftDir !== 0) {
    if (!canDrift) {
      // Release drift -> award mini-turbo if charged
      if (kart.driftTier === 2) {
        kart.boostTimer = Math.max(kart.boostTimer, PHYSICS.miniTurbo2Time);
        kart.boostPower = Math.max(kart.boostPower, 1.35);
        kart.speed = Math.max(kart.speed, PHYSICS.boostMaxSpeed * 0.88);
        if (audio) audio.playBoost(2);
        world.pushCallout('SUPER MINI-TURBO!', '#ffd84d');
        world.spawnBurst(kart.x, kart.z, '#ffd84d', 16);
      } else if (kart.driftTier === 1) {
        kart.boostTimer = Math.max(kart.boostTimer, PHYSICS.miniTurbo1Time);
        kart.boostPower = Math.max(kart.boostPower, 1.24);
        kart.speed = Math.max(kart.speed, PHYSICS.maxSpeed * 1.15);
        if (audio) audio.playBoost(1);
        world.pushCallout('MINI-TURBO!', '#5df2d6');
        world.spawnBurst(kart.x, kart.z, '#5df2d6', 12);
      }
      kart.driftDir = 0;
      kart.driftCharge = 0;
      kart.driftTier = 0;
    } else {
      const prevTier = kart.driftTier;
      const chargeRate = 1.0 + (Math.sign(input.steer) === kart.driftDir ? 0.45 : -0.15);
      kart.driftCharge += dt * Math.max(0.4, chargeRate);
      if (kart.driftCharge >= PHYSICS.driftChargeTier2) {
        kart.driftTier = 2;
      } else if (kart.driftCharge >= PHYSICS.driftChargeTier1) {
        kart.driftTier = 1;
      }
      if (kart.driftTier > prevTier && audio) {
        audio.playDriftSpark(kart.driftTier);
      }
      // Emit glowing drift sparks
      const sparkColor = kart.driftTier >= 2 ? '#ffd84d' : kart.driftTier === 1 ? '#5df2d6' : '#a8e6ff';
      if (world.rng() < 0.78) {
        world.spawnParticle(kart.x - kart.driftDir * 0.16, kart.z - 60, sparkColor, 'spark', 0.34);
      }
    }
  }

  // Lateral steering + curve centrifugal drift
  let steerInput = input.steer;
  if (kart.driftDir !== 0) {
    // Drifting biases turning in the drift direction while letting the player widen or tighten the line.
    steerInput = kart.driftDir * 0.68 + input.steer * 0.62;
  }

  const steerMult = kart.driftDir !== 0 ? PHYSICS.driftSteerMult : 1.0;
  const reverseSign = kart.speed < -100 ? -1 : 1;
  const dxSteer = steerInput * PHYSICS.steerSpeed * steerMult * Math.min(1, speedRatio + 0.18) * reverseSign * dt;
  const dxCurve = seg.curve * PHYSICS.centrifugal * speedRatio * speedRatio * dt;

  kart.x = clamp(kart.x + dxSteer - dxCurve, -PHYSICS.maxLateralX, PHYSICS.maxLateralX);
  kart.steerVisual += (steerInput - kart.steerVisual) * Math.min(1, dt * 11);

  if (boosting && world.rng() < 0.75) {
    world.spawnParticle(kart.x + (world.rng() - 0.5) * 0.14, kart.z - 80, starActive ? '#ffd84d' : '#5df2d6', 'flame', 0.28);
  }

  applyTrackSurfaceAndPads(kart, seg, world, audio, dt);
  advanceKartPosition(kart, seg, world, audio, dt);
}

export function updateAiKart(kart, world, audio, dt, playerKart) {
  tickTimers(kart, dt);
  const track = world.track;
  const seg = segmentAtZ(track, kart.z);

  if (kart.spinTimer > 0) {
    kart.speed = Math.max(0, kart.speed - 2800 * dt);
    advanceKartPosition(kart, seg, world, audio, dt);
    return;
  }

  // Compute lookahead curvature to hug corners naturally
  const lookSeg = track.segments[(seg.index + 8) % track.count];
  let desiredX = kart.preferredLine - clamp(lookSeg.curve * 0.14, -0.58, 0.58);

  // Skilled AI occasionally takes the hairpin ice shortcut
  const cut = track.shortcutRange;
  const distToCut = (cut.start - seg.index + track.count) % track.count;
  const insideCutWindow = seg.isShortcut || distToCut < 16;
  if (insideCutWindow && kart.aiShortcutBias > 0.45) {
    desiredX = cut.side * 1.46;
  }

  // Avoid glacier slicks ahead most of the time
  for (const slick of world.items.slicks) {
    const ahead = trackProgressDelta(kart.z, slick.z, track.totalLength);
    if (ahead > 120 && ahead < 2300 && Math.abs(desiredX - slick.x) < 0.48) {
      if (kart.skill > 0.92 || kart.id % 2 === 0) {
        desiredX = slick.x > 0 ? Math.max(-0.82, slick.x - 0.65) : Math.min(0.82, slick.x + 0.65);
      }
    }
  }

  // Overtake slower karts immediately ahead
  for (const other of world.karts) {
    if (other.id === kart.id) continue;
    const ahead = trackProgressDelta(kart.z, other.z, track.totalLength);
    if (ahead > 140 && ahead < 1150 && Math.abs(kart.x - other.x) < 0.46) {
      const passDir = other.x > 0 ? -1 : 1;
      desiredX = clamp(other.x + passDir * 0.64, -0.9, 0.9);
      break;
    }
  }

  kart.aiTargetX += (desiredX - kart.aiTargetX) * Math.min(1, dt * 4.5);
  const diffX = kart.aiTargetX - kart.x;
  const maxTurn = 2.1 * dt;
  kart.x = clamp(kart.x + clamp(diffX * 3.4 * dt, -maxTurn, maxTurn), -PHYSICS.maxLateralX, PHYSICS.maxLateralX);
  kart.steerVisual += (clamp(diffX * 2.2, -1, 1) - kart.steerVisual) * Math.min(1, dt * 9);

  // Visual drift on sharp turns for AI flair
  if (Math.abs(seg.curve) > 2.2 && kart.speed > 5500) {
    kart.driftDir = Math.sign(seg.curve);
    kart.driftTier = 1;
    if (world.rng() < 0.3) {
      world.spawnParticle(kart.x - kart.driftDir * 0.14, kart.z - 55, '#7de2ff', 'spark', 0.25);
    }
  } else {
    kart.driftDir = 0;
    kart.driftTier = 0;
  }

  // Mild rubber-banding around the player to keep pack battles lively
  let rubberMult = 1.0;
  if (playerKart && !playerKart.finished && !kart.finished) {
    const gap = kart.totalDistance - playerKart.totalDistance;
    if (gap < -4200) {
      rubberMult = 1 + clamp((-gap - 4200) / 14000, 0, 0.065);
    } else if (gap > 5200) {
      rubberMult = 1 - clamp((gap - 5200) / 16000, 0, 0.055);
    }
  }

  const cornerSlowdown = 1 - Math.min(0.11, Math.abs(seg.curve) * 0.018);
  let targetSpeed = PHYSICS.maxSpeed * (0.87 + (kart.skill - 0.88) * 1.05) * rubberMult * cornerSlowdown;
  if (kart.starTimer > 0) targetSpeed = Math.max(targetSpeed, PHYSICS.starMaxSpeed * 0.96);
  if (kart.boostTimer > 0) targetSpeed = Math.max(targetSpeed, PHYSICS.maxSpeed * kart.boostPower * 0.97);
  if (kart.onShortcut) targetSpeed *= PHYSICS.shortcutSpeedBonus;
  if (kart.finished) targetSpeed = PHYSICS.maxSpeed * 0.58;

  if (kart.speed < targetSpeed) {
    kart.speed = Math.min(targetSpeed, kart.speed + PHYSICS.accel * 0.96 * dt);
  } else {
    kart.speed = Math.max(targetSpeed, kart.speed - PHYSICS.coastDecel * 1.4 * dt);
  }

  // AI item usage
  if (kart.heldItem && !kart.finished) {
    kart.aiItemCooldown -= dt;
    if (kart.aiItemCooldown <= 0) {
      const shouldUse =
        kart.heldItem === 'shield' ||
        kart.heldItem === 'star' ||
        (kart.heldItem === 'turbo' && Math.abs(seg.curve) < 2.2) ||
        (kart.heldItem === 'snowball' && kart.rank > 1) ||
        (kart.heldItem === 'slick' && kart.rank < 8);
      if (shouldUse) {
        activateItem(world, kart, audio);
      } else {
        kart.aiItemCooldown = 0.8;
      }
    }
  }

  applyTrackSurfaceAndPads(kart, seg, world, audio, dt);
  advanceKartPosition(kart, seg, world, audio, dt);
}

function advanceKartPosition(kart, seg, world, audio, dt) {
  const len = world.track.totalLength;
  // Cutting inside the hairpin shortcut covers a genuinely shorter radius -> +16% progress rate
  const shortcutGain = kart.onShortcut && kart.speed > 0 ? 1.16 : 1.0;
  const dz = kart.speed * shortcutGain * dt;

  const prevLapsCompleted = Math.floor(kart.totalDistance / len);
  kart.totalDistance += dz;
  kart.z = wrapZ(kart.totalDistance, len);
  const nextLapsCompleted = Math.floor(kart.totalDistance / len);

  if (nextLapsCompleted > prevLapsCompleted && nextLapsCompleted > kart.completedLaps) {
    kart.completedLaps = nextLapsCompleted;

    if (nextLapsCompleted >= 1) {
      const lapDuration = world.raceTime - kart.lapStartTime;
      if (lapDuration > 3 && lapDuration < kart.bestLap) {
        kart.bestLap = lapDuration;
      }
      kart.lapStartTime = world.raceTime;
    }

    if (nextLapsCompleted >= TOTAL_LAPS && !kart.finished) {
      kart.finished = true;
      kart.finishTime = world.raceTime;
      kart.lap = TOTAL_LAPS;
      if (kart.isPlayer) {
        world.onPlayerFinished(audio);
      }
    } else if (!kart.finished) {
      kart.lap = clamp(nextLapsCompleted + 1, 1, TOTAL_LAPS);
      if (kart.isPlayer && nextLapsCompleted >= 1) {
        const isFinal = kart.lap === TOTAL_LAPS;
        if (audio) audio.playLap(isFinal);
        world.pushCallout(isFinal ? 'FINAL LAP!' : `LAP ${kart.lap} / ${TOTAL_LAPS}`, isFinal ? '#ffd84d' : '#5df2d6');
      }
    }
  }
}

export function resolveKartCollisions(world, audio) {
  const len = world.track.totalLength;
  const karts = world.karts;

  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const dz = trackProgressDelta(a.z, b.z, len);
      const dx = b.x - a.x;

      if (Math.abs(dz) < 215 && Math.abs(dx) < 0.36) {
        // Star power knocks rivals into a spin
        if (a.starTimer > 0 && b.starTimer <= 0) {
          applyKartSpinHit(world, b, audio, 'KNOCKED BY STAR!');
        } else if (b.starTimer > 0 && a.starTimer <= 0) {
          applyKartSpinHit(world, a, audio, 'KNOCKED BY STAR!');
        }

        const pushDir = dx === 0 ? (a.id < b.id ? 1 : -1) : Math.sign(dx);
        const overlap = (0.36 - Math.abs(dx)) * 0.55;
        a.x = clamp(a.x - pushDir * overlap, -PHYSICS.maxLateralX, PHYSICS.maxLateralX);
        b.x = clamp(b.x + pushDir * overlap, -PHYSICS.maxLateralX, PHYSICS.maxLateralX);

        // Mild longitudinal bump exchange
        const avgSpeed = (a.speed + b.speed) * 0.5;
        a.speed = a.speed * 0.8 + avgSpeed * 0.2;
        b.speed = b.speed * 0.8 + avgSpeed * 0.2;

        if (a.isPlayer || b.isPlayer) {
          world.cameraShake = Math.max(world.cameraShake, 4.5);
          if (audio) audio.playBump();
          world.spawnBurst((a.x + b.x) * 0.5, a.z, '#e4f7ff', 6);
        }
      }
    }
  }
}

export function updateStandings(world) {
  const sorted = [...world.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalDistance - a.totalDistance;
  });

  sorted.forEach((kart, index) => {
    kart.rank = index + 1;
  });
  world.standings = sorted;
}
