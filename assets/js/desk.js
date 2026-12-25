// The desk: Zcash and Monero live (price, blocks, hashrate, perp volume), every privacy coin with a 7-day line, and the Solana link check.
import { $, esc, on, say, busy, api, poll, perps, px, usd, big, pct, cls, si, ago, amt, clock, short, errHtml } from './core.js';
import { select } from './perps.js';
import { tkIcon } from './spot.js';
import { countTo } from './motion.js';

function spark(c, data, up) {
  if (!c) return;
  if (!c._drawn && !matchMedia('(prefers-reduced-motion: reduce)').matches) { c._drawn = true; const t0 = c._anim = performance.now(); const step = () => { if (c._anim !== t0) return; const k = Math.min(1, (performance.now() - t0) / 900); sparkAt(c, data, up, k); if (k < 1) requestAnimationFrame(step); }; step(); return; }
  c._anim = 0; sparkAt(c, data, up, 1);
}
function sparkAt(c, data, up, kk) {
  if (!c || !data || data.length < 2) return;
  const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); if (!r.width) return;
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const lo = Math.min(...data), hi = Math.max(...data), W = r.width, H = r.height, y = v => H - 3 - (v - lo) / ((hi - lo) || 1) * (H - 6);
  const col = up ? '#38d39a' : '#ff5a4c';
  const cut = Math.max(2, Math.ceil(data.length * kk)), part = data.slice(0, cut);
  g.beginPath(); part.forEach((v, i) => { const x = i / (data.length - 1) * W; i ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); });
  g.strokeStyle = col; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
  g.lineTo((cut - 1) / (data.length - 1) * W, H); g.lineTo(0, H); g.closePath(); g.globalAlpha = .1; g.fillStyle = col; g.fill(); g.globalAlpha = 1;
}
let coins = [], net = null;
function coinCard(p, c, n, perpName, unit) {
  if (c) countTo($(`#${p}Px`), c.price, usd); else $(`#${p}Px`).textContent = '—';
  const ch = $(`#${p}Ch`); ch.textContent = c ? pct(c.ch24) + ' 24h' : ''; ch.className = cls(c && c.ch24);
  if (c) countTo($(`#${p}Mc`), c.mcap, big); else $(`#${p}Mc`).textContent = '—';
  if (c) spark($(`#${p}Spark`), c.spark, (c.ch7 || 0) >= 0);
  $(`#${p}H`).textContent = n && n.height ? n.height.toLocaleString('en-US') : '—';
  $(`#${p}Ago`).textContent = n && n.time ? ago(n.time) : '—';
  $(`#${p}Hr`).textContent = n && n.hashrate ? si(n.hashrate, unit) : '—';
  const m = perps.by.get(perpName); $(`#${p}Pv`).textContent = m ? big(m.vol) : '—';
}
function render() {
  const z = coins.find(c => c.id === 'zcash'), x = coins.find(c => c.id === 'monero');
  coinCard('z', z, net && net.zcash, 'ZEC', 'Sol/s'); coinCard('x', x, net && net.monero, 'XMR', 'H/s');
  $('#zTx').textContent = net && net.zcash && net.zcash.tx24 != null ? amt(net.zcash.tx24, 0) : '—';
  const zb = net && net.zcash && net.zcash.blocks24, bt = zb ? 86400 / zb : null;
  $('#zBt').textContent = bt ? `${bt.toFixed(0)} s · ${amt(zb, 0)} blocks` : '—';
  $('#cmpZb').textContent = bt ? `About one every ${bt.toFixed(0)} seconds: ${amt(zb, 0)} blocks in the last 24 hours.` : '—';
  // the privacy crown: market caps side by side
  if (z && x && z.mcap && x.mcap) {
    const mx = Math.max(z.mcap, x.mcap); $('#crZ').style.setProperty('--w', (z.mcap / mx * 100).toFixed(1) + '%'); $('#crX').style.setProperty('--w', (x.mcap / mx * 100).toFixed(1) + '%');
    countTo($('#crZv'), z.mcap, big); countTo($('#crXv'), x.mcap, big);
    const lead = z.mcap >= x.mcap ? ['Zcash', z, x] : ['Monero', x, z];
    $('#crNow').textContent = `${lead[0]} leads, ${(lead[1].mcap / lead[2].mcap).toFixed(2)}x the other's market cap.`;
    $('.crown').classList.add('go');
  }
  $('#xMp').textContent = net && net.monero && net.monero.mempool != null ? amt(net.monero.mempool, 0) + ' waiting' : '—';
  const box = $('#pcList');
  if (!coins.length) return;
  box.innerHTML = coins.map((c, i) => { const m = perps.by.get(c.sym); return `<div class="pc-row"><span class="sp-coin">${tkIcon(c.sym, c.id, c.img)}<div><b>${esc(c.sym)}</b><small>${esc(c.name)}</small></div></span><span>${usd(c.price)}</span><span class="${cls(c.ch24)}">${pct(c.ch24, 1)}</span><span class="${cls(c.ch7)}">${pct(c.ch7, 1)}</span><span>${big(c.mcap)}</span><span>${m ? `<button class="btn ghost" type="button" data-perp="${esc(c.sym)}">Trade ${m.lev}x</button>` : '<span class="dim">—</span>'}</span><canvas data-i="${i}"></canvas></div>`; }).join('');
  box.querySelectorAll('canvas').forEach(cv => { const c = coins[+cv.dataset.i]; spark(cv, c.spark, (c.ch7 || 0) >= 0); });
}
async function load() {
  const [a, b] = await Promise.allSettled([api('markets'), api('net')]);
  if (a.status === 'fulfilled') coins = a.value.coins || [];
  if (b.status === 'fulfilled') net = b.value;
  const st = $('#deskState');
  if (a.status === 'fulfilled' || b.status === 'fulfilled') { st.textContent = `Live · ${clock(Date.now())}`; st.className = 'state mono live'; }
  else { st.textContent = 'Sources unreachable · retrying'; st.className = 'state mono bad'; if (!coins.length) $('#pcList').innerHTML = '<div class="empty">CoinGecko did not answer. Retrying.</div>'; }
  render();
}
// ---------- link check
const VERDICT = {
  linked: ['!', 'Linked', 'These two wallets are tied directly: one sent SOL to the other, or funded it. Anyone can see it.'],
  funder: ['~', 'Same funder', 'Both wallets were funded, a few hops back, by the same wallet. Trackers group wallets this way.'],
  overlap: ['?', 'Shared counterparties', 'No direct link and no shared funder, but both moved SOL with the same wallets. That can be enough to group them.'],
  none: ['✓', 'No link found', 'No direct transfer, no shared funder in three hops, and no shared counterparties in their recent history.'],
};
function linkOut(r) {
  const [ic, t, d] = VERDICT[r.verdict] || VERDICT.none;
  const line = (lab, x) => `${lab}: ${amt(x.sigs, 0)}${x.more ? '+' : ''} transactions, first ${x.first ? ago(x.first) : '—'}, ${x.funders} funding hop${x.funders === 1 ? '' : 's'} traced`;
  const peers = (r.sharedPeers || []).slice(0, 5).map(p => `<code>${esc(short(p.addr, 5))}</code>`).join(' ');
  return `<div class="verdict ${esc(r.verdict)}"><i>${ic}</i><div><b>${t}</b><p>${d}</p>${r.direct ? `<p>Direct transfers: ${r.direct.n}, about ${amt(r.direct.lamports / 1e9, 4)} SOL.</p>` : ''}${r.sharedFunders && r.sharedFunders.length ? `<p>Shared funder: <code>${esc(short(r.sharedFunders[0], 5))}</code></p>` : ''}${peers ? `<p>Shared counterparties: ${peers}</p>` : ''}<p class="small dim">${line('First wallet', r.a)} · ${line('second wallet', r.b)}</p></div></div>`;
}
export function init() {
  $('#pcList').addEventListener('click', e => { const b = e.target.closest('[data-perp]'); if (b) select(b.dataset.perp, true); });
  $('#pcList').addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
  $('#pcList').addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
  on('perps', () => { if (coins.length || net) render(); });
  poll($('#desk'), 90000, load);
  const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
  $('#linkForm').addEventListener('submit', e => {
    e.preventDefault(); const a = $('#linkA').value.trim(), b = $('#linkB').value.trim(), m = $('#linkMsg'), out = $('#linkOut');
    if (!B58.test(a) || !B58.test(b)) return say(m, 'Paste two Solana wallet addresses.', 'err');
    if (a === b) return say(m, 'That is the same wallet twice.', 'err');
    busy(e.submitter || $('#linkForm button'), async () => {
      say(m, 'Reading both wallets from Solana. Busy wallets take a few seconds…'); out.innerHTML = '';
      try { out.innerHTML = linkOut(await api('link', { w1: a, w2: b }, 45000)); say(m, ''); }
      catch (err) { say(m, errHtml(err), 'err'); }
    });
  });
}
