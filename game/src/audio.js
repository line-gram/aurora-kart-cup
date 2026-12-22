// Pure WebAudio synthesizer for kart engine hum, drift sparks, boosts, items, and fanfares.

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let engineOscA = null;
  let engineOscB = null;
  let engineFilter = null;
  let engineGain = null;
  let muted = false;
  let initialized = false;

  function ensureContext() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return Boolean(ctx);
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.32;
      masterGain.connect(ctx.destination);

      // Continuous dual-oscillator kart engine hum
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineFilter.Q.value = 2.2;

      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0001;

      engineOscA = ctx.createOscillator();
      engineOscA.type = 'sawtooth';
      engineOscA.frequency.value = 64;

      engineOscB = ctx.createOscillator();
      engineOscB.type = 'triangle';
      engineOscB.frequency.value = 128;

      engineOscA.connect(engineFilter);
      engineOscB.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(masterGain);

      engineOscA.start();
      engineOscB.start();
      initialized = true;
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function unlock() {
    ensureContext();
  }

  function isMuted() {
    return muted;
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.32, ctx.currentTime, 0.02);
    }
  }

  function toggleMute() {
    setMuted(!muted);
    return muted;
  }

  function updateEngine(speedRatio, isBoosting, isDrifting, active) {
    if (!initialized || !ctx || !engineGain) return;
    const now = ctx.currentTime;
    if (!active || muted) {
      engineGain.gain.setTargetAtTime(0.0001, now, 0.06);
      return;
    }
    const clamped = Math.max(0, Math.min(1.5, speedRatio));
    const baseFreq = 58 + clamped * 112 + (isBoosting ? 34 : 0) + (isDrifting ? 14 : 0);
    engineOscA.frequency.setTargetAtTime(baseFreq, now, 0.04);
    engineOscB.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.04);
    engineFilter.frequency.setTargetAtTime(260 + clamped * 920 + (isBoosting ? 550 : 0), now, 0.05);
    engineGain.gain.setTargetAtTime(0.12 + clamped * 0.09 + (isBoosting ? 0.05 : 0), now, 0.05);
  }

  function playTone({ freq = 440, endFreq = null, duration = 0.14, type = 'sine', gain = 0.25, delay = 0 }) {
    if (!initialized || !ctx || muted) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), start + duration);
    }

    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.linearRampToValueAtTime(gain, start + Math.min(0.02, duration * 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(amp);
    amp.connect(masterGain);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function playNoiseBurst({ duration = 0.18, gain = 0.18, highpass = 900 }) {
    if (!initialized || !ctx || muted) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;

    const amp = ctx.createGain();
    const now = ctx.currentTime;
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(masterGain);
    src.start(now);
  }

  function playCountdown(isGo) {
    if (isGo) {
      playTone({ freq: 880, endFreq: 1175, duration: 0.34, type: 'triangle', gain: 0.34 });
      playTone({ freq: 1320, duration: 0.32, type: 'sine', gain: 0.2, delay: 0.04 });
    } else {
      playTone({ freq: 440, duration: 0.16, type: 'triangle', gain: 0.26 });
    }
  }

  function playPickup() {
    playTone({ freq: 523.25, duration: 0.09, type: 'triangle', gain: 0.24, delay: 0 });
    playTone({ freq: 659.25, duration: 0.09, type: 'triangle', gain: 0.24, delay: 0.07 });
    playTone({ freq: 987.77, duration: 0.16, type: 'sine', gain: 0.26, delay: 0.14 });
  }

  function playBoost(tier = 1) {
    const startFreq = tier >= 2 ? 320 : 240;
    const topFreq = tier >= 2 ? 1240 : 880;
    playTone({ freq: startFreq, endFreq: topFreq, duration: 0.28, type: 'sawtooth', gain: 0.2 });
    playNoiseBurst({ duration: 0.26, gain: 0.16, highpass: 1400 });
  }

  function playDriftSpark(tier = 1) {
    playTone({ freq: tier >= 2 ? 1046 : 740, endFreq: tier >= 2 ? 1480 : 980, duration: 0.11, type: 'sine', gain: 0.16 });
  }

  function playItemUse(kind) {
    if (kind === 'turbo') {
      playBoost(2);
    } else if (kind === 'shield') {
      playTone({ freq: 420, endFreq: 840, duration: 0.24, type: 'sine', gain: 0.24 });
      playTone({ freq: 630, endFreq: 1260, duration: 0.24, type: 'triangle', gain: 0.15, delay: 0.04 });
    } else if (kind === 'slick') {
      playTone({ freq: 340, endFreq: 130, duration: 0.18, type: 'triangle', gain: 0.22 });
    } else if (kind === 'snowball') {
      playTone({ freq: 720, endFreq: 390, duration: 0.2, type: 'sine', gain: 0.24 });
      playNoiseBurst({ duration: 0.14, gain: 0.12, highpass: 1800 });
    } else if (kind === 'star') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        playTone({ freq: n, duration: 0.16, type: 'triangle', gain: 0.24, delay: idx * 0.065 });
      });
    }
  }

  function playHit() {
    playTone({ freq: 240, endFreq: 72, duration: 0.34, type: 'sawtooth', gain: 0.28 });
    playNoiseBurst({ duration: 0.22, gain: 0.22, highpass: 500 });
  }

  function playShieldBlock() {
    playTone({ freq: 920, endFreq: 520, duration: 0.18, type: 'triangle', gain: 0.24 });
    playTone({ freq: 1380, endFreq: 1120, duration: 0.14, type: 'sine', gain: 0.18, delay: 0.04 });
  }

  function playBump() {
    playTone({ freq: 165, endFreq: 85, duration: 0.1, type: 'square', gain: 0.14 });
  }

  function playLap(isFinal) {
    const seq = isFinal ? [659.25, 880, 1174.66, 1318.5] : [587.33, 783.99, 1046.5];
    seq.forEach((f, idx) => {
      playTone({ freq: f, duration: 0.16, type: 'triangle', gain: 0.24, delay: idx * 0.08 });
    });
  }

  function playFinish(won) {
    const fanfare = won
      ? [523.25, 659.25, 783.99, 1046.5, 987.77, 1318.5]
      : [440, 523.25, 659.25, 783.99];
    fanfare.forEach((f, idx) => {
      playTone({ freq: f, duration: idx === fanfare.length - 1 ? 0.45 : 0.16, type: 'triangle', gain: 0.26, delay: idx * 0.1 });
    });
  }

  return {
    unlock,
    isMuted,
    setMuted,
    toggleMute,
    updateEngine,
    playCountdown,
    playPickup,
    playBoost,
    playDriftSpark,
    playItemUse,
    playHit,
    playShieldBlock,
    playBump,
    playLap,
    playFinish,
  };
}
