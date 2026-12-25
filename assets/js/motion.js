// Small motion helpers: numbers that count to their value, and strings that decode into place.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GLYPH = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
// text scrambles, then settles left to right (addresses, keys, hashes)
export function decodeIn(el, text, ms = 700) {
  if (!el) return; text = String(text);
  if (still || !text) { el.textContent = text; return; }
  const t0 = performance.now(), n = text.length, id = (el._dk = (el._dk || 0) + 1);
  const step = now => {
    if (el._dk !== id) return;
    const k = Math.min(1, (now - t0) / ms), fixed = Math.floor(k * n);
    let s = text.slice(0, fixed);
    for (let i = fixed; i < n; i++) s += /[\s·:.,…\-—()]/.test(text[i]) ? text[i] : GLYPH[(Math.random() * GLYPH.length) | 0];
    el.textContent = s;
    if (k < 1) requestAnimationFrame(step); else el.textContent = text;
  };
  requestAnimationFrame(step);
}
export function decodeAll(root) { if (root) root.querySelectorAll('[data-decode]').forEach((el, i) => setTimeout(() => decodeIn(el, el.dataset.decode, 520 + Math.min(600, el.dataset.decode.length * 6)), i * 70)); }
// a number counts up to its value the first time it is shown, then just updates
export function countTo(el, value, fmt, ms = 900) {
  if (!el) return; const v = Number(value);
  if (!Number.isFinite(v)) { el.textContent = fmt(value); return; }
  if (still || el._counted) { el.textContent = fmt(v); el._v = v; return; }
  el._counted = true; const from = 0, t0 = performance.now();
  const step = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (v - from) * e); if (k < 1) requestAnimationFrame(step); else el.textContent = fmt(v); };
  requestAnimationFrame(step);
}
