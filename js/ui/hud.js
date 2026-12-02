// 遊戲中 HUD、暫停選單、結算畫面的 DOM 範本
import { fmt, esc } from './dom.js';

export function hudHTML({ lives = 0, time = false, elapsed = false, extra = '' } = {}) {
  return `
    <div class="hud">
      <div class="hud-left">
        <div class="hud-box hud-score"><small>分數</small><b data-hud="score">0</b></div>
        ${time ? '<div class="hud-box hud-time"><small>剩餘時間</small><b data-hud="time">60</b></div>' : ''}
        ${elapsed ? '<div class="hud-box hud-time"><small>時間</small><b data-hud="time">0:00</b></div>' : ''}
        ${extra}
      </div>
      <div class="hud-right">
        ${lives ? `<div class="hud-box hud-lives" data-hud="lives">${'<i class="heart"></i>'.repeat(lives)}</div>` : ''}
        <button class="btn btn-icon hud-pause" data-act="pause" data-nopinch aria-label="暫停">❚❚</button>
      </div>
    </div>
    <div class="countdown" data-hud="countdown" hidden></div>`;
}

export function pauseHTML() {
  return `
    <div class="modal-back pause-modal" hidden>
      <div class="panel glass modal-panel">
        <h2>⏸ 暫停中</h2>
        <p class="muted small">用手指向按鈕停留 1 秒，或捏一下選擇</p>
        <div class="btn-col">
          <button class="btn btn-primary btn-xl" data-act="resume">▶ 繼續遊戲</button>
          <button class="btn" data-act="restart">↻ 重新開始</button>
          <button class="btn" data-act="settings">⚙️ 設定</button>
          <button class="btn" data-act="menu">⌂ 回主選單</button>
        </div>
      </div>
    </div>`;
}

export function resultHTML({ title, score, best, isNew, lines = [], color = '#22e6ff', extraHTML = '' }) {
  return `
    <div class="modal-back result-modal">
      <div class="panel glass modal-panel result-panel" style="--rc:${color}">
        <p class="result-title">${esc(title)}</p>
        ${isNew ? '<div class="new-record">🎉 新紀錄！</div>' : ''}
        <div class="result-score" data-count="${score}">0</div>
        <p class="result-best">最高紀錄 <b>${fmt(best)}</b></p>
        ${lines.length ? `<ul class="result-lines">${lines.map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join('')}</ul>` : ''}
        ${extraHTML}
        <div class="btn-row">
          <button class="btn btn-primary btn-xl" data-act="again">↻ 再玩一次</button>
          <button class="btn btn-xl" data-act="menu">⌂ 回主選單</button>
        </div>
      </div>
    </div>`;
}

/** 分數數字滾動動畫 */
export function countUp(el, to, dur = 900) {
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(to * e);
    if (k < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
