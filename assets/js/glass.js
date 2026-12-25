// The glass house: live trades that name both sides, and any account's positions, read with Hyperliquid's own free API.
import { $, $$, esc, on, say, busy, hl, poll, perps, px, usd, big, pct, cls, amt, short, isHex, explorer, copy, ago, day } from './core.js';
import { decodeAll, countTo } from './motion.js';
import * as V from './vault.js';

let coin = 'ZEC', seen = new Set();
const since = ms => { const d = Math.max(0, (Date.now() - ms) / 1000); return d < 60 ? Math.floor(d) + 's' : d < 3600 ? Math.floor(d / 60) + 'm' : d < 86400 ? Math.floor(d / 3600) + 'h' : Math.floor(d / 86400) + 'd'; };
async function trades() {
  const box = $('#glassTrades');
  try {
    const j = await hl('recentTrades', { coin });
    const L = (Array.isArray(j) ? j : []).filter(t => Array.isArray(t.users) && t.users.length === 2).sort((a, b) => b.time - a.time).slice(0, 24);
    if (!L.length) { box.innerHTML = '<div class="empty">No trades in the last moments.</div>'; return; }
    const head = '<div class="trow head"><span>Side</span><span>Price</span><span>Buyer</span><span>Seller</span><time>When</time></div>';
    box.innerHTML = head + L.map(t => {
      const k = t.tid + ':' + t.time, fresh = seen.size && !seen.has(k); seen.add(k);
      const buy = t.side === 'B';
      return `<div class="trow"${fresh ? '' : ' style="animation:none"'}><span class="s ${buy ? 'up' : 'dn'}">${buy ? 'BUY' : 'SELL'} ${esc(amt(+t.sz, 4))}</span><span>${px(+t.px)}</span><button type="button" data-u="${esc(t.users[0])}" title="Open the buyer's account">${esc(short(t.users[0], 4))}</button><button type="button" data-u="${esc(t.users[1])}" title="Open the seller's account">${esc(short(t.users[1], 4))}</button><time>${esc(since(t.time))}</time></div>`;
    }).join('');
    if (seen.size > 600) seen = new Set([...seen].slice(-300));
    $('#glassState').textContent = `Live · ${coin} trades`; $('#glassState').className = 'state mono live';
  } catch (e) { box.innerHTML = '<div class="empty">Hyperliquid did not answer. Retrying.</div>'; }
}
// where an account's money came from and went: Hyperliquid's own ledger of deposits, withdrawals and transfers
const SYS = a => /^0x2000000000000000000000000000000000000|^0x2{40}$/i.test(a || '');
function trail(addr, led) {
  if (!Array.isArray(led)) return '';
  if (!led.length) return '<div class="trail"><div class="trail-h"><b>Money trail</b><span>Hyperliquid ledger</span></div><p class="small dim">No deposits, withdrawals or transfers on record.</p></div>';
  const me = addr.toLowerCase(), who = a => a && a.toLowerCase() === me ? 'itself' : SYS(a) ? 'HyperEVM' : a ? `<button class="cpy tr-u" type="button" data-u="${esc(a)}" title="Follow the money to this account">${esc(short(a, 4))}</button>` : '—';
  const rows = led.slice(0, 12).map(x => {
    const d = x.delta || {}, t = d.type, v = Number(d.usdc ?? d.usdcValue ?? d.amount ?? 0), tok = d.token && d.token !== 'USDC' ? ` ${esc(d.token)}` : '';
    let dir = '', what = '', link = '';
    if (t === 'deposit') { dir = 'in'; what = 'Deposit from Arbitrum'; link = `<a href="https://arbiscan.io/tx/${esc(x.hash)}" target="_blank" rel="noopener">tx ↗</a>`; }
    else if (t === 'withdraw') { dir = 'out'; what = 'Withdrawal to Arbitrum'; link = `<a href="https://arbiscan.io/tx/${esc(x.hash)}" target="_blank" rel="noopener">tx ↗</a>`; }
    else if (t === 'internalTransfer' || t === 'spotTransfer' || t === 'send') { const inbound = (d.destination || '').toLowerCase() === me && (d.user || '').toLowerCase() !== me; const self = (d.user || '').toLowerCase() === me && (d.destination || '').toLowerCase() === me; dir = self ? 'self' : inbound ? 'in' : 'out'; what = self ? 'Moved between its own balances' : inbound ? `From ${who(d.user)}` : `To ${who(d.destination)}`; }
    else if (t === 'accountClassTransfer') { dir = 'self'; what = d.toPerp ? 'Spot to perps' : 'Perps to spot'; }
    else if (t === 'liquidation') { dir = 'out'; what = 'Liquidated'; }
    else { dir = 'self'; what = esc(String(t || 'Other').replace(/([A-Z])/g, ' $1').toLowerCase()); }
    return `<div class="tr-row ${dir}"><i></i><span class="tr-w">${what}</span><span class="tr-v">${dir === 'in' ? '+' : dir === 'out' ? '−' : ''}${v ? usd(Math.abs(v)).replace('$', '') + (tok || ' USDC') : ''}</span><time>${esc(day(x.time))}</time>${link}</div>`;
  }).join('');
  const first = led[led.length - 1], fd = first && first.delta || {};
  const origin = fd.type === 'deposit' ? 'Its first money arrived as a deposit from an Arbitrum wallet, and that wallet is one click away.' : fd.type ? 'Its first money arrived from another account on Hyperliquid. Click any address to follow it.' : '';
  return `<div class="trail"><div class="trail-h"><b>Money trail</b><span>${led.length >= 200 ? '200+' : led.length} moves on Hyperliquid's ledger</span></div><p class="small">${origin}</p>${rows}</div>`;
}
export async function look(addr, btn) {
  const out = $('#glassOut'), m = $('#glassMsg'); addr = String(addr || '').trim();
  if (!isHex(addr)) return say(m, 'A Hyperliquid address is 0x followed by 40 hex characters.', 'err');
  $('#glassIn').value = addr;
  const run = async () => {
    say(m, 'Reading the account…');
    try {
      const [st, fills, led] = await Promise.all([hl('clearinghouseState', { user: addr }), hl('userFills', { user: addr }).catch(() => []), hl('userNonFundingLedgerUpdates', { user: addr, startTime: 0 }).catch(() => null)]);
      const ps = ((st && st.assetPositions) || []).map(x => x.position).filter(x => +x.szi);
      const ms = (st && st.marginSummary) || {}, F = Array.isArray(fills) ? fills : [];
      const mine = V.list('hl').some(a => a.addr.toLowerCase() === addr.toLowerCase());
      out.innerHTML = `<div class="acct"><div class="acct-h"><button class="cpy" type="button" data-copy="${esc(addr)}" data-decode="${esc(short(addr, 6))}">${esc(short(addr, 6))}</button><a class="small" href="${explorer.hl(addr)}" target="_blank" rel="noopener">Hyperliquid explorer ↗</a></div>
        <div class="acct-n"><div><span>Account value</span><b data-count="${+ms.accountValue || 0}">${usd(+ms.accountValue)}</b></div><div><span>Open positions</span><b data-count="${ps.length}" data-fmt="n">${ps.length}</b></div><div><span>Position value</span><b data-count="${+ms.totalNtlPos || 0}" data-fmt="big">${big(+ms.totalNtlPos)}</b></div></div>
        ${ps.length ? `<div class="ptwrap"><table class="ptab"><thead><tr><th>Coin</th><th>Side</th><th class="num">Size</th><th class="num">Entry</th><th class="num">Liquidation</th><th class="num">PnL</th></tr></thead><tbody>${ps.slice(0, 12).map(x => { const lg = +x.szi > 0; return `<tr><td>${esc(x.coin)}</td><td><span class="pill ${lg ? 'long' : 'short'}">${lg ? 'LONG' : 'SHORT'} ${x.leverage ? esc(x.leverage.value) + 'x' : ''}</span></td><td class="num">${amt(Math.abs(+x.szi), 4)}</td><td class="num">${px(+x.entryPx)}</td><td class="num">${x.liquidationPx ? px(+x.liquidationPx) : '—'}</td><td class="num ${cls(+x.unrealizedPnl)}">${usd(+x.unrealizedPnl)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="small dim" style="margin:0">No open positions right now.</p>'}
        ${F.length ? `<div class="small dim">Newest fills: ${F.slice(0, 4).map(f => `${esc(f.dir || (f.side === 'B' ? 'Buy' : 'Sell'))} ${esc(amt(+f.sz, 4))} ${esc(f.coin)} at ${px(+f.px)}`).join(' · ')}${F.length >= 300 ? ' · and hundreds more' : ` · ${F.length} in total`}</div>` : ''}
      </div>${trail(addr, led)}`;
      decodeAll(out); out.querySelectorAll('[data-count]').forEach(el => countTo(el, +el.dataset.count, v => el.dataset.fmt === 'big' ? big(v) : el.dataset.fmt === 'n' ? String(Math.round(v)) : usd(v)));
      say(m, mine ? 'This is one of your fresh accounts. Everyone can read it like this, but nothing here points back to you.' : ps.length ? 'Every number above is public, live, and free to read. Trackers read it the same way, all day.' : 'Nothing open, but its history is just as public.', mine ? 'ok' : '');
    } catch (e) { say(m, 'Hyperliquid did not answer. Try again in a moment.', 'err'); }
  };
  return btn ? busy(btn, run) : run();
}
function mineChips() {
  const L = V.list('hl'), el = $('#glassMine');
  el.innerHTML = L.length ? 'Your fresh accounts: ' + L.slice(0, 4).map(a => `<button class="chip" type="button" data-u="${esc(a.addr)}">${esc(short(a.addr, 4))}</button>`).join('') : '';
}
export function init() {
  let p = null;
  $('#glassCoins').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; coin = c.dataset.c; seen = new Set(); $$('#glassCoins .chip').forEach(x => x.classList.toggle('on', x === c)); $('#glassTrades').innerHTML = '<div class="empty">Reading Hyperliquid…</div>'; if (p) p.now(); });
  $('#glassTrades').addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (b) look(b.dataset.u); });
  $('#glassMine').addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (b) look(b.dataset.u); });
  $('#glassForm').addEventListener('submit', e => { e.preventDefault(); look($('#glassIn').value, e.submitter || $('#glassForm button')); });
  $('#glassOut').addEventListener('click', e => { const u = e.target.closest('[data-u]'); if (u) { look(u.dataset.u); document.getElementById('glassOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; } const c = e.target.closest('[data-copy]'); if (c) copy(c.dataset.copy, 'Address copied'); });
  mineChips(); on('accounts', mineChips);
  p = poll($('#glass'), 5000, trades);
}
