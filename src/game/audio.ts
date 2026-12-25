// Every sound is made here with Web Audio. Nothing exists until the first click, tap or key.
import type { GameEvent } from "./sim";

type Wave = OscillatorType;

export class Sound {
  muted = false;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private world!: GainNode;
  private noise!: AudioBuffer;
  private wind!: GainNode;
  private surf!: GainNode;
  private warm!: GainNode;
  private burn!: GainNode;
  private burnTone!: OscillatorNode;
  private nextNote = 0;
  private note = 0;
  private nextExtra = 0;

  /** Call from a click, tap or key press only. */
  wake() {
    if (this.ctx) { if (this.ctx.state === "suspended" && !document.hidden) void this.ctx.resume(); return; }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    let ctx: AudioContext;
    try { ctx = new Ctor(); } catch { return; }
    this.ctx = ctx;
    const squash = ctx.createDynamicsCompressor();
    squash.connect(ctx.destination);
    this.out = ctx.createGain(); this.out.gain.value = this.muted ? 0 : 0.85; this.out.connect(squash);
    this.world = ctx.createGain(); this.world.gain.value = 1; this.world.connect(this.out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.surf = this.loop("lowpass", 420, 0.07, 0.13, 0.03);
    this.wind = this.loop("bandpass", 620, 0, 0.21, 0);
    // A warm chord for sunny weather
    this.warm = ctx.createGain(); this.warm.gain.value = 0; this.warm.connect(this.world);
    for (const f of [196, 246.9, 293.7]) { const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f; o.connect(this.warm); o.start(); }
    this.burn = ctx.createGain(); this.burn.gain.value = 0; this.burn.connect(this.out);
    this.burnTone = ctx.createOscillator(); this.burnTone.type = "triangle"; this.burnTone.frequency.value = 330; this.burnTone.connect(this.burn); this.burnTone.start();
  }

  private loop(type: BiquadFilterType, freq: number, gain: number, rate: number, depth: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq;
    const level = ctx.createGain(); level.gain.value = gain;
    const lfo = ctx.createOscillator(); lfo.frequency.value = rate;
    const amount = ctx.createGain(); amount.gain.value = depth;
    lfo.connect(amount); amount.connect(level.gain); lfo.start();
    src.connect(filter); filter.connect(level); level.connect(this.world); src.start();
    return level;
  }

  setMuted(m: boolean) { this.muted = m; if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.02); }
  sleep(hidden: boolean) { if (this.ctx) void (hidden ? this.ctx.suspend() : this.ctx.resume()); }

  private tone(freq: number, at: number, length: number, gain: number, type: Wave = "triangle", to?: number, bus?: GainNode) {
    const ctx = this.ctx; if (!ctx) return;
    const t0 = ctx.currentTime + at;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + length);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    o.connect(g); g.connect(bus ?? this.out); o.start(t0); o.stop(t0 + length + 0.05);
  }
  private hiss(at: number, length: number, gain: number, from: number, to: number, type: BiquadFilterType = "lowpass") {
    const ctx = this.ctx; if (!ctx) return;
    const t0 = ctx.currentTime + at;
    const s = ctx.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + length);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    s.connect(f); f.connect(g); g.connect(this.out); s.start(t0, Math.random() * 2); s.stop(t0 + length + 0.05);
  }

  click() { this.tone(520, 0, 0.09, 0.12, "triangle", 760); }

  event(e: GameEvent) {
    if (!this.ctx) return;
    switch (e.type) {
      case "wave": for (const [i, f] of [392, 523].entries()) this.tone(f, i * 0.16, 0.9, 0.12, "sine"); break;
      case "sink": {
        const f = 300 * 1.122 ** (e.combo * 2);
        this.tone(f * 1.7, 0, 0.5, 0.17, "sine", f * 0.42);
        for (let i = 0; i < 4; i++) this.tone(260 + i * 90, 0.12 + i * 0.07, 0.09, 0.07, "sine", 520 + i * 120);
        this.hiss(0.02, 0.45, 0.1, 1600, 260);
        break;
      }
      case "crash": this.hiss(0, 0.6, 0.4, 900, 90); this.tone(130, 0, 0.5, 0.3, "square", 46); this.tone(440, 0.12, 0.7, 0.1, "sine", 180); break;
      case "coin": this.tone(988, 0, 0.1, 0.13, "square"); this.tone(1319, 0.07, 0.3, 0.13, "square"); break;
      case "coins": this.tone(1319, 0, 0.16, 0.045, "sine"); this.tone(1568, 0.09, 0.2, 0.045, "sine"); break;
      case "boat": this.tone(349, 0, 0.26, 0.12, "square"); this.tone(349, 0.32, 0.4, 0.12, "square"); break;
      case "boatGone": this.tone(349, 0, 0.3, 0.09, "square", 262); break;
      case "task": [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, i * 0.09, 0.42, 0.14, "triangle"); this.tone(f / 2, i * 0.09, 0.42, 0.07, "sine"); }); break;
      case "horn": for (const f of [98, 147, 98.8]) this.tone(f, 0, 1.3, 0.2, "sawtooth", f * 0.96); this.hiss(0, 1.1, 0.1, 500, 160); break;
      case "hornReady": this.tone(220, 0, 0.18, 0.1, "sawtooth"); this.tone(294, 0.13, 0.26, 0.1, "sawtooth"); break;
      case "dive": this.tone(500, 0, 0.7, 0.15, "sine", 90); this.hiss(0, 0.6, 0.16, 1200, 200); break;
      case "won": [523, 659, 784, 1047, 988, 1047].forEach((f, i) => this.tone(f, 0.5 + i * 0.15, i === 5 ? 1.2 : 0.3, 0.15, "triangle")); break;
      case "lost": [392, 349, 311, 233].forEach((f, i) => this.tone(f, 0.4 + i * 0.24, i === 3 ? 1.3 : 0.34, 0.14, "triangle")); break;
    }
  }

  /** Called every frame: weather bed, burning light and a slow plucked tune. */
  frame(s: { playing: boolean; burning: number; sun: number; storm: number }) {
    const ctx = this.ctx; if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime;
    this.wind.gain.setTargetAtTime(0.12 * s.storm, t, 0.4);
    this.surf.gain.setTargetAtTime(0.07 + 0.07 * s.storm - 0.02 * s.sun, t, 0.4);
    this.warm.gain.setTargetAtTime(0.014 * s.sun, t, 0.5);
    this.burn.gain.setTargetAtTime(s.playing ? s.burning * 0.028 : 0, t, 0.05);
    this.burnTone.frequency.setTargetAtTime(330 + s.burning * 130 + Math.sin(t * 21) * 14, t, 0.03);
    if (t > this.nextNote) {
      // An eight-bar round of our own, minor in a storm, brighter in the sun
      const tune = [0, 4, 7, 4, 9, 7, 4, -1, 2, 5, 9, 5, 12, 9, 7, -1], n = tune[this.note % 16];
      const beat = s.playing ? 0.36 : 0.52;
      if (n >= 0) {
        const shift = n === 4 || n === 9 ? (s.storm > 0.5 ? -1 : 0) : 0, base = s.sun > 0.5 ? 261.6 : 220;
        this.tone(base * 2 ** ((n + shift) / 12), 0, 0.7, 0.042, "triangle", undefined, this.world);
        if (this.note % 4 === 0) this.tone((base / 2) * 2 ** ((n + shift) / 12), 0, 1.3, 0.055, "sine", undefined, this.world);
      }
      this.note++;
      this.nextNote = t + beat;
    }
    if (t > this.nextExtra) {
      this.nextExtra = t + 4 + Math.random() * 5;
      if (s.storm > 0.6) this.hiss(0, 2.6, 0.2, 150, 45);
      else if (s.sun > 0.6) for (let i = 0; i < 3; i++) this.tone(1250 + Math.random() * 200, i * 0.24, 0.19, 0.03, "sine", 880);
    }
  }
}
