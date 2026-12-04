// VELA SURVEY — keyboard and mouse input. One job: turn keys and clicks into one input object
// the world steps with, and track the pointer in canvas coordinates.
export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  scan: ['Space'],
  start: ['Enter'],
  restart: ['KeyR'],
  mute: ['KeyM'],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pointer = { x: 0, y: 0, down: false, clicked: false };
    this._onKeyDown = (event) => {
      if (KEYS.scan.includes(event.code) || KEYS.up.includes(event.code) || KEYS.down.includes(event.code)) {
        event.preventDefault();
      }
      this.keys.add(event.code);
    };
    this._onKeyUp = (event) => this.keys.delete(event.code);
    this._onMove = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
      this.pointer.y = ((event.clientY - rect.top) / rect.height) * this.canvas.height;
    };
    this._onDown = (event) => {
      this._onMove(event);
      this.pointer.down = true;
      this.pointer.clicked = true;
    };
    this._onUp = () => {
      this.pointer.down = false;
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointerup', this._onUp);
  }

  held(codes) {
    return codes.some((code) => this.keys.has(code));
  }

  /** The frame's input: thrust axes, scan held, and one-shot actions. */
  read() {
    const input = {
      tx: (this.held(KEYS.right) ? 1 : 0) - (this.held(KEYS.left) ? 1 : 0),
      ty: (this.held(KEYS.down) ? 1 : 0) - (this.held(KEYS.up) ? 1 : 0),
      scan: this.held(KEYS.scan) || this.pointer.down,
      start: this.held(KEYS.start),
      restart: this.held(KEYS.restart),
      mute: this.held(KEYS.mute),
      click: this.pointer.clicked,
      px: this.pointer.x,
      py: this.pointer.y,
    };
    this.pointer.clicked = false;
    return input;
  }
}
