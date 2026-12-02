// 遊戲迴圈：繪製（requestAnimationFrame，目標 60fps）與手部偵測（獨立排程、頻率可調）分開執行
import { drawSkeleton, drawTrail, drawCursor } from '../fx/handfx.js';

export class Engine {
  constructor(app) {
    this.app = app;
    this.running = false;
    this.last = 0;
    this.time = 0;            // 遊戲時間（秒）
    this.fps = 60;
    this.frames = 0;
    this.fpsT = 0;
    this.detectTimer = 0;
    this.detectCount = 0;
    this.detectHz = 0;
    this.lastDetectAt = 0;
    this.W = innerWidth;
    this.H = innerHeight;
    this.resize();
  }

  resize() {
    const { app } = this;
    this.W = innerWidth;
    this.H = innerHeight;
    const dpr = app.quality.dpr;
    for (const c of [app.dom.game, app.dom.hands]) {
      c.width = Math.round(this.W * dpr);
      c.height = Math.round(this.H * dpr);
    }
    app.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    app.hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    app.bg.resize();
    if (app.camera && app.camera.ready) app.input.updateMapping(app.dom.video, this.W, this.H);
    const s = app.scenes.current;
    if (s && s.resize) s.resize(this.W, this.H);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this._frame);
    this._scheduleDetect();
  }

  stop() {
    this.running = false;
    clearTimeout(this.detectTimer);
  }

  _scheduleDetect() {
    clearTimeout(this.detectTimer);
    if (!this.running) return;
    const ms = Math.max(8, this.app.quality.detectMs);
    this.detectTimer = setTimeout(this._detect, ms);
  }

  _detect = () => {
    const { app } = this;
    if (!this.running) return;
    const now = performance.now();
    if (app.inputMode === 'camera' && app.camera.ready && app.tracker.status === 'ready' && !document.hidden) {
      const res = app.tracker.detect(app.dom.video, now);
      if (res) {
        this.detectCount++;
        this.lastDetectAt = now;
        app.input.ingestMediaPipe(res, now / 1000);
      }
    }
    this._scheduleDetect();
  };

  _frame = (ts) => {
    if (!this.running) return;
    requestAnimationFrame(this._frame);
    const { app } = this;
    let dt = (ts - this.last) / 1000;
    this.last = ts;
    if (dt <= 0) return;
    const rawDt = dt;
    dt = Math.min(dt, 1 / 20);
    const tNow = ts / 1000;

    // FPS 統計
    this.frames++;
    this.fpsT += rawDt;
    if (this.fpsT >= 0.5) {
      this.fps = this.frames / this.fpsT;
      this.detectHz = this.detectCount / this.fpsT;
      this.frames = 0; this.fpsT = 0; this.detectCount = 0;
    }
    app.quality.sample(rawDt);

    // 模擬輸入在每個繪製幀產生一次資料
    if (app.synthetic) app.input.ingest(app.synthetic.produce(tNow), tNow);
    app.input.update(dt, tNow);

    const scene = app.scenes.current;
    const paused = app.paused;
    const sdt = paused ? 0 : dt * app.timeScale;
    this.time += sdt;

    app.bg.draw(dt);
    app.fx.update(sdt, dt);

    const ctx = app.ctx;
    ctx.save();
    ctx.clearRect(0, 0, this.W, this.H);
    const sh = app.fx.shakeOffset();
    ctx.translate(sh.x, sh.y);
    if (scene && !app.scenes.busy) {
      try {
        if (!paused) scene.update(sdt, dt);
        scene.draw(ctx, this.W, this.H);
      } catch (e) {
        console.error('[engine] 場景錯誤', e);
      }
    }
    app.fx.drawWorld(ctx);
    ctx.restore();

    // 最上層：骨架、尾跡、游標
    const h = app.hctx;
    h.clearRect(0, 0, this.W, this.H);
    app.fx.drawScreen(h, this.W, this.H);
    const settings = app.store.settings;
    for (const hand of app.input.hands) {
      if (!hand.present) continue;
      if (settings.skeleton) drawSkeleton(h, hand, app.inputMode === 'camera' ? 1 : 0.55);
      if (!scene || scene.trails !== false) drawTrail(h, app.input, hand, tNow, hand.color, scene && scene.trailBoost || 1);
    }
    if (scene && scene.drawOverlay) scene.drawOverlay(h, this.W, this.H);
    const prim = app.input.primary();
    if (prim && app.dwell && (app.paused || !scene || scene.showCursor)) {
      drawCursor(h, prim, app.dwell.progress, tNow);
    }
    app.dwell && app.dwell.update(dt, tNow);
    app.hud && app.hud.frame && app.hud.frame(dt, tNow);
  };
}
