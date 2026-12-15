// Twinlight Atelier — synthesized WebAudio: soft chimes, thuds, a quiet
// atelier pad. No external files; everything is oscillators and envelopes.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.padNodes = null;
  }

  // Browsers require a user gesture; main.js calls this on first pointer/key.
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.startPad();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
  }

  tone(freq, { type = 'sine', dur = 0.25, gain = 0.16, delay = 0, slide = 0 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.18, gain = 0.12, delay = 0, freq = 800 } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = freq;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
  }

  // A barely-there warm pad: two detuned triangles through a slow swell.
  startPad() {
    if (!this.ctx || this.padNodes) return;
    const gain = this.ctx.createGain(); gain.gain.value = 0.016;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 620;
    const oscs = [196, 294, 392].map((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle'; o.frequency.value = f; o.detune.value = i * 4 - 4;
      o.connect(filter); o.start();
      return o;
    });
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain(); lfoGain.gain.value = 0.007;
    lfo.connect(lfoGain).connect(gain.gain); lfo.start();
    filter.connect(gain).connect(this.master);
    this.padNodes = { oscs, lfo, gain };
  }

  click() { this.tone(660, { type: 'triangle', dur: 0.07, gain: 0.08 }); }
  found(combo = 1) {
    const base = 523.25 * Math.pow(2, Math.min(combo - 1, 7) / 12);
    this.tone(base, { type: 'sine', dur: 0.34, gain: 0.18 });
    this.tone(base * 1.5, { type: 'sine', dur: 0.4, gain: 0.14, delay: 0.07 });
    this.tone(base * 2, { type: 'triangle', dur: 0.3, gain: 0.08, delay: 0.14 });
    this.noise({ dur: 0.08, gain: 0.03, freq: 4200 });
  }
  mistake() {
    this.tone(150, { type: 'sine', dur: 0.3, gain: 0.22, slide: -70 });
    this.noise({ dur: 0.16, gain: 0.1, freq: 420 });
  }
  hint() {
    this.tone(880, { type: 'sine', dur: 0.5, gain: 0.1, slide: 440 });
    this.tone(1320, { type: 'sine', dur: 0.45, gain: 0.06, delay: 0.12 });
  }
  tick() { this.tone(1046, { type: 'square', dur: 0.045, gain: 0.035 }); }
  unlockChime() { [392, 523.25, 659.25].forEach((f, i) => this.tone(f, { dur: 0.35, gain: 0.12, delay: i * 0.09 })); }
  fanfare() {
    [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
      this.tone(f, { type: 'triangle', dur: 0.5, gain: 0.16, delay: i * 0.13 }));
    this.noise({ dur: 0.5, gain: 0.04, freq: 6000, delay: 0.2 });
  }
  fail() {
    [392, 370, 349.23, 311.13].forEach((f, i) =>
      this.tone(f, { type: 'sine', dur: 0.55, gain: 0.15, delay: i * 0.2 }));
  }
}
