// 成就與紀錄頁
import { Scene } from '../core/scenes.js';
import { ACHIEVEMENTS } from '../systems/achievements.js';
import { GAMES } from '../games/registry.js';
import { fmt } from './dom.js';

export class AchievementsScene extends Scene {
  enter() {
    const { app } = this;
    const d = app.store.data;
    const got = d.achievements;
    const n = app.achievements.count();
    const st = d.stats;
    const date = (ts) => { const x = new Date(ts); return `${x.getFullYear()}/${x.getMonth() + 1}/${x.getDate()}`; };
    this.mount(`
      <header class="menu-head">
        <button class="btn" data-act="back">← 返回</button>
        <h2 class="page-title">🏆 成就與紀錄</h2>
      </header>
      <div class="ach-summary glass">
        <div class="ach-ring" style="--p:${n / ACHIEVEMENTS.length}"><b>${n}</b><small>/ ${ACHIEVEMENTS.length}</small></div>
        <div class="ach-stats">
          ${GAMES.map((g) => `<div><span style="color:${g.color}">${g.name}</span><b>${fmt(d.best[g.id] || 0)}</b></div>`).join('')}
          <div><span>累計遊玩</span><b>${st.plays || 0} 局</b></div>
          <div><span>切開水果</span><b>${fmt(st.fruitsCut || 0)}</b></div>
          <div><span>捏破泡泡</span><b>${fmt(st.bubblesPopped || 0)}</b></div>
          <div><span>猜拳最佳連勝</span><b>${st.rpsBestRoundStreak || 0} 局</b></div>
        </div>
      </div>
      <div class="ach-grid">
        ${ACHIEVEMENTS.map((a, i) => `
          <div class="ach ${got[a.id] ? 'on' : ''}" style="--i:${i}">
            <span class="ach-ic">${got[a.id] ? a.icon : '🔒'}</span>
            <div><b>${a.name}</b><small>${a.desc}</small>${got[a.id] ? `<em>${date(got[a.id])} 解鎖</em>` : ''}</div>
          </div>`).join('')}
      </div>`, 'scene-ach');
    this.listen(this.$('[data-act=back]'), 'click', () => app.scenes.go('menu'));
  }
}
