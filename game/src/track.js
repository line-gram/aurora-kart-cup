// Closed-loop fjord circuit generator with curvature, elevation, shortcut, boost pads, and props.

import {
  ROAD_WIDTH,
  RUMBLE_LENGTH,
  SEGMENT_LENGTH,
  TRACK_SEGMENTS,
  createRng,
} from './config.js';

// Hand-crafted closed 2D control polygon for the Aurora Fjord circuit:
// Start straight -> Aurora right sweep -> Lantern S-bends -> Fjord Bridge climb ->
// Sharp Hairpin (with inner ice shortcut) -> Pine Valley chicane -> Final sweeping bend.
const CONTROL_POINTS = [
  { x: 0, z: 0 },
  { x: 0, z: 420 },
  { x: 110, z: 810 },
  { x: 470, z: 970 },
  { x: 860, z: 830 },
  { x: 960, z: 480 },
  { x: 760, z: 180 },
  { x: 980, z: -140 },
  { x: 1180, z: -510 },
  { x: 930, z: -860 },
  { x: 490, z: -920 },
  { x: 250, z: -610 },
  { x: 420, z: -290 },
  { x: 140, z: -260 },
  { x: -130, z: -480 },
  { x: -240, z: -240 },
  { x: -75, z: -115 },
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function sampleClosedSpline(controlPoints, sampleCount) {
  const n = controlPoints.length;
  const denseCount = sampleCount * 6;
  const dense = [];

  for (let i = 0; i < denseCount; i++) {
    const u = (i / denseCount) * n;
    const seg = Math.floor(u) % n;
    const t = u - Math.floor(u);
    const p0 = controlPoints[(seg - 1 + n) % n];
    const p1 = controlPoints[seg];
    const p2 = controlPoints[(seg + 1) % n];
    const p3 = controlPoints[(seg + 2) % n];
    dense.push({
      x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
      z: catmullRom(p0.z, p1.z, p2.z, p3.z, t),
    });
  }

  // Arc-length reparameterization so every segment covers uniform distance on the minimap.
  const cumulative = [0];
  let totalLen = 0;
  for (let i = 1; i <= denseCount; i++) {
    const prev = dense[i - 1];
    const curr = dense[i % denseCount];
    totalLen += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    cumulative.push(totalLen);
  }

  const samples = [];
  let cursor = 0;
  for (let i = 0; i < sampleCount; i++) {
    const target = (i / sampleCount) * totalLen;
    while (cursor < denseCount - 1 && cumulative[cursor + 1] < target) {
      cursor++;
    }
    const segLen = Math.max(1e-6, cumulative[cursor + 1] - cumulative[cursor]);
    const alpha = (target - cumulative[cursor]) / segLen;
    const a = dense[cursor];
    const b = dense[(cursor + 1) % denseCount];
    samples.push({
      x: a.x + (b.x - a.x) * alpha,
      z: a.z + (b.z - a.z) * alpha,
    });
  }

  return samples;
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function computeElevation(frac) {
  const tau = Math.PI * 2;
  const raw =
    Math.sin(frac * tau * 2 - 0.5) * 920 +
    Math.sin(frac * tau * 4 + 0.8) * 420 +
    Math.cos(frac * tau * 6 - 0.3) * 190;
  // Flatten start/finish straight so the starting grid sits cleanly level.
  const distFromStart = Math.min(frac, 1 - frac);
  const flatBlend = Math.min(1, Math.max(0, (distFromStart - 0.03) / 0.06));
  return raw * flatBlend;
}

export function buildTrack() {
  const rng = createRng(90421);
  const count = TRACK_SEGMENTS;
  const totalLength = count * SEGMENT_LENGTH;
  const spline = sampleClosedSpline(CONTROL_POINTS, count);

  const headings = spline.map((pt, i) => {
    const next = spline[(i + 1) % count];
    return Math.atan2(next.x - pt.x, next.z - pt.z);
  });

  // Compute raw curvature from heading delta, then smooth slightly for flowing pseudo-3D curves.
  const rawCurves = headings.map((h, i) => {
    const prev = headings[(i - 1 + count) % count];
    const d = wrapAngle(h - prev);
    return Math.max(-5.8, Math.min(5.8, d * 128));
  });

  const curves = rawCurves.map((_, i) => {
    let sum = 0;
    for (let k = -2; k <= 2; k++) {
      sum += rawCurves[(i + k + count) % count];
    }
    return sum / 5;
  });

  // Keep start/finish grid straight crisp and dramatic.
  for (let i = 0; i < count; i++) {
    const distStart = Math.min(i, count - i);
    if (distStart < 18) {
      curves[i] *= distStart / 18;
    }
  }

  // Locate the sharpest sustained turn in the back half of the lap for the hairpin shortcut.
  let bestShortcutCenter = 435;
  let bestTurnScore = 0;
  for (let i = 340; i <= 540; i++) {
    let windowSum = 0;
    for (let k = -18; k <= 18; k++) {
      windowSum += curves[(i + k + count) % count];
    }
    if (Math.abs(windowSum) > Math.abs(bestTurnScore)) {
      bestTurnScore = windowSum;
      bestShortcutCenter = i;
    }
  }
  const shortcutStart = bestShortcutCenter - 26;
  const shortcutEnd = bestShortcutCenter + 26;
  const shortcutSide = bestTurnScore >= 0 ? 1 : -1; // +1 = inside right, -1 = inside left

  const boostPadSpecs = [
    { start: 62, len: 6, x: 0.0 },
    { start: 186, len: 6, x: -0.32 },
    { start: 298, len: 6, x: 0.3 },
    { start: bestShortcutCenter - 4, len: 6, x: shortcutSide * 1.48, onShortcut: true },
    { start: 530, len: 6, x: -0.25 },
    { start: 648, len: 7, x: 0.12 },
  ];

  const itemBoxRows = [
    { segIndex: 84, lanes: [-0.66, -0.22, 0.22, 0.66] },
    { segIndex: 215, lanes: [-0.62, -0.2, 0.2, 0.62] },
    { segIndex: 338, lanes: [-0.64, -0.22, 0.22, 0.64] },
    { segIndex: 492, lanes: [-0.66, -0.22, 0.22, 0.66] },
    { segIndex: 618, lanes: [-0.6, -0.2, 0.2, 0.6] },
  ];

  const segments = [];
  for (let i = 0; i < count; i++) {
    const y1 = computeElevation(i / count);
    const y2 = computeElevation(((i + 1) % count) / count);
    const rumbleGroup = Math.floor(i / RUMBLE_LENGTH) % 2;
    const isStartLine = i <= 4;
    const isShortcut = i >= shortcutStart && i <= shortcutEnd;

    let boostPad = null;
    for (const pad of boostPadSpecs) {
      if (i >= pad.start && i < pad.start + pad.len) {
        boostPad = { x: pad.x, width: 0.44, onShortcut: Boolean(pad.onShortcut) };
        break;
      }
    }

    const props = [];

    // Start/finish gantry & grandstands near segment 0
    if (i === 2) {
      props.push({ type: 'gantry', x: 0, scale: 1.0 });
    }
    if (i >= 8 && i <= 26 && i % 9 === 8) {
      props.push({ type: 'grandstand', x: -2.05, scale: 1.05 });
    }
    if (i >= 12 && i <= 28 && i % 8 === 4) {
      props.push({ type: 'cabin', x: 2.15, scale: 1.0, glowPhase: rng() * 6 });
    }

    // Shortcut entrance/exit timber lantern archways
    if (i === shortcutStart) {
      props.push({ type: 'shortcutGate', x: shortcutSide * 1.48, scale: 1.0, label: 'ICE CUT' });
    } else if (i === shortcutEnd) {
      props.push({ type: 'shortcutGate', x: shortcutSide * 1.48, scale: 1.0, label: 'EXIT' });
    }

    // Glowing Nordic lanterns lining the snow banks
    if (i % 9 === 0 && i !== 0) {
      const side = (i / 9) % 2 === 0 ? -1 : 1;
      const onCutSide = isShortcut && side === shortcutSide;
      if (!onCutSide) {
        props.push({ type: 'lantern', x: side * 1.32, scale: 1.0, glowPhase: i * 0.4 });
      }
    }
    if (i % 18 === 9) {
      const side = (Math.floor(i / 18) % 2 === 0) ? 1 : -1;
      const onCutSide = isShortcut && side === shortcutSide;
      if (!onCutSide) {
        props.push({ type: 'lantern', x: side * 1.34, scale: 0.96, glowPhase: i * 0.35 + 1.2 });
      }
    }

    // Sharp curve chevron guide posts on the outside of the turn
    if (Math.abs(curves[i]) > 2.35 && i % 5 === 0) {
      const outside = curves[i] > 0 ? -1 : 1;
      props.push({ type: 'chevron', x: outside * 1.38, dir: curves[i] > 0 ? 1 : -1, scale: 0.95 });
    }

    // Fjord village cabins clustered in scenic village stretches
    const inVillage = (i >= 45 && i <= 125) || (i >= 245 && i <= 315) || (i >= 570 && i <= 685);
    if (inVillage && i % 16 === 6) {
      const side = rng() > 0.5 ? 1 : -1;
      if (!(isShortcut && side === shortcutSide)) {
        props.push({
          type: 'cabin',
          x: side * (2.25 + rng() * 0.95),
          scale: 0.9 + rng() * 0.25,
          glowPhase: rng() * Math.PI * 2,
        });
      }
    }

    // Snow-laden pine trees in foreground and midground snowbanks
    if (i % 3 === 0 && i > 6 && i < count - 5) {
      for (const side of [-1, 1]) {
        if (isShortcut && side === shortcutSide) continue;
        if (rng() < 0.68) {
          const offset = 1.65 + rng() * 2.4;
          props.push({
            type: 'pine',
            x: side * offset,
            scale: 0.78 + rng() * 0.62,
            variant: Math.floor(rng() * 3),
          });
        }
      }
    }

    // Occasional snow boulders & arctic snowmen
    if (i % 19 === 11 && !isShortcut) {
      const side = rng() > 0.5 ? 1 : -1;
      props.push({
        type: rng() < 0.35 ? 'snowman' : 'rock',
        x: side * (1.55 + rng() * 0.55),
        scale: 0.85 + rng() * 0.35,
      });
    }

    segments.push({
      index: i,
      p1: { world: { x: 0, y: y1, z: i * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { x: 0, y: y2, z: (i + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      curve: curves[i],
      rumbleGroup,
      isStartLine,
      isShortcut,
      shortcutSide: isShortcut ? shortcutSide : 0,
      boostPad,
      props,
      mapX: spline[i].x,
      mapZ: spline[i].z,
      clipY: 720,
    });
  }

  // Precompute normalized minimap coordinates (0..1) preserving aspect ratio.
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const pt of spline) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.z < minZ) minZ = pt.z;
    if (pt.z > maxZ) maxZ = pt.z;
  }
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = 1 / Math.max(spanX, spanZ);
  const padX = (1 - spanX * scale) * 0.5;
  const padZ = (1 - spanZ * scale) * 0.5;

  const minimapPoints = spline.map((pt) => ({
    x: padX + (pt.x - minX) * scale,
    y: 1 - (padZ + (pt.z - minZ) * scale),
  }));

  return {
    segments,
    count,
    segmentLength: SEGMENT_LENGTH,
    roadWidth: ROAD_WIDTH,
    totalLength,
    itemBoxRows,
    shortcutRange: { start: shortcutStart, end: shortcutEnd, side: shortcutSide },
    minimapPoints,
  };
}

export function wrapZ(z, totalLength) {
  let out = z % totalLength;
  if (out < 0) out += totalLength;
  return out;
}

export function segmentAtZ(track, z) {
  const wrapped = wrapZ(z, track.totalLength);
  const idx = Math.floor(wrapped / track.segmentLength) % track.count;
  return track.segments[idx];
}

export function isOnShortcut(segment, lateralX) {
  if (!segment || !segment.isShortcut) return false;
  if (segment.shortcutSide > 0) {
    return lateralX >= 1.02 && lateralX <= 2.02;
  }
  return lateralX <= -1.02 && lateralX >= -2.02;
}

export function trackProgressDelta(fromZ, toZ, totalLength) {
  let d = toZ - fromZ;
  if (d > totalLength * 0.5) d -= totalLength;
  if (d < -totalLength * 0.5) d += totalLength;
  return d;
}
