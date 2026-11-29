// Juice layer: particles, screen shake and a tiny WebAudio synth. No files,
// no network — every sound is generated from oscillators and noise buffers.
import { CONFIG } from './config.js';

export class Effects {
  constructor() {
    this.particles = [];
    this.shake = 0;
    this.flash = 0;
    this.audio = null;
    this.muted = false;
    this.enabled = false; // flips on after first user gesture
  }

  unlock() {
    if (this.enabled) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.audio = new Ctx();
    this.noiseBuf = this.audio.createBuffer(1, this.audio.sampleRate * 0.5, this.audio.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.master = this.audio.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.audio.destination);
    this.enabled = true;
  }

  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return !this.muted; }

  burst(x, y, color, count = 14, opts = {}) {
    const n = Math.min(count, CONFIG.particleLimit - this.particles.length);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = opts.speed ?? (2 + Math.random() * 7);
      this.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.lift ?? 1.5),
        life: opts.life ?? (0.5 + Math.random() * 0.7), maxLife: 1,
        size: 2 + Math.random() * (opts.size ?? 5),
        color, gravity: opts.gravity ?? 0.25, spark: !!opts.spark,
      });
    }
  }

  onBlast({ x, y, radius }) {
    this.shake = Math.min(40, this.shake + CONFIG.explosion.shake);
    this.flash = 1;
    this.burst(x, y, '#ffb347', 60, { speed: 9, size: 9, lift: 3, gravity: 0.12, life: 0.8 });
    this.burst(x, y, '#ff6b3d', 30, { speed: 13, size: 6, lift: 2, gravity: 0.05, spark: true });
    this.burst(x, y, '#5a5a5a', 24, { speed: 3, size: 11, lift: 5, gravity: -0.06, life: 1.6 });
    this.playBoom();
  }

  onBreak({ x, y, color }) {
    this.burst(x, y, color, 16, { speed: 5, size: 5, life: 0.6 });
    this.shake = Math.min(40, this.shake + 5);
    this.playCrunch();
  }

  onThud({ x, y, speed }) {
    this.burst(x, y, '#c9c2b2', 3 + Math.floor(speed / 6), { speed: 1.5, size: 3, life: 0.35, lift: 0.8 });
    if (speed > 9) this.playThud(speed);
  }

  update(dt) {
    this.shake *= Math.pow(0.0025, dt);
    this.flash *= Math.pow(0.0005, dt);
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt * 60;
      p.y += p.vy * dt * 60;
      p.vy += p.gravity * dt * 60;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  // ---- synth voices -----------------------------------------------------
  playTone(freq, dur, type = 'sine', gain = 0.2, slide = 0) {
    if (!this.enabled || this.muted) return;
    const t = this.audio.currentTime;
    const osc = this.audio.createOscillator();
    const g = this.audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur);
  }

  playNoise(dur, gain = 0.3, filterHz = 800) {
    if (!this.enabled || this.muted) return;
    const t = this.audio.currentTime;
    const src = this.audio.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.audio.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = filterHz;
    const g = this.audio.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur);
  }

  playBoom() { this.playNoise(0.5, 0.5, 220); this.playTone(90, 0.4, 'sine', 0.35, -60); }
  playCrunch() { this.playNoise(0.12, 0.18, 1400); this.playTone(160, 0.08, 'square', 0.06, -80); }
  playThud(speed) { this.playNoise(0.08, Math.min(0.3, speed / 60), 500); }
  playSpawn() { this.playTone(520, 0.08, 'triangle', 0.12, 140); }
  playCleared() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.playTone(f, 0.25, 'triangle', 0.15), i * 120)); }
}
