const HZ = (n) => 440 * 2 ** ((n - 69) / 12);
// An original slow lullaby in D minor, 3/4. null is a rest.
const TUNE = [74, null, 69, 77, 76, 72, 74, null, null, 65, 69, null, 70, null, 74, 72, 69, 67, 69, null, null, null, 62, null,
  74, null, 77, 81, 79, 76, 77, null, 74, null, 70, null, 69, 72, 70, 67, 65, 61, 62, null, null, null, null, null];
const BASS = [38, 43, 34, 33, 38, 41, 34, 33, 38, 43, 34, 41, 31, 33, 38, 38];
const PENTA = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 86, 89];

/** Everything is synthesised, so the game ships no sound files. */
export class Sound {
  constructor(vol) { this.vol = vol; this.dread = 0; this.beat = 0; this.step = 0; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.vol;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.gain.value = 0.5; this.music.connect(this.master);
    const ir = c.createBuffer(2, c.sampleRate * 2.6, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.6; }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    const wet = c.createGain(); wet.gain.value = 0.35; this.verb.connect(wet); wet.connect(this.master);
    this.music.connect(this.verb);
    const nb = this.nbuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // Wind and a low drone that swells inside a nightmare.
    const wind = c.createBufferSource(); wind.buffer = nb; wind.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 320; wf.Q.value = 1.4;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.09; const lg = c.createGain(); lg.gain.value = 170; lfo.connect(lg); lg.connect(wf.frequency); lfo.start();
    const wg = c.createGain(); wg.gain.value = 0.07; wind.connect(wf); wf.connect(wg); wg.connect(this.master); wind.start();
    this.drone = c.createGain(); this.drone.gain.value = 0; const df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 260; this.drone.connect(df); df.connect(this.master);
    for (const f of [55, 55.7, 82.1, 116.9]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(this.drone); o.start(); }
    this.next = c.currentTime + 0.4;
  }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  suspend() { this.ctx?.suspend(); }
  resume() { this.ctx?.resume(); }

  /** Called every frame: schedules the lullaby slightly ahead and follows the nightmare level. */
  update(dread, fight, hush = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const c = this.ctx, t = c.currentTime;
    this.drone.gain.setTargetAtTime(0.015 + dread * 0.05 + fight * 0.05, t, 0.8);
    this.music.gain.setTargetAtTime(hush ? 0.08 : 0.5, t, 0.6);
    if (this.next < t - 1) this.next = t + 0.1;
    while (this.next < t + 0.25) {
      const i = this.step++ % TUNE.length, n = TUNE[i], len = fight ? 0.3 : 0.46;
      if (n && !fight) this.bell(n + (dread > 0.5 && i % 7 === 3 ? 1 : 0), this.next, 0.13);
      if (i % 3 === 0) {
        this.pluck(BASS[(this.step / 3 | 0) % BASS.length], this.next, fight ? 0.32 : 0.16);
        if (fight) this.noise({ at: this.next, dur: 0.12, vol: 0.25, f0: 160, f1: 60, type: 'lowpass' });
      } else if (fight) this.bell(n ? n - 12 : 62 + (i % 2), this.next, 0.09);
      this.next += len;
    }
  }
  bell(n, at, vol, out = this.music) {
    for (const [m, v, d] of [[1, 1, 1.7], [2.01, 0.35, 0.9], [4.1, 0.16, 0.35]]) this.tone({ at, f0: HZ(n) * m, dur: d, vol: vol * v, type: 'sine', out });
  }
  pluck(n, at, vol) { this.tone({ at, f0: HZ(n), dur: 1.3, vol, type: 'triangle', out: this.music }); }

  tone({ at, f0, f1, dur = 0.2, vol = 0.2, type = 'sine', out, attack = 0.004 }) {
    const c = this.ctx; if (!c) return;
    const t = at ?? c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out || this.sfx); o.start(t); o.stop(t + dur + 0.05);
  }
  noise({ at, dur = 0.2, vol = 0.2, f0 = 800, f1, q = 1, type = 'bandpass', wet = false }) {
    const c = this.ctx; if (!c) return;
    const t = at ?? c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.nbuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); if (wet) g.connect(this.verb); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  /** Rising pentatonic chime: wisps, lanterns, awakenings. */
  chime(i, vol = 0.16) { if (this.ctx) this.bell(PENTA[i % PENTA.length], this.ctx.currentTime, vol, this.verb); if (this.ctx) this.bell(PENTA[i % PENTA.length], this.ctx.currentTime, vol * 0.7, this.sfx); }

  play(name) {
    if (!this.ctx) return;
    const r = 0.94 + Math.random() * 0.12, T = (o) => this.tone(o), N = (o) => this.noise(o), t = this.ctx.currentTime;
    switch (name) {
      case 'bolt': T({ f0: 1250 * r, f1: 330, dur: 0.16, vol: 0.17, type: 'triangle' }); T({ f0: 2500 * r, f1: 900, dur: 0.07, vol: 0.06, type: 'square' }); N({ dur: 0.09, vol: 0.14, f0: 5200, f1: 1500 }); break;
      case 'ready': T({ f0: 1568, dur: 0.35, vol: 0.12 }); T({ f0: 2349, dur: 0.4, vol: 0.07 }); break;
      case 'lance': T({ f0: 190 * r, f1: 45, dur: 0.5, vol: 0.45, type: 'sawtooth' }); T({ f0: 2100, f1: 240, dur: 0.38, vol: 0.2, type: 'triangle' }); N({ dur: 0.45, vol: 0.35, f0: 6000, f1: 260, wet: true }); break;
      case 'burst': T({ f0: 120, f1: 32, dur: 0.6, vol: 0.5 }); N({ dur: 0.55, vol: 0.4, f0: 1800, f1: 110, type: 'lowpass', wet: true }); break;
      case 'wave': T({ f0: 70, f1: 210, dur: 0.5, vol: 0.45 }); T({ f0: 330, f1: 990, dur: 0.55, vol: 0.12, type: 'triangle' }); N({ dur: 0.7, vol: 0.34, f0: 260, f1: 4200, q: 0.8, wet: true }); break;
      case 'hit': N({ dur: 0.08, vol: 0.3, f0: 2200 * r, f1: 600 }); T({ f0: 520 * r, f1: 170, dur: 0.1, vol: 0.2, type: 'square' }); break;
      case 'block': T({ f0: 1900 * r, f1: 1500, dur: 0.09, vol: 0.12, type: 'square' }); break;
      case 'kill': T({ f0: 400 * r, f1: 55, dur: 0.45, vol: 0.26, type: 'sawtooth' }); N({ dur: 0.5, vol: 0.24, f0: 1400, f1: 180, wet: true }); break;
      case 'hurt': T({ f0: 210, f1: 70, dur: 0.3, vol: 0.4, type: 'sawtooth' }); N({ dur: 0.18, vol: 0.3, f0: 700, f1: 200 }); break;
      case 'spit': T({ f0: 260 * r, f1: 620, dur: 0.2, vol: 0.13, type: 'sawtooth' }); break;
      case 'swing': N({ dur: 0.2, vol: 0.2, f0: 500, f1: 1700 }); break;
      case 'rattle': for (let i = 0; i < 5; i++) N({ at: t + i * 0.05, dur: 0.03, vol: 0.16, f0: 1500 + Math.random() * 1500, q: 7 }); break;
      case 'mote': T({ f0: 880 * r, f1: 1320, dur: 0.18, vol: 0.12 }); break;
      case 'dash': N({ dur: 0.3, vol: 0.3, f0: 600, f1: 3800 }); T({ f0: 440, f1: 880, dur: 0.22, vol: 0.12, type: 'triangle' }); break;
      case 'empty': T({ f0: 190, f1: 140, dur: 0.12, vol: 0.14, type: 'square' }); break;
      case 'step': N({ dur: 0.05, vol: 0.05, f0: 420 * r, f1: 180, type: 'lowpass' }); break;
      case 'talk': T({ f0: 260 * (0.85 + Math.random() * 0.35), dur: 0.045, vol: 0.05, type: 'triangle' }); break;
      case 'giggle': for (let i = 0; i < 6; i++) T({ at: t + i * 0.1, f0: 760 - i * 50 + (i % 2) * 130, f1: 540 - i * 40, dur: 0.1, vol: 0.13, type: 'triangle' }); break;
      case 'gate': T({ f0: 48, f1: 30, dur: 1.8, vol: 0.45, type: 'sawtooth' }); N({ dur: 1.9, vol: 0.4, f0: 240, f1: 70, type: 'lowpass', wet: true }); break;
      case 'roar': T({ f0: 95, f1: 38, dur: 1.6, vol: 0.5, type: 'sawtooth' }); T({ f0: 142, f1: 51, dur: 1.5, vol: 0.3, type: 'square' }); N({ dur: 1.5, vol: 0.35, f0: 900, f1: 120, wet: true }); break;
      case 'aim': T({ f0: 180, f1: 980, dur: 1.1, vol: 0.13, type: 'sawtooth' }); break;
      case 'beam': T({ f0: 88, f1: 74, dur: 2.5, vol: 0.32, type: 'sawtooth' }); N({ dur: 2.5, vol: 0.2, f0: 2600, f1: 1300 }); break;
      case 'condense': T({ f0: 40, f1: 640, dur: 2.6, vol: 0.28, attack: 1.4 }); N({ dur: 2.7, vol: 0.2, f0: 180, f1: 5200, wet: true }); break;
      case 'bloom': [0, 2, 4, 7, 9].forEach((k) => this.chime(k, 0.13)); N({ dur: 1.2, vol: 0.15, f0: 6000, f1: 900, wet: true }); break;
      case 'awaken': [62, 65, 69, 74, 77, 81].forEach((n, i) => this.bell(n, t + i * 0.13, 0.2, this.verb)); break;
    }
  }
}
