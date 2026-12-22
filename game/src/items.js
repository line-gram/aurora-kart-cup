// Track item boxes, random item rolling, slick puddles, and homing snowballs.

import { ITEMS, PHYSICS } from './config.js';
import { trackProgressDelta, wrapZ } from './track.js';

const ITEM_BOX_RESPAWN = 5.5;
const SLICK_TTL = 22.0;
const SNOWBALL_TTL = 7.5;
const SNOWBALL_SPEED = 14400;

export function createItemState(track) {
  const boxes = [];
  let boxId = 1;
  for (const row of track.itemBoxRows) {
    const z = (row.segIndex + 0.5) * track.segmentLength;
    for (const laneX of row.lanes) {
      boxes.push({
        id: boxId++,
        z,
        x: laneX,
        active: true,
        respawnTimer: 0,
        spinPhase: boxId * 0.9,
      });
    }
  }

  return {
    boxes,
    slicks: [],
    snowballs: [],
    nextEntityId: 1,
  };
}

export function rollItemForRank(rank, rng) {
  // Classic kart weighting: leaders get defense/traps, trailers get stronger comebacks.
  let table;
  if (rank <= 2) {
    table = [
      ['shield', 0.3],
      ['slick', 0.32],
      ['snowball', 0.2],
      ['turbo', 0.16],
      ['star', 0.02],
    ];
  } else if (rank <= 5) {
    table = [
      ['turbo', 0.28],
      ['snowball', 0.26],
      ['shield', 0.18],
      ['slick', 0.16],
      ['star', 0.12],
    ];
  } else {
    table = [
      ['turbo', 0.34],
      ['star', 0.28],
      ['snowball', 0.22],
      ['shield', 0.11],
      ['slick', 0.05],
    ];
  }

  const r = rng();
  let acc = 0;
  for (const [id, weight] of table) {
    acc += weight;
    if (r <= acc) return id;
  }
  return 'turbo';
}

export function applyKartSpinHit(world, kart, audio, reasonText) {
  if (kart.starTimer > 0 || kart.invulnTimer > 0 || kart.spinTimer > 0) {
    return false;
  }

  if (kart.shieldTimer > 0) {
    kart.shieldTimer = 0;
    kart.invulnTimer = 0.7;
    if (kart.isPlayer) {
      if (audio) audio.playShieldBlock();
      world.pushCallout('SHIELD BLOCKED!', '#4de8ff');
    }
    world.spawnBurst(kart.x, kart.z, '#6ef2ff', 14);
    return false;
  }

  // Spin out exactly once (360 degrees over spinDuration).
  kart.spinTimer = PHYSICS.spinDuration;
  kart.spinDuration = PHYSICS.spinDuration;
  kart.invulnTimer = PHYSICS.spinDuration + PHYSICS.hitInvulnTime;
  kart.boostTimer = 0;
  kart.driftDir = 0;
  kart.driftCharge = 0;
  kart.speed = Math.min(kart.speed * 0.42, 2600);

  if (kart.isPlayer) {
    world.cameraShake = Math.max(world.cameraShake, 16);
    if (audio) audio.playHit();
    world.pushCallout(reasonText || 'SPUN OUT!', '#ff7685');
  }
  world.spawnBurst(kart.x, kart.z, '#d9f6ff', 18);
  return true;
}

function findHomingTarget(world, shooter) {
  const len = world.track.totalLength;
  let best = null;
  let bestDist = Infinity;
  for (const candidate of world.karts) {
    if (candidate.id === shooter.id || candidate.finished) continue;
    let ahead = trackProgressDelta(shooter.z, candidate.z, len);
    if (ahead < 0) ahead += len;
    if (ahead > 280 && ahead < len * 0.55 && ahead < bestDist) {
      bestDist = ahead;
      best = candidate;
    }
  }
  return best;
}

export function activateItem(world, kart, audio) {
  const itemId = kart.heldItem;
  if (!itemId || kart.spinTimer > 0) return false;

  kart.heldItem = null;
  const info = ITEMS[itemId];
  if (kart.isPlayer && audio) {
    audio.playItemUse(itemId);
  }

  if (itemId === 'turbo') {
    kart.boostTimer = Math.max(kart.boostTimer, PHYSICS.turboItemTime);
    kart.boostPower = Math.max(kart.boostPower, 1.38);
    kart.speed = Math.max(kart.speed, PHYSICS.boostMaxSpeed * 0.92);
    if (kart.isPlayer) {
      world.pushCallout('FROST TURBO!', info.color);
    }
    world.spawnBurst(kart.x, kart.z, '#ff9f43', 14);
  } else if (itemId === 'shield') {
    kart.shieldTimer = PHYSICS.shieldDuration;
    if (kart.isPlayer) {
      world.pushCallout('AURORA SHIELD!', info.color);
    }
  } else if (itemId === 'slick') {
    const dropZ = wrapZ(kart.z - 420, world.track.totalLength);
    world.items.slicks.push({
      id: world.items.nextEntityId++,
      ownerId: kart.id,
      z: dropZ,
      x: kart.x,
      radius: 0.34,
      ttl: SLICK_TTL,
      armDelay: 0.35,
    });
    if (kart.isPlayer) {
      world.pushCallout('SLICK DROPPED!', info.color);
    }
  } else if (itemId === 'snowball') {
    const target = findHomingTarget(world, kart);
    const launchZ = wrapZ(kart.z + 360, world.track.totalLength);
    world.items.snowballs.push({
      id: world.items.nextEntityId++,
      ownerId: kart.id,
      targetId: target ? target.id : -1,
      z: launchZ,
      x: kart.x,
      speed: Math.max(SNOWBALL_SPEED, kart.speed + 4800),
      ttl: SNOWBALL_TTL,
      spin: 0,
    });
    if (kart.isPlayer) {
      world.pushCallout(target ? `LOCKED ON ${target.name.toUpperCase()}!` : 'SNOWBALL LAUNCHED!', info.color);
    }
  } else if (itemId === 'star') {
    kart.starTimer = PHYSICS.starDuration;
    kart.boostTimer = Math.max(kart.boostTimer, 1.2);
    kart.boostPower = Math.max(kart.boostPower, 1.32);
    if (kart.isPlayer) {
      world.pushCallout('AURORA STAR!', info.color);
    }
    world.spawnBurst(kart.x, kart.z, '#ffd84d', 20);
  }

  return true;
}

export function updateItems(world, dt, audio) {
  const len = world.track.totalLength;
  const { boxes, slicks, snowballs } = world.items;

  // 1. Rotate & respawn item boxes, check kart pickups
  for (const box of boxes) {
    box.spinPhase += dt * 2.4;
    if (!box.active) {
      box.respawnTimer -= dt;
      if (box.respawnTimer <= 0) {
        box.active = true;
      }
      continue;
    }

    for (const kart of world.karts) {
      if (kart.finished) continue;
      const dz = Math.abs(trackProgressDelta(kart.z, box.z, len));
      const dx = Math.abs(kart.x - box.x);
      if (dz < 210 && dx < 0.32) {
        box.active = false;
        box.respawnTimer = ITEM_BOX_RESPAWN;
        if (!kart.heldItem) {
          kart.heldItem = rollItemForRank(kart.rank, world.rng);
          kart.aiItemCooldown = 1.6 + world.rng() * 2.4;
          if (kart.isPlayer) {
            if (audio) audio.playPickup();
            const info = ITEMS[kart.heldItem];
            world.pushCallout(`GOT ${info.name.toUpperCase()}!`, info.color);
          }
        }
        world.spawnBurst(box.x, box.z, '#7ef9ff', 12);
        break;
      }
    }
  }

  // 2. Update glacier slick puddles
  for (let i = slicks.length - 1; i >= 0; i--) {
    const slick = slicks[i];
    slick.ttl -= dt;
    if (slick.armDelay > 0) slick.armDelay -= dt;
    if (slick.ttl <= 0) {
      slicks.splice(i, 1);
      continue;
    }

    let consumed = false;
    for (const kart of world.karts) {
      if (kart.finished) continue;
      if (slick.armDelay > 0 && kart.id === slick.ownerId) continue;
      const dz = Math.abs(trackProgressDelta(kart.z, slick.z, len));
      const dx = Math.abs(kart.x - slick.x);
      if (dz < 190 && dx < slick.radius) {
        if (kart.starTimer > 0) {
          consumed = true;
          world.spawnBurst(slick.x, slick.z, '#b8d4ff', 10);
          break;
        }
        applyKartSpinHit(world, kart, audio, 'SLIPPED ON ICE SLICK!');
        consumed = true;
        break;
      }
    }
    if (consumed) {
      slicks.splice(i, 1);
    }
  }

  // 3. Update homing snowballs
  for (let i = snowballs.length - 1; i >= 0; i--) {
    const ball = snowballs[i];
    ball.ttl -= dt;
    ball.spin += dt * 11;
    if (ball.ttl <= 0) {
      snowballs.splice(i, 1);
      continue;
    }

    ball.z = wrapZ(ball.z + ball.speed * dt, len);

    // Track current locked target or re-acquire closest ahead rival
    let target = world.karts.find((k) => k.id === ball.targetId && !k.finished);
    if (!target || target.id === ball.ownerId) {
      const dummy = { id: ball.ownerId, z: ball.z };
      target = findHomingTarget(world, dummy);
      ball.targetId = target ? target.id : -1;
    }

    if (target) {
      const lateralDiff = target.x - ball.x;
      const maxPull = 3.2 * dt;
      ball.x += Math.max(-maxPull, Math.min(maxPull, lateralDiff * 5.2 * dt));
    }

    // Check impact against any rival kart
    let impacted = false;
    for (const kart of world.karts) {
      if (kart.id === ball.ownerId || kart.finished) continue;
      const dz = Math.abs(trackProgressDelta(kart.z, ball.z, len));
      const dx = Math.abs(kart.x - ball.x);
      if (dz < 230 && dx < 0.34) {
        applyKartSpinHit(world, kart, audio, 'HIT BY SNOWBALL!');
        impacted = true;
        break;
      }
    }

    if (impacted) {
      snowballs.splice(i, 1);
    }
  }
}
