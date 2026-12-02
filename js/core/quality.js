// 畫質控制：決定解析度、粒子上限、手部偵測頻率；「自動」會依 FPS 動態調整
const LEVELS = {
  low:    { dpr: 1,   particles: 250,  detectMs: 66, label: '低' },
  medium: { dpr: 1.5, particles: 700,  detectMs: 40, label: '中' },
  high:   { dpr: 2,   particles: 1600, detectMs: 0,  label: '高' },
};
const ORDER = ['low', 'medium', 'high'];

export class Quality {
  constructor(app) {
    this.app = app;
    this.autoLevel = 'medium';
    this.fpsAvg = 60;
    this.lowTime = 0;
    this.highTime = 0;
    this.listeners = [];
  }

  get mode() { return this.app.store.settings.quality; }
  get level() { return this.mode === 'auto' ? this.autoLevel : this.mode; }
  get cfg() { return LEVELS[this.level] || LEVELS.medium; }
  get dpr() { return Math.min(window.devicePixelRatio || 1, this.cfg.dpr); }
  get particleCap() { return this.cfg.particles; }
  get detectMs() {
    // 偵測太慢時自動拉長間隔，避免拖累繪製
    const lat = this.app.tracker ? this.app.tracker.latency : 0;
    return Math.max(this.cfg.detectMs, lat * 1.6);
  }

  onChange(fn) { this.listeners.push(fn); }
  _changed() { for (const fn of this.listeners) fn(this.level); }

  set(mode) {
    this.app.store.setSetting('quality', mode);
    this._changed();
  }

  /** 每幀回報 FPS；自動模式下調整等級 */
  sample(dt) {
    if (dt <= 0 || dt > 0.25) return;
    this.fpsAvg = this.fpsAvg * 0.95 + (1 / dt) * 0.05;
    if (this.mode !== 'auto' || document.hidden) return;
    const i = ORDER.indexOf(this.autoLevel);
    if (this.fpsAvg < 46) { this.lowTime += dt; this.highTime = 0; }
    else if (this.fpsAvg > 57) { this.highTime += dt; this.lowTime = 0; }
    else { this.lowTime = 0; this.highTime = 0; }
    if (this.lowTime > 2 && i > 0) {
      this.autoLevel = ORDER[i - 1]; this.lowTime = 0; this._changed();
    } else if (this.highTime > 8 && i < ORDER.length - 1) {
      this.autoLevel = ORDER[i + 1]; this.highTime = 0; this._changed();
    }
  }
}

export const QUALITY_LABEL = { auto: '自動', low: '低', medium: '中', high: '高' };
