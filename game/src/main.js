// Application entrypoint: canvas loop, overlay orchestration, audio unlock, and shot mode.

import { createAudio } from './audio.js';
import { CANVAS_HEIGHT, CANVAS_WIDTH, formatTime, ordinal } from './config.js';
import { createInput } from './input.js';
import { renderFrame } from './render.js';
import { applyShotPreset, getShotPreset } from './shots.js';
import { createWorld, resetRace, stepWorld } from './world.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

const titleOverlay = document.getElementById('titleOverlay');
const pauseOverlay = document.getElementById('pauseOverlay');
const finishOverlay = document.getElementById('finishOverlay');

const startBtn = document.getElementById('startBtn');
const resumeBtn = document.getElementById('resumeBtn');
const pauseRestartBtn = document.getElementById('pauseRestartBtn');
const pauseMuteBtn = document.getElementById('pauseMuteBtn');
const restartBtn = document.getElementById('restartBtn');

const finishHeadline = document.getElementById('finishHeadline');
const finishTotalTime = document.getElementById('finishTotalTime');
const finishBestLap = document.getElementById('finishBestLap');
const finishStandings = document.getElementById('finishStandings');

const input = createInput(canvas);
const audio = createAudio();
const world = createWorld(20261222);

function updateMuteLabel() {
  pauseMuteBtn.textContent = audio.isMuted() ? 'SOUND: OFF' : 'SOUND: ON';
}

function populateFinishPanel() {
  const player = world.player;
  const rankText = ordinal(player.rank).toUpperCase();
  finishHeadline.textContent = player.rank === 1 ? '1ST PLACE · CHAMPION!' : `${rankText} PLACE!`;
  finishTotalTime.textContent = formatTime(player.finishTime || world.raceTime);
  finishBestLap.textContent = Number.isFinite(player.bestLap) ? formatTime(player.bestLap) : '--:--.--';

  finishStandings.innerHTML = '';
  world.standings.forEach((kart, idx) => {
    const row = document.createElement('div');
    row.className = `standing-row rank-${idx + 1}${kart.isPlayer ? ' is-player' : ''}`;

    const rankEl = document.createElement('span');
    rankEl.className = 'standing-rank';
    rankEl.textContent = ordinal(idx + 1);

    const swatchEl = document.createElement('span');
    swatchEl.className = 'standing-swatch';
    swatchEl.style.backgroundColor = kart.bodyColor;

    const nameEl = document.createElement('span');
    nameEl.className = 'standing-name';
    nameEl.textContent = kart.isPlayer ? `${kart.name} (YOU)` : `${kart.name} · ${kart.tag}`;

    const bestEl = document.createElement('span');
    bestEl.className = 'standing-best';
    bestEl.textContent = Number.isFinite(kart.bestLap) ? `Best ${formatTime(kart.bestLap)}` : '--';

    const timeEl = document.createElement('span');
    timeEl.className = 'standing-time';
    timeEl.textContent = formatTime(kart.finishTime || world.raceTime);

    row.append(rankEl, swatchEl, nameEl, bestEl, timeEl);
    finishStandings.appendChild(row);
  });
}

function syncOverlays() {
  titleOverlay.classList.toggle('hidden', world.mode !== 'title');
  pauseOverlay.classList.toggle('hidden', world.mode !== 'paused');
  finishOverlay.classList.toggle('hidden', world.mode !== 'finished');
  if (world.mode === 'finished') {
    populateFinishPanel();
  }
}

function startNewRace() {
  audio.unlock();
  resetRace(world, 'countdown', Date.now() & 0xfffffff);
  input.clearEdges();
  syncOverlays();
}

function togglePause() {
  if (world.mode === 'racing') {
    world.mode = 'paused';
    syncOverlays();
  } else if (world.mode === 'paused') {
    world.mode = 'racing';
    syncOverlays();
  }
}

world.finishCallback = () => {
  syncOverlays();
};

startBtn.addEventListener('click', startNewRace);
resumeBtn.addEventListener('click', togglePause);
pauseRestartBtn.addEventListener('click', startNewRace);
restartBtn.addEventListener('click', startNewRace);
pauseMuteBtn.addEventListener('click', () => {
  audio.unlock();
  audio.toggleMute();
  updateMuteLabel();
});

const shotPreset = getShotPreset();

if (shotPreset) {
  // Deterministic screenshot mode: simulate real frames, render frozen scene, no input needed.
  applyShotPreset(world, shotPreset);
  syncOverlays();
  renderFrame(ctx, world, false);
  requestAnimationFrame(() => {
    renderFrame(ctx, world, false);
    document.documentElement.dataset.shotReady = shotPreset;
  });
} else {
  syncOverlays();
  updateMuteLabel();

  let lastTimestamp = performance.now();

  function gameLoop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTimestamp) / 1000));
    lastTimestamp = now;

    const controls = input.read();

    if (controls.mutePressed) {
      audio.unlock();
      audio.toggleMute();
      updateMuteLabel();
    }

    if (world.mode === 'title') {
      if (controls.startPressed) {
        startNewRace();
      }
    } else if (world.mode === 'finished') {
      if (controls.restartPressed || controls.startPressed) {
        startNewRace();
      }
    } else {
      if (controls.restartPressed) {
        startNewRace();
      } else if (controls.pausePressed) {
        togglePause();
      }
    }

    if (controls.accel || controls.steer !== 0 || controls.useItem) {
      audio.unlock();
    }

    stepWorld(world, controls, audio, dt);
    renderFrame(ctx, world, audio.isMuted());
    requestAnimationFrame(gameLoop);
  }

  requestAnimationFrame(gameLoop);
}
