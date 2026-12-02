// 遊戲清單（主選單卡片資料）
export const GAMES = [
  {
    id: 'fruit', name: '光刃切水果', en: 'LIGHT BLADE', color: '#3dff8c',
    desc: '用指尖快速揮過水果切開，小心炸彈！',
    how: '☝️ 快速揮動手指', icon: 'blade',
  },
  {
    id: 'breakout', name: '手掌打磚塊', en: 'PALM BREAKER', color: '#22e6ff',
    desc: '張開手掌左右移動擋板，打碎所有磚塊。',
    how: '🖐️ 張開手掌移動', icon: 'brick',
  },
  {
    id: 'bubbles', name: '泡泡捏捏樂', en: 'BUBBLE PINCH', color: '#ff3dd8',
    desc: '60 秒內捏破泡泡，金色加分、黑色扣分。',
    how: '🤏 用捏的戳破', icon: 'bubble',
  },
  {
    id: 'rps', name: '剪刀石頭布對決', en: 'RPS DUEL', color: '#ffe14d',
    desc: '和霓虹機器人「小霓」三戰兩勝！',
    how: '✊✌️🖐️ 比出手勢', icon: 'rps',
  },
  {
    id: 'paint', name: '空中畫畫', en: 'AIR PAINT', color: '#b48cff',
    desc: '食指當畫筆，在空中畫出霓虹作品。',
    how: '☝️ 指向畫、✊ 停筆', icon: 'paint',
  },
];

export const GAME_MAP = Object.fromEntries(GAMES.map((g) => [g.id, g]));
