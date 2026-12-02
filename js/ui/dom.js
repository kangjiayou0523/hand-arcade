// DOM 小工具
export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export function fmt(n) {
  return Math.round(n).toLocaleString('zh-TW');
}

export function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }
