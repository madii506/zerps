// Spot: privacy coins on Solana, Base, BNB Chain and Ethereum, bought and sold from fresh wallets.
// Solana through Jupiter (PumpPortal for coins still on a pump.fun curve); the EVM chains through KyberSwap.
import { $, $$, esc, on, say, toast, busy, api, post, poll, px, usd, big, pct, cls, amt, short, toUnits, fromUnits, num, hue, clock, explorer, herr, errHtml } from './core.js';
import * as V from './vault.js';
import * as S from './sol.js';
import * as E from './evm.js';

const SOL_MINT = 'So11111111111111111111111111111111111111112';
const CH = { solana: 'SOL', base: 'BASE', bsc: 'BNB', ethereum: 'ETH' };
const NATIVE = { solana: ['SOL', 9], base: ['ETH', 18], bsc: ['BNB', 18], ethereum: ['ETH', 18] };
let rows = [], chain = 'all', unv = false, sel = null, side = 'buy', q = null;
const decs = new Map();

export const tkIcon = (sym, key, img) => `<span class="tk" style="background:hsl(${hue(key)} 40% 22%)">${esc(String(sym || '?').slice(0, 4))}${img ? `<img src="/api/z?a=icon&u=${encodeURIComponent(img)}" alt="" loading="lazy">` : ''}</span>`;
function render() {
  const box = $('#spList');
  const L = rows.filter(r => (chain === 'all' || r.chain === chain) && (unv || r.trust !== 'unverified'));
  if (!rows.length) return;
  box.innerHTML = L.length ? L.map(r => `<button class="sp-row${sel && sel.addr === r.addr && sel.chain === r.chain ? ' on' : ''}" type="button" data-k="${esc(r.chain + ':' + r.addr)}">
    <span class="sp-coin">${tkIcon(r.sym, r.addr, r.img)}<div><b>${esc(r.sym)}<em class="chn">${CH[r.chain]}</em></b><small>${esc(r.name)}</small></div></span>
    <span>${usd(r.price)}</span><span class="${cls(r.h24)}">${pct(r.h24, 1)}</span><span>${big(r.vol)}</span><span>${big(r.liq)}</span><span><i class="trust ${r.trust}">${r.trust}</i></span></button>`).join('')
    : `<div class="empty">${unv ? 'Nothing on this chain right now.' : 'No verified or listed coin on this chain right now. Tick "Show unverified" to see the rest, at your own risk.'}</div>`;
}
async function load() {
  try {
    const j = await api('board'); rows = j.rows || [];
    $('#spotState').textContent = `Live · ${rows.length} coins · ${clock(j.t * 1000)}`; $('#spotState').className = 'state mono live';
    if (sel) { const r = rows.find(x => x.addr === sel.addr && x.chain === sel.chain); if (r) sel = r; }
    render();
  } catch (e) {
    $('#spotState').textContent = 'DexScreener unreachable · retrying'; $('#spotState').className = 'state mono bad';
    if (!rows.length) $('#spList').innerHTML = '<div class="empty">DexScreener did not answer. Retrying.</div>';
  }
}
const wallet = () => { const p = V.picked($('#spAcc')); return p && sel && p.kind === sel.chain ? p : null; };
async function decOf(r) {
  const k = r.chain + ':' + r.addr; if (decs.has(k)) return decs.get(k);
  let d = r.chain === 'solana' ? (r.dec ?? (await api('jtok', { id: r.addr })).decimals) : await E.decimalsOf(r.chain, r.addr);
  decs.set(k, d); return d;
}
async function tokenBal(r, owner) {
  if (r.chain === 'solana') {
    const j = await S.rpc('getTokenAccountsByOwner', [owner, { mint: r.addr }, { encoding: 'jsonParsed', commitment: 'confirmed' }]);
    return ((j && j.value) || []).reduce((s, a) => s + BigInt(a.account.data.parsed.info.tokenAmount.amount), 0n);
  }
  return E.tokenBalance(r.chain, r.addr, owner);
}
async function showBal() {
  const el = $('#spBal'), p = wallet(); if (!sel || !p) { el.textContent = ''; return; }
  try {
    const [n, d] = NATIVE[sel.chain], nb = sel.chain === 'solana' ? BigInt(await S.balance(p.addr)) : await E.balance(sel.chain, p.addr);
    const tb = await tokenBal(sel, p.addr), td = await decOf(sel);
    el.textContent = `This wallet: ${amt(fromUnits(nb, d), 5)} ${n} · ${amt(fromUnits(tb, td), 4)} ${sel.sym}`;
  } catch { el.textContent = ''; }
}
function fillWallets() {
  const s = $('#spAcc');
  if (!sel) { s.innerHTML = '<option value="">Pick a coin first</option>'; s.disabled = true; return; }
  V.fillSelect(s, [sel.chain], `Make a ${V.KINDS[sel.chain].name} wallet in Shield in`);
}
function labels() {
  const n = sel ? NATIVE[sel.chain][0] : '';
  $('#spAmtL').textContent = side === 'buy' ? `Spend${n ? ' (' + n + ')' : ''}` : `Sell${sel ? ' (' + sel.sym + ')' : ''}`;
  $('#spPct').hidden = side !== 'sell'; $('#spGo').textContent = side === 'buy' ? 'Sign and buy' : 'Sign and sell';
}
// what the coin's mint itself allows: read straight from Solana
const RISKY = { permanentDelegate: 'a permanent delegate can move anyone\'s tokens', transferHook: 'custom code runs on every transfer', nonTransferable: 'it cannot be transferred', defaultAccountState: 'new holders can start frozen', pausableConfig: 'transfers can be paused' };
async function checkMint(r) {
  const el = $('#spCheck'); el.innerHTML = '';
  if (r.chain !== 'solana') { el.innerHTML = `<span class="ck ok">Sell-back check runs before every buy</span>`; return; }
  el.innerHTML = '<span class="ck">Reading the mint from Solana…</span>';
  try {
    const j = await S.rpc('getAccountInfo', [r.addr, { encoding: 'jsonParsed', commitment: 'confirmed' }]), v = j && j.value, info = v && v.data && v.data.parsed && v.data.parsed.info;
    if (sel !== r) return; if (!info) { el.innerHTML = '<span class="ck">Solana returned no mint data</span>'; return; }
    const t22 = v.data.program === 'spl-token-2022', ext = (info.extensions || []).map(x => x.extension), chips = [];
    chips.push(info.mintAuthority ? `<span class="ck warn" title="Whoever holds it can create more">Mint authority: active</span>` : '<span class="ck ok">Mint authority: renounced</span>');
    chips.push(info.freezeAuthority ? `<span class="ck warn" title="Whoever holds it can freeze any holder's tokens">Freeze authority: active</span>` : '<span class="ck ok">Freeze authority: none</span>');
    chips.push(`<span class="ck">${t22 ? 'Token-2022' : 'SPL Token'} · ${info.decimals} decimals</span>`);
    const fee = (info.extensions || []).find(x => x.extension === 'transferFeeConfig'), bps = fee && fee.state && fee.state.newerTransferFee && fee.state.newerTransferFee.transferFeeBasisPoints;
    if (bps) chips.push(`<span class="ck warn">Transfer fee: ${(bps / 100).toFixed(2)}%</span>`);
    for (const x of ext) if (RISKY[x]) chips.push(`<span class="ck warn" title="${esc(RISKY[x])}">${esc(x)}</span>`);
    if (ext.includes('confidentialTransferMint')) chips.push('<span class="ck ok">Confidential transfers enabled</span>');
    el.innerHTML = chips.join('') + ((info.mintAuthority || info.freezeAuthority) && r.verified ? '<p class="small dim">Bridged and wrapped coins usually keep these authorities: the bridge mints when you deposit.</p>' : '');
  } catch { if (sel === r) el.innerHTML = '<span class="ck">Solana did not answer</span>'; }
}
function pick(r) {
  sel = r; q = null; $('#spGo').disabled = true; $('#spOut').innerHTML = ''; say($('#spMsg'), '');
  $('#spName').textContent = r.sym; $('#spChain').textContent = `${V.KINDS[r.chain].name} · ${short(r.addr)}`;
  const ex = r.chain === 'solana' ? `https://solscan.io/token/${r.addr}` : explorer[r.chain](r.addr).replace('/address/', '/token/');
  $('#spLinks').innerHTML = `${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">DexScreener</a>` : ''}<a href="${esc(ex)}" target="_blank" rel="noopener">Token on explorer</a><span class="trust ${r.trust}">${r.trust}</span>${r.holders ? `<span class="small dim">${amt(r.holders, 0)} holders</span>` : ''}`;
  fillWallets(); labels(); render(); showBal(); checkMint(r);
}
// ---------- quotes
async function quote() {
  const r = sel, p = wallet(); if (!r) throw new Error('Pick a coin on the board.');
  if (!p) throw herr(`Make a ${V.KINDS[r.chain].name} wallet in <a href="#fund">Shield in</a> and fund it first.`);
  const [nsym, nd] = NATIVE[r.chain], td = await decOf(r), raw = $('#spAmt').value;
  let amountIn = side === 'buy' ? toUnits(raw, nd) : toUnits(raw, td);
  if (!amountIn) throw new Error('Type an amount.');
  if (r.chain === 'solana') {
    const [i, o] = side === 'buy' ? [SOL_MINT, r.addr] : [r.addr, SOL_MINT];
    try {
      const j = await api('jq', { in: i, out: o, amt: amountIn.toString(), bps: 150 });
      const outD = side === 'buy' ? td : 9, route = (j.routePlan || []).map(x => x.swapInfo && x.swapInfo.label).filter(Boolean);
      return { kind: 'jup', r, p, raw: j, amountIn, out: fromUnits(j.outAmount, outD), outSym: side === 'buy' ? r.sym : 'SOL', inTxt: `${raw} ${side === 'buy' ? 'SOL' : r.sym}`, note: `Jupiter${route.length ? ' via ' + [...new Set(route)].slice(0, 3).join(', ') : ''} · price impact ${pct(Number(j.priceImpactPct) * 100, 2)}` };
    } catch (e) {
      if (!r.curve) throw e;
      return { kind: 'pump', r, p, amountIn, out: null, outSym: side === 'buy' ? r.sym : 'SOL', inTxt: `${raw} ${side === 'buy' ? 'SOL' : r.sym}`, note: 'Still on its pump.fun curve: PumpPortal builds this trade, with 10% slippage.' };
    }
  }
  const [i, o] = side === 'buy' ? [E.NATIVE, r.addr] : [r.addr, E.NATIVE];
  const j = await api('kq', { chain: r.chain, in: i, out: o, amt: amountIn.toString() });
  const rs = j.routeSummary, outD = side === 'buy' ? td : 18;
  const res = { kind: 'kyber', r, p, raw: j, amountIn, out: fromUnits(rs.amountOut, outD), outSym: side === 'buy' ? r.sym : nsym, inTxt: `${raw} ${side === 'buy' ? nsym : r.sym}`, note: `KyberSwap · gas about ${usd(num(rs.gasUsd))}` };
  if (side === 'buy') {
    const back = await api('kq', { chain: r.chain, in: r.addr, out: E.NATIVE, amt: String(rs.amountOut) }).catch(() => null);
    const ratio = back ? Number(BigInt(back.routeSummary.amountOut) * 10000n / amountIn) / 100 : null;
    res.back = ratio;
    res.note += ratio == null ? ' · no route to sell it back' : ` · selling straight back returns ${ratio.toFixed(1)}% of what you spend`;
    if (ratio == null || ratio < 50) res.block = ratio == null ? 'There is no route to sell this coin back, so ZERPS will not buy it.' : 'Selling straight back would return under half, so ZERPS will not buy it.';
  }
  return res;
}
function showQuote(x) {
  $('#spOut').innerHTML = `<div class="quote"><div><span>You ${side === 'buy' ? 'spend' : 'sell'}</span><b>${esc(x.inTxt)}</b></div><span class="arr">→</span><div class="r"><span>You get about</span><b>${x.out == null ? '—' : esc(amt(x.out, 6)) + ' ' + esc(x.outSym)}</b></div></div><p class="small dim">${esc(x.note)}</p>`;
}
// ---------- send
async function execute(x, m) {
  const { r, p } = x;
  if (r.chain === 'solana') {
    const key = { pub: p.a.pub, secret: p.a.secret };
    let b64;
    if (x.kind === 'jup') b64 = (await post('jswap', { quoteResponse: x.raw, userPublicKey: key.pub })).tx;
    else b64 = (await post('trade', { publicKey: key.pub, action: side, mint: r.addr, denominatedInSol: side === 'buy' ? 'true' : 'false', amount: side === 'buy' ? Number($('#spAmt').value) : Number($('#spAmt').value), slippage: 10, priorityFee: .0005, pool: 'auto' })).tx;
    const { tx } = S.signSerialized(S.b64d(b64), [key]);
    say(m, 'Sent. Waiting for Solana to confirm…');
    const sig = await S.send(tx); await S.confirm(sig); return explorer.soltx(sig);
  }
  if (side === 'sell') {
    const router = x.raw.routerAddress, al = BigInt(await E.erpc(r.chain, 'eth_call', [{ to: r.addr, data: E.erc20.allowance(p.addr, router) }, 'latest']) || '0x0');
    if (al < x.amountIn) {
      say(m, 'Approving KyberSwap to move this coin…'); const h = await E.sendTx(r.chain, p.a.priv, { to: r.addr, data: E.erc20.approve(router, x.amountIn) }); await E.waitTx(r.chain, h);
      x.raw = await api('kq', { chain: r.chain, in: r.addr, out: E.NATIVE, amt: x.amountIn.toString() });
    }
  }
  say(m, 'Building the swap…');
  const b = await post('kb', { chain: r.chain, routeSummary: x.raw.routeSummary, sender: p.addr, bps: 150 });
  const h = await E.sendTx(r.chain, p.a.priv, { to: b.to, value: BigInt(b.value || 0), data: b.data, gasHint: b.gas });
  say(m, 'Sent. Waiting for the block…'); await E.waitTx(r.chain, h); return explorer[r.chain + 'tx'](h);
}
export function init() {
  const m = $('#spMsg'), go = $('#spGo');
  const box = $('#spList');
  box.addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.classList.add('ok'); }, true);
  box.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);
  box.addEventListener('click', e => { const b = e.target.closest('.sp-row'); if (!b) return; const [c, a] = b.dataset.k.split(':'); const r = rows.find(x => x.chain === c && x.addr === a); if (r) pick(r); });
  $('#spotTabs').addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; chain = c.dataset.c; $$('#spotTabs .chip').forEach(x => x.classList.toggle('on', x === c)); render(); });
  $('#spotUnv').addEventListener('change', e => { unv = e.target.checked; render(); });
  $('#spSide').addEventListener('click', e => { const b = e.target.closest('.sd'); if (!b) return; side = b.dataset.s; $$('#spSide .sd').forEach(x => x.classList.toggle('on', x === b)); q = null; go.disabled = true; $('#spOut').innerHTML = ''; $('#spAmt').value = ''; labels(); });
  $('#spAmt').addEventListener('input', () => { q = null; go.disabled = true; });
  $('#spAcc').addEventListener('change', () => { q = null; go.disabled = true; showBal(); });
  $('#spPct').addEventListener('click', e => busy(e.target.closest('.chip'), async () => {
    const c = e.target.closest('.chip'), p = wallet(); if (!c || !sel || !p) return;
    try { const b = await tokenBal(sel, p.addr), d = await decOf(sel), part = BigInt(c.dataset.p) * b / 100n; $('#spAmt').value = part > 0n ? String(fromUnits(part, d)) : ''; q = null; go.disabled = true; if (!(part > 0n)) say(m, `This wallet holds no ${esc(sel.sym)}.`, 'err'); }
    catch (err) { say(m, esc(err.message), 'err'); }
  }));
  $('#spQuote').addEventListener('click', e => busy(e.currentTarget, async () => {
    say(m, ''); try { q = await quote(); showQuote(q); go.disabled = !!q.block; if (q.block) say(m, esc(q.block), 'err'); }
    catch (err) { q = null; go.disabled = true; $('#spOut').innerHTML = ''; say(m, errHtml(err), 'err'); }
  }));
  go.addEventListener('click', e => busy(e.currentTarget, async () => {
    if (!q) return;
    try { const link = await execute(q, m); go.disabled = true; q = null; say(m, `Done. <a href="${esc(link)}" target="_blank" rel="noopener">See it on the explorer</a>.`, 'ok'); toast('Trade confirmed'); showBal(); }
    catch (err) { say(m, errHtml(err), 'err'); }
  }));
  on('accounts', () => { fillWallets(); showBal(); });
  fillWallets(); labels();
  poll($('#spot'), 60000, load);
}
