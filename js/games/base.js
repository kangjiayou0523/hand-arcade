// 所有小遊戲的共用流程：開始倒數 → 遊戲中（HUD）→ 暫停 → 結算畫面
import { Scene } from '../core/scenes.js';
import { hudHTML, pauseHTML, resultHTML, countUp } from '../ui/hud.js';
import { fmt } from '../ui/dom.js';
import { GAME_MAP } from './registry.js';

export class BaseGame extends Scene {
  constructor(app) {
    super(app);
    this.isGame = true;
    this.state = 'intro';        // intro | countdown | play | over
    this.score = 0;
    this.lives = 0;
    this.maxLives = 0;
    this.time = 0;               // 已遊玩秒數
    this.timeLimit = 0;          // 0 = 不限時
    this.showCursor = false;
    this.music = 'menu';
    this.tint = [34, 230, 255];
    this.hudOpts = {};
    this.countT = 0;
  }

  get id() { return 'base'; }
  get meta() { return GAME_MAP[this.id] || { name: '', color: '#22e6ff' }; }
  get W() { return this.app.engine.W; }
  get H() { return this.app.engine.H; }

  /** 子類別：建立遊戲物件 */
  setup() {}
  /** 子類別：每幀更新（只在 play 狀態） */
  tick() {}
  /** 子類別：繪製 */
  render() {}
  /** 子類別：遊戲開始（倒數結束時） */
  begin() {}
  /** 子類別：額外的 HUD HTML */
  extraHUD() { return ''; }
  /** 子類別：遊戲開始前的說明面板，回傳 HTML，空字串則直接倒數 */
  introHTML() { return ''; }

  enter(params = {}) {
    const { app } = this;
    this.params = params;
    app.fx.reset();
    app.paused = false;
    app.timeScale = 1;
    this.mount(`
      <div class="game-layer">
        ${hudHTML({ lives: this.maxLives, time: !!this.timeLimit, elapsed: !this.timeLimit && this.showElapsed !== false, extra: this.extraHUD() })}
        <div class="game-dom"></div>
        ${pauseHTML()}
        <div class="result-slot"></div>
        <div class="intro-slot"></div>
      </div>`, `scene-game game-${this.id}`);
    this.hud = {
      score: this.$('[data-hud=score]'),
      time: this.$('[data-hud=time]'),
      lives: this.$('[data-hud=lives]'),
      countdown: this.$('[data-hud=countdown]'),
    };
    this.gameDom = this.$('.game-dom');
    this.pauseEl = this.$('.pause-modal');
    this.listen(this.$('[data-act=pause]'), 'click', () => this.pause());
    this.listen(this.pauseEl, 'click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act;
      if (act === 'resume') this.resume();
      else if (act === 'restart') this.restart();
      else if (act === 'settings') app.settingsPanel.open();
      else if (act === 'menu') this.toMenu();
    });
    app.bg.setTint(this.tint);
    app.audio.music(this.music);
    this.setup(params);
    this._played = false;
    const intro = params.again ? '' : this.introHTML();
    if (intro) this.showIntro(intro);
    else this.startCountdown();
  }

  showIntro(html) {
    const slot = this.$('.intro-slot');
    this.state = 'intro';
    this.showCursor = true;
    slot.innerHTML = `<div class="modal-back intro-modal"><div class="panel glass modal-panel intro-panel" style="--rc:${this.meta.color}">
      <p class="result-title">${this.meta.name}</p>${html}</div></div>`;
    this.listen(slot, 'click', (e) => {
      const b = e.target.closest('[data-start]');
      if (!b) return;
      this.onIntroChoice && this.onIntroChoice(b.dataset.start);
      slot.innerHTML = '';
      this.startCountdown();
    });
  }

  startCountdown() {
    this.state = 'countdown';
    this.showCursor = false;
    this.countT = 3.6;
    this._lastCount = 0;
    this.hud.countdown.hidden = false;
  }

  _updateCountdown(dt) {
    this.countT -= dt;
    const n = Math.ceil(this.countT - 0.6);
    const label = n > 0 ? String(n) : '開始！';
    if (label !== this._lastCount) {
      this._lastCount = label;
      const c = this.hud.countdown;
      c.textContent = label;
      c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
      this.app.audio.sfx(n > 0 ? 'count' : 'go');
    }
    if (this.countT <= 0) {
      this.hud.countdown.hidden = true;
      this.state = 'play';
      this.time = 0;
      if (!this._played) {
        this._played = true;
        this.app.achievements.recordPlay && this.app.achievements.recordPlay(this.id);
      }
      this.begin();
    }
  }

  update(dt, realDt) {
    if (this.state === 'countdown') this._updateCountdown(realDt);
    else if (this.state === 'play') {
      this.time += dt;
      this.tick(dt, realDt);
      if (this.timeLimit && this.hud.time) {
        const left = Math.max(0, Math.ceil(this.timeLimit - this.time));
        if (left !== this._lastLeft) {
          this._lastLeft = left;
          this.hud.time.textContent = left;
          this.hud.time.parentElement.classList.toggle('warn', left <= 10);
          if (left <= 5 && left > 0) this.app.audio.sfx('tick');
        }
        if (this.time >= this.timeLimit) this.finish();
      } else if (this.hud.time) {
        // 不限時的遊戲顯示已遊玩時間
        const sec = Math.floor(this.time);
        if (sec !== this._lastLeft) {
          this._lastLeft = sec;
          this.hud.time.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
        }
      }
    } else if (this.state === 'intro' || this.state === 'over') {
      this.idle && this.idle(dt);
    }
  }

  draw(ctx, W, H) { this.render(ctx, W, H); }

  addScore(n, x, y, color) {
    this.score = Math.max(0, this.score + n);
    if (this.hud.score) {
      this.hud.score.textContent = fmt(this.score);
      const box = this.hud.score.parentElement;
      box.classList.remove('bump'); void box.offsetWidth; box.classList.add('bump');
    }
    if (x !== undefined) this.app.fx.floatText(x, y, (n > 0 ? '+' : '') + n, color || (n > 0 ? '#ffe14d' : '#ff4d6a'), n >= 50 ? 34 : 26);
  }

  setLives(n) {
    this.lives = n;
    if (!this.hud.lives) return;
    const hearts = this.hud.lives.querySelectorAll('.heart');
    hearts.forEach((h, i) => h.classList.toggle('lost', i >= n));
    this.hud.lives.classList.remove('shake'); void this.hud.lives.offsetWidth; this.hud.lives.classList.add('shake');
  }

  pause() {
    if (this.state === 'over' || this.app.paused) return;
    this.app.paused = true;
    this.pauseEl.hidden = false;
    this.app.audio.duck && this.app.audio.duck(true);
    this.app.audio.sfx('pause');
    this.onPause();
  }

  resume() {
    if (!this.app.paused) return;
    this.app.paused = false;
    this.pauseEl.hidden = true;
    this.app.audio.duck && this.app.audio.duck(false);
    this.onResume();
  }

  restart() {
    this.app.paused = false;
    this.app.scenes.go(this.id, { ...this.params, again: true });
  }

  toMenu() {
    this.app.paused = false;
    this.app.scenes.go('menu');
  }

  /** 遊戲結束：存分數、檢查成就、顯示結算 */
  finish({ title = '遊戲結束', lines = [], win = null, extraHTML = '' } = {}) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.showCursor = true;
    const { app } = this;
    app.timeScale = 1;
    const isNew = app.store.submitScore(this.id, this.score) && this.score > 0;
    const best = app.store.getBest(this.id);
    this.onFinish && this.onFinish();
    app.achievements.onGameOver && app.achievements.onGameOver(this.id, this);
    app.audio.sfx(win === false ? 'lose' : 'win');
    app.audio.music('result');
    setTimeout(() => {
      if (!this.root) return;
      const slot = this.$('.result-slot');
      slot.innerHTML = resultHTML({ title, score: this.score, best, isNew, lines, color: this.meta.color, extraHTML });
      countUp(slot.querySelector('.result-score'), this.score);
      this.listen(slot, 'click', (e) => {
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act === 'again') this.restart();
        else if (act === 'menu') this.toMenu();
        else if (act && this.onResultAction) this.onResultAction(act, e);
      });
      if (isNew) {
        app.fx.burst(this.W / 2, this.H * 0.35, 80, { colors: ['#ffe14d', '#ff3dd8', '#22e6ff', '#fff'], speed: 700, life: 1.4, g: 500, size: 5, type: 2, glow: false });
      }
    }, 650);
  }

  exit() {
    this.app.paused = false;
    this.app.timeScale = 1;
    this.app.fx.reset();
    this.app.audio.duck && this.app.audio.duck(false);
    this.cleanup && this.cleanup();
  }
}
