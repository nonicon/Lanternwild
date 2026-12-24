// Procedural sound: no audio files, just WebAudio oscillators shaped into
// chimes, footsteps, a steam-cart putter and a soft valley wind. Everything
// starts on the first user gesture, as browsers require.
export class ValleyAudio {
  constructor() { this.ctx = null; this.engine = null; this.muted = false; }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startWind();
    } catch { this.ctx = null; }
  }

  tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  startWind() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; data[i] = last * 3; }
    const src = this.ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    const g = this.ctx.createGain(); g.gain.value = 0.05;
    src.connect(filter).connect(g).connect(this.master); src.start();
  }

  pickup() { this.tone(880, 0.22, 'sine', 0.14); this.tone(1318, 0.34, 'sine', 0.12, null, 0.09); }
  discover() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.13, null, i * 0.11)); }
  questDone() { [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.15, null, i * 0.13)); }
  talk() { this.tone(440, 0.12, 'triangle', 0.08, 520); }
  board() { this.tone(180, 0.18, 'square', 0.05, 90); this.tone(720, 0.2, 'sine', 0.08, null, 0.12); }
  beacon() { this.tone(196, 1.6, 'sawtooth', 0.05, 392); this.tone(784, 1.2, 'sine', 0.12, null, 0.25); }
  step(inWater) { this.tone(inWater ? 300 : 140, 0.07, 'triangle', 0.03, 80); }
  bird() { this.tone(2100 + Math.random() * 700, 0.14, 'sine', 0.025, 2600); }

  setEngine(on, speedRatio) {
    if (!this.ctx) return;
    if (on && !this.engine) {
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = 'sawtooth'; osc.frequency.value = 52; g.gain.value = 0.0;
      const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 300;
      osc.connect(filter).connect(g).connect(this.master); osc.start();
      this.engine = { osc, g };
    }
    if (this.engine) {
      const t = this.ctx.currentTime;
      this.engine.osc.frequency.setTargetAtTime(48 + speedRatio * 66, t, 0.1);
      this.engine.g.gain.setTargetAtTime(on ? 0.035 + speedRatio * 0.05 : 0, t, 0.15);
    }
  }
}
