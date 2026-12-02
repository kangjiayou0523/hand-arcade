// 成就系統：20 個成就，解鎖時跳出通知並存檔
import { GAMES } from '../games/registry.js';

export const ACHIEVEMENTS = [
  { id: 'tutorial', icon: '🎓', name: '手勢入門', desc: '完成手勢教學' },
  { id: 'calibrate', icon: '🎯', name: '準備就緒', desc: '完成鏡頭校正' },
  { id: 'first_slice', icon: '🍉', name: '初次切開', desc: '第一次切開水果' },
  { id: 'fruit_100', icon: '🔪', name: '水果殺手', desc: '單局切開 100 個水果' },
  { id: 'fruit_500', icon: '⚔️', name: '光刃大師', desc: '切水果單局拿到 500 分' },
  { id: 'combo_10', icon: '🔥', name: '十連斬', desc: '切水果達成 10 連擊' },
  { id: 'no_bomb_60', icon: '💣', name: '排雷專家', desc: '不切到炸彈撐過 60 秒' },
  { id: 'dual_slice', icon: '🙌', name: '雙刀流', desc: '雙手模式中兩手同時切到水果' },
  { id: 'brick_first', icon: '🧱', name: '破壞開始', desc: '打破第一塊磚' },
  { id: 'brick_power', icon: '🎁', name: '道具收藏家', desc: '打磚塊單局拿到 4 種道具' },
  { id: 'brick_all', icon: '🏰', name: '磚塊終結者', desc: '打完所有磚塊關卡' },
  { id: 'bubble_50', icon: '🫧', name: '泡泡大師', desc: '單局捏破 50 個泡泡' },
  { id: 'bubble_gold', icon: '⭐', name: '金光閃閃', desc: '單局捏破 10 個金色泡泡' },
  { id: 'bubble_clean', icon: '🧼', name: '一塵不染', desc: '捏破 30 個以上泡泡且沒碰到黑色泡泡' },
  { id: 'rps_win', icon: '🤖', name: '打敗小霓', desc: '贏得一場猜拳對決' },
  { id: 'rps_5', icon: '👑', name: '猜拳之王', desc: '猜拳連續贏 5 局' },
  { id: 'paint_first', icon: '🎨', name: '空中畫家', desc: '完成一幅空中畫作' },
  { id: 'paint_save', icon: '💾', name: '典藏作品', desc: '把作品存成 PNG' },
  { id: 'all_games', icon: '🕹️', name: '全能玩家', desc: '每個遊戲都玩過' },
  { id: 'play_10', icon: '🏅', name: '常客', desc: '累計遊玩 10 局' },
];

export class Achievements {
  constructor(app) {
    this.app = app;
    this.map = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
  }

  total() { return ACHIEVEMENTS.length; }
  count() { return Object.keys(this.app.store.data.achievements).filter((k) => this.map[k]).length; }
  has(id) { return !!this.app.store.data.achievements[id]; }

  unlock(id) {
    const a = this.map[id];
    if (!a || this.has(id)) return false;
    const { app } = this;
    app.store.data.achievements[id] = Date.now();
    app.store.save();
    app.toasts.show({ icon: a.icon, title: '成就解鎖！', text: `${a.name}　—　${a.desc}`, kind: 'ach' });
    app.audio.sfx('achievement');
    app.fx.vibrate([30, 50, 30, 50, 60]);
    return true;
  }

  /** 每局開始時記錄遊玩次數 */
  recordPlay(gameId) {
    const st = this.app.store.data.stats;
    st.plays = (st.plays || 0) + 1;
    st.played[gameId] = (st.played[gameId] || 0) + 1;
    this.app.store.save();
    if (GAMES.every((g) => st.played[g.id])) this.unlock('all_games');
    if (st.plays >= 10) this.unlock('play_10');
  }

  onGameOver() { this.app.store.save(); }
}
