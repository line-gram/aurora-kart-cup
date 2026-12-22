// Canvas 2D pseudo-3D renderer: aurora sky, fjord mountains, road, props, karts, items, and HUD.

import {
  CAMERA_DEPTH,
  CAMERA_HEIGHT,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DRAW_DISTANCE,
  ITEMS,
  PHYSICS,
  ROAD_WIDTH,
  TOTAL_LAPS,
  clamp,
  formatTime,
  ordinal,
} from './config.js';
import { segmentAtZ, trackProgressDelta } from './track.js';

function projectPoint(point, camX, camY, camZ, depth, width, height, roadWidth) {
  const relX = point.world.x - camX;
  const relY = point.world.y - camY;
  const relZ = Math.max(1, point.world.z - camZ);
  const scale = depth / relZ;

  point.camera.x = relX;
  point.camera.y = relY;
  point.camera.z = relZ;

  point.screen.scale = scale;
  point.screen.x = width * 0.5 + scale * relX * width * 0.5;
  point.screen.y = height * 0.5 - scale * relY * height * 0.5;
  point.screen.w = scale * roadWidth * width * 0.5;
}

function drawQuad(ctx, x1, y1, w1, x2, y2, w2, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1 - w1, y1);
  ctx.lineTo(x2 - w2, y2);
  ctx.lineTo(x2 + w2, y2);
  ctx.lineTo(x1 + w1, y1);
  ctx.closePath();
  ctx.fill();
}

function drawTrapezoid(ctx, x1Left, x1Right, y1, x2Left, x2Right, y2, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1Left, y1);
  ctx.lineTo(x2Left, y2);
  ctx.lineTo(x2Right, y2);
  ctx.lineTo(x1Right, y1);
  ctx.closePath();
  ctx.fill();
}

function drawSkyAndAurora(ctx, world, horizonY) {
  const t = world.time;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
  skyGrad.addColorStop(0, '#020614');
  skyGrad.addColorStop(0.38, '#06152f');
  skyGrad.addColorStop(0.75, '#0d294f');
  skyGrad.addColorStop(1, '#1a4269');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, horizonY + 42);

  // Twinkling arctic starfield
  const starShift = ((world.skyOffset * 140) % CANVAS_WIDTH + CANVAS_WIDTH) % CANVAS_WIDTH;
  for (const s of world.stars) {
    const sx = ((s.x * CANVAS_WIDTH - starShift) % CANVAS_WIDTH + CANVAS_WIDTH) % CANVAS_WIDTH;
    const sy = s.y * CANVAS_HEIGHT;
    if (sy > horizonY - 24) continue;
    const pulse = 0.45 + 0.55 * Math.sin(t * 2.2 + s.phase);
    ctx.fillStyle = `rgba(225, 245, 255, ${(0.35 + 0.55 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arctic Moon with halo
  const moonX = ((220 - world.skyOffset * 40) % (CANVAS_WIDTH + 240) + CANVAS_WIDTH + 240) % (CANVAS_WIDTH + 240) - 120;
  const moonY = 98;
  const halo = ctx.createRadialGradient(moonX, moonY, 16, moonX, moonY, 118);
  halo.addColorStop(0, 'rgba(210, 245, 255, 0.46)');
  halo.addColorStop(0.35, 'rgba(120, 215, 255, 0.16)');
  halo.addColorStop(1, 'rgba(20, 60, 110, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#edf8ff';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8e4f5';
  ctx.beginPath();
  ctx.arc(moonX - 7, moonY - 5, 6, 0, Math.PI * 2);
  ctx.arc(moonX + 8, moonY + 6, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Flowing multi-ribbon Aurora Borealis curtains
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const ribbons = [
    { baseY: 132, amp: 28, freq: 0.0046, speed: 0.55, top: 'rgba(68, 255, 168, 0)', mid: 'rgba(68, 255, 178, 0.44)', bot: 'rgba(32, 200, 255, 0)', h: 120 },
    { baseY: 162, amp: 24, freq: 0.0058, speed: -0.42, top: 'rgba(110, 230, 255, 0)', mid: 'rgba(92, 224, 255, 0.34)', bot: 'rgba(130, 96, 255, 0)', h: 110 },
    { baseY: 108, amp: 32, freq: 0.0038, speed: 0.36, top: 'rgba(170, 108, 255, 0)', mid: 'rgba(164, 112, 255, 0.28)', bot: 'rgba(66, 245, 180, 0)', h: 135 },
  ];

  for (let r = 0; r < ribbons.length; r++) {
    const rb = ribbons[r];
    const parallax = world.skyOffset * (95 + r * 35);
    const step = 22;
    for (let x = 0; x <= CANVAS_WIDTH; x += step) {
      const wave =
        Math.sin((x + parallax) * rb.freq + t * rb.speed) * rb.amp +
        Math.cos((x + parallax) * rb.freq * 2.1 - t * 0.7 + r) * (rb.amp * 0.42);
      const yTop = rb.baseY + wave - rb.h * 0.55;
      const yBot = rb.baseY + wave + rb.h * 0.45;
      const shimmer = 0.65 + 0.35 * Math.sin(x * 0.017 + t * 1.4 + r * 2);

      const g = ctx.createLinearGradient(x, yTop, x, yBot);
      g.addColorStop(0, rb.top);
      g.addColorStop(0.55, rb.mid);
      g.addColorStop(1, rb.bot);
      ctx.globalAlpha = shimmer;
      ctx.fillStyle = g;
      ctx.fillRect(x, yTop, step + 2, yBot - yTop);
    }
  }
  ctx.restore();

  // Far snow-capped fjord mountain ridge
  drawMountainLayer(ctx, horizonY + 8, world.skyOffset * 180, 92, 130, '#0a1e3c', '#295782');
  // Near fjord cliffs & frozen water reflection band
  drawMountainLayer(ctx, horizonY + 14, world.skyOffset * 320, 56, 84, '#07142b', '#1b4066');

  // Subtle frozen fjord water glint near horizon
  const fjordGrad = ctx.createLinearGradient(0, horizonY - 6, 0, horizonY + 26);
  fjordGrad.addColorStop(0, 'rgba(92, 210, 245, 0.26)');
  fjordGrad.addColorStop(1, 'rgba(18, 44, 78, 0)');
  ctx.fillStyle = fjordGrad;
  ctx.fillRect(0, horizonY - 6, CANVAS_WIDTH, 32);
}

function drawMountainLayer(ctx, baseY, offset, ampA, ampB, fillColor, snowColor) {
  const span = 160;
  const shift = ((offset % span) + span) % span;
  ctx.fillStyle = fillColor;
  ctx.beginPath();
  ctx.moveTo(-span, baseY + 28);
  for (let x = -span; x <= CANVAS_WIDTH + span; x += 28) {
    const wx = x + offset;
    const h =
      Math.abs(Math.sin(wx * 0.0042)) * ampA +
      Math.abs(Math.cos(wx * 0.0091 + 1.3)) * ampB * 0.42;
    ctx.lineTo(x, baseY - h);
  }
  ctx.lineTo(CANVAS_WIDTH + span, baseY + 28);
  ctx.closePath();
  ctx.fill();

  // Crisp snow ridge highlight along peaks
  ctx.strokeStyle = snowColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = -span; x <= CANVAS_WIDTH + span; x += 28) {
    const wx = x + offset + shift * 0;
    const h =
      Math.abs(Math.sin(wx * 0.0042)) * ampA +
      Math.abs(Math.cos(wx * 0.0091 + 1.3)) * ampB * 0.42;
    if (x === -span) ctx.moveTo(x, baseY - h);
    else ctx.lineTo(x, baseY - h);
  }
  ctx.stroke();
}

function drawRoadsideProp(ctx, prop, screenX, screenY, roadW, time) {
  const s = roadW * 0.52 * (prop.scale || 1);
  if (s < 3.5) return;

  if (prop.type === 'gantry') {
    const halfSpan = roadW * 1.18;
    const pillarW = Math.max(4, roadW * 0.09);
    const pillarH = roadW * 0.72;
    const beamH = roadW * 0.2;

    // Steel/timber side towers
    ctx.fillStyle = '#182b47';
    ctx.fillRect(screenX - halfSpan - pillarW, screenY - pillarH, pillarW, pillarH);
    ctx.fillRect(screenX + halfSpan, screenY - pillarH, pillarW, pillarH);

    // Warm tower accent stripes
    ctx.fillStyle = '#5df2d6';
    ctx.fillRect(screenX - halfSpan - pillarW * 0.65, screenY - pillarH * 0.92, pillarW * 0.3, pillarH * 0.85);
    ctx.fillRect(screenX + halfSpan + pillarW * 0.35, screenY - pillarH * 0.92, pillarW * 0.3, pillarH * 0.85);

    // Overhead banner truss
    const topY = screenY - pillarH;
    const grad = ctx.createLinearGradient(screenX - halfSpan, topY, screenX + halfSpan, topY + beamH);
    grad.addColorStop(0, '#0a1f3d');
    grad.addColorStop(0.5, '#133a63');
    grad.addColorStop(1, '#0a1f3d');
    ctx.fillStyle = grad;
    ctx.fillRect(screenX - halfSpan - pillarW * 0.4, topY, (halfSpan + pillarW * 0.4) * 2, beamH);

    // Glowing aurora trim top & bottom of banner
    ctx.fillStyle = '#5df2d6';
    ctx.fillRect(screenX - halfSpan, topY, halfSpan * 2, Math.max(2, beamH * 0.1));
    ctx.fillStyle = '#ffd84d';
    ctx.fillRect(screenX - halfSpan, topY + beamH - Math.max(2, beamH * 0.1), halfSpan * 2, Math.max(2, beamH * 0.1));

    // Checkered corner flags & crisp title
    if (beamH > 14) {
      ctx.fillStyle = '#eef9ff';
      ctx.font = `900 ${Math.round(beamH * 0.56)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AURORA KART CUP', screenX, topY + beamH * 0.53);
    }

    // Hanging glowing lanterns under gantry
    for (const side of [-0.72, 0.72]) {
      const lx = screenX + halfSpan * side;
      const ly = topY + beamH + Math.max(4, beamH * 0.28);
      const glowR = Math.max(6, beamH * 0.55);
      const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, glowR);
      g.addColorStop(0, 'rgba(255, 224, 130, 0.95)');
      g.addColorStop(1, 'rgba(255, 175, 65, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (prop.type === 'pine') {
    const h = s * 1.45;
    const w = s * 0.68;
    // Shadow
    ctx.fillStyle = 'rgba(7, 20, 42, 0.34)';
    ctx.beginPath();
    ctx.ellipse(screenX, screenY, w * 0.58, Math.max(2, h * 0.08), 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#3b261c';
    ctx.fillRect(screenX - w * 0.1, screenY - h * 0.24, w * 0.2, h * 0.24);

    // Three snow-dusted bough tiers
    const tiers = [
      { y: 0.2, tw: 0.52, th: 0.34 },
      { y: 0.44, tw: 0.42, th: 0.32 },
      { y: 0.68, tw: 0.3, th: 0.32 },
    ];
    for (const tier of tiers) {
      const ty = screenY - h * tier.y;
      ctx.fillStyle = prop.variant === 1 ? '#113a35' : '#0f3233';
      ctx.beginPath();
      ctx.moveTo(screenX, ty - h * tier.th);
      ctx.lineTo(screenX - w * tier.tw, ty);
      ctx.lineTo(screenX + w * tier.tw, ty);
      ctx.closePath();
      ctx.fill();

      // Snow cap resting on top of each bough
      ctx.fillStyle = '#dff2ff';
      ctx.beginPath();
      ctx.moveTo(screenX, ty - h * tier.th);
      ctx.lineTo(screenX - w * tier.tw * 0.62, ty - h * tier.th * 0.34);
      ctx.lineTo(screenX, ty - h * tier.th * 0.46);
      ctx.lineTo(screenX + w * tier.tw * 0.62, ty - h * tier.th * 0.34);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (prop.type === 'lantern') {
    const h = s * 1.05;
    const postW = Math.max(2, s * 0.07);
    ctx.fillStyle = '#1b283b';
    ctx.fillRect(screenX - postW * 0.5, screenY - h, postW, h);
    // Curved hook bar
    const arm = (prop.x < 0 ? 1 : -1) * s * 0.22;
    ctx.fillRect(Math.min(screenX, screenX + arm), screenY - h, Math.abs(arm), Math.max(2, postW * 0.7));

    const lx = screenX + arm;
    const ly = screenY - h + s * 0.1;
    const pulse = 0.88 + 0.12 * Math.sin(time * 4 + (prop.glowPhase || 0));
    const glowR = s * 0.48 * pulse;

    const glow = ctx.createRadialGradient(lx, ly, Math.max(1, s * 0.04), lx, ly, glowR);
    glow.addColorStop(0, 'rgba(255, 240, 175, 0.95)');
    glow.addColorStop(0.35, 'rgba(255, 188, 72, 0.42)');
    glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(lx - s * 0.07, ly - s * 0.08, s * 0.14, s * 0.16);
    return;
  }

  if (prop.type === 'cabin') {
    const w = s * 1.55;
    const h = s * 1.05;
    // Timber walls
    ctx.fillStyle = '#572f24';
    ctx.fillRect(screenX - w * 0.5, screenY - h * 0.62, w, h * 0.62);
    // Horizontal log accents
    ctx.fillStyle = '#402018';
    ctx.fillRect(screenX - w * 0.5, screenY - h * 0.42, w, Math.max(1.5, h * 0.05));
    ctx.fillRect(screenX - w * 0.5, screenY - h * 0.22, w, Math.max(1.5, h * 0.05));

    // Pitched snow-blanketed roof
    ctx.fillStyle = '#253954';
    ctx.beginPath();
    ctx.moveTo(screenX - w * 0.6, screenY - h * 0.58);
    ctx.lineTo(screenX, screenY - h * 1.05);
    ctx.lineTo(screenX + w * 0.6, screenY - h * 0.58);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#e7f5ff';
    ctx.beginPath();
    ctx.moveTo(screenX - w * 0.58, screenY - h * 0.61);
    ctx.lineTo(screenX, screenY - h * 1.08);
    ctx.lineTo(screenX + w * 0.58, screenY - h * 0.61);
    ctx.lineTo(screenX + w * 0.46, screenY - h * 0.54);
    ctx.lineTo(screenX, screenY - h * 0.92);
    ctx.lineTo(screenX - w * 0.46, screenY - h * 0.54);
    ctx.closePath();
    ctx.fill();

    // Warm glowing amber cabin windows
    const winW = w * 0.22;
    const winH = h * 0.22;
    const wy = screenY - h * 0.44;
    for (const wx of [screenX - w * 0.3, screenX + w * 0.08]) {
      ctx.fillStyle = '#ffcb6b';
      ctx.fillRect(wx, wy, winW, winH);
      ctx.strokeStyle = '#3b1e14';
      ctx.lineWidth = Math.max(1, s * 0.02);
      ctx.strokeRect(wx, wy, winW, winH);
    }
    return;
  }

  if (prop.type === 'grandstand') {
    const w = s * 2.2;
    const h = s * 1.25;
    ctx.fillStyle = '#1b2c47';
    ctx.fillRect(screenX - w * 0.5, screenY - h * 0.72, w, h * 0.72);
    // Bleacher steps with colorful bundled spectators
    const crowdColors = ['#ff6b7a', '#5df2d6', '#ffd84d', '#9d7bff', '#ffffff', '#ff944d'];
    for (let row = 0; row < 3; row++) {
      const ry = screenY - h * (0.2 + row * 0.16);
      ctx.fillStyle = '#2c466e';
      ctx.fillRect(screenX - w * 0.46, ry, w * 0.92, h * 0.07);
      for (let c = 0; c < 7; c++) {
        ctx.fillStyle = crowdColors[(row * 5 + c) % crowdColors.length];
        const cx = screenX - w * 0.4 + c * (w * 0.13);
        ctx.beginPath();
        ctx.arc(cx, ry - h * 0.03, Math.max(1.5, s * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Snow-topped canopy roof
    ctx.fillStyle = '#dcefff';
    ctx.fillRect(screenX - w * 0.54, screenY - h * 0.88, w * 1.08, h * 0.14);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(screenX - w * 0.52, screenY - h * 0.74, w * 1.04, h * 0.06);
    return;
  }

  if (prop.type === 'shortcutGate') {
    const w = s * 1.15;
    const h = s * 1.1;
    const pw = Math.max(3, s * 0.12);
    ctx.fillStyle = '#472a1e';
    ctx.fillRect(screenX - w * 0.5, screenY - h, pw, h);
    ctx.fillRect(screenX + w * 0.5 - pw, screenY - h, pw, h);
    ctx.fillStyle = '#0e3654';
    ctx.fillRect(screenX - w * 0.55, screenY - h, w * 1.1, h * 0.24);
    ctx.strokeStyle = '#5df2d6';
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.strokeRect(screenX - w * 0.55, screenY - h, w * 1.1, h * 0.24);

    if (h * 0.24 > 10) {
      ctx.fillStyle = '#7ef9ff';
      ctx.font = `900 ${Math.round(h * 0.14)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(prop.label || 'ICE CUT', screenX, screenY - h * 0.88);
    }

    // Twin cyan shortcut beacons
    for (const side of [-0.5, 0.5]) {
      const gx = screenX + w * side;
      const gy = screenY - h * 0.72;
      const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, s * 0.36);
      g.addColorStop(0, 'rgba(93, 242, 214, 0.95)');
      g.addColorStop(1, 'rgba(93, 242, 214, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, gy, s * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (prop.type === 'chevron') {
    const w = s * 0.44;
    const h = s * 0.62;
    ctx.fillStyle = '#1b283a';
    ctx.fillRect(screenX - w * 0.1, screenY - h * 0.45, w * 0.2, h * 0.45);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(screenX - w * 0.5, screenY - h, w, h * 0.58);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    const dir = prop.dir || 1;
    const cy = screenY - h * 0.71;
    ctx.moveTo(screenX - dir * w * 0.22, cy - h * 0.18);
    ctx.lineTo(screenX + dir * w * 0.24, cy);
    ctx.lineTo(screenX - dir * w * 0.22, cy + h * 0.18);
    ctx.lineTo(screenX - dir * w * 0.04, cy);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (prop.type === 'snowman') {
    const r1 = s * 0.24;
    const r2 = s * 0.16;
    ctx.fillStyle = '#e8f5ff';
    ctx.beginPath();
    ctx.arc(screenX, screenY - r1, r1, 0, Math.PI * 2);
    ctx.arc(screenX, screenY - r1 * 2 - r2 * 0.65, r2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5c7c';
    ctx.fillRect(screenX - r2 * 0.9, screenY - r1 * 1.9, r2 * 1.8, Math.max(2, r2 * 0.34));
    ctx.fillStyle = '#ff8c2b';
    ctx.beginPath();
    ctx.moveTo(screenX, screenY - r1 * 2 - r2 * 0.65);
    ctx.lineTo(screenX + r2 * 0.9, screenY - r1 * 2 - r2 * 0.5);
    ctx.lineTo(screenX, screenY - r1 * 2 - r2 * 0.42);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Snow boulder
  const rw = s * 0.42;
  const rh = s * 0.28;
  ctx.fillStyle = '#4f6d8c';
  ctx.beginPath();
  ctx.ellipse(screenX, screenY - rh * 0.45, rw, rh, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9eefc';
  ctx.beginPath();
  ctx.ellipse(screenX - rw * 0.1, screenY - rh * 0.72, rw * 0.72, rh * 0.48, 0, Math.PI, Math.PI * 2);
  ctx.fill();
}

function drawItemBoxSprite(ctx, box, screenX, screenY, roadW, time) {
  const size = roadW * 0.16;
  if (size < 4) return;
  const bob = Math.sin(time * 4.2 + box.spinPhase) * size * 0.16;
  const cy = screenY - size * 0.85 + bob;
  const spinW = size * (0.42 + 0.16 * Math.abs(Math.cos(box.spinPhase)));

  // Soft shadow on ice road
  ctx.fillStyle = 'rgba(8, 22, 46, 0.38)';
  ctx.beginPath();
  ctx.ellipse(screenX, screenY - size * 0.04, size * 0.42, Math.max(2, size * 0.12), 0, 0, Math.PI * 2);
  ctx.fill();

  // Glowing aurora aura
  const aura = ctx.createRadialGradient(screenX, cy, size * 0.1, screenX, cy, size * 0.9);
  aura.addColorStop(0, 'rgba(120, 252, 235, 0.72)');
  aura.addColorStop(0.5, 'rgba(155, 118, 255, 0.32)');
  aura.addColorStop(1, 'rgba(80, 200, 255, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(screenX, cy, size * 0.9, 0, Math.PI * 2);
  ctx.fill();

  // Faceted aurora crystal box
  const grad = ctx.createLinearGradient(screenX - spinW, cy - size * 0.55, screenX + spinW, cy + size * 0.55);
  grad.addColorStop(0, '#72f7dc');
  grad.addColorStop(0.5, '#5cc8ff');
  grad.addColorStop(1, '#a67cff');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.5, size * 0.06);
  ctx.beginPath();
  ctx.moveTo(screenX, cy - size * 0.58);
  ctx.lineTo(screenX + spinW, cy);
  ctx.lineTo(screenX, cy + size * 0.58);
  ctx.lineTo(screenX - spinW, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (size > 14) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(size * 0.58)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', screenX, cy + size * 0.03);
  }
}

function drawSlickSprite(ctx, screenX, screenY, roadW) {
  const rx = roadW * 0.22;
  const ry = Math.max(2.5, roadW * 0.065);
  if (rx < 4) return;
  const grad = ctx.createRadialGradient(screenX - rx * 0.2, screenY - ry * 0.2, rx * 0.1, screenX, screenY, rx);
  grad.addColorStop(0, '#5a78ff');
  grad.addColorStop(0.55, '#192252');
  grad.addColorStop(1, 'rgba(10, 14, 38, 0.85)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(screenX, screenY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(130, 230, 255, 0.72)';
  ctx.lineWidth = Math.max(1, roadW * 0.012);
  ctx.beginPath();
  ctx.ellipse(screenX - rx * 0.12, screenY - ry * 0.15, rx * 0.55, ry * 0.42, 0, 0, Math.PI * 1.4);
  ctx.stroke();
}

function drawSnowballSprite(ctx, ball, screenX, screenY, roadW) {
  const r = roadW * 0.088;
  if (r < 3) return;
  const cy = screenY - r * 1.15;

  ctx.fillStyle = 'rgba(10, 28, 52, 0.35)';
  ctx.beginPath();
  ctx.ellipse(screenX, screenY, r * 0.85, Math.max(2, r * 0.25), 0, 0, Math.PI * 2);
  ctx.fill();

  const glow = ctx.createRadialGradient(screenX, cy, r * 0.2, screenX, cy, r * 1.65);
  glow.addColorStop(0, 'rgba(170, 245, 255, 0.85)');
  glow.addColorStop(1, 'rgba(90, 200, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(screenX, cy, r * 1.65, 0, Math.PI * 2);
  ctx.fill();

  const sphere = ctx.createRadialGradient(screenX - r * 0.3, cy - r * 0.3, r * 0.1, screenX, cy, r);
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.65, '#baefff');
  sphere.addColorStop(1, '#4ea8de');
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(screenX, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Frost streak ring rotating around snowball
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.beginPath();
  ctx.arc(screenX, cy, r * 0.72, ball.spin, ball.spin + 1.8);
  ctx.stroke();
}

function drawKartSprite(ctx, kart, screenX, screenY, roadW, isPlayer, time) {
  const size = isPlayer ? 136 : roadW * 0.27;
  if (size < 6) return;

  const bounce = Math.sin(kart.bouncePhase) * (kart.speed > 200 ? size * 0.018 : size * 0.008);
  const spinFrac = kart.spinTimer > 0 ? 1 - kart.spinTimer / kart.spinDuration : 0;
  const spinAngle = spinFrac * Math.PI * 2;
  const tilt = kart.spinTimer > 0 ? Math.sin(spinAngle) * 0.22 : kart.steerVisual * 0.11 + kart.driftDir * 0.08;
  const spinSquash = kart.spinTimer > 0 ? Math.cos(spinAngle) : 1;
  const flickerHidden = kart.invulnTimer > 0 && kart.spinTimer <= 0 && Math.floor(time * 16) % 2 === 0;

  ctx.save();
  ctx.translate(screenX, screenY + bounce);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(5, 14, 30, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, size * 0.02, size * 0.72, size * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();

  if (flickerHidden) {
    ctx.globalAlpha = 0.55;
  }

  // Star invincibility rainbow/aurora aura
  if (kart.starTimer > 0) {
    const hue = (time * 320) % 360;
    const aura = ctx.createRadialGradient(0, -size * 0.42, size * 0.15, 0, -size * 0.42, size * 1.05);
    aura.addColorStop(0, `hsla(${hue}, 100%, 72%, 0.65)`);
    aura.addColorStop(0.55, `hsla(${(hue + 90) % 360}, 100%, 64%, 0.32)`);
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -size * 0.42, size * 1.05, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(tilt);
  ctx.scale(Math.abs(spinSquash) < 0.22 ? (spinSquash < 0 ? -0.22 : 0.22) : spinSquash, 1);

  const starHue = (time * 360 + kart.id * 45) % 360;
  const bodyColor = kart.starTimer > 0 ? `hsl(${starHue}, 92%, 62%)` : kart.bodyColor;

  // Rear wide snow-grip tires
  const tireW = size * 0.26;
  const tireH = size * 0.34;
  for (const side of [-1, 1]) {
    const tx = side * size * 0.48 - tireW * 0.5;
    const ty = -tireH * 0.92;
    ctx.fillStyle = '#141a24';
    ctx.beginPath();
    ctx.roundRect(tx, ty, tireW, tireH, size * 0.06);
    ctx.fill();
    // Tire tread highlight
    ctx.fillStyle = '#2d3a4e';
    ctx.fillRect(tx + tireW * 0.18, ty + tireH * 0.18, tireW * 0.64, tireH * 0.14);
    ctx.fillRect(tx + tireW * 0.18, ty + tireH * 0.56, tireW * 0.64, tireH * 0.14);
  }

  // Twin chrome exhaust pipes + boost flames
  for (const side of [-1, 1]) {
    const ex = side * size * 0.18;
    ctx.fillStyle = '#8fa6bd';
    ctx.beginPath();
    ctx.arc(ex, -size * 0.18, size * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c2836';
    ctx.beginPath();
    ctx.arc(ex, -size * 0.18, size * 0.045, 0, Math.PI * 2);
    ctx.fill();

    if (kart.boostTimer > 0 || kart.starTimer > 0) {
      const flameLen = size * (0.28 + 0.14 * Math.sin(time * 42 + side));
      const fGrad = ctx.createRadialGradient(ex, -size * 0.16, 1, ex, -size * 0.16 + flameLen * 0.4, flameLen);
      fGrad.addColorStop(0, '#ffffff');
      fGrad.addColorStop(0.35, kart.starTimer > 0 ? '#ffd84d' : '#5df2d6');
      fGrad.addColorStop(1, 'rgba(255, 110, 50, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.ellipse(ex, -size * 0.14 + flameLen * 0.35, size * 0.11, flameLen * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Lower chassis & side pods
  ctx.fillStyle = kart.trimColor;
  ctx.beginPath();
  ctx.roundRect(-size * 0.5, -size * 0.34, size * 1.0, size * 0.24, size * 0.08);
  ctx.fill();

  // Main sculpted kart cowling
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(-size * 0.46, -size * 0.2);
  ctx.lineTo(-size * 0.36, -size * 0.52);
  ctx.lineTo(size * 0.36, -size * 0.52);
  ctx.lineTo(size * 0.46, -size * 0.2);
  ctx.closePath();
  ctx.fill();

  // Center glossy highlight & number plate
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(-size * 0.14, -size * 0.5, size * 0.28, size * 0.26);

  // Rear aerodynamic spoiler wing
  ctx.fillStyle = kart.trimColor;
  ctx.fillRect(-size * 0.44, -size * 0.56, size * 0.88, size * 0.09);
  ctx.fillStyle = bodyColor;
  ctx.fillRect(-size * 0.42, -size * 0.55, size * 0.84, size * 0.045);

  if (size > 38) {
    ctx.fillStyle = '#091829';
    ctx.font = `900 ${Math.round(size * 0.14)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(kart.number, 0, -size * 0.34);
  }

  // Driver torso & billowing arctic scarf
  ctx.fillStyle = kart.trimColor;
  ctx.beginPath();
  ctx.roundRect(-size * 0.22, -size * 0.72, size * 0.44, size * 0.24, size * 0.09);
  ctx.fill();

  const scarfWave = Math.sin(time * 14 + kart.id) * size * 0.05;
  ctx.fillStyle = kart.scarfColor;
  ctx.beginPath();
  ctx.moveTo(-size * 0.16, -size * 0.68);
  ctx.lineTo(size * 0.18, -size * 0.68);
  ctx.lineTo(size * 0.34 - kart.steerVisual * size * 0.14, -size * 0.58 + scarfWave);
  ctx.lineTo(size * 0.12, -size * 0.58);
  ctx.closePath();
  ctx.fill();

  // Driver helmet & visor
  const headX = kart.steerVisual * size * 0.05;
  const headY = -size * 0.82;
  ctx.fillStyle = kart.helmetColor;
  ctx.beginPath();
  ctx.arc(headX, headY, size * 0.19, 0, Math.PI * 2);
  ctx.fill();

  // Helmet racing stripe & visor band
  ctx.fillStyle = bodyColor;
  ctx.fillRect(headX - size * 0.045, headY - size * 0.19, size * 0.09, size * 0.16);
  ctx.fillStyle = kart.visorColor;
  ctx.beginPath();
  ctx.roundRect(headX - size * 0.15, headY - size * 0.05, size * 0.3, size * 0.1, size * 0.04);
  ctx.fill();

  // Drift sparks visibly glowing off rear tire while drifting
  if (kart.driftDir !== 0 && kart.speed > 3000) {
    const sparkColor = kart.driftTier >= 2 ? '#ffd84d' : kart.driftTier === 1 ? '#5df2d6' : '#a8e6ff';
    const sx = -kart.driftDir * size * 0.52;
    for (let i = 0; i < 4; i++) {
      const a = -0.3 - i * 0.36 + Math.sin(time * 32 + i) * 0.25;
      const dist = size * (0.14 + ((time * 18 + i * 0.31) % 0.28));
      ctx.fillStyle = sparkColor;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * dist * -kart.driftDir, -size * 0.06 + Math.sin(a) * dist, Math.max(2, size * 0.045), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Aurora Shield translucent bubble
  if (kart.shieldTimer > 0) {
    const bubbleGrad = ctx.createRadialGradient(-size * 0.15, -size * 0.65, size * 0.1, 0, -size * 0.48, size * 0.78);
    bubbleGrad.addColorStop(0, 'rgba(200, 252, 255, 0.15)');
    bubbleGrad.addColorStop(0.75, 'rgba(77, 232, 255, 0.28)');
    bubbleGrad.addColorStop(1, 'rgba(130, 248, 255, 0.72)');
    ctx.fillStyle = bubbleGrad;
    ctx.strokeStyle = 'rgba(165, 250, 255, 0.85)';
    ctx.lineWidth = Math.max(1.5, size * 0.025);
    ctx.beginPath();
    ctx.arc(0, -size * 0.48, size * 0.74, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Crisp rival name badge above nearby AI karts
  if (!isPlayer && size > 26 && size < 170) {
    const tagY = screenY - size * 1.24;
    ctx.save();
    ctx.font = `800 ${Math.max(10, Math.min(14, Math.round(size * 0.15)))}px "Trebuchet MS", sans-serif`;
    const label = `${kart.rank}. ${kart.name}`;
    const tw = ctx.measureText(label).width + 12;
    ctx.fillStyle = 'rgba(5, 14, 30, 0.76)';
    ctx.beginPath();
    ctx.roundRect(screenX - tw * 0.5, tagY - 10, tw, 18, 6);
    ctx.fill();
    ctx.fillStyle = kart.bodyColor;
    ctx.fillRect(screenX - tw * 0.5 + 3, tagY - 7, 3, 12);
    ctx.fillStyle = '#eef8ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, screenX + 2, tagY - 1);
    ctx.restore();
  }
}

function drawItemIcon(ctx, itemId, cx, cy, r) {
  if (itemId === 'turbo') {
    // Stylized frost-flame turbo mushroom
    ctx.fillStyle = '#ffe9cf';
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.34, cy - r * 0.05, r * 0.68, r * 0.68, r * 0.22);
    ctx.fill();
    ctx.fillStyle = '#ff5e3a';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.08, r * 0.74, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff1a8';
    ctx.beginPath();
    ctx.arc(cx - r * 0.3, cy - r * 0.34, r * 0.16, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.26, cy - r * 0.38, r * 0.14, 0, Math.PI * 2);
    ctx.arc(cx, cy - r * 0.56, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'shield') {
    ctx.strokeStyle = '#6ef2ff';
    ctx.fillStyle = 'rgba(77, 232, 255, 0.32)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.48, -2.4, -1.0);
    ctx.stroke();
  } else if (itemId === 'slick') {
    ctx.fillStyle = '#3846a8';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.12, r * 0.78, r * 0.44, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9be8ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.12, cy + r * 0.04, r * 0.42, r * 0.2, -0.1, 0, Math.PI * 1.4);
    ctx.stroke();
  } else if (itemId === 'snowball') {
    const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r * 0.72);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#a8efff');
    g.addColorStop(1, '#3b9be0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
    ctx.fill();
    // Target lock reticles
    ctx.strokeStyle = '#ffd84d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
    ctx.stroke();
  } else if (itemId === 'star') {
    ctx.fillStyle = '#ffd84d';
    ctx.strokeStyle = '#7df9d6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r * 0.8 : r * 0.36;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawMinimap(ctx, world) {
  const boxX = 24;
  const boxY = CANVAS_HEIGHT - 196;
  const boxW = 172;
  const boxH = 172;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 16, 36, 0.78)';
  ctx.strokeStyle = 'rgba(110, 238, 224, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 14);
  ctx.fill();
  ctx.stroke();

  const pad = 20;
  const innerW = boxW - pad * 2;
  const innerH = boxH - pad * 2;
  const pts = world.track.minimapPoints;

  // Track loop outline
  ctx.strokeStyle = 'rgba(112, 200, 245, 0.38)';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((pt, idx) => {
    const mx = boxX + pad + pt.x * innerW;
    const my = boxY + pad + pt.y * innerH;
    if (idx === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  });
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = '#72d8ff';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Highlight hairpin shortcut segment on minimap
  const cut = world.track.shortcutRange;
  ctx.strokeStyle = '#ffd84d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = cut.start; i <= cut.end; i += 2) {
    const pt = pts[i % pts.length];
    const mx = boxX + pad + pt.x * innerW;
    const my = boxY + pad + pt.y * innerH;
    if (i === cut.start) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  }
  ctx.stroke();

  // Start/finish marker dot
  const startPt = pts[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(boxX + pad + startPt.x * innerW - 5, boxY + pad + startPt.y * innerH - 2, 10, 4);

  // Rival dots first, player dot on top
  for (const kart of world.karts) {
    if (kart.isPlayer) continue;
    const seg = segmentAtZ(world.track, kart.z);
    const pt = pts[seg.index];
    const mx = boxX + pad + pt.x * innerW;
    const my = boxY + pad + pt.y * innerH;
    ctx.fillStyle = kart.bodyColor;
    ctx.beginPath();
    ctx.arc(mx, my, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const pSeg = segmentAtZ(world.track, world.player.z);
  const pPt = pts[pSeg.index];
  const pmx = boxX + pad + pPt.x * innerW;
  const pmy = boxY + pad + pPt.y * innerH;
  ctx.fillStyle = 'rgba(93, 242, 214, 0.38)';
  ctx.beginPath();
  ctx.arc(pmx, pmy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#22e3cf';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(pmx, pmy, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawSpeedometer(ctx, world) {
  const player = world.player;
  const cx = CANVAS_WIDTH - 118;
  const cy = CANVAS_HEIGHT - 88;
  const r = 74;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 16, 36, 0.8)';
  ctx.strokeStyle = 'rgba(110, 238, 224, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(CANVAS_WIDTH - 216, CANVAS_HEIGHT - 178, 192, 154, 14);
  ctx.fill();
  ctx.stroke();

  const speedKmh = Math.round(Math.abs(player.speed) * 0.0215);
  const ratio = clamp(Math.abs(player.speed) / PHYSICS.boostMaxSpeed, 0, 1);
  const startA = Math.PI * 0.82;
  const endA = Math.PI * 2.18;

  // Gauge track
  ctx.strokeStyle = 'rgba(155, 195, 225, 0.2)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 12, startA, endA);
  ctx.stroke();

  // Active speed arc
  const arcColor = player.starTimer > 0 ? '#ffd84d' : player.boostTimer > 0 ? '#ff7a45' : '#5df2d6';
  ctx.strokeStyle = arcColor;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 12, startA, startA + (endA - startA) * ratio);
  ctx.stroke();

  // Speed readout
  ctx.fillStyle = '#eef8ff';
  ctx.font = '900 34px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(speedKmh), cx, cy - 4);
  ctx.fillStyle = '#9ec0d8';
  ctx.font = '800 11px "Trebuchet MS", sans-serif';
  ctx.fillText('KM/H', cx, cy + 20);

  // Drift / Boost status bar below dial
  const barX = CANVAS_WIDTH - 196;
  const barY = CANVAS_HEIGHT - 44;
  const barW = 152;
  const barH = 10;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 5);
  ctx.fill();

  let fillFrac = 0;
  let barColor = '#5df2d6';
  let barLabel = 'DRIFT / BOOST';
  if (player.boostTimer > 0) {
    fillFrac = clamp(player.boostTimer / PHYSICS.turboItemTime, 0.15, 1);
    barColor = '#ff7a45';
    barLabel = 'BOOST ACTIVE';
  } else if (player.driftDir !== 0) {
    fillFrac = clamp(player.driftCharge / PHYSICS.driftChargeTier2, 0.08, 1);
    barColor = player.driftTier >= 2 ? '#ffd84d' : '#5df2d6';
    barLabel = player.driftTier >= 2 ? 'SUPER CHARGE!' : player.driftTier === 1 ? 'MINI-TURBO READY' : 'DRIFTING...';
  }

  if (fillFrac > 0) {
    ctx.fillStyle = barColor;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * fillFrac, barH, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#c8e4f5';
  ctx.font = '800 10px "Trebuchet MS", sans-serif';
  ctx.fillText(barLabel, cx, barY - 8);

  ctx.restore();
}

function drawHud(ctx, world, isMuted) {
  const player = world.player;

  // 1. Top-Left: Position, Lap, Timer
  ctx.save();
  ctx.fillStyle = 'rgba(6, 16, 36, 0.8)';
  ctx.strokeStyle = 'rgba(110, 238, 224, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(24, 20, 274, 96, 14);
  ctx.fill();
  ctx.stroke();

  // Position numeral
  const rankColor = player.rank === 1 ? '#ffd84d' : player.rank <= 3 ? '#5df2d6' : '#eef8ff';
  ctx.fillStyle = rankColor;
  ctx.font = '900 44px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(ordinal(player.rank), 40, 62);
  ctx.fillStyle = '#8eb3cf';
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  ctx.fillText('/ 8', 112, 74);

  // Divider
  ctx.fillStyle = 'rgba(155, 205, 235, 0.22)';
  ctx.fillRect(142, 34, 1.5, 68);

  // Lap & Race clock
  ctx.fillStyle = '#5df2d6';
  ctx.font = '900 18px "Trebuchet MS", sans-serif';
  ctx.fillText(`LAP ${player.lap} / ${TOTAL_LAPS}`, 158, 48);
  ctx.fillStyle = '#eef8ff';
  ctx.font = '800 20px "Trebuchet MS", sans-serif';
  ctx.fillText(formatTime(world.raceTime), 158, 76);
  if (Number.isFinite(player.bestLap)) {
    ctx.fillStyle = '#9ec0d8';
    ctx.font = '700 11px "Trebuchet MS", sans-serif';
    ctx.fillText(`BEST ${formatTime(player.bestLap)}`, 158, 99);
  }
  ctx.restore();

  // 2. Top-Center: Held Item Slot
  ctx.save();
  const slotW = 136;
  const slotH = 98;
  const slotX = CANVAS_WIDTH * 0.5 - slotW * 0.5;
  const slotY = 18;
  const held = player.heldItem ? ITEMS[player.heldItem] : null;

  ctx.fillStyle = 'rgba(6, 16, 36, 0.84)';
  ctx.strokeStyle = held ? held.color : 'rgba(110, 238, 224, 0.34)';
  ctx.lineWidth = held ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.roundRect(slotX, slotY, slotW, slotH, 16);
  ctx.fill();
  ctx.stroke();

  if (held) {
    const pulse = 1 + Math.sin(world.time * 6) * 0.06;
    ctx.save();
    ctx.translate(CANVAS_WIDTH * 0.5, slotY + 42);
    ctx.scale(pulse, pulse);
    drawItemIcon(ctx, held.id, 0, 0, 26);
    ctx.restore();
    ctx.fillStyle = held.accent;
    ctx.font = '900 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(held.shortName, CANVAS_WIDTH * 0.5, slotY + 79);
    ctx.fillStyle = '#9ec0d8';
    ctx.font = '700 10px "Trebuchet MS", sans-serif';
    ctx.fillText('[E] / CLICK', CANVAS_WIDTH * 0.5, slotY + 92);
  } else {
    ctx.fillStyle = 'rgba(158, 192, 216, 0.45)';
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NO ITEM', CANVAS_WIDTH * 0.5, slotY + 45);
    ctx.font = '700 10px "Trebuchet MS", sans-serif';
    ctx.fillText('HIT [?] BOXES', CANVAS_WIDTH * 0.5, slotY + 66);
  }
  ctx.restore();

  // 3. Top-Right: Live Standings Tower (8 racers)
  ctx.save();
  const tw = 204;
  const th = 224;
  const tx = CANVAS_WIDTH - tw - 24;
  const ty = 20;
  ctx.fillStyle = 'rgba(6, 16, 36, 0.78)';
  ctx.strokeStyle = 'rgba(110, 238, 224, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(tx, ty, tw, th, 14);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#8ad8f0';
  ctx.font = '900 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STANDINGS', tx + 14, ty + 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = isMuted ? '#ff7685' : '#69f59d';
  ctx.fillText(isMuted ? 'MUTE [M]' : 'SFX ON [M]', tx + tw - 12, ty + 18);

  world.standings.forEach((k, idx) => {
    const ry = ty + 30 + idx * 23;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(93, 242, 214, 0.24)';
      ctx.beginPath();
      ctx.roundRect(tx + 8, ry - 3, tw - 16, 20, 6);
      ctx.fill();
    }
    ctx.fillStyle = idx === 0 ? '#ffd84d' : '#9ec0d8';
    ctx.font = '900 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${idx + 1}`, tx + 15, ry + 11);

    ctx.fillStyle = k.bodyColor;
    ctx.beginPath();
    ctx.roundRect(tx + 34, ry + 2, 10, 10, 3);
    ctx.fill();

    ctx.fillStyle = k.isPlayer ? '#ffffff' : '#d8ebf8';
    ctx.font = `${k.isPlayer ? '900' : '700'} 12px "Trebuchet MS", sans-serif`;
    ctx.fillText(k.name, tx + 52, ry + 11);

    ctx.textAlign = 'right';
    ctx.fillStyle = k.isPlayer ? '#5df2d6' : '#8eb3cf';
    ctx.font = '800 11px "Trebuchet MS", sans-serif';
    ctx.fillText(`L${k.lap}`, tx + tw - 14, ry + 11);
  });
  ctx.restore();

  // 4. Bottom-Left Minimap & Bottom-Right Speedometer
  drawMinimap(ctx, world);
  drawSpeedometer(ctx, world);

  // 5. Countdown 3-2-1-GO! & Callout Banners
  if (world.mode === 'countdown') {
    const num = Math.max(1, Math.min(3, Math.ceil(world.countdownTimer)));
    const frac = world.countdownTimer - Math.floor(world.countdownTimer);
    const pop = 1 + (1 - frac) * 0.22;
    ctx.save();
    ctx.translate(CANVAS_WIDTH * 0.5, CANVAS_HEIGHT * 0.36);
    ctx.scale(pop, pop);
    ctx.font = '900 132px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(5, 16, 36, 0.85)';
    ctx.strokeText(String(num), 0, 0);
    ctx.fillStyle = num === 1 ? '#69f59d' : num === 2 ? '#ffd84d' : '#ff7285';
    ctx.fillText(String(num), 0, 0);

    ctx.font = '800 20px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#eef8ff';
    ctx.fillText('GET READY · AURORA KART CUP', 0, 84);
    ctx.restore();
  } else if (world.goBannerTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, world.goBannerTimer * 1.4);
    ctx.font = '900 116px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(5, 16, 36, 0.85)';
    ctx.strokeText('GO!', CANVAS_WIDTH * 0.5, CANVAS_HEIGHT * 0.34);
    ctx.fillStyle = '#69f59d';
    ctx.fillText('GO!', CANVAS_WIDTH * 0.5, CANVAS_HEIGHT * 0.34);
    ctx.restore();
  }

  if (world.callout && world.mode === 'racing') {
    const alpha = Math.min(1, world.callout.timer * 2.2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 24px "Trebuchet MS", sans-serif';
    const text = world.callout.text;
    const bw = ctx.measureText(text).width + 44;
    const bx = CANVAS_WIDTH * 0.5 - bw * 0.5;
    const by = 132;
    ctx.fillStyle = 'rgba(5, 16, 36, 0.84)';
    ctx.strokeStyle = world.callout.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 42, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = world.callout.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, CANVAS_WIDTH * 0.5, by + 22);
    ctx.restore();
  }
}

export function renderFrame(ctx, world, isMuted = false) {
  const track = world.track;
  const player = world.player;
  const shakeX = world.cameraShake > 0.2 ? Math.sin(world.time * 68) * world.cameraShake : 0;
  const shakeY = world.cameraShake > 0.2 ? Math.cos(world.time * 54) * world.cameraShake * 0.6 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  const horizonY = CANVAS_HEIGHT * 0.5;
  drawSkyAndAurora(ctx, world, horizonY);

  // Fill lower snow backdrop beneath horizon
  const snowBg = ctx.createLinearGradient(0, horizonY, 0, CANVAS_HEIGHT);
  snowBg.addColorStop(0, '#9bc1de');
  snowBg.addColorStop(1, '#d9eefc');
  ctx.fillStyle = snowBg;
  ctx.fillRect(-20, horizonY, CANVAS_WIDTH + 40, CANVAS_HEIGHT - horizonY + 20);

  const baseSeg = segmentAtZ(track, world.cameraZ);
  const basePercent = (world.cameraZ % track.segmentLength) / track.segmentLength;
  const camDepth = CAMERA_DEPTH * (1 - world.fovBoost * 0.1);
  const camY = world.cameraY + CAMERA_HEIGHT;

  let x = 0;
  let dx = -(baseSeg.curve * basePercent);
  let maxY = CANVAS_HEIGHT;

  // 1. Forward projection pass: draw road, kerbs, shortcut lane, and boost pads
  const visibleSegments = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const segIndex = (baseSeg.index + n) % track.count;
    const seg = track.segments[segIndex];
    const looped = segIndex < baseSeg.index;
    const camZ = world.cameraZ - (looped ? track.totalLength : 0);

    projectPoint(seg.p1, world.cameraX * ROAD_WIDTH - x, camY, camZ, camDepth, CANVAS_WIDTH, CANVAS_HEIGHT, ROAD_WIDTH);
    projectPoint(seg.p2, world.cameraX * ROAD_WIDTH - x - dx, camY, camZ, camDepth, CANVAS_WIDTH, CANVAS_HEIGHT, ROAD_WIDTH);

    x += dx;
    dx += seg.curve;
    seg.clipY = maxY;
    visibleSegments.push(seg);

    if (seg.p1.camera.z <= camDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      continue;
    }

    const p1 = seg.p1.screen;
    const p2 = seg.p2.screen;
    const alt = seg.rumbleGroup === 0;
    const fogAlpha = clamp((n / DRAW_DISTANCE) ** 2.2 * 0.52, 0, 0.52);

    // Arctic snow ground band
    ctx.fillStyle = alt ? '#c5def2' : '#b2cfe8';
    ctx.fillRect(-20, p2.y, CANVAS_WIDTH + 40, p1.y - p2.y + 1);

    // Packed-ice hairpin shortcut lane alongside the inside edge
    if (seg.isShortcut) {
      const side = seg.shortcutSide;
      const inner1 = side > 0 ? p1.x + p1.w * 1.04 : p1.x - p1.w * 2.02;
      const outer1 = side > 0 ? p1.x + p1.w * 2.02 : p1.x - p1.w * 1.04;
      const inner2 = side > 0 ? p2.x + p2.w * 1.04 : p2.x - p2.w * 2.02;
      const outer2 = side > 0 ? p2.x + p2.w * 2.02 : p2.x - p2.w * 1.04;
      drawTrapezoid(ctx, inner1, outer1, p1.y, inner2, outer2, p2.y, alt ? '#66c9eb' : '#52b8df');
      const mid1 = (inner1 + outer1) * 0.5;
      const mid2 = (inner2 + outer2) * 0.5;
      drawQuad(ctx, mid1, p1.y, p1.w * 0.05, mid2, p2.y, p2.w * 0.05, alt ? '#e4fbff' : '#9be8ff');
    }

    // Alternating red & white kerbs
    const kerbColor = alt ? '#e63946' : '#f4faff';
    drawQuad(ctx, p1.x, p1.y, p1.w * 1.16, p2.x, p2.y, p2.w * 1.16, kerbColor);

    // Main ice-blue tarmac surface
    const roadColor = alt ? '#1d3a5e' : '#244770';
    drawQuad(ctx, p1.x, p1.y, p1.w, p2.x, p2.y, p2.w, roadColor);

    // Subtle specular aurora sheen down center of icy road
    drawQuad(ctx, p1.x, p1.y, p1.w * 0.52, p2.x, p2.y, p2.w * 0.52, alt ? 'rgba(115, 224, 245, 0.09)' : 'rgba(130, 195, 255, 0.06)');

    // Dashed pale-ice lane markers
    if (alt && !seg.isStartLine) {
      drawQuad(ctx, p1.x - p1.w * 0.34, p1.y, p1.w * 0.025, p2.x - p2.w * 0.34, p2.y, p2.w * 0.025, 'rgba(175, 232, 255, 0.45)');
      drawQuad(ctx, p1.x + p1.w * 0.34, p1.y, p1.w * 0.025, p2.x + p2.w * 0.34, p2.y, p2.w * 0.025, 'rgba(175, 232, 255, 0.45)');
    }

    // Checkered start/finish line strip
    if (seg.isStartLine) {
      const cols = 10;
      for (let c = 0; c < cols; c++) {
        const u0 = -1 + (c * 2) / cols;
        const u1 = -1 + ((c + 1) * 2) / cols;
        const isWhite = (c + seg.index) % 2 === 0;
        drawTrapezoid(
          ctx,
          p1.x + p1.w * u0,
          p1.x + p1.w * u1,
          p1.y,
          p2.x + p2.w * u0,
          p2.x + p2.w * u1,
          p2.y,
          isWhite ? '#f4fbff' : '#0a1526'
        );
      }
    }

    // Glowing chevron boost pad
    if (seg.boostPad) {
      const pad = seg.boostPad;
      const pulse = Math.floor(world.time * 12 + seg.index) % 3;
      const padColor = pulse === 0 ? '#5df2d6' : pulse === 1 ? '#ffd84d' : '#ff6b9d';
      drawQuad(
        ctx,
        p1.x + p1.w * pad.x,
        p1.y,
        p1.w * pad.width * 0.56,
        p2.x + p2.w * pad.x,
        p2.y,
        p2.w * pad.width * 0.56,
        padColor
      );
      drawQuad(
        ctx,
        p1.x + p1.w * pad.x,
        p1.y,
        p1.w * pad.width * 0.22,
        p2.x + p2.w * pad.x,
        p2.y,
        p2.w * pad.width * 0.22,
        '#ffffff'
      );
    }

    // Distance atmospheric arctic haze
    if (fogAlpha > 0.02) {
      ctx.fillStyle = `rgba(18, 46, 82, ${fogAlpha.toFixed(3)})`;
      ctx.fillRect(-20, p2.y, CANVAS_WIDTH + 40, p1.y - p2.y + 1);
    }

    maxY = p2.y;
  }

  // Bucket dynamic entities into their current track segments for exact back-to-front depth order
  const dynamicBySeg = new Map();
  const pushDynamic = (segIdx, item) => {
    let list = dynamicBySeg.get(segIdx);
    if (!list) {
      list = [];
      dynamicBySeg.set(segIdx, list);
    }
    list.push(item);
  };

  for (const box of world.items.boxes) {
    if (!box.active) continue;
    pushDynamic(segmentAtZ(track, box.z).index, { kind: 'box', data: box });
  }
  for (const slick of world.items.slicks) {
    pushDynamic(segmentAtZ(track, slick.z).index, { kind: 'slick', data: slick });
  }
  for (const ball of world.items.snowballs) {
    pushDynamic(segmentAtZ(track, ball.z).index, { kind: 'snowball', data: ball });
  }
  const foregroundKarts = [];
  for (const kart of world.karts) {
    if (kart.isPlayer) continue;
    const ahead = trackProgressDelta(world.cameraZ, kart.z, track.totalLength);
    if (ahead > 220 && ahead < DRAW_DISTANCE * track.segmentLength) {
      const segIdx = segmentAtZ(track, kart.z).index;
      if (ahead < 1140) {
        foregroundKarts.push({ segIdx, kart });
      } else {
        pushDynamic(segIdx, { kind: 'kart', data: kart });
      }
    }
  }
  for (const p of world.particles) {
    const ahead = trackProgressDelta(world.cameraZ, p.z, track.totalLength);
    if (ahead > 200 && ahead < DRAW_DISTANCE * track.segmentLength * 0.6) {
      pushDynamic(segmentAtZ(track, p.z).index, { kind: 'particle', data: p });
    }
  }

  // 2. Back-to-front pass for roadside props, items, hazards, particles, and AI karts
  for (let n = visibleSegments.length - 1; n >= 0; n--) {
    const seg = visibleSegments[n];
    const p1 = seg.p1.screen;
    if (!p1.scale || p1.scale <= 0 || seg.p1.camera.z <= camDepth) continue;

    ctx.save();
    ctx.beginPath();
    ctx.rect(-30, 0, CANVAS_WIDTH + 60, seg.clipY);
    ctx.clip();

    for (const prop of seg.props) {
      const px = p1.x + p1.w * prop.x;
      drawRoadsideProp(ctx, prop, px, p1.y, p1.w, world.time);
    }

    const dyn = dynamicBySeg.get(seg.index);
    if (dyn) {
      for (const entry of dyn) {
        if (entry.kind === 'slick') {
          drawSlickSprite(ctx, p1.x + p1.w * entry.data.x, p1.y, p1.w);
        } else if (entry.kind === 'box') {
          drawItemBoxSprite(ctx, entry.data, p1.x + p1.w * entry.data.x, p1.y, p1.w, world.time);
        } else if (entry.kind === 'snowball') {
          drawSnowballSprite(ctx, entry.data, p1.x + p1.w * entry.data.x, p1.y, p1.w);
        } else if (entry.kind === 'kart') {
          drawKartSprite(ctx, entry.data, p1.x + p1.w * entry.data.x, p1.y, p1.w, false, world.time);
        } else if (entry.kind === 'particle') {
          const pt = entry.data;
          const alpha = clamp(pt.life / pt.maxLife, 0, 1);
          const pr = Math.max(2, p1.w * 0.022 * (pt.size / 10));
          ctx.fillStyle = pt.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p1.x + p1.w * pt.x, p1.y - p1.w * (pt.y / 600), pr, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
    ctx.restore();
  }

  // 3. Draw Player Kart in foreground, then any rival slightly closer to camera
  const playerScreenX = CANVAS_WIDTH * 0.5 + (player.x - world.cameraX) * 500;
  const playerScreenY = CANVAS_HEIGHT - 68;
  drawKartSprite(ctx, player, playerScreenX, playerScreenY, 500, true, world.time);

  for (const entry of foregroundKarts) {
    const seg = track.segments[entry.segIdx];
    const p1 = seg.p1.screen;
    if (p1.scale > 0 && seg.p1.camera.z > camDepth) {
      drawKartSprite(ctx, entry.kart, p1.x + p1.w * entry.kart.x, p1.y, p1.w, false, world.time);
    }
  }

  // 4. Boost / Star high-speed radial wind lines
  if (player.boostTimer > 0 || player.starTimer > 0) {
    const intensity = player.starTimer > 0 ? 0.72 : clamp(player.boostTimer * 0.85, 0.3, 0.75);
    ctx.save();
    ctx.strokeStyle = player.starTimer > 0 ? `rgba(255, 224, 102, ${intensity})` : `rgba(110, 248, 236, ${intensity})`;
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + Math.sin(world.time * 6 + i) * 0.04;
      const r0 = 330 + ((world.time * 900 + i * 73) % 140);
      const r1 = r0 + 185;
      ctx.beginPath();
      ctx.moveTo(CANVAS_WIDTH * 0.5 + Math.cos(ang) * r0, CANVAS_HEIGHT * 0.48 + Math.sin(ang) * r0 * 0.68);
      ctx.lineTo(CANVAS_WIDTH * 0.5 + Math.cos(ang) * r1, CANVAS_HEIGHT * 0.48 + Math.sin(ang) * r1 * 0.68);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Ambient arctic snowfall
  ctx.fillStyle = '#eef8ff';
  for (const flake of world.snowflakes) {
    ctx.globalAlpha = flake.alpha;
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 6. Celebratory confetti on finish
  if (world.confetti.length > 0) {
    for (const c of world.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();
    }
  }

  ctx.restore();

  // 7. Crisp HUD overlay (hidden behind title card)
  if (world.mode !== 'title') {
    drawHud(ctx, world, isMuted);
  }
}
