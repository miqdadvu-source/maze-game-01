// Keyboard and mouse, translated into intentions the game loop reads.
// WASD / arrows walk, Shift sprints, F flares, P pauses, R restarts,
// M mutes; clicking a corridor asks for a click-to-walk route there.

export class PlayerInput {
  constructor(canvas, callbacks) {
    this.keysDown = new Set();
    this.callbacks = callbacks;
    this.canvas = canvas;
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    window.addEventListener('keyup', (event) => this.keysDown.delete(event.key.toLowerCase()));
    window.addEventListener('blur', () => this.keysDown.clear());
    canvas.addEventListener('mousedown', (event) => this.onCanvasMouseDown(event));
  }

  onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    this.keysDown.add(key);
    if (key === 'f') this.callbacks.onFlare();
    if (key === 'p' || key === 'escape') this.callbacks.onPauseToggle();
    if (key === 'r') this.callbacks.onRestart();
    if (key === 'm') this.callbacks.onMuteToggle();
    if (key === 'enter' || key === ' ') this.callbacks.onConfirm();
  }

  onCanvasMouseDown(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    this.callbacks.onCanvasClick(x, y);
  }

  // Current walk direction from held keys, normalised; {0,0} when idle.
  walkDirection() {
    let dx = 0;
    let dy = 0;
    if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) dx -= 1;
    if (this.keysDown.has('d') || this.keysDown.has('arrowright')) dx += 1;
    if (this.keysDown.has('w') || this.keysDown.has('arrowup')) dy -= 1;
    if (this.keysDown.has('s') || this.keysDown.has('arrowdown')) dy += 1;
    if (dx !== 0 && dy !== 0) {
      const diag = Math.SQRT1_2;
      dx *= diag;
      dy *= diag;
    }
    return { dx, dy };
  }

  get sprintHeld() {
    return this.keysDown.has('shift');
  }

  get anyWalkKeyHeld() {
    const dir = this.walkDirection();
    return dir.dx !== 0 || dir.dy !== 0;
  }
}
