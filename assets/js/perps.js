// The perps terminal: every Hyperliquid market, candles, a market-order ticket signed in the browser, the account and its positions.
import { $, $$, esc, on, emit, say, toast, busy, hl, post, poll, perps, PRIV, ch24, px, usd, big, pct, cls, fix, amt, num, clock, day, short, store, explorer, sleep, herr, errHtml } from './core.js';
import * as H from './hl.js';
import * as V from './vault.js';

const SLIP = 0.02;
let cur = 'ZEC', group = 'privacy', search = '', side = 'long', tf = store.get('tf', '1h');
export const current = () => perps.by.get(cur) || null;

// ---------- market list
function groupList() {
  const L = perps.list.slice();
  const q = search.trim().toUpperCase();
  if (q) return L.filter(m => m.name.toUpperCase().includes(q)).sort((a, b) => (b.vol || 0) - (a.vol || 0));
  if (group === 'privacy') { const p = L.filter(m => PRIV.includes(m.name)).sort((a, b) => PRIV.indexOf(a.name) - PRIV.indexOf(b.name)); return p.concat(L.filter(m => !PRIV.includes(m.name)).sort((a, b) => (b.vol || 0) - (a.vol || 0)).slice(0, 12)); }
  if (group === 'top') return L.sort((a, b) => (b.vol || 0) - (a.vol || 0)).slice(0, 40);
  return L.sort((a, b) => a.name.localeCompare(b.name));
}
let shown = '';
function renderList(force) {
  const box = $('#mkList'), L = groupList(), key = group + '|' + search + '|' + L.map(m => m.name).join(',');
  if (!perps.list.length) { box.innerHTML = `<div class="empty">${perps.ok === false ? 'Hyperliquid did not answer. Retrying.' : 'Reading Hyperliquid…'}</div>`; return; }
  if (!L.length) { box.innerHTML = '<div class="empty">No market by that name.</div>'; shown = ''; return; }
  if (force || key !== shown) {
    shown = key;
    box.innerHTML = L.map(m => `<button class="mrow${m.name === cur ? ' on' : ''}" type="button" data-m="${esc(m.name)}"><b>${PRIV.includes(m.name) ? '<i></i>' : ''}${esc(m.name)}<em>${m.lev}x</em></b><span class="p">${px(m.mark)}</span><span class="v">${big(m.vol)}</span><span class="c ${cls(ch24(m))}">${pct(ch24(m))}</span></button>`).join('');
    return;
  }
  for (const el of box.children) {
    const m = perps.by.get(el.dataset.m); if (!m) continue;
    const p = el.querySelector('.p'), t = px(m.mark); if (p.textContent !== t) { p.textContent = t; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
    el.querySelector('.v').textContent = big(m.vol); const c = el.querySelector('.c'); c.textContent = pct(ch24(m)); c.className = 'c ' + cls(ch24(m));
  }
}

// ---------- chart
const TFS = { '15m': [15 * 60e3, 160], '1h': [3600e3, 168], '4h': [4 * 3600e3, 150], '1d': [86400e3, 150] };
class Chart {
  constructor(c) {
    this.c = c; this.g = c.getContext('2d'); this.data = []; this.hx = null; this.hy = null; this.note = 'Reading Hyperliquid…';
    new ResizeObserver(() => this.draw()).observe(c);
    c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(); this.hx = e.clientX - r.left; this.hy = e.clientY - r.top; this.draw(); });
    c.addEventListener('pointerleave', () => { this.hx = this.hy = null; this.draw(); });
  }
  // a new series sweeps in from the left; the 30-second refresh of the same series just redraws
  set(d, note = '') { const sweep = !this.data.length && d.length > 0; this.data = d; this.note = note; if (!sweep) { this.t0 = 0; this.draw(); return; } const t0 = this.t0 = performance.now(); const step = () => { this.draw(); if (this.t0 === t0 && performance.now() - t0 < 760) requestAnimationFrame(step); }; step(); }
  live(p) { const d = this.data, k = d[d.length - 1]; if (!k || !p) return; k.c = p; k.h = Math.max(k.h, p); k.l = Math.min(k.l, p); this.draw(); }
  draw() {
    const c = this.c, r = c.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = r.width, Hh = r.height;
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(Hh * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(Hh * dpr); }
    const g = this.g; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh);
    const d = this.data, padR = 72, padB = 24, top = 14, volH = Math.round(Hh * .16), pH = Hh - padB - volH - top - 10, pW = W - padR - 8;
    g.font = '500 11px ZM, ui-monospace, monospace'; g.textBaseline = 'middle';
    if (!d.length) { g.fillStyle = '#8d867b'; g.textAlign = 'center'; g.font = '500 13px Inter, system-ui'; g.fillText(this.note || '—', W / 2, Hh / 2); return; }
    let lo = Infinity, hi = -Infinity, vmax = 0; for (const k of d) { lo = Math.min(lo, k.l); hi = Math.max(hi, k.h); vmax = Math.max(vmax, k.v); }
    const pad = (hi - lo) * .08 || hi * .01; lo -= pad; hi += pad;
    const y = v => top + (hi - v) / (hi - lo) * pH, n = d.length, cw = pW / n, x = i => 4 + i * cw + cw / 2;
    g.strokeStyle = 'rgba(255,232,206,.06)'; g.lineWidth = 1; g.fillStyle = '#5b554d'; g.textAlign = 'left';
    for (let i = 0; i <= 4; i++) { const v = lo + (hi - lo) * i / 4, yy = Math.round(y(v)) + .5; g.beginPath(); g.moveTo(0, yy); g.lineTo(pW + 4, yy); g.stroke(); g.fillText(px(v), pW + 12, yy); }
    const span = d[n - 1].t - d[0].t, step = Math.max(1, Math.round(110 / cw));
    g.textAlign = 'center'; g.fillStyle = '#5b554d';
    for (let i = n - 1; i >= 0; i -= step) { const t = d[i].t; g.fillText(span > 3 * 86400e3 ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : clock(t), x(i), Hh - padB / 2); }
    const bw = Math.max(1, Math.min(14, cw * .64));
    const shown = (!this.t0 || matchMedia('(prefers-reduced-motion: reduce)').matches) ? n : Math.ceil(n * Math.min(1, (performance.now() - this.t0) / 700));
    for (let i = 0; i < shown; i++) {
      const k = d[i], up = k.c >= k.o, col = up ? '#38d39a' : '#ff5a4c', xx = x(i);
      g.globalAlpha = .28; g.fillStyle = col; const vh = vmax ? k.v / vmax * volH : 0; g.fillRect(xx - bw / 2, Hh - padB - vh, bw, vh); g.globalAlpha = 1;
      g.strokeStyle = col; g.beginPath(); g.moveTo(Math.round(xx) + .5, y(k.h)); g.lineTo(Math.round(xx) + .5, y(k.l)); g.stroke();
      const y1 = y(Math.max(k.o, k.c)), y2 = y(Math.min(k.o, k.c)); g.fillStyle = col; g.fillRect(xx - bw / 2, y1, bw, Math.max(1, y2 - y1));
    }
    const last = d[n - 1].c, ly = Math.round(y(last)) + .5;
    g.setLineDash([4, 4]); g.strokeStyle = 'rgba(255,107,0,.8)'; g.beginPath(); g.moveTo(0, ly); g.lineTo(pW + 4, ly); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#FF6B00'; g.fillRect(pW + 6, ly - 10, padR - 8, 20); g.fillStyle = '#140800'; g.textAlign = 'left'; g.font = '700 11px ZM, ui-monospace, monospace'; g.fillText(px(last), pW + 11, ly + .5);
    if (this.hx != null && this.hx < pW + 4) {
      const i = Math.max(0, Math.min(n - 1, Math.floor((this.hx - 4) / cw))), k = d[i], xx = Math.round(x(i)) + .5;
      g.strokeStyle = 'rgba(255,232,206,.22)'; g.beginPath(); g.moveTo(xx, top); g.lineTo(xx, Hh - padB); g.stroke();
      if (this.hy > top && this.hy < top + pH) { const v = hi - (this.hy - top) / pH * (hi - lo), yy = Math.round(this.hy) + .5; g.beginPath(); g.moveTo(0, yy); g.lineTo(pW + 4, yy); g.stroke(); g.fillStyle = '#1d1a16'; g.fillRect(pW + 6, yy - 10, padR - 8, 20); g.fillStyle = '#f6f1e9'; g.font = '600 11px ZM, ui-monospace, monospace'; g.fillText(px(v), pW + 11, yy + .5); }
      const up = k.c >= k.o, txt = `${new Date(k.t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}   O ${px(k.o)}  H ${px(k.h)}  L ${px(k.l)}  C ${px(k.c)}`;
      g.font = '600 11.5px ZM, ui-monospace, monospace'; g.textAlign = 'left'; const tw = g.measureText(txt).width;
      g.fillStyle = 'rgba(5,4,4,.92)'; g.fillRect(8, 6, tw + 16, 24); g.fillStyle = up ? '#38d39a' : '#ff5a4c'; g.fillText(txt, 16, 18);
    }
  }
}
let chart, chartKey = '';
async function loadCandles() {
  const m = current(); if (!m) return;
  const [ms, count] = TFS[tf], now = Date.now(), key = m.name + tf;
  try {
    const j = await hl('candleSnapshot', { req: { coin: m.name, interval: tf, startTime: now - ms * count, endTime: now } });
    const d = (Array.isArray(j) ? j : []).map(k => ({ t: k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c, v: +k.v * +k.c })).filter(k => isFinite(k.c));
    if (m.name + tf !== key) return;
    chartKey = key; chart.set(d, d.length ? '' : 'No candles for this market yet');
    $('#chartNote').textContent = d.length ? `${m.name}-USD perp · ${tf} candles from Hyperliquid · volume in USD` : '';
  } catch (e) { chart.set([], 'Hyperliquid did not answer. Retrying.'); }
}
function head() {
  const m = current(); if (!m) return;
  $('#chName').textContent = `${m.name}-USD`; $('#chPx').textContent = px(m.mark);
  const c = ch24(m), cg = $('#chCg'); cg.textContent = pct(c); cg.className = 'ch-cg ' + cls(c);
  const fr = m.fund;
  $('#chStats').innerHTML = [['24h volume', big(m.vol)], ['Open interest', big(m.oi != null && m.mark ? m.oi * m.mark : null)], ['Funding / h', fr == null ? '—' : pct(fr * 100, 4)], ['Funding / yr', fr == null ? '—' : pct(fr * 100 * 24 * 365, 1)], ['Oracle', px(m.oracle)], ['Max leverage', m.lev + 'x']].map(([a, b]) => `<span>${a}<b>${b}</b></span>`).join('');
  $('#perpState').textContent = `Live · ${perps.list.length} markets · ${clock(perps.t)}`; $('#perpState').className = 'state mono live';
}
export function select(name, scroll = false) {
  if (!perps.by.has(name) && perps.list.length) return false;
  cur = name; store.set('mk', name);
  $$('#mkList .mrow').forEach(r => r.classList.toggle('on', r.dataset.m === name));
  const m = current(); if (m) { const lev = $('#otLev'); lev.max = m.lev; if (+lev.value > m.lev) lev.value = Math.min(m.lev, 3); }
  head(); ticket(); chart.set([], 'Reading Hyperliquid…'); loadCandles(); $('#obBox').innerHTML = '<div class="empty">Reading Hyperliquid…</div>'; loadBook(); $('#ltrList').innerHTML = ''; loadTrades();
  if (scroll) document.getElementById('trade').scrollIntoView({ behavior: 'smooth' });
  emit('market', name); return true;
}

// ---------- the ticket
let otype = 'market', capped = new Set();
const acc = () => { const p = V.picked($('#otAcc')); return p && p.kind === 'hl' ? p : null; };
// Hyperliquid's liquidation formula for one cross position: maintenance margin is half the initial margin at max leverage
function liqOf(entry, notional, maxLev, isLong, equity) {
  const l = 1 / (2 * maxLev), q = notional / entry, s = isLong ? 1 : -1, avail = equity - notional * l;
  const v = entry - s * avail / q / (1 - l * s); return !isFinite(v) ? null : v > 0 ? v : 0;
}
function ticket() {
  const m = current(), size = num($('#otSize').value), lev = +$('#otLev').value, go = $('#otGo'), lim = otype === 'limit';
  $('#otLevV').textContent = lev + 'x';
  go.className = 'btn hot full ' + side; go.textContent = m ? `${side === 'long' ? 'Long' : 'Short'} ${m.name} · ${lim ? 'limit' : 'market'}` : 'Place order';
  $('#otLimL').textContent = lim ? 'Limit price' : 'Price limit';
  const cap = $('#otCap'); cap.hidden = !(m && capped.has(m.name)); if (m && capped.has(m.name)) cap.textContent = `${m.name} is at Hyperliquid's open-interest cap right now, so orders that grow positions can be refused.`;
  const clear = () => { for (const id of ['#otPos', '#otLim', '#otMargin', '#otLiq', '#otFund']) $(id).textContent = '—'; };
  if (!m || !size || size <= 0) return clear();
  const mid = m.mid || m.mark, isBuy = side === 'long', ref = lim ? num($('#otPx').value) : mid;
  if (!ref || ref <= 0) return clear();
  const notional = size * lev, sz = H.roundSz(notional / ref, m.dec), entry = lim ? H.pxRound(ref, m.dec) : mid;
  $('#otPos').textContent = `${usd(notional)} · ${amt(sz, m.dec)} ${m.name}`;
  $('#otLim').textContent = px(lim ? entry : H.slipPx(mid, isBuy, SLIP, m.dec));
  $('#otMargin').textContent = usd(size);
  const eq = last && last.addr === (acc() || {}).addr ? Math.max(size, last.eq + Math.max(0, size - last.wd)) : size;
  const lq = liqOf(entry, notional, m.lev, isBuy, eq); $('#otLiq').textContent = lq == null ? '—' : lq === 0 ? 'out of reach' : px(lq);
  if (m.fund != null) { const d = notional * m.fund * 24, pay = isBuy ? d > 0 : d < 0; $('#otFund').innerHTML = `<span class="${pay ? 'dn' : 'up'}">${pay ? 'you pay' : 'you receive'} ${usd(Math.abs(d))}</span>`; } else $('#otFund').textContent = '—';
}
async function exch(action, priv) { const n = H.nonce(); return post('hlx', { action, nonce: n, signature: H.signL1(action, priv, n) }); }
const errOf = r => (r && r.status !== 'ok' ? String(r.response || r.status || 'Hyperliquid refused it') : null);
async function toPerps(p, need) {
  const n = H.nonce(), act = { type: 'usdClassTransfer', amount: String(Math.ceil(need * 100) / 100), toPerp: true, nonce: n };
  const r = await post('hlx', { action: act, nonce: n, signature: H.signUser(act, p.a.priv) });
  const e = errOf(r); if (e && !/unified|abstraction/i.test(e)) throw new Error('Hyperliquid refused the move to perps: ' + e);
}
async function placeOrder(btn) {
  const m = current(), p = acc(), msg = $('#otMsg'), size = num($('#otSize').value), lev = +$('#otLev').value, lim = otype === 'limit', isBuy = side === 'long';
  if (!p) return say(msg, 'Make a Hyperliquid account in <a href="#fund">Shield in</a> first, and fund it with ZEC.', 'err');
  if (!m) return say(msg, 'Pick a market.', 'err');
  if (!size || size <= 0) return say(msg, 'Type how much USDC to put in.', 'err');
  const mid = m.mid || m.mark, lp = num($('#otPx').value);
  if (lim && !(lp > 0)) return say(msg, 'Type a limit price, or press Use mid.', 'err');
  const ref = lim ? H.pxRound(lp, m.dec) : mid, notional = size * lev, sz = H.roundSz(notional / ref, m.dec);
  if (notional < 10) return say(msg, `Hyperliquid's smallest order is $10 of position. At ${lev}x that is ${usd(10 / lev)} of margin.`, 'err');
  if (!(sz > 0)) return say(msg, 'That size rounds to zero for this market.', 'err');
  const tp = num($('#otTp').value), sl = num($('#otSl').value);
  if (tp && (isBuy ? tp <= ref : tp >= ref)) return say(msg, `A take profit on a ${side} sits ${isBuy ? 'above' : 'below'} the entry price.`, 'err');
  if (sl && (isBuy ? sl >= ref : sl <= ref)) return say(msg, `A stop loss on a ${side} sits ${isBuy ? 'below' : 'above'} the entry price.`, 'err');
  await busy(btn, async () => {
    try {
      say(msg, 'Reading your account…');
      const b = await V.balanceOf('hl', p.addr);
      if (b.wd + 1e-9 < size) {
        if (b.spot + b.wd + 1e-9 < size) throw herr(`This account has ${fix(b.wd + b.spot, 2)} USDC free. <a href="#fund">Shield in</a> more, or lower the size.`);
        say(msg, 'Moving USDC from spot to perps…'); await toPerps(p, size - b.wd);
      }
      say(msg, `Setting ${lev}x leverage…`);
      const la = { type: 'updateLeverage', asset: m.i, isCross: !m.only, leverage: lev }, lr = await exch(la, p.a.priv);
      if (errOf(lr)) throw new Error('Leverage: ' + errOf(lr));
      const fresh = perps.by.get(m.name) || m, limit = lim ? ref : H.slipPx(fresh.mid || fresh.mark, isBuy, SLIP, m.dec);
      const orders = [H.orderWire(m.i, isBuy, limit, sz, false, H.limitT(lim ? 'Gtc' : 'Ioc'))];
      if (tp) { const t = H.pxRound(tp, m.dec); orders.push(H.orderWire(m.i, !isBuy, t, sz, true, H.triggerT(t, 'tp'))); }
      if (sl) { const t = H.pxRound(sl, m.dec); orders.push(H.orderWire(m.i, !isBuy, t, sz, true, H.triggerT(t, 'sl'))); }
      say(msg, 'Signing and sending the order…');
      const r = await exch({ type: 'order', orders, grouping: orders.length > 1 ? 'normalTpsl' : 'na' }, p.a.priv);
      if (errOf(r)) throw new Error(errOf(r));
      const sts = (r.response && r.response.data && r.response.data.statuses) || [], st = sts[0];
      if (st && st.error) throw new Error(st.error);
      const kids = orders.length > 1 ? (sts.slice(1).some(x => x && x.error) ? ' A take profit or stop loss was refused: ' + esc(sts.slice(1).find(x => x && x.error).error) : ' Take profit and stop loss are set.') : '';
      if (st && st.filled) { say(msg, `Filled: ${side} ${amt(st.filled.totalSz, m.dec)} ${m.name} at ${px(+st.filled.avgPx)}.${kids}`, 'ok'); toast(`${side === 'long' ? 'Long' : 'Short'} ${m.name} filled`); }
      else if (st && st.resting) say(msg, `Resting at ${px(limit)}. It fills when the price gets there; cancel it under Positions and orders.${kids}`, 'ok');
      else say(msg, `Sent. Hyperliquid did not fill it straight away; check your positions.${kids}`, '');
      await sleep(600); account();
    } catch (e) { say(msg, errHtml(e), 'err'); }
  });
}
async function cancelOrder(coin, oid, btn) {
  const p = acc(), m = perps.by.get(coin), msg = $('#balMsg'); if (!p || !m) return;
  await busy(btn, async () => {
    try {
      const r = await exch({ type: 'cancel', cancels: [{ a: m.i, o: Number(oid) }] }, p.a.priv);
      if (errOf(r)) throw new Error(errOf(r));
      const st = r.response && r.response.data && r.response.data.statuses && r.response.data.statuses[0];
      if (st && st.error) throw new Error(st.error);
      say(msg, `Cancelled the ${esc(coin)} order.`, 'ok'); await sleep(400); account();
    } catch (e) { say(msg, errHtml(e), 'err'); }
  });
}
async function loadCaps() { try { const j = await hl('perpsAtOpenInterestCap'); capped = new Set(Array.isArray(j) ? j : []); ticket(); } catch {} }
async function closePos(coin, btn) {
  const p = acc(), m = perps.by.get(coin), msg = $('#balMsg'); if (!p || !m) return;
  const pos = (last && last.state && last.state.assetPositions || []).map(x => x.position).find(x => x.coin === coin); if (!pos) return;
  const szi = +pos.szi, isBuy = szi < 0;
  await busy(btn, async () => {
    try {
      const r = await exch(H.orderAction(m.i, isBuy, H.slipPx(m.mid || m.mark, isBuy, SLIP, m.dec), Math.abs(szi), true, 'Ioc'), p.a.priv);
      if (errOf(r)) throw new Error(errOf(r));
      const st = r.response.data.statuses[0]; if (st.error) throw new Error(st.error);
      say(msg, st.filled ? `Closed ${coin} at ${px(+st.filled.avgPx)}.` : 'Close sent.', 'ok'); await sleep(600); account(); emit('fills');
    } catch (e) { say(msg, errHtml(e), 'err'); }
  });
}
// ---------- order book
async function loadBook() {
  const m = current(), box = $('#obBox'); if (!m) return;
  try {
    const j = await hl('l2Book', { coin: m.name }); if (current() !== m) return;
    const [bids, asks] = (j && j.levels) || [[], []], N = 6, A = asks.slice(0, N), B = bids.slice(0, N);
    if (!A.length || !B.length) { box.innerHTML = '<div class="empty">The book is empty right now.</div>'; return; }
    let ca = 0, cb = 0; const ac = A.map(l => (ca += +l.sz)), bc = B.map(l => (cb += +l.sz)), max = Math.max(ca, cb) || 1;
    const row = (l, cum, k) => `<div class="ob-row ${k}"><i style="width:${(cum / max * 100).toFixed(1)}%"></i><span>${px(+l.px)}</span><span>${amt(+l.sz, m.dec)}</span></div>`;
    const best = (+A[0].px + +B[0].px) / 2, spr = +A[0].px - +B[0].px;
    box.innerHTML = A.map((l, i) => row(l, ac[i], 'a')).reverse().join('') + `<div class="ob-mid">${px(best)}<span>mid</span></div>` + B.map((l, i) => row(l, bc[i], 'b')).join('');
    $('#obSpread').textContent = `spread ${Number(spr.toPrecision(3))} · ${(spr / best * 1e4).toFixed(1)} bp`;
  } catch { box.innerHTML = '<div class="empty">Hyperliquid did not answer. Retrying.</div>'; $('#obSpread').textContent = ''; }
}
// ---------- latest trades for the selected market
let seenT = new Set(), tradesFor = '';
async function loadTrades() {
  const m = current(); if (!m) return;
  try {
    const j = await hl('recentTrades', { coin: m.name }); if (current() !== m) return;
    if (tradesFor !== m.name) { seenT = new Set(); tradesFor = m.name; }
    const L = (Array.isArray(j) ? j : []).sort((a, b) => b.time - a.time).slice(0, 10), first = !seenT.size;
    $('#ltrList').innerHTML = L.map(t => { const k = t.tid + ':' + t.time, n = !first && !seenT.has(k); seenT.add(k); const buy = t.side === 'B'; return `<div class="ltr-row${n ? ' new' : ''}"><b class="${buy ? 'up' : 'dn'}">${buy ? 'BUY' : 'SELL'}</b><span>${px(+t.px)}</span><span>${amt(+t.sz, m.dec)}</span><time>${esc(new Date(t.time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }))}</time></div>`; }).join('') || '<div class="empty">No trades in the last moments.</div>';
    const vol = L.reduce((s, t) => s + (+t.px) * (+t.sz), 0); $('#ltrN').textContent = L.length ? `${usd(vol)} in the last ${L.length}` : '';
  } catch { $('#ltrList').innerHTML = '<div class="empty">Hyperliquid did not answer. Retrying.</div>'; }
}
// ---------- account and positions
let last = null;
export async function account() {
  const p = acc();
  if (!p) { $('#balEq').textContent = $('#balWd').textContent = $('#balSpot').textContent = '—'; $('#posCount').textContent = '—'; $('#posList').innerHTML = '<div class="empty">Make a Hyperliquid account in <a href="#fund">Shield in</a> to trade here.</div>'; $('#ordList').innerHTML = ''; return; }
  try {
    const b = await V.balanceOf('hl', p.addr); last = b;
    $('#balEq').textContent = usd(b.eq); $('#balWd').textContent = usd(b.wd); $('#balSpot').textContent = usd(b.spot);
    const ps = ((b.state && b.state.assetPositions) || []).map(x => x.position).filter(x => +x.szi);
    $('#posList').innerHTML = ps.length ? ps.map(x => {
      const lg = +x.szi > 0, m = perps.by.get(x.coin), pnl = +x.unrealizedPnl;
      return `<div class="prow"><div><span>${esc(x.coin)} · ${x.leverage ? esc(x.leverage.value) + 'x' : ''}</span><b class="pill ${lg ? 'long' : 'short'}">${lg ? 'LONG' : 'SHORT'}</b> ${amt(Math.abs(+x.szi), 6)}</div><div><span>Entry</span>${px(+x.entryPx)}</div><div><span>Mark</span>${px(m ? m.mark : null)}</div><div><span>PnL</span><b class="${cls(pnl)}">${usd(pnl)}</b></div><div class="acts"><button class="btn ghost" type="button" data-card="${esc(x.coin)}">Card</button><button class="btn ghost" type="button" data-close="${esc(x.coin)}">Close</button></div></div>`;
    }).join('') : '<div class="empty">No open positions.</div>';
    last.addr = p.addr;
    let oo = []; try { oo = await hl('frontendOpenOrders', { user: p.addr }); } catch { try { oo = await hl('openOrders', { user: p.addr }); } catch {} }
    oo = Array.isArray(oo) ? oo : [];
    $('#posCount').textContent = `${ps.length} open · ${oo.length} order${oo.length === 1 ? '' : 's'}`;
    $('#ordList').innerHTML = oo.map(o => { const buy = o.side === 'B', kind = o.orderType || (o.isTrigger ? 'Trigger' : 'Limit'), at = o.isTrigger && o.triggerPx ? `trigger ${px(+o.triggerPx)}` : `at ${px(+o.limitPx)}`; return `<div class="prow ord"><div><span>${esc(o.coin)} · ${esc(kind)}${o.reduceOnly ? ' · reduce only' : ''}</span><b class="pill ${buy ? 'long' : 'short'}">${buy ? 'BUY' : 'SELL'}</b> ${amt(+o.sz, 6)}</div><div><span>Price</span>${at.replace(/^at /, '')}</div><div><span>Placed</span>${esc(clock(o.timestamp))}</div><div></div><div class="acts"><button class="btn ghost" type="button" data-cancel="${esc(o.coin)}" data-oid="${esc(o.oid)}">Cancel</button></div></div>`; }).join('');
    emit('hlstate', { addr: p.addr, b }); ticket();
  } catch (e) { say($('#balMsg'), 'Hyperliquid did not answer. Retrying.', 'err'); }
}
async function move(toPerp, btn) {
  const p = acc(), msg = $('#balMsg'); if (!p) return say(msg, 'Make a Hyperliquid account first.', 'err');
  await busy(btn, async () => {
    try {
      const b = await V.balanceOf('hl', p.addr), amount = Math.floor((toPerp ? b.spot : b.wd) * 100) / 100;
      if (!(amount > 0)) throw new Error(toPerp ? 'No spot USDC to move.' : 'No free perps USDC to move.');
      const n = H.nonce(), act = { type: 'usdClassTransfer', amount: String(amount), toPerp, nonce: n };
      const r = await post('hlx', { action: act, nonce: n, signature: H.signUser(act, p.a.priv) }), e = errOf(r);
      if (e && /unified|abstraction/i.test(e)) { say(msg, 'This account uses Hyperliquid\'s unified balance, so spot USDC already backs perps. Nothing to move.', ''); return; }
      if (e) throw new Error(e);
      say(msg, `Moved ${fix(amount, 2)} USDC to ${toPerp ? 'perps' : 'spot'}.`, 'ok'); await sleep(500); account();
    } catch (e) { say(msg, errHtml(e), 'err'); }
  });
}
function accSel() { V.fillSelect($('#otAcc'), ['hl'], 'Make a Hyperliquid account in Shield in'); }

let ready = false;
export function onData() {
  renderList();
  if (!perps.list.length) return;
  if (!ready) { ready = true; select(perps.by.has(cur) ? cur : perps.by.has('ZEC') ? 'ZEC' : perps.list[0].name); return; }
  const m = current(); if (!m) return;
  head(); ticket(); if (chartKey === m.name + tf) chart.live(m.mark);
}
export function init() {
  chart = new Chart($('#chart'));
  const saved = store.get('mk', 'ZEC'); if (saved) cur = saved;
  $$('#tfTabs .chip').forEach(c => c.classList.toggle('on', c.dataset.tf === tf));
  $('#mkTabs').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; group = c.dataset.g; $$('#mkTabs .chip').forEach(x => x.classList.toggle('on', x === c)); renderList(true); });
  $('#mkSearch').addEventListener('input', e => { search = e.target.value; renderList(true); });
  $('#mkList').addEventListener('click', e => { const r = e.target.closest('.mrow'); if (r) select(r.dataset.m); });
  $('#tfTabs').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; tf = c.dataset.tf; store.set('tf', tf); $$('#tfTabs .chip').forEach(x => x.classList.toggle('on', x === c)); chart.set([], 'Reading Hyperliquid…'); loadCandles(); });
  $('#sideTabs').addEventListener('click', e => { const b = e.target.closest('.sd'); if (!b) return; side = b.dataset.s; $$('#sideTabs .sd').forEach(x => x.classList.toggle('on', x === b)); ticket(); });
  $('#otSize').addEventListener('input', ticket); $('#otLev').addEventListener('input', ticket); $('#otPx').addEventListener('input', ticket);
  $('#otType').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; otype = c.dataset.t; $$('#otType .chip').forEach(x => x.classList.toggle('on', x === c)); $('#otLimitRow').hidden = otype !== 'limit'; $('#otNote').textContent = otype === 'limit' ? 'Limit orders rest on Hyperliquid\'s book until the price reaches them (good till cancelled). Cancel them under Positions and orders.' : 'Market orders are immediate-or-cancel limits 2% past the mid price, the same way Hyperliquid\'s SDK sends them.'; if (otype === 'limit' && !$('#otPx').value && current()) $('#otPx').value = String(H.pxRound(current().mid || current().mark, current().dec)); ticket(); });
  $('#otMid').addEventListener('click', () => { const m = current(); if (m) { $('#otPx').value = String(H.pxRound(m.mid || m.mark, m.dec)); ticket(); } });
  $('#otMax').addEventListener('click', e => busy(e.currentTarget, async () => { const p = acc(), msg = $('#otMsg'); if (!p) return say(msg, 'Make a Hyperliquid account in <a href="#fund">Shield in</a> first.', 'err'); try { const b = await V.balanceOf('hl', p.addr), v = Math.floor((b.wd + b.spot) * 100) / 100; $('#otSize').value = v > 0 ? String(v) : ''; if (!(v > 0)) say(msg, 'This account has no free USDC yet. <a href="#fund">Shield in</a> first.', 'err'); ticket(); } catch (err) { say(msg, errHtml(err), 'err'); } }));
  ['#otTp', '#otSl'].forEach(id => $(id).addEventListener('input', ticket));
  $('#otGo').addEventListener('click', e => placeOrder(e.currentTarget));
  $('#otAcc').addEventListener('change', () => account());
  $('#accRefresh').addEventListener('click', e => busy(e.currentTarget, account));
  $('#toPerp').addEventListener('click', e => move(true, e.currentTarget));
  $('#toSpot').addEventListener('click', e => move(false, e.currentTarget));
  $('#ordList').addEventListener('click', e => { const x = e.target.closest('[data-cancel]'); if (x) cancelOrder(x.dataset.cancel, x.dataset.oid, x); });
  $('#posList').addEventListener('click', e => {
    const c = e.target.closest('[data-close]'); if (c) return closePos(c.dataset.close, c);
    const x = e.target.closest('[data-cancel]'); if (x) return cancelOrder(x.dataset.cancel, x.dataset.oid, x);
    const k = e.target.closest('[data-card]'); if (k && last) { const x = ((last.state && last.state.assetPositions) || []).map(y => y.position).find(y => y.coin === k.dataset.card); const m = perps.by.get(k.dataset.card); if (x && m) emit('card', { coin: x.coin, long: +x.szi > 0, entry: +x.entryPx, exit: m.mark, open: true, t: Date.now() }); }
  });
  accSel(); on('accounts', () => { accSel(); account(); }); on('balance', ({ kind }) => { if (kind === 'hl') accSel(); });
  ticket(); renderList();
  poll($('#term'), 30000, loadCandles);
  poll($('#term'), 3000, loadBook);
  poll($('#term'), 3500, loadTrades);
  poll($('#term'), 60000, loadCaps);
  poll($('#trade'), 9000, account);
}
