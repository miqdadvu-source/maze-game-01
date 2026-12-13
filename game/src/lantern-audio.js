// Every sound is synthesized with WebAudio: no audio files, no network.
// A soft harbour hum underfoot, glassy chimes for embers, a brass clunk
// for the key, and a low sting when a warden takes your light.

export class LanternAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
    this.humNodes = null;
  }

  ensureStarted() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.context.destination);
    this.startHarbourHum();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  startHarbourHum() {
    const ctx = this.context;
    const gain = ctx.createGain();
    gain.gain.value = 0.018;
    const low = ctx.createOscillator();
    low.type = 'sine';
    low.frequency.value = 55;
    const fifth = ctx.createOscillator();
    fifth.type = 'sine';
    fifth.frequency.value = 82.5;
    const swell = ctx.createOscillator();
    swell.type = 'sine';
    swell.frequency.value = 0.07;
    const swellGain = ctx.createGain();
    swellGain.gain.value = 0.008;
    swell.connect(swellGain);
    swellGain.connect(gain.gain);
    low.connect(gain);
    fifth.connect(gain);
    gain.connect(this.master);
    low.start();
    fifth.start();
    swell.start();
    this.humNodes = { low, fifth, swell, gain };
  }

  tone(frequency, seconds, type, volume, slideTo) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  footstep(sprinting) {
    this.tone(sprinting ? 150 : 120, 0.05, 'triangle', 0.025, 80);
  }

  wallBump() {
    this.tone(90, 0.09, 'square', 0.03, 60);
  }

  emberChime(collectedSoFar) {
    const scale = [660, 740, 830, 990, 1100, 1240, 1480, 1660];
    const note = scale[Math.min(collectedSoFar, scale.length - 1)];
    this.tone(note, 0.35, 'sine', 0.14);
    this.tone(note * 2, 0.2, 'sine', 0.05);
  }

  keyPickup() {
    this.tone(520, 0.12, 'square', 0.06);
    setTimeout(() => this.tone(780, 0.16, 'square', 0.06), 90);
    setTimeout(() => this.tone(1170, 0.3, 'sine', 0.12), 180);
  }

  portalUnlocked() {
    [392, 523, 659, 784].forEach((note, i) => {
      setTimeout(() => this.tone(note, 0.5, 'triangle', 0.12), i * 110);
    });
  }

  lockedRattle() {
    this.tone(210, 0.08, 'square', 0.07, 160);
    setTimeout(() => this.tone(190, 0.1, 'square', 0.07, 140), 110);
  }

  flareBurn() {
    this.tone(1400, 0.45, 'sawtooth', 0.035, 500);
    this.tone(2100, 0.3, 'sine', 0.06, 900);
  }

  wardenCatch() {
    this.tone(220, 0.5, 'sawtooth', 0.12, 55);
    this.tone(233, 0.5, 'sawtooth', 0.08, 58);
  }

  wardenNear() {
    this.tone(98, 0.18, 'sine', 0.07, 92);
  }

  levelWon() {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((note, i) => {
      setTimeout(() => this.tone(note, 0.55, 'triangle', 0.13), i * 130);
    });
  }
}
