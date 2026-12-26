// ZERPS shared helpers: DOM, numbers, the site's one API, storage, events.
export const CONFIG = { ca: 'EYGE7E6c1wrYLUWo68G5fNdgZwAWbvxy8f7sNiojpump', x: '' };

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const num = v => { const x = typeof v === 'string' ? Number(v.replace(/[, ]/g, '')) : Number(v); return Number.isFinite(x) ? x : null; };

// ---------- numbers
export function px(v) {
  v = num(v); if (v == null) return '—';
  const a = Math.abs(v);
  if (a === 0) return '0';
  if (a >= 10000) return v.toLocaleString('en-US', { maximumFractionDigits: 1 });
  if (a >= 100) return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (a >= 1) return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  if (a >= 0.0001) return v.toPrecision(4);
  return v.toFixed(Math.min(14, 3 - Math.floor(Math.log10(a))));
}
// dollar amounts: whole dollars from $10,000, cents below
export function usd(v) {
  v = num(v); if (v == null) return '—';
  const a = Math.abs(v), s = v < 0 ? '-$' : '$';
  if (a >= 10000) return s + a.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (a >= 1) return s + a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return s + px(a);
}
export function big(v, pre = '$') {
  v = num(v); if (v == null) return '—';
  const a = Math.abs(v), s = v < 0 ? '-' : '';
  if (a >= 1e12) return s + pre + (a / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return s + pre + (a / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return s + pre + (a / 1e6).toFixed(a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2) + 'M';
  if (a >= 1e3) return s + pre + (a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K';
  return s + pre + a.toFixed(a >= 100 ? 0 : 2);
}
export function pct(v, dp = 2) { v = num(v); if (v == null) return '—'; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(dp) + '%'; }
export const cls = v => (num(v) == null || num(v) === 0 ? '' : num(v) > 0 ? 'up' : 'dn');
export const fix = (v, d) => { v = num(v); return v == null ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); };
export const amt = (v, max = 6) => { v = num(v); return v == null ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: max }); };
export function si(v, unit) {
  v = num(v); if (v == null) return '—';
  const P = ['', 'K', 'M', 'G', 'T', 'P', 'E']; let i = 0;
  while (Math.abs(v) >= 1000 && i < P.length - 1) { v /= 1000; i++; }
  return v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2) + ' ' + P[i] + unit;
}
export function ago(sec) {
  if (!sec) return '—';
  const d = Math.max(0, Date.now() / 1000 - sec);
  if (d < 60) return Math.floor(d) + ' s ago';
  if (d < 3600) return Math.floor(d / 60) + ' min ago';
  if (d < 86400) return Math.floor(d / 3600) + ' h ago';
  return Math.floor(d / 86400) + ' d ago';
}
export const clock = ms => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const day = ms => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const short = (a, n = 4) => (a ? a.slice(0, n + (a.startsWith('0x') ? 2 : 0)) + '…' + a.slice(-n) : '');
// a decimal string to integer base units, without floating point
export function toUnits(s, dec) {
  s = String(s ?? '').trim().replace(/,/g, ''); if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') return null;
  const [i, f = ''] = s.split('.'); const u = BigInt((i || '0') + (f + '0'.repeat(dec)).slice(0, dec));
  return u > 0n ? u : null;
}
export const fromUnits = (u, dec) => { const b = BigInt(u), s = b.toString().padStart(dec + 1, '0'); return Number(s.slice(0, -dec || undefined) + (dec ? '.' + s.slice(-dec) : '')); };

// ---------- the site's API (one function, /api/z)
async function call(url, opt, ms = 20000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { ...opt, signal: c.signal, cache: 'no-store' });
    const j = await r.json().catch(() => null);
    if (!r.ok || j == null) throw new Error((j && j.error) || `The server answered ${r.status}`);
    return j;
  } catch (e) { if (e.name === 'AbortError') throw new Error('The request timed out'); throw e; }
  finally { clearTimeout(t); }
}
export const api = (a, q = {}, ms) => call('/api/z?' + new URLSearchParams({ a, ...q }), {}, ms);
export const post = (a, body, ms) => call('/api/z?a=' + a, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, ms);
export const hl = (type, extra = {}) => post('hl', { type, ...extra });

// ---------- storage (this browser only)
export const store = {
  get(k, d = null) { try { const v = localStorage.getItem('zerps:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('zerps:' + k, JSON.stringify(v)); return true; } catch { return false; } },
};

// ---------- events between parts of the page
const bus = new EventTarget();
export const on = (n, f) => bus.addEventListener(n, e => f(e.detail));
export const emit = (n, d) => bus.dispatchEvent(new CustomEvent(n, { detail: d }));

// ---------- feedback where the action is
let tt;
export function toast(text, kind = '') {
  const el = $('#toast'); if (!el) return;
  el.textContent = text; el.className = 'toast show ' + kind; clearTimeout(tt);
  tt = setTimeout(() => { el.className = 'toast ' + kind; }, kind === 'err' ? 5200 : 2600);
}
export function say(el, html, kind = '') { if (!el) return; el.className = 'msg ' + kind; el.innerHTML = html; }
export async function busy(btn, fn) {
  if (!btn || btn.classList.contains('busy')) return;
  btn.classList.add('busy'); btn.setAttribute('aria-busy', 'true');
  try { return await fn(); } finally { btn.classList.remove('busy'); btn.removeAttribute('aria-busy'); }
}
export async function copy(text, label = 'Copied') {
  try { await navigator.clipboard.writeText(text); }
  catch { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch {} t.remove(); }
  toast(label);
}
export function download(name, data, type = 'application/json') {
  const b = data instanceof Blob ? data : new Blob([data], { type });
  const u = URL.createObjectURL(b), a = document.createElement('a');
  a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
// run fn now and every ms while el is on screen and the tab is visible
export function poll(el, ms, fn) {
  let seen = !el, timer = null, running = false;
  const tick = async () => { timer = null; if (document.hidden || !seen) return; running = true; try { await fn(); } catch {} running = false; timer = setTimeout(tick, ms); };
  const kick = () => { if (!timer && !running && seen && !document.hidden) tick(); };
  if (el) new IntersectionObserver(es => { seen = es.some(e => e.isIntersecting); if (seen) kick(); }, { rootMargin: '200px' }).observe(el);
  document.addEventListener('visibilitychange', kick);
  kick();
  return { now: () => { if (timer) { clearTimeout(timer); timer = null; } if (!running) tick(); } };
}
// stable colour from a string, for account dots
export function hue(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; }
export const explorer = {
  hl: a => `https://app.hyperliquid.xyz/explorer/address/${a}`,
  hltx: h => `https://app.hyperliquid.xyz/explorer/tx/${h}`,
  solana: a => `https://solscan.io/account/${a}`, soltx: s => `https://solscan.io/tx/${s}`,
  base: a => `https://basescan.org/address/${a}`, basetx: h => `https://basescan.org/tx/${h}`,
  bsc: a => `https://bscscan.com/address/${a}`, bsctx: h => `https://bscscan.com/tx/${h}`,
  ethereum: a => `https://etherscan.io/address/${a}`, ethereumtx: h => `https://etherscan.io/tx/${h}`,
  zectx: h => `https://blockchair.com/zcash/transaction/${h}`,
};
// a Zcash address counts only if its checksum and structure decode, the way a wallet checks it
import { isZecAddr } from './addr.js';
export const isZec = a => isZecAddr(String(a || '').trim());
export const isHex = a => /^0x[0-9a-fA-F]{40}$/.test(String(a || '').trim());

// Hyperliquid perps, shared by the hero, the tape, the terminal and the desk
export const PRIV = ['ZEC', 'XMR', 'DASH', 'ZEN', 'ARRR', 'FIRO', 'SCRT', 'ROSE', 'DUSK', 'RAIL', 'ALEO', 'BEAM', 'XVG', 'ZANO'];
export const perps = { list: [], by: new Map(), t: 0, ok: null };
export const ch24 = m => (m && m.mark != null && m.prev ? (m.mark / m.prev - 1) * 100 : null);
// errors that carry a link of ours keep it; everything else is shown as text
export function herr(html) { const e = new Error(html.replace(/<[^>]+>/g, '')); e.html = html; return e; }
export const errHtml = e => (e && e.html) || esc(String((e && e.message) || e));
