// 主選單：遊戲卡片（名稱、玩法圖示、最高分），全部可用手勢指向停留或捏一下選取
import { Scene } from '../core/scenes.js';
import { GAMES } from '../games/registry.js';
import { icon } from './icons.js';
import { fmt } from './dom.js';

export class MenuScene extends Scene {
  enter() {
    const { app } = this;
    const best = app.store.data.best;
    const achCount = Object.keys(app.store.data.achievements).length;
    const achTotal = app.achievements.total ? app.achievements.total() : 0;
    const modeNote = app.inputMode === 'pointer'
      ? '<p class="mode-note">目前為觸控／滑鼠模式　<button class="btn btn-mini" data-act="retry-cam">改用鏡頭</button></p>' : '';
    this.mount(`
      <header class="menu-head">
        <div class="menu-logo"><b>手勢遊樂場</b><small>HAND ARCADE</small></div>
        <div class="menu-tools">
          <button class="btn btn-icon" data-act="ach" aria-label="成就">🏆<span class="badge">${achCount}${achTotal ? '/' + achTotal : ''}</span></button>
          <button class="btn btn-icon" data-act="settings" aria-label="設定">⚙️</button>
        </div>
      </header>
      ${modeNote}
      <p class="menu-tip">☝️ 食指指向卡片停留 1 秒，或 🤏 捏一下，即可選擇</p>
      <div class="game-grid">
        ${GAMES.map((g, i) => `
          <button class="game-card glass" data-game="${g.id}" style="--gc:${g.color};--i:${i}">
            <span class="card-icon">${icon(g.icon, g.color)}</span>
            <span class="card-body">
              <span class="card-en">${g.en}</span>
              <span class="card-name">${g.name}</span>
              <span class="card-how">${g.how}</span>
              <span class="card-best">最高分 <b>${fmt(best[g.id] || 0)}</b></span>
            </span>
          </button>`).join('')}
      </div>
      <footer class="menu-foot">
        <button class="btn" data-act="tutorial">✋ 手勢教學</button>
        <button class="btn" data-act="calibrate">🎯 鏡頭校正</button>
      </footer>`, 'scene-menu');

    for (const card of this.$$('[data-game]')) {
      this.listen(card, 'click', () => app.scenes.go(card.dataset.game));
    }
    this.listen(this.$('[data-act=settings]'), 'click', () => app.settingsPanel.open());
    this.listen(this.$('[data-act=ach]'), 'click', () => app.scenes.go('achievements'));
    this.listen(this.$('[data-act=tutorial]'), 'click', () => app.scenes.go('tutorial'));
    this.listen(this.$('[data-act=calibrate]'), 'click', () => app.scenes.go('calibrate', { next: 'menu' }));
    const rc = this.$('[data-act=retry-cam]');
    if (rc) this.listen(rc, 'click', () => app.scenes.go('loading'));
    app.audio.music('menu');
    app.bg.setTint([34, 230, 255]);
  }
}
