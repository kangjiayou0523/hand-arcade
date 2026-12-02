// 程式繪製的 SVG 圖示（不依賴外部素材）
const wrap = (inner, color) => `<svg viewBox="0 0 64 64" class="gicon" style="--ic:${color}" aria-hidden="true">${inner}</svg>`;

export const ICONS = {
  blade: (c) => wrap(`
    <circle cx="26" cy="38" r="16" fill="#2fbf4a"/><circle cx="26" cy="38" r="12.5" fill="#ff4d6a"/>
    <g fill="#222"><circle cx="21" cy="36" r="1.4"/><circle cx="27" cy="42" r="1.4"/><circle cx="31" cy="34" r="1.4"/></g>
    <path d="M8 56 L56 8" stroke="${c}" stroke-opacity=".45" stroke-width="9" stroke-linecap="round"/>
    <path d="M8 56 L56 8" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`, c),
  brick: (c) => wrap(`
    <g stroke="#fff" stroke-opacity=".35"><rect x="6" y="8" width="16" height="8" rx="2" fill="#ff3dd8"/><rect x="24" y="8" width="16" height="8" rx="2" fill="#ffe14d"/><rect x="42" y="8" width="16" height="8" rx="2" fill="#3dff8c"/>
    <rect x="15" y="18" width="16" height="8" rx="2" fill="#22e6ff"/><rect x="33" y="18" width="16" height="8" rx="2" fill="#b48cff"/></g>
    <circle cx="38" cy="40" r="4.5" fill="#fff"/>
    <rect x="18" y="52" width="28" height="6" rx="3" fill="${c}"/>`, c),
  bubble: (c) => wrap(`
    <circle cx="24" cy="28" r="15" fill="${c}" fill-opacity=".18" stroke="${c}" stroke-width="2"/>
    <circle cx="18" cy="22" r="4" fill="#fff" fill-opacity=".8"/>
    <circle cx="46" cy="18" r="8" fill="#ffe14d" fill-opacity=".3" stroke="#ffe14d" stroke-width="2"/>
    <circle cx="44" cy="46" r="10" fill="#22e6ff" fill-opacity=".18" stroke="#22e6ff" stroke-width="2"/>
    <path d="M30 56 q6-10 14-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`, c),
  rps: (c) => wrap(`
    <rect x="14" y="10" width="36" height="30" rx="10" fill="#1d2350" stroke="${c}" stroke-width="2.5"/>
    <circle cx="25" cy="24" r="4" fill="${c}"/><circle cx="39" cy="24" r="4" fill="${c}"/>
    <path d="M25 32 q7 5 14 0" stroke="${c}" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <line x1="32" y1="10" x2="32" y2="4" stroke="${c}" stroke-width="2"/><circle cx="32" cy="4" r="2.5" fill="#ff3dd8"/>
    <text x="32" y="58" font-size="15" text-anchor="middle">✊✌️🖐️</text>`, c),
  paint: (c) => wrap(`
    <path d="M8 48 C18 20, 30 52, 40 26 S56 18, 58 30" stroke="#ff3dd8" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M8 48 C18 20, 30 52, 40 26 S56 18, 58 30" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M10 58 C24 46, 36 60, 54 48" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round" stroke-dasharray="2 6"/>
    <circle cx="58" cy="30" r="4" fill="#fff"/>`, c),
  trophy: (c) => wrap(`<path d="M20 10h24v12a12 12 0 0 1-24 0z" fill="${c}"/><path d="M20 14h-8a8 8 0 0 0 8 10M44 14h8a8 8 0 0 1-8 10" stroke="${c}" stroke-width="3" fill="none"/><rect x="28" y="34" width="8" height="10" fill="${c}"/><rect x="20" y="46" width="24" height="7" rx="2" fill="${c}"/>`, c),
};

export function icon(name, color = '#22e6ff') {
  return (ICONS[name] || ICONS.trophy)(color);
}
