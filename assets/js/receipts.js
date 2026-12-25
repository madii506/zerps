// Receipts: a share card for a closed (or open) trade. Coin, side, entry, exit and the move. No address, no size, no balance.
import { $, esc, on, say, busy, hl, px, pct, amt, day, copy, download, short } from './core.js';
import * as V from './vault.js';
import { COIN, stillOf } from './map.js';

let card = null, bg = null;
const move = c => (c.exit / c.entry - 1) * (c.long ? 1 : -1) * 100;
function draw(c) {
  const cv = $('#pnlCard'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
  bg = bg || stillOf('banner', W, H, .37, .34);
  g.drawImage(bg, 0, 0);
  g.fillStyle = 'rgba(0,0,0,.88)'; g.fillRect(0, H - 92, W, 92);
  // the z mark and the name
  g.save(); g.translate(64, 56); g.scale(.62, .62); g.fillStyle = '#FF6B00';
  g.fill(new Path2D('M0 0 L64 0 L64 11 L21 52 L64 52 L75 58 L64 64 L0 64 L0 52 L43 11 L0 11 Z')); g.restore();
  g.fillStyle = '#F6F1E9'; g.font = '800 26px Inter, system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('ZERPS', 122, 76);
  if (!c) {
    g.fillStyle = '#8d867b'; g.font = '500 30px Inter, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('Your card appears here after your first close.', W / 2, H / 2 + 10); return;
  }
  const [fill, ink] = COIN[c.coin] || ['#2a2622', '#F6F1E9'], mv = move(c);
  g.beginPath(); g.arc(122, 252, 56, 0, Math.PI * 2); g.fillStyle = '#000'; g.fill(); g.beginPath(); g.arc(122, 252, 50, 0, Math.PI * 2); g.fillStyle = fill; g.fill();
  g.fillStyle = ink; g.font = `800 ${c.coin.length > 3 ? 24 : 30}px Inter, system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(c.coin.slice(0, 5), 122, 254);
  g.textAlign = 'left'; g.fillStyle = '#F6F1E9'; g.font = '700 46px Inter, system-ui, sans-serif'; g.fillText(`${c.coin} perp`, 200, 232);
  const tag = c.long ? 'LONG' : 'SHORT', col = c.long ? '#38d39a' : '#ff5a4c';
  g.font = '800 20px ZM, ui-monospace, monospace'; const tw = g.measureText(tag).width + 28; g.fillStyle = col; g.beginPath(); g.roundRect ? g.roundRect(200, 262, tw, 36, 8) : g.rect(200, 262, tw, 36); g.fill();
  g.fillStyle = c.long ? '#00170c' : '#1c0300'; g.fillText(tag, 214, 281);
  g.fillStyle = '#8d867b'; g.font = '600 20px ZM, ui-monospace, monospace'; g.fillText(c.open ? 'OPEN · MARK PRICE' : 'CLOSED', 214 + tw, 281);
  g.fillStyle = mv >= 0 ? '#38d39a' : '#ff5a4c'; g.font = '800 150px Inter, system-ui, sans-serif'; g.fillText(pct(mv, 2), 64, 430);
  g.fillStyle = '#8d867b'; g.font = '600 22px ZM, ui-monospace, monospace'; g.fillText('PRICE MOVE IN THE TRADE\u2019S DIRECTION', 70, 520);
  g.fillStyle = '#F6F1E9'; g.font = '600 32px ZM, ui-monospace, monospace'; g.fillText(`${px(c.entry)}  →  ${px(c.exit)}`, 70, 568);
  g.fillStyle = '#5b554d'; g.font = '500 20px ZM, ui-monospace, monospace'; g.textAlign = 'right'; g.fillText(`${day(c.t)} · traded on Hyperliquid from an account with no past`, W - 64, H - 50);
}
function list(F) {
  const box = $('#fillsList');
  const closes = F.filter(f => +f.closedPnl && /^Close|>/.test(f.dir || '')).slice(0, 30);
  if (!closes.length) { box.innerHTML = '<div class="empty">No closed trades on this account yet.</div>'; return []; }
  const cards = closes.map(f => { const long = /Long/.test(f.dir), sz = +f.sz, ex = +f.px, pnl = +f.closedPnl, entry = long ? ex - pnl / sz : ex + pnl / sz; return { coin: f.coin, long, entry, exit: ex, t: f.time, open: false }; });
  box.innerHTML = cards.map((c, i) => `<button class="frow" type="button" data-i="${i}"><span><b>${esc(c.coin)} ${c.long ? 'long' : 'short'}</b><small>${esc(day(c.t))} · ${px(c.entry)} → ${px(c.exit)}</small></span><span class="${move(c) >= 0 ? 'up' : 'dn'}">${pct(move(c), 2)}</span><span class="dim">Card →</span></button>`).join('');
  return cards;
}
let cards = [];
async function load(btn) {
  const p = V.picked($('#otAcc')) || (V.list('hl')[0] ? { kind: 'hl', a: V.list('hl')[0], addr: V.list('hl')[0].addr } : null);
  if (!p) { $('#fillsList').innerHTML = '<div class="empty">Make a Hyperliquid account in <a href="#fund">Shield in</a>. Its closed trades show up here.</div>'; return; }
  const run = async () => { try { const F = await hl('userFills', { user: p.addr }); cards = list(Array.isArray(F) ? F : []); } catch { $('#fillsList').innerHTML = '<div class="empty">Hyperliquid did not answer. Try again.</div>'; } };
  return btn ? busy(btn, run) : run();
}
function show(c) { card = c; draw(c); $('#cardDl').disabled = !c; $('#cardCopy').disabled = !c; }
export function init() {
  document.fonts.ready.then(() => draw(null));
  $('#fillsLoad').addEventListener('click', e => load(e.currentTarget));
  $('#fillsList').addEventListener('click', e => { const b = e.target.closest('.frow'); if (!b) return; document.querySelectorAll('.frow').forEach(x => x.classList.toggle('on', x === b)); show(cards[+b.dataset.i]); });
  $('#cardDl').addEventListener('click', () => { if (!card) return; $('#pnlCard').toBlob(b => b && download(`zerps-${card.coin}-${card.long ? 'long' : 'short'}.png`, b), 'image/png'); });
  $('#cardCopy').addEventListener('click', () => { if (!card) return; copy(`${card.long ? 'Long' : 'Short'} ${card.coin}, ${pct(move(card), 2)} from ${px(card.entry)} to ${px(card.exit)}. Traded on Hyperliquid from an account with no past, funded from shielded ZEC with ZERPS.`, 'Post text copied'); });
  on('card', c => { show(c); document.getElementById('receipts').scrollIntoView({ behavior: 'smooth' }); });
  on('fills', () => load());
  on('accounts', () => load());
  load();
}
