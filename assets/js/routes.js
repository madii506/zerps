// Shield in (ZEC → a fresh account) and shield out (a fresh account → ZEC), both as NEAR Intents 1Click swaps.
// The deposit address is made for one quote; a swap that cannot be filled is refunded to the address in the quote.
import { $, esc, store, on, say, copy, post, api, busy, toUnits, fromUnits, amt, fix, usd, explorer, short, toast, clock, isZec, errHtml } from './core.js';
import * as V from './vault.js';
import * as H from './hl.js';
import * as S from './sol.js';
import * as E from './evm.js';
import { qrSvg } from './vendor/qr.js';

const USDC_TOKEN = 'USDC:0x6d1e7cde53ba9467b783cb7c530ce054';
const ALL = ['hl', 'solana', 'base', 'bsc', 'ethereum'];
const FINAL = new Set(['SUCCESS', 'REFUNDED', 'FAILED']);
const jobs = () => store.get('jobs', []).filter(j => Date.now() - j.made < 3 * 86400e3);
const saveJobs = a => store.set('jobs', a.slice(0, 30));
const upJob = (dep, patch) => { const a = jobs(), j = a.find(x => x.dep === dep); if (j) { Object.assign(j, patch); saveJobs(a); } return j; };
const txLink = (kind, h) => kind === 'zec' ? explorer.zectx(h) : kind === 'hl' ? explorer.hltx(h) : kind === 'solana' ? explorer.soltx(h) : explorer[kind + 'tx'](h);
const toNi = k => V.KINDS[k].ni;

function quoteBox(q) {
  return `<div class="quote"><div><span>You send</span><b>${esc(q.amountInFormatted)} ${esc(q.inSym)}</b><small>${q.amountInUsd ? '≈ ' + usd(q.amountInUsd) : ''}</small></div><span class="arr">→</span><div class="r"><span>You get</span><b>${esc(amt(q.amountOutFormatted, 6))} ${esc(q.outSym)}</b><small>${q.amountOutUsd ? '≈ ' + usd(q.amountOutUsd) : ''}${q.timeEstimate ? ' · about ' + esc(q.timeEstimate < 90 ? q.timeEstimate + ' s' : Math.round(q.timeEstimate / 60) + ' min') : ''}</small></div></div>`;
}
const STEP_IN = ['Waiting for your ZEC', 'Deposit seen on Zcash', 'A solver is filling the swap', 'Delivered to your fresh account'];
const STEP_OUT = ['Sending from your fresh account', 'Deposit seen', 'A solver is filling the swap', 'ZEC delivered to your Zcash address'];
const stage = s => ({ PENDING_DEPOSIT: 0, KNOWN_DEPOSIT_TX: 1, PROCESSING: 2, SUCCESS: 3 }[s] ?? -1);
function steps(el, job) {
  const names = job.dir === 'in' ? STEP_IN : STEP_OUT, st = job.status || 'PENDING_DEPOSIT', k = stage(st);
  let html = names.map((n, i) => {
    let c = i < k ? 'done' : i === k ? (st === 'SUCCESS' ? 'done' : 'now') : '';
    let extra = '';
    if (i === 0 && job.dir === 'out' && job.sent) { c = 'done'; extra = job.sentTx ? ` · <a href="${txLink(job.from, job.sentTx)}" target="_blank" rel="noopener">transaction</a>` : ''; }
    if (i === 3 && st === 'SUCCESS' && job.outTx) extra = ` · <a href="${txLink(job.dir === 'in' ? job.to : 'zec', job.outTx)}" target="_blank" rel="noopener">transaction</a>`;
    return `<li class="${c}">${esc(n)}${extra}</li>`;
  }).join('');
  if (st === 'REFUNDED') html += `<li class="bad">Refunded${job.refunded ? ': ' + esc(job.refunded) : ''}. The swap could not be filled, so the deposit went back to the refund address.</li>`;
  if (st === 'FAILED') html += '<li class="bad">The swap failed. NEAR Intents refunds failed swaps to the refund address in the quote.</li>';
  if (st === 'INCOMPLETE_DEPOSIT') html += '<li class="bad">The deposit was smaller than the quote. Send the rest before the deadline, or it is refunded.</li>';
  el.innerHTML = html;
}
// one loop polls every open job, and draws the newest one of each direction
let looping = false;
async function loop() {
  if (looping) return; looping = true;
  try {
    for (;;) {
      const open = jobs().filter(j => !FINAL.has(j.status) && (j.dir === 'in' || j.sent));
      if (!open.length) break;
      for (const j of open) {
        try {
          const r = await api('status', { d: j.dep });
          const was = j.status; const n = upJob(j.dep, { status: r.status, outTx: (r.destinationTxs || [])[0] || j.outTx || null, refunded: r.refunded || null });
          if (r.status !== was && r.status === 'SUCCESS') toast(j.dir === 'in' ? `Arrived: ${n.outSym} is in your fresh account` : 'ZEC delivered to your Zcash address');
        } catch {}
      }
      draw();
      await new Promise(r => setTimeout(r, document.hidden ? 15000 : 6000));
    }
  } finally { looping = false; draw(); }
}
const STXT = { PENDING_DEPOSIT: 'waiting', KNOWN_DEPOSIT_TX: 'deposit seen', PROCESSING: 'swapping', SUCCESS: 'delivered', REFUNDED: 'refunded', FAILED: 'failed', INCOMPLETE_DEPOSIT: 'short deposit' };
function jobList() {
  const a = jobs().slice(0, 6), el = $('#jobList'); if (!el) return;
  el.innerHTML = a.length ? '<div class="jobs-h">Your routes in this browser</div>' + a.map(j => `<div class="job"><span>${j.dir === 'in' ? 'ZEC → ' + esc(j.outSym) : esc(V.KINDS[j.from] ? V.KINDS[j.from].sym : '') + ' → ZEC'} · ${esc(j.amountIn || '')} ${j.dir === 'in' ? 'ZEC' : ''}</span><span class="st ${esc(j.status || '')}">${esc(STXT[j.status] || (j.dir === 'out' && !j.sent ? 'signing' : j.status || ''))}</span><small>${esc(new Date(j.made).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))} · deposit ${esc(short(j.dep, 5))}</small></div>`).join('') : '';
}
function draw() {
  jobList();
  const a = jobs();
  const ji = a.find(j => j.dir === 'in'), jo = a.find(j => j.dir === 'out');
  if (ji && ji.shown) steps($('#fundSteps'), ji);
  if (jo && jo.shown) steps($('#outSteps'), jo);
}
function addJob(j) { const a = jobs(); a.unshift({ ...j, made: Date.now(), shown: true, status: j.status || 'PENDING_DEPOSIT' }); a.forEach((x, i) => { if (i && x.dir === j.dir) x.shown = false; }); saveJobs(a); draw(); loop(); }

// ---------- shield in
let fundQ = null;
function fundSel() {
  V.fillSelect($('#fundTo'), ALL, 'Make a fresh account first');
  $('#fundTo').querySelectorAll('option').forEach(o => { const [k] = o.value.split(':'); if (V.KINDS[k]) o.textContent += k === 'hl' ? ' · receives USDC' : ` · receives ${V.KINDS[k].sym}`; });
}
async function fundQuote(live) {
  const m = $('#fundMsg'), to = V.picked($('#fundTo')), z = V.zec(), units = toUnits($('#fundAmt').value, 8);
  if (!to) throw new Error('Make a fresh account above first. It is where the swap delivers.');
  if (!z) throw new Error('Add your Zcash address above first. If the swap cannot be filled, NEAR Intents refunds your ZEC there.');
  if (!units) throw new Error('Type how much ZEC to send.');
  const q = await post('quote', { from: 'zec', to: toNi(to.kind), amount: units.toString(), recipient: to.addr, refundTo: z, dry: !live }, 30000);
  q.kind = to.kind; q.dest = to.addr; return q;
}
function initFund() {
  fundSel(); on('accounts', fundSel); on('balance', fundSel);
  const m = $('#fundMsg'), out = $('#fundOut'), go = $('#fundGo');
  const reset = () => { fundQ = null; go.disabled = true; };
  $('#fundAmt').addEventListener('input', reset); $('#fundTo').addEventListener('change', reset); on('zec', reset);
  $('#fundQuote').addEventListener('click', e => busy(e.currentTarget, async () => {
    say(m, ''); try { fundQ = await fundQuote(false); out.innerHTML = quoteBox(fundQ); go.disabled = false; say(m, 'Live quote from NEAR Intents. It moves with the market; the deposit address locks a fresh one.', ''); }
    catch (err) { reset(); out.innerHTML = ''; say(m, errHtml(err), 'err'); }
  }));
  go.addEventListener('click', e => busy(e.currentTarget, async () => {
    say(m, '');
    try {
      const q = await fundQuote(true); if (!q.depositAddress) throw new Error('NEAR Intents gave no deposit address');
      const uri = `zcash:${q.depositAddress}?amount=${q.amountInFormatted}`, dl = q.deadline ? new Date(q.deadline) : null;
      out.innerHTML = quoteBox(q) + `<div class="dep"><div class="qr">${qrSvg(uri, { cell: 4, quiet: 3 })}</div><div><b>Send exactly ${esc(q.amountInFormatted)} ZEC to</b><code>${esc(q.depositAddress)}</code><p>From your own Zcash wallet, ideally from its shielded balance.${dl ? ` Send before ${esc(clock(dl))}, or the quote expires and the deposit is refunded.` : ''}</p><div class="row"><button class="btn sm hot" type="button" data-copy="${esc(q.depositAddress)}">Copy address</button><button class="btn sm ghost" type="button" data-copy="${esc(uri)}">Copy payment link</button></div></div></div>
        <div class="row tight"><input class="in" id="fundTx" placeholder="Optional: your Zcash transaction id" autocomplete="off" spellcheck="false"><button class="btn ghost" type="button" id="fundTxGo">Send it</button></div>`;
      go.disabled = true;
      addJob({ dir: 'in', dep: q.depositAddress, from: 'zec', to: q.kind, dest: q.dest, amountIn: q.amountInFormatted, outSym: q.outSym, deadline: q.deadline });
      say(m, 'Waiting for your ZEC. This page checks the route every few seconds, and picks it up again if you come back later.', 'ok');
    } catch (err) { say(m, errHtml(err), 'err'); }
  }));
  out.addEventListener('click', e => {
    const c = e.target.closest('[data-copy]'); if (c) return copy(c.dataset.copy, 'Copied');
    if (e.target.closest('#fundTxGo')) {
      const tx = ($('#fundTx').value || '').trim(), j = jobs().find(x => x.dir === 'in');
      if (!/^[0-9a-f]{64}$/i.test(tx)) return say(m, 'A Zcash transaction id is 64 hex characters.', 'err');
      if (!j) return; busy(e.target.closest('#fundTxGo'), async () => { try { await post('submit', { txHash: tx, depositAddress: j.dep }); say(m, 'Sent to NEAR Intents. That can speed up how fast it sees your deposit.', 'ok'); } catch (err) { say(m, errHtml(err), 'err'); } });
    }
  });
}

// ---------- shield out
let outQ = null;
function outSel() {
  V.fillSelect($('#outFrom'), ALL, 'Make a fresh account first');
  const p = V.picked($('#outFrom')); $('#outAmtL').textContent = p ? `Amount (${V.KINDS[p.kind].sym})` : 'Amount';
}
const SOL_FEE = 5000n, SOL_RENT = 890880n;
async function maxOf(p) {
  if (p.kind === 'hl') { const b = await V.balanceOf('hl', p.addr); return Math.floor((b.spot + b.wd) * 100) / 100; }
  if (p.kind === 'solana') { const b = BigInt((await V.balanceOf('solana', p.addr)).lamports); return b > SOL_FEE ? fromUnits(b - SOL_FEE, 9) : 0; }
  const w = await E.balance(p.kind, p.addr), gp = BigInt(await E.erpc(p.kind, 'eth_gasPrice', [])) * 115n / 100n, fee = gp * 26250n * 3n / 2n + (p.kind === 'base' ? 30000000000000n : 0n);
  return w > fee ? Math.floor(fromUnits(w - fee, 18) * 1e6) / 1e6 : 0;
}
async function outQuote(live) {
  const p = V.picked($('#outFrom')), z = V.zec();
  if (!p) throw new Error('Pick the fresh account to shield out from.');
  if (!z) throw new Error('Add your Zcash address in Shield in first. The ZEC lands there.');
  const dec = p.kind === 'hl' ? 8 : V.KINDS[p.kind].dec, units = toUnits($('#outAmt').value, dec);
  if (!units) throw new Error('Type an amount, or press Max.');
  const q = await post('quote', { from: toNi(p.kind), to: 'zec', amount: units.toString(), recipient: z, refundTo: p.addr, dry: !live }, 30000);
  return Object.assign(q, { p, units });
}
async function sendOut(q, m) {
  const { p, units } = q, dep = q.depositAddress;
  if (p.kind === 'hl') {
    const amount = fromUnits(units, 8), b = await V.balanceOf('hl', p.addr);
    if (b.spot + b.wd + 1e-9 < amount) throw new Error(`This account has ${fix(b.spot + b.wd, 2)} USDC free. Close positions or lower the amount.`);
    if (b.spot + 1e-9 < amount) {
      const need = Math.ceil((amount - b.spot) * 1e6) / 1e6, n = H.nonce(), act = { type: 'usdClassTransfer', amount: String(need), toPerp: false, nonce: n };
      say(m, 'Moving USDC from perps to spot…');
      const r = await post('hlx', { action: act, nonce: n, signature: H.signUser(act, p.a.priv) });
      if (r.status !== 'ok' && !/unified|abstraction/i.test(String(r.response))) throw new Error('Hyperliquid refused the move to spot: ' + String(r.response || r.status));
    }
    const n = H.nonce(), act = { type: 'spotSend', destination: dep, amount: String(amount), token: USDC_TOKEN, time: n };
    say(m, 'Signing and sending USDC to the deposit address…');
    const r = await post('hlx', { action: act, nonce: n, signature: H.signUser(act, p.a.priv) });
    if (r.status !== 'ok') throw new Error('Hyperliquid refused the transfer: ' + String(r.response || r.status));
    return null;
  }
  if (p.kind === 'solana') {
    const l = BigInt(await S.balance(p.addr)), left = l - units - SOL_FEE;
    if (left < 0n) throw new Error('Not enough SOL for that amount and the network fee.');
    if (left > 0n && left < SOL_RENT) throw new Error('Solana needs at least 0.0009 SOL left in a wallet, or none at all. Lower the amount, or press Max.');
    const key = { pub: p.a.pub, secret: p.a.secret }, tx = S.signedTransfer(key, dep, units, await S.blockhash());
    const sig = await S.send(tx); await S.confirm(sig); post('submit', { txHash: sig, depositAddress: dep }).catch(() => {}); return sig;
  }
  const h = await E.sendTx(p.kind, p.a.priv, { to: dep, value: units });
  await E.waitTx(p.kind, h); post('submit', { txHash: h, depositAddress: dep }).catch(() => {}); return h;
}
function initOut() {
  outSel(); on('accounts', outSel); on('balance', outSel);
  const m = $('#outMsg'), out = $('#outOut'), go = $('#outGo');
  const reset = () => { outQ = null; go.disabled = true; };
  $('#outFrom').addEventListener('change', () => { reset(); outSel(); out.innerHTML = ''; });
  $('#outAmt').addEventListener('input', reset); on('zec', reset);
  $('#outMax').addEventListener('click', e => busy(e.currentTarget, async () => {
    const p = V.picked($('#outFrom')); if (!p) return say(m, 'Pick the fresh account to shield out from.', 'err');
    try { const v = await maxOf(p); $('#outAmt').value = v > 0 ? String(v) : ''; reset(); say(m, v > 0 ? `Max leaves ${p.kind === 'hl' ? 'nothing behind' : 'only the network fee'}.` : 'Nothing to send from this account yet.', v > 0 ? '' : 'err'); }
    catch (err) { say(m, errHtml(err), 'err'); }
  }));
  $('#outQuote').addEventListener('click', e => busy(e.currentTarget, async () => {
    say(m, ''); try { outQ = await outQuote(false); out.innerHTML = quoteBox(outQ); go.disabled = false; say(m, 'Live quote from NEAR Intents.', ''); }
    catch (err) { reset(); out.innerHTML = ''; say(m, errHtml(err), 'err'); }
  }));
  go.addEventListener('click', e => busy(e.currentTarget, async () => {
    say(m, '');
    let q;
    try {
      q = await outQuote(true); if (!q.depositAddress) throw new Error('NEAR Intents gave no deposit address');
      out.innerHTML = quoteBox(q);
      addJob({ dir: 'out', dep: q.depositAddress, from: q.p.kind, to: 'zec', amountIn: q.amountInFormatted, outSym: 'ZEC', sent: false });
      const tx = await sendOut(q, m);
      upJob(q.depositAddress, { sent: true, sentTx: tx }); draw(); loop(); go.disabled = true;
      say(m, 'Sent. NEAR Intents now swaps it into ZEC for your Zcash address.', 'ok');
      V.balanceOf(q.p.kind, q.p.addr).catch(() => {});
    } catch (err) {
      if (q && q.depositAddress) { const a = jobs().filter(j => j.dep !== q.depositAddress); saveJobs(a); $('#outSteps').innerHTML = ''; }
      say(m, errHtml(err), 'err');
    }
  }));
}
export function init() { initFund(); initOut(); draw(); loop(); }
