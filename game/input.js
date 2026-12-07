// input.js — one input state shared by keyboard, mouse and touch.
// Keyboard: WASD/arrows move, Shift sprint, X pass, Space shoot, Enter start.
// Touch: the left virtual stick moves, PASS / SHOOT buttons act.
export function createInput(canvas) {
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    passPressed: false,
    shootPressed: false,
    shootAimX: 0,
    shootAimY: 0,
  };
  const keys = new Set();
  let stickId = null;
  let stickCenter = { x: 0, y: 0 };
  let stickVec = { x: 0, y: 0 };

  function recomputeKeyboard() {
    let x = 0;
    let y = 0;
    if (keys.has('arrowleft') || keys.has('a')) x -= 1;
    if (keys.has('arrowright') || keys.has('d')) x += 1;
    if (keys.has('arrowup') || keys.has('w')) y -= 1;
    if (keys.has('arrowdown') || keys.has('s')) y += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      state.moveX = x / len;
      state.moveY = y / len;
    } else {
      state.moveX = stickVec.x;
      state.moveY = stickVec.y;
    }
    state.sprint = keys.has('shift');
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === 'x') state.passPressed = true;
    if (k === ' ') state.shootPressed = true;
    recomputeKeyboard();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    recomputeKeyboard();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    stickVec = { x: 0, y: 0 };
    recomputeKeyboard();
  });

  // Mouse: clicking the pitch shoots the ball toward that spot when you have it.
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.shootAimX = ((e.clientX - rect.left) / rect.width) * 1000;
    state.shootAimY = ((e.clientY - rect.top) / rect.height) * 640;
    state.shootPressed = true;
  });

  const stick = document.getElementById('stick');
  const knob = document.getElementById('stickKnob');
  function stickMove(e) {
    const rect = stick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = (e.clientX - cx) / (rect.width / 2);
    let dy = (e.clientY - cy) / (rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    stickVec = { x: dx, y: dy };
    knob.style.left = `${37 + dx * 34}px`;
    knob.style.top = `${37 + dy * 34}px`;
    recomputeKeyboard();
  }
  stick.addEventListener('pointerdown', (e) => {
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    stickCenter = { x: e.clientX, y: e.clientY };
    stickMove(e);
    e.preventDefault();
  });
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === stickId) stickMove(e);
  });
  function stickEnd(e) {
    if (e.pointerId !== stickId) return;
    stickId = null;
    stickVec = { x: 0, y: 0 };
    knob.style.left = '37px';
    knob.style.top = '37px';
    recomputeKeyboard();
  }
  stick.addEventListener('pointerup', stickEnd);
  stick.addEventListener('pointercancel', stickEnd);

  document.getElementById('passBtn').addEventListener('pointerdown', (e) => {
    state.passPressed = true;
    e.preventDefault();
  });
  document.getElementById('shootBtn').addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.shootAimX = 1000;
    state.shootAimY = 320;
    state.shootPressed = true;
    e.preventDefault();
  });

  return {
    state,
    consumePass() {
      const v = state.passPressed;
      state.passPressed = false;
      return v;
    },
    consumeShoot() {
      const v = state.shootPressed;
      state.shootPressed = false;
      return v;
    },
  };
}
