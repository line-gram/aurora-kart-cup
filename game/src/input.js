// Keyboard and mouse input handling with edge-triggered actions and deterministic shot overrides.

export function createInput(canvas) {
  const held = new Set();
  const edges = {
    start: false,
    pause: false,
    restart: false,
    mute: false,
    useItem: false,
  };

  let overrideState = null;

  function onKeyDown(event) {
    const code = event.code;
    const isGameKey =
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space';
    if (isGameKey) {
      event.preventDefault();
    }

    const wasHeld = held.has(code);
    held.add(code);

    if (!wasHeld) {
      if (code === 'Enter' || code === 'Space') {
        edges.start = true;
      }
      if (code === 'KeyP' || code === 'Escape') {
        edges.pause = true;
      }
      if (code === 'KeyR') {
        edges.restart = true;
      }
      if (code === 'KeyM') {
        edges.mute = true;
      }
      if (code === 'KeyE' || code === 'ControlLeft' || code === 'ControlRight') {
        edges.useItem = true;
      }
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onBlur() {
    held.clear();
  }

  function onCanvasPointerDown(event) {
    if (event.button === 0) {
      edges.useItem = true;
    }
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  if (canvas) {
    canvas.addEventListener('mousedown', onCanvasPointerDown);
  }

  function setOverride(nextOverride) {
    overrideState = nextOverride;
  }

  function clearEdges() {
    edges.start = false;
    edges.pause = false;
    edges.restart = false;
    edges.mute = false;
    edges.useItem = false;
  }

  function read() {
    if (overrideState) {
      return {
        accel: Boolean(overrideState.accel),
        brake: Boolean(overrideState.brake),
        steer: overrideState.steer || 0,
        drift: Boolean(overrideState.drift),
        useItem: Boolean(overrideState.useItem),
        startPressed: false,
        pausePressed: false,
        restartPressed: false,
        mutePressed: false,
      };
    }

    const left = held.has('ArrowLeft') || held.has('KeyA');
    const right = held.has('ArrowRight') || held.has('KeyD');
    const steer = (right ? 1 : 0) - (left ? 1 : 0);

    const snapshot = {
      accel: held.has('ArrowUp') || held.has('KeyW'),
      brake: held.has('ArrowDown') || held.has('KeyS'),
      steer,
      drift: held.has('ShiftLeft') || held.has('ShiftRight') || held.has('Space'),
      useItem: edges.useItem,
      startPressed: edges.start,
      pausePressed: edges.pause,
      restartPressed: edges.restart,
      mutePressed: edges.mute,
    };

    clearEdges();
    return snapshot;
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    if (canvas) {
      canvas.removeEventListener('mousedown', onCanvasPointerDown);
    }
  }

  return {
    read,
    setOverride,
    clearEdges,
    destroy,
  };
}
