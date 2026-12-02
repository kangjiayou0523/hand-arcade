// 存檔系統：設定、最高分、成就、統計，全部存在 localStorage
const KEY = 'handArcade.v1';

export const DEFAULT_SETTINGS = Object.freeze({
  quality: 'auto',        // low | medium | high | auto
  sensitivity: 0.5,       // 0~1：手勢確認速度與揮砍門檻
  smoothing: 0.5,         // 0~1：越大越平滑（One Euro minCutoff）
  skeleton: true,         // 顯示手部骨架
  camBrightness: 0.45,    // 鏡頭背景亮度 0~1
  camHidden: false,       // 完全隱藏鏡頭
  hand: 'right',          // left | right | both
  music: 0.55,
  sfx: 0.8,
  muted: false,
  vibrate: true,
});

function freshData() {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    best: {},             // gameId -> 最高分
    achievements: {},     // id -> 解鎖時間
    stats: {              // 累計統計
      plays: 0,
      played: {},         // gameId -> 遊玩次數
      fruitsCut: 0,
      bubblesPopped: 0,
      rpsRoundStreak: 0,
      rpsBestRoundStreak: 0,
      rpsMatchStreak: 0,
      rpsBestMatchStreak: 0,
      brickMaxLevel: 0,
    },
    tutorialDone: false,
    calibrated: false,
  };
}

let data = null;
let saveTimer = 0;
let storageOK = true;

function deepMerge(base, extra) {
  if (!extra || typeof extra !== 'object') return base;
  for (const k of Object.keys(extra)) {
    const v = extra[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') {
      deepMerge(base[k], v);
    } else if (k in base || typeof base === 'object') {
      base[k] = v;
    }
  }
  return base;
}

export const store = {
  load() {
    data = freshData();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) deepMerge(data, JSON.parse(raw));
    } catch (e) {
      storageOK = false;
      console.warn('[storage] 無法讀取存檔', e);
    }
    // 修正設定中不合法的值
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (typeof data.settings[k] !== typeof DEFAULT_SETTINGS[k]) data.settings[k] = DEFAULT_SETTINGS[k];
    }
    return data;
  },
  get data() { return data; },
  get settings() { return data.settings; },
  get ok() { return storageOK; },

  save(immediate = false) {
    clearTimeout(saveTimer);
    const run = () => {
      try { localStorage.setItem(KEY, JSON.stringify(data)); }
      catch (e) { storageOK = false; console.warn('[storage] 無法寫入存檔', e); }
    };
    if (immediate) run(); else saveTimer = setTimeout(run, 250);
  },

  setSetting(key, value) {
    data.settings[key] = value;
    this.save();
  },

  getBest(gameId) { return data.best[gameId] || 0; },
  /** 回傳是否為新紀錄 */
  submitScore(gameId, score) {
    const prev = data.best[gameId] || 0;
    if (score > prev) { data.best[gameId] = score; this.save(); return true; }
    return false;
  },

  resetAll() {
    const keepSettings = { ...DEFAULT_SETTINGS };
    data = freshData();
    data.settings = keepSettings;
    this.save(true);
  },
};
