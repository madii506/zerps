// Funding across venues (Hyperliquid, Binance, Bybit) as yearly rates, and seven days of Hyperliquid funding per coin.
import { $, $$, esc, hl, poll, perps, PRIV, pct, clock } from './core.js';
import { select } from './perps.js';

const VEN = [['HlPerp', 'Hyperliquid'], ['BinPerp', 'Binance'], ['BybitPerp', 'Bybit']];
const apr = (rate, hours) => (rate == null || !hours ? null : rate / hours * 24 * 365 * 100);
let rows = [], coin = 'ZEC', hist = [], nextT = null;
const cell = v => (v == null ? '<span class="dim">—</span>' : `<span class="fb-v ${v >= 0 ? 'up' : 'dn'}"><i style="--w:${Math.min(100, Math.abs(v) / 40 * 100).toFixed(1)}%"></i>${pct(v, 1)}</span>`);
function render() {
  const box = $('#fbList'); if (!rows.length) return;
  const first = !box.classList.contains('grown');
  box.innerHTML = rows.map(r => `<button class="fb-row" type="button" data-c="${esc(r.coin)}"><span><b>${esc(r.coin)}</b>${PRIV.includes(r.coin) ? '<em>privacy</em>' : ''}</span>${r.v.map(cell).join('')}<span class="fb-gap">${r.gap == null ? '—' : r.gap.toFixed(1) + ' pts'}</span></button>`).join('');
  if (first) requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('grown')));
}
async function load() {
  try {
    const j = await hl('predictedFundings'); const by = new Map((Array.isArray(j) ? j : []).map(([c, vs]) => [c, vs]));
    const top = perps.list.filter(m => !PRIV.includes(m.name)).sort((a, b) => (b.vol || 0) - (a.vol || 0)).slice(0, 10).map(m => m.name);
    const names = PRIV.filter(c => by.has(c)).concat(top.length ? top : ['BTC', 'ETH', 'SOL', 'HYPE']).filter((c, i, a) => by.has(c) && a.indexOf(c) === i);
    rows = names.map(c => { const vs = by.get(c), v = VEN.map(([k]) => { const x = vs.find(y => y[0] === k); return x ? apr(x[1], x[2]) : null; }), ok = v.filter(x => x != null); return { coin: c, v, gap: ok.length > 1 ? Math.max(...ok) - Math.min(...ok) : null, next: (vs.find(y => y[0] === 'HlPerp') || [])[3] || null }; });
    nextT = (rows[0] && rows[0].next) || null;
    render(); calc();
    const st = $('#fundingState'); st.textContent = `Live · ${rows.length} coins · ${clock(Date.now())}`; st.className = 'state mono live';
  } catch { $('#fundingState').textContent = 'Hyperliquid unreachable · retrying'; $('#fundingState').className = 'state mono bad'; if (!rows.length) $('#fbList').innerHTML = '<div class="empty">Hyperliquid did not answer. Retrying.</div>'; }
}
function tick() { const el = $('#fbNext'); if (!nextT) { el.textContent = ''; return; } const s = Math.max(0, Math.round((nextT - Date.now()) / 1000)); el.textContent = `Next Hyperliquid funding in ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s · Binance and Bybit pay every 8 hours`; if (s === 0) nextT += 3600e3; }
// seven days of hourly funding as bars
let grow = 0, raf = 0;
function draw() {
  const c = $('#fhChart'), r = c.getBoundingClientRect(); if (!r.width) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, r.width, r.height);
  if (!hist.length) { g.fillStyle = '#8d867b'; g.font = '500 13px Inter, system-ui'; g.textAlign = 'center'; g.fillText('Reading Hyperliquid…', r.width / 2, r.height / 2); return; }
  const v = hist.map(h => h.r * 24 * 365 * 100), W = r.width, Hh = r.height, mid = Hh / 2, bw = W / v.length;
  // scale to the usual range, so one spike does not flatten the week; clipped bars get a cap
  const sorted = v.map(Math.abs).sort((a, b) => a - b), p95 = sorted[Math.floor(sorted.length * .95)] || 0, peak = sorted[sorted.length - 1] || 0, mx = Math.max(15, p95 * 1.6);
  g.strokeStyle = 'rgba(255,232,206,.12)'; g.beginPath(); g.moveTo(0, mid + .5); g.lineTo(W, mid + .5); g.stroke();
  g.fillStyle = '#5b554d'; g.font = '500 10.5px ZM, ui-monospace, monospace'; g.textAlign = 'left'; g.fillText(`+${mx.toFixed(0)}%`, 4, 12); g.fillText(`−${mx.toFixed(0)}%`, 4, Hh - 4);
  const k = Math.min(1, grow);
  v.forEach((x, i) => {
    const clip = Math.abs(x) > mx, h = Math.min(1, Math.abs(x) / mx) * (mid - 10) * k, xx = i * bw + .5;
    g.fillStyle = x >= 0 ? 'rgba(56,211,154,.85)' : 'rgba(255,90,76,.85)'; g.fillRect(xx, x >= 0 ? mid - h : mid, Math.max(1, bw - 1), h);
    if (clip && k >= 1) { g.fillStyle = '#F4B728'; g.fillRect(xx - 1, x >= 0 ? mid - h - 3 : mid + h, Math.max(3, bw + 1), 3); }
  });
  if (peak > mx && k >= 1) { const i = v.findIndex(x => Math.abs(x) === peak); g.fillStyle = '#F4B728'; g.font = '600 11px ZM, ui-monospace, monospace'; g.textAlign = i > v.length * .7 ? 'right' : 'left'; g.fillText(`peak ${pct(v[i], 0)} a year`, i * bw + (i > v.length * .7 ? -6 : 8), v[i] >= 0 ? 14 : Hh - 6); }
  const avg = v.reduce((s, x) => s + x, 0) / v.length; $('#fhAvg').textContent = `average ${pct(avg, 1)} a year`;
}
function animate() { cancelAnimationFrame(raf); grow = 0; const t0 = performance.now(); const step = now => { grow = (now - t0) / 900; draw(); if (grow < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
async function loadHist() {
  try { const j = await hl('fundingHistory', { coin, startTime: Date.now() - 7 * 86400e3 }); hist = (Array.isArray(j) ? j : []).map(h => ({ t: h.time, r: Number(h.fundingRate) })).filter(h => isFinite(h.r)); $('#fhName').textContent = `${coin} funding, 7 days`; animate(); }
  catch { hist = []; draw(); }
}
// what holding a position costs on each venue at the predicted rates
let fcSide = 'long';
function calc() {
  const out = $('#fcOut'), size = Number($('#fcSize').value), days = Number($('#fcDays').value), r = rows.find(x => x.coin === coin);
  if (!r || !(size > 0) || !(days > 0)) { out.innerHTML = ''; return; }
  out.innerHTML = VEN.map(([, name], i) => { const a = r.v[i]; if (a == null) return `<div class="fc-row"><b>${name}</b><span class="dim">does not list ${esc(coin)}</span></div>`; const c = size * a / 100 * days / 365 * (fcSide === 'long' ? 1 : -1); return `<div class="fc-row"><b>${name}</b><span class="${c > 0 ? 'dn' : 'up'}">${c > 0 ? 'you pay' : 'you receive'} $${Math.abs(c).toFixed(2)}</span></div>`; }).join('');
}
export function init() {
  $('#fcSide').addEventListener('click', e => { const b = e.target.closest('.sd'); if (!b) return; fcSide = b.dataset.s; $$('#fcSide .sd').forEach(x => x.classList.toggle('on', x === b)); calc(); });
  $('#fcSize').addEventListener('input', calc); $('#fcDays').addEventListener('input', calc);
  $('#fbList').addEventListener('click', e => { const b = e.target.closest('.fb-row'); if (!b) return; if (perps.by.has(b.dataset.c)) select(b.dataset.c, true); });
  $('#fhTabs').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; coin = c.dataset.c; $$('#fhTabs .chip').forEach(x => x.classList.toggle('on', x === c)); loadHist(); calc(); });
  new ResizeObserver(() => draw()).observe($('#fhChart'));
  poll($('#funding'), 60000, load);
  poll($('#fhChart'), 300000, loadHist);
  setInterval(tick, 1000);
}
