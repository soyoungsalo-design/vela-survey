// VELA SURVEY — procedural sound. One job: tiny synthesized blips (no audio files, no network).
// Everything is guarded: no audio context until the first user gesture, and silence on any error.
export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _tone(freq, dur, type, gain, when = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const amp = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      amp.gain.setValueAtTime(gain, t0);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(amp);
      amp.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish; a failure never breaks the game.
    }
  }

  /** Two-note chime when a scan lands. */
  scanDone() {
    this._tone(660, 0.18, 'sine', 0.12);
    this._tone(990, 0.28, 'sine', 0.1, 0.12);
  }

  /** Low thud when the hull clips an asteroid. */
  bounce() {
    this._tone(90, 0.16, 'triangle', 0.16);
  }

  /** Soft click on buttons and launch. */
  click() {
    this._tone(440, 0.06, 'square', 0.05);
  }

  /** Bright arpeggio when the whole sector is surveyed. */
  complete() {
    this._tone(523, 0.16, 'sine', 0.12);
    this._tone(659, 0.16, 'sine', 0.12, 0.12);
    this._tone(784, 0.3, 'sine', 0.12, 0.24);
  }
}
