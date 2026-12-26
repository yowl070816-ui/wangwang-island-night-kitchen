// Keyboard and mouse, translated into the game's own actions.

const KEY_ACTIONS = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'boost', ShiftRight: 'boost',
  Space: 'jump',
  KeyE: 'interact', Enter: 'interact',
  KeyM: 'map',
  KeyR: 'rescue',
  KeyN: 'mute',
  KeyH: 'horn',
  Escape: 'pause',
};

class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.look = { x: 0, y: 0, zoom: 0 };
    this.dragging = false;
    this.onPointerReleased = () => {};
    addEventListener('keydown', (event) => this.handleKey(event, true));
    addEventListener('keyup', (event) => this.handleKey(event, false));
    addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('mousedown', () => {
      this.dragging = true;
      this.capturePointer();
    });
    addEventListener('mouseup', () => { this.dragging = false; });
    addEventListener('mousemove', (event) => {
      if (document.pointerLockElement !== canvas && !this.dragging) return;
      this.look.x += event.movementX;
      this.look.y += event.movementY;
    });
    canvas.addEventListener('wheel', (event) => { this.look.zoom += Math.sign(event.deltaY); }, { passive: true });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== canvas) this.onPointerReleased();
    });
  }

  handleKey(event, isDown) {
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    if (event.code !== 'Escape') event.preventDefault();
    if (isDown && !event.repeat) this.pressed.add(action);
    if (isDown) this.held.add(action);
    else this.held.delete(action);
  }

  /** Browsers may refuse the lock (for example just after Escape); dragging still turns the camera. */
  capturePointer() {
    if (document.pointerLockElement === this.canvas) return;
    const request = this.canvas.requestPointerLock();
    if (request) request.catch(() => {});
  }

  releasePointer() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  isHeld(action) {
    return this.held.has(action);
  }

  wasPressed(action) {
    return this.pressed.has(action);
  }

  axis(negative, positive) {
    return Number(this.held.has(positive)) - Number(this.held.has(negative));
  }

  takeLook() {
    const look = { ...this.look };
    this.look.x = 0;
    this.look.y = 0;
    this.look.zoom = 0;
    return look;
  }

  endFrame() {
    this.pressed.clear();
  }
}
