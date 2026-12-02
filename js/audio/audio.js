// 聲音系統：全部用 Web Audio 即時合成，不使用任何音檔
// - 背景音樂：步進音序器（16 分音符、前瞻排程），每個場景有不同的曲子
// - 音效：振盪器＋雜訊＋濾波器合成
import { TRACKS } from './music.js';

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

export class AudioEngine {
  constructor(app) {
    this.app = app;
    this.ctx = null;
    this.unlocked = false;
    this.track = null;
    this.trackName = null;
    this.wanted = null;
    this.step = 0;
    this.nextTime = 0;
    this.timer = 0;
    this.lastSfx = {};
  }

  /** 第一次點擊時呼叫（瀏覽器規定使用者互動後才能播放聲音） */
  unlock() {
    if (this.ctx) { this.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) { console.warn('[audio] 無法建立 AudioContext', e); return; }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    this.master.connect(comp).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.duckGain = ctx.createGain();
    this.musicBus.connect(this.duckGain).connect(this.master);
    this.sfxBus.connect(this.master);
    // 簡易殘響（回授延遲），讓合成器更有空間感
    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = 0.28;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2400;
    this.delaySend = ctx.createGain(); this.delaySend.gain.value = 0.6;
    this.delaySend.connect(this.delay); this.delay.connect(dl).connect(fb).connect(this.delay);
    dl.connect(this.musicBus);
    // 白雜訊緩衝
    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // iOS：播放一段無聲來解鎖
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
    this.unlocked = true;
    this.applyVolumes();
    this.timer = setInterval(() => this._schedule(), 25);
    if (this.wanted !== undefined) this.music(this.wanted);
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = this.app.store.settings;
    const t = this.ctx.currentTime;
    const m = s.muted ? 0 : s.music;
    const f = s.muted ? 0 : s.sfx;
    this.musicBus.gain.setTargetAtTime(m * m * 0.55, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(f * f * 0.9, t, 0.03);
  }

  duck(on) {
    if (!this.ctx) return;
    this.duckGain.gain.setTargetAtTime(on ? 0.25 : 1, this.ctx.currentTime, 0.15);
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume(); }

  // ================= 音樂 =================
  music(name) {
    this.wanted = name;
    if (!this.ctx) return;
    if (name === this.trackName) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    if (this.track) {
      const old = this.track;
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0, now + 0.6);
      setTimeout(() => old.gain.disconnect(), 900);
    }
    this.trackName = name;
    if (!name || !TRACKS[name]) { this.track = null; return; }
    const def = TRACKS[name];
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + 0.8);
    gain.connect(this.musicBus);
    const send = ctx.createGain(); send.gain.value = def.delay ?? 0.25;
    gain.connect(send).connect(this.delaySend);
    this.track = { def, gain, bar: 0 };
    this.step = 0;
    this.nextTime = now + 0.08;
  }

  _schedule() {
    if (!this.ctx || !this.track || this.ctx.state !== 'running') return;
    const def = this.track.def;
    const stepDur = 60 / def.bpm / 4;
    const horizon = this.ctx.currentTime + 0.12;
    if (this.nextTime < this.ctx.currentTime - 0.5) this.nextTime = this.ctx.currentTime + 0.02; // 分頁回來時避免補播
    while (this.nextTime < horizon) {
      this._playStep(def, this.step, this.nextTime, stepDur);
      this.step++;
      this.nextTime += stepDur * (this.step % 2 === 1 ? 1 + (def.swing || 0) : 1 - (def.swing || 0));
    }
  }

  _playStep(def, step, t, sd) {
    const out = this.track.gain;
    const s16 = step % 16;
    const bar = Math.floor(step / 16) % def.prog.length;
    const chord = def.prog[bar];               // 和弦根音（相對主音的半音）
    const root = def.root + chord;
    const P = def.pat;
    const at = (arr) => arr && arr[s16 % arr.length];
    if (at(P.kick)) {
      this.kick(t, out, at(P.kick));
      // 背景光暈跟著大鼓脈動
      const bg = this.app.bg;
      setTimeout(() => bg && bg.kick(0.12 * at(P.kick)), Math.max(0, (t - this.ctx.currentTime) * 1000));
    }
    if (at(P.snare)) this.snare(t, out, at(P.snare));
    if (at(P.hat)) this.hat(t, out, at(P.hat), s16 % 4 === 2 && def.openHat);
    const b = at(P.bass);
    if (b !== undefined && b !== null && b !== '.') {
      this.synth(t, out, { f: midi(root - 24 + b), type: def.bassType || 'sawtooth', dur: sd * (def.bassLen || 1.8), vol: 0.32, cutoff: def.bassCut || 700, env: 2.5 });
    }
    // 琶音：和弦內音
    const tones = def.minorChords && def.minorChords.includes(bar) ? [0, 3, 7, 12] : (def.chordTones || [0, 4, 7, 12]);
    const a = at(P.arp);
    if (a !== undefined && a !== null && a !== '.') {
      const n = root + 12 + tones[a % tones.length] + (a >= tones.length ? 12 : 0);
      this.synth(t, out, { f: midi(n), type: def.arpType || 'square', dur: sd * 0.9, vol: 0.1, cutoff: def.arpCut || 2600, env: 1.6, send: true });
    }
    // 主旋律（每小節依種子產生，固定可重複）
    if (def.lead && P.lead) {
      const li = P.lead[(bar * 16 + s16) % P.lead.length];
      if (li !== '.' && li !== undefined) {
        const scale = def.scale;
        const deg = Number(li);
        const n = def.root + 12 + scale[deg % scale.length] + 12 * Math.floor(deg / scale.length);
        this.synth(t, out, { f: midi(n), type: def.leadType || 'triangle', dur: sd * 2.2, vol: 0.13, cutoff: 3200, env: 1.2, vib: true, send: true });
      }
    }
    // 長音鋪底：每小節第一拍
    if (def.pad && s16 === 0) {
      const dur = sd * 16;
      for (const iv of tones.slice(0, 3)) this.pad(t, out, midi(root + iv), dur);
    }
  }

  // ================= 樂器 =================
  kick(t, out, v = 1) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    g.gain.setValueAtTime(0.9 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + 0.34);
  }

  snare(t, out, v = 1) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.38 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(f).connect(g).connect(out);
    n.start(t, Math.random() * 0.5); n.stop(t + 0.2);
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    og.gain.setValueAtTime(0.25 * v, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(og).connect(out); o.start(t); o.stop(t + 0.12);
  }

  hat(t, out, v = 1, open = false) {
    const ctx = this.ctx;
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7500;
    const g = ctx.createGain();
    const d = open ? 0.18 : 0.045;
    g.gain.setValueAtTime(0.13 * v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    n.connect(f).connect(g).connect(out);
    n.start(t, Math.random() * 0.5); n.stop(t + d + 0.02);
  }

  synth(t, out, { f, type = 'sawtooth', dur = 0.2, vol = 0.2, cutoff = 2000, env = 2, vib = false, send = false }) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.value = 4;
    flt.frequency.setValueAtTime(cutoff * env, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(80, cutoff * 0.4), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(flt).connect(g).connect(out);
    if (vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = 5.5; lg.gain.value = f * 0.006;
      l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    if (send && this.delaySend) g.connect(this.delaySend);
    o.start(t); o.stop(t + dur + 0.05);
  }

  pad(t, out, f, dur) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 1100; flt.Q.value = 0.5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + dur * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    flt.connect(g).connect(out);
    for (const det of [-9, 9]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      o.connect(flt); o.start(t); o.stop(t + dur + 0.05);
    }
  }

  // ================= 音效 =================
  _tone(f, f2, dur, { type = 'sine', vol = 0.3, t = 0, attack = 0.005, out = null } = {}) {
    const ctx = this.ctx;
    const st = ctx.currentTime + t;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, st);
    if (f2 && f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, st + dur);
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(vol, st + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    o.connect(g).connect(out || this.sfxBus);
    o.start(st); o.stop(st + dur + 0.02);
  }

  _noise(dur, { vol = 0.3, t = 0, type = 'bandpass', f = 2000, f2 = null, q = 1 } = {}) {
    const ctx = this.ctx;
    const st = ctx.currentTime + t;
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(f, st);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, st + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, st);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    n.connect(flt).connect(g).connect(this.sfxBus);
    n.start(st, Math.random() * 0.4); n.stop(st + dur + 0.02);
  }

  sfx(name, opts = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    // 同一音效太密集時略過，避免爆音
    const now = performance.now();
    const minGap = name === 'pop' || name === 'brick' || name === 'slice' ? 25 : 40;
    if (now - (this.lastSfx[name] || 0) < minGap) return;
    this.lastSfx[name] = now;
    const p = opts.pitch || 1;
    switch (name) {
      case 'hover': this._tone(1200, 1400, 0.05, { type: 'sine', vol: 0.05 }); break;
      case 'click': this._tone(880, 1320, 0.08, { type: 'square', vol: 0.08 }); this._tone(1760, 1760, 0.06, { vol: 0.05, t: 0.03 }); break;
      case 'count': this._tone(660, 660, 0.18, { type: 'square', vol: 0.12 }); break;
      case 'go': this._tone(880, 1760, 0.35, { type: 'square', vol: 0.12 }); this._tone(1320, 1320, 0.3, { type: 'triangle', vol: 0.12, t: 0.05 }); break;
      case 'tick': this._tone(1500, 1500, 0.05, { type: 'square', vol: 0.06 }); break;
      case 'pause': this._tone(700, 350, 0.18, { type: 'triangle', vol: 0.15 }); break;
      case 'slice':
        this._noise(0.16, { vol: 0.35, type: 'bandpass', f: 3500 * p, f2: 900, q: 1.2 });
        this._tone(900 * p, 2400 * p, 0.09, { type: 'sawtooth', vol: 0.05 });
        break;
      case 'splat': this._noise(0.2, { vol: 0.25, type: 'lowpass', f: 900, f2: 200, q: 2, t: 0.02 }); this._tone(180, 80, 0.12, { vol: 0.15, t: 0.02 }); break;
      case 'throw': this._noise(0.25, { vol: 0.08, type: 'bandpass', f: 400, f2: 1600, q: 2 }); break;
      case 'bomb':
        this._noise(1.1, { vol: 0.8, type: 'lowpass', f: 2000, f2: 60, q: 0.7 });
        this._tone(120, 30, 0.9, { type: 'sawtooth', vol: 0.5 });
        this._tone(60, 25, 1.2, { type: 'sine', vol: 0.6 });
        break;
      case 'miss': this._tone(300, 150, 0.25, { type: 'sawtooth', vol: 0.12 }); break;
      case 'launch': this._tone(400, 900, 0.15, { type: 'square', vol: 0.1 }); break;
      case 'paddle': this._tone(330, 330, 0.08, { type: 'square', vol: 0.14 }); this._tone(660, 660, 0.06, { type: 'square', vol: 0.06 }); break;
      case 'wall': this._tone(220, 220, 0.05, { type: 'square', vol: 0.06 }); break;
      case 'steel': this._tone(1800, 1700, 0.15, { type: 'triangle', vol: 0.1 }); this._tone(2700, 2600, 0.12, { type: 'sine', vol: 0.06 }); break;
      case 'brick': this._tone(520 * p, 1040 * p, 0.09, { type: 'square', vol: 0.12 }); this._noise(0.08, { vol: 0.12, f: 3000, q: 1 }); break;
      case 'power':
        [0, 4, 7, 12].forEach((s, i) => this._tone(midi(72 + s), midi(72 + s), 0.14, { type: 'square', vol: 0.09, t: i * 0.05 }));
        break;
      case 'lose_ball': this._tone(440, 110, 0.5, { type: 'sawtooth', vol: 0.15 }); break;
      case 'level':
        [0, 4, 7, 12, 16].forEach((s, i) => this._tone(midi(67 + s), midi(67 + s), 0.25, { type: 'triangle', vol: 0.14, t: i * 0.08 }));
        break;
      case 'pop':
        this._tone(500 * p, 1400 * p, 0.06, { type: 'sine', vol: 0.3 });
        this._noise(0.05, { vol: 0.15, type: 'highpass', f: 3000 });
        break;
      case 'gold':
        [0, 7, 12, 19].forEach((s, i) => this._tone(midi(79 + s), midi(79 + s), 0.18, { type: 'triangle', vol: 0.1, t: i * 0.04 }));
        break;
      case 'bad': this._tone(200, 70, 0.4, { type: 'sawtooth', vol: 0.2 }); this._noise(0.3, { vol: 0.2, type: 'lowpass', f: 600 }); break;
      case 'pinch_miss': this._tone(300, 260, 0.05, { type: 'sine', vol: 0.05 }); break;
      case 'chant': this._tone(523, 523, 0.15, { type: 'square', vol: 0.12 }); this._noise(0.08, { vol: 0.15, type: 'highpass', f: 2000 }); break;
      case 'chant_go': this._tone(784, 784, 0.3, { type: 'square', vol: 0.14 }); this._tone(1046, 1046, 0.3, { type: 'triangle', vol: 0.1 }); this._noise(0.15, { vol: 0.3, type: 'bandpass', f: 1800 }); break;
      case 'draw': this._tone(440, 440, 0.2, { type: 'triangle', vol: 0.12 }); this._tone(440, 415, 0.25, { type: 'triangle', vol: 0.1, t: 0.15 }); break;
      case 'round_win': [0, 4, 7].forEach((s, i) => this._tone(midi(72 + s), midi(72 + s), 0.2, { type: 'square', vol: 0.1, t: i * 0.07 })); break;
      case 'round_lose': [7, 3, 0].forEach((s, i) => this._tone(midi(64 + s), midi(64 + s), 0.25, { type: 'triangle', vol: 0.12, t: i * 0.1 })); break;
      case 'win':
        [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => this._tone(midi(67 + s), midi(67 + s), 0.22, { type: i % 2 ? 'triangle' : 'square', vol: 0.11, t: i * 0.09 }));
        break;
      case 'lose':
        [7, 6, 5, 0].forEach((s, i) => this._tone(midi(60 + s), midi(60 + s) * 0.98, 0.35, { type: 'sawtooth', vol: 0.09, t: i * 0.18 }));
        break;
      case 'clear': this._noise(0.6, { vol: 0.3, type: 'bandpass', f: 600, f2: 6000, q: 0.8 }); break;
      case 'pen': this._tone(1200, 1600, 0.04, { type: 'sine', vol: 0.05 }); break;
      case 'achievement':
        [0, 4, 7, 11, 14].forEach((s, i) => this._tone(midi(76 + s), midi(76 + s), 0.3, { type: 'triangle', vol: 0.1, t: i * 0.06 }));
        this._tone(midi(88), midi(88), 0.6, { type: 'sine', vol: 0.08, t: 0.3 });
        break;
      default: break;
    }
  }

  /** 畫畫時的筆刷沙沙聲（持續的濾波雜訊，音量隨速度） */
  penLevel(v) {
    if (!this.ctx) return;
    if (!this.penSrc && v > 0) {
      const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2500; f.Q.value = 1.5;
      const g = this.ctx.createGain(); g.gain.value = 0;
      n.connect(f).connect(g).connect(this.sfxBus);
      n.start();
      this.penSrc = n; this.penGain = g; this.penFilter = f;
    }
    if (this.penSrc) {
      const t = this.ctx.currentTime;
      this.penGain.gain.setTargetAtTime(v * 0.06, t, 0.05);
      this.penFilter.frequency.setTargetAtTime(1500 + v * 4000, t, 0.05);
      if (v <= 0) {
        if (!this.penStop) {
          this.penStop = setTimeout(() => {
            this.penStop = 0;
            if (this.penSrc) { this.penSrc.stop(); this.penSrc.disconnect(); this.penSrc = null; }
          }, 400);
        }
      } else if (this.penStop) { clearTimeout(this.penStop); this.penStop = 0; }
    }
  }
}
