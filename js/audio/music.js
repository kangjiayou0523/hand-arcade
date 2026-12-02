// 背景音樂曲目定義：每首曲子由節奏型、和弦進行、低音、琶音與（種子產生的）旋律組成
// 所有聲音在 audio.js 中即時合成

// 可重複的亂數，讓每次產生的旋律都一樣
function rng(seed) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

/** 依音階級數產生旋律：以級進為主，偶爾跳進，長度 bars*16 */
function melody(seed, bars, density = 0.45, range = 9) {
  const r = rng(seed);
  const out = [];
  let deg = 4;
  for (let i = 0; i < bars * 16; i++) {
    const strong = i % 4 === 0;
    if (r() < (strong ? density + 0.25 : density * 0.6)) {
      const step = r() < 0.75 ? (r() < 0.5 ? -1 : 1) : (r() < 0.5 ? -3 : 3);
      deg = Math.max(0, Math.min(range, deg + step));
      // 句尾回到主音
      if (i % 32 === 28) deg = 7;
      out.push(deg);
    } else out.push('.');
  }
  return out;
}

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const X = 1, x = 0.55, o = 0;

export const TRACKS = {
  // 主選單：慢速合成波，Am - F - C - G
  menu: {
    bpm: 100, root: 57, scale: MINOR, prog: [0, -4, 3, -2], minorChords: [0], pad: true, delay: 0.35,
    lead: true, leadType: 'triangle', arpType: 'triangle', arpCut: 1800,
    pat: {
      kick: [X, o, o, o, o, o, o, o, X, o, o, x, o, o, o, o],
      snare: [o, o, o, o, X, o, o, o, o, o, o, o, X, o, o, o],
      hat: [o, o, x, o, o, o, x, o, o, o, x, o, o, o, x, x],
      bass: [0, '.', '.', 0, '.', '.', 12, '.', 0, '.', '.', 0, '.', 7, '.', '.'],
      arp: [0, 1, 2, 3, 2, 1, 0, 1, 0, 1, 2, 3, 2, 1, 2, 1],
      lead: melody(11, 4, 0.22),
    },
  },
  // 切水果：128 BPM 四拍底鼓，Em 能量感
  fruit: {
    bpm: 128, root: 52, scale: MINOR, prog: [0, -4, -2, -7], minorChords: [0, 3], openHat: true, delay: 0.2,
    lead: true, leadType: 'square', arpType: 'sawtooth', arpCut: 3000, bassType: 'sawtooth', bassCut: 900,
    pat: {
      kick: [X, o, o, o, X, o, o, o, X, o, o, o, X, o, o, o],
      snare: [o, o, o, o, X, o, o, o, o, o, o, o, X, o, o, x],
      hat: [x, x, X, x, x, x, X, x, x, x, X, x, x, x, X, x],
      bass: ['.', '.', 0, '.', '.', '.', 0, '.', '.', '.', 0, '.', '.', '.', 12, 0],
      arp: [0, 2, 3, 1, 0, 2, 3, 1, 0, 2, 3, 1, 4, 2, 3, 1],
      lead: melody(29, 4, 0.35),
    },
  },
  // 打磚塊：晶片音樂風，Cm
  breakout: {
    bpm: 120, root: 48, scale: MINOR, prog: [0, 3, -4, -2], minorChords: [0, 1], delay: 0.18,
    lead: true, leadType: 'square', arpType: 'square', arpCut: 4000, bassType: 'square', bassCut: 1200, bassLen: 1.2,
    pat: {
      kick: [X, o, o, o, o, o, X, o, X, o, o, o, o, o, o, o],
      snare: [o, o, o, o, X, o, o, o, o, o, o, o, X, o, o, o],
      hat: [X, o, x, o, X, o, x, o, X, o, x, o, X, o, x, x],
      bass: [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 7, 7, 10, 12],
      arp: [0, 1, 2, 1, 0, 1, 2, 3, 0, 1, 2, 1, 3, 2, 1, 0],
      lead: melody(47, 4, 0.4),
    },
  },
  // 泡泡：輕快彈跳，F 大調
  bubbles: {
    bpm: 112, root: 53, scale: MAJOR, prog: [0, 5, -3, 7], minorChords: [1, 2], swing: 0.12, pad: true, delay: 0.4,
    lead: true, leadType: 'sine', arpType: 'triangle', arpCut: 2200, bassType: 'triangle', bassCut: 600,
    pat: {
      kick: [X, o, o, o, o, o, x, o, X, o, o, o, o, o, o, o],
      snare: [o, o, o, o, X, o, o, o, o, o, o, o, X, o, o, o],
      hat: [o, o, x, o, o, o, x, o, o, o, x, o, o, x, x, o],
      bass: [0, '.', 7, '.', 12, '.', 7, '.', 0, '.', 7, '.', 12, '.', 4, '.'],
      arp: [0, 2, 1, 3, 0, 2, 1, 3, 2, 0, 3, 1, 2, 0, 3, 1],
      lead: melody(83, 4, 0.3),
    },
  },
  // 猜拳：嘻哈節奏，Dm 張力
  rps: {
    bpm: 92, root: 50, scale: MINOR, prog: [0, 0, -2, -4], minorChords: [0, 1], swing: 0.16, delay: 0.25,
    lead: true, leadType: 'triangle', arpType: 'square', arpCut: 1600, bassType: 'sawtooth', bassCut: 500, bassLen: 2.5,
    pat: {
      kick: [X, o, o, x, o, o, o, o, o, o, X, o, o, o, o, o],
      snare: [o, o, o, o, X, o, o, o, o, o, o, o, X, o, o, x],
      hat: [x, o, x, o, x, o, x, x, x, o, x, o, x, o, x, o],
      bass: [0, '.', '.', '.', '.', '.', '.', 0, '.', '.', 0, '.', '.', '.', 3, '.'],
      arp: ['.', '.', 0, '.', '.', '.', 2, '.', '.', '.', 1, '.', '.', '.', 3, '.'],
      lead: melody(5, 4, 0.18, 7),
    },
  },
  // 畫畫：夢幻慢板，E♭ 大調
  paint: {
    bpm: 84, root: 51, scale: MAJOR, prog: [0, 7, 9, 5], minorChords: [2], pad: true, delay: 0.55,
    lead: true, leadType: 'sine', arpType: 'sine', arpCut: 1500, bassType: 'sine', bassCut: 400, bassLen: 3,
    chordTones: [0, 4, 7, 11],
    pat: {
      kick: [x, o, o, o, o, o, o, o, o, o, x, o, o, o, o, o],
      hat: [o, o, o, o, x, o, o, o, o, o, o, o, x, o, o, o],
      bass: [0, '.', '.', '.', '.', '.', '.', '.', 7, '.', '.', '.', '.', '.', '.', '.'],
      arp: [0, '.', 1, '.', 2, '.', 3, '.', 2, '.', 1, '.', 3, '.', 2, '.'],
      lead: melody(61, 4, 0.12),
    },
  },
  // 結算：溫和的勝利氛圍
  result: {
    bpm: 96, root: 55, scale: MAJOR, prog: [0, 5, -3, -5], minorChords: [1], pad: true, delay: 0.4,
    arpType: 'triangle', arpCut: 2000, bassType: 'triangle', bassCut: 500,
    pat: {
      kick: [X, o, o, o, o, o, o, o, X, o, o, o, o, o, o, o],
      hat: [o, o, x, o, o, o, x, o, o, o, x, o, o, o, x, o],
      bass: [0, '.', '.', '.', 7, '.', '.', '.', 0, '.', '.', '.', 7, '.', '.', '.'],
      arp: [0, 1, 2, 3, 2, 1, 0, 1, 0, 1, 2, 3, 2, 3, 2, 1],
    },
  },
};
