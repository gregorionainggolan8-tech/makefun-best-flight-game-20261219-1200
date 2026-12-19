// Keyboard and mouse controls. Produces one plain input object per step:
// pitch/roll in [-1, 1], a throttle delta, and a one-step drop flag.

export function createInput(canvas, hooks) {
  const keys = new Set();
  const input = { pitch: 0, roll: 0, throttle: 0, drop: false };
  let dragging = false, dragX = 0, dragY = 0, wheelThrottle = 0;

  addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space') input.drop = true;
    if (event.code === 'Enter') hooks.onConfirm();
    if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
    if (event.code === 'KeyR') hooks.onRestart();
    if (event.code === 'KeyM') hooks.onMute();
  });
  addEventListener('keyup', (event) => keys.delete(event.code));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true; dragX = event.clientX; dragY = event.clientY;
    hooks.onPointer();
  });
  addEventListener('pointermove', (event) => {
    if (!dragging) return;
    dragX = event.clientX; dragY = event.clientY;
  });
  addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    wheelThrottle += event.deltaY < 0 ? 0.14 : -0.14;
  }, { passive: false });

  /** Sample the current controls; call once per simulation step. */
  function sample(width, height) {
    let pitch = 0, roll = 0, throttle = 0;
    if (keys.has('ArrowUp')) pitch += 1;
    if (keys.has('ArrowDown')) pitch -= 1;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
    if (keys.has('KeyW') || keys.has('ShiftLeft') || keys.has('ShiftRight')) throttle += 1;
    if (keys.has('KeyS') || keys.has('ControlLeft') || keys.has('ControlRight')) throttle -= 1;
    if (dragging) {
      roll += Math.max(-1, Math.min(1, (dragX - width / 2) / (width * 0.28)));
      pitch += Math.max(-1, Math.min(1, (height * 0.45 - dragY) / (height * 0.3)));
    }
    throttle += wheelThrottle * 4;
    wheelThrottle = 0;
    input.pitch = Math.max(-1, Math.min(1, pitch));
    input.roll = Math.max(-1, Math.min(1, roll));
    input.throttle = Math.max(-1.6, Math.min(1.6, throttle));
    const drop = input.drop;
    input.drop = false;
    return { ...input, drop };
  }

  return { sample };
}
