// Fresh accounts made in this browser: Hyperliquid (secp256k1), Solana (ed25519), Base, BNB Chain and Ethereum (secp256k1).
// Each chain gets its own key, so one address never ties two chains together.
import { $, $$, esc, store, emit, on, toast, say, copy, download, short, hue, isZec, hl, amt, fix, explorer, poll, errHtml, busy } from './core.js';
import * as H from './hl.js';
import * as S from './sol.js';
import * as E from './evm.js';
import { describeZec } from './xray.js';

export const KINDS = {
  hl: { name: 'Hyperliquid', sym: 'USDC', ni: 'hl', tag: 'HL', dec: 8 },
  solana: { name: 'Solana', sym: 'SOL', ni: 'sol', tag: 'SOL', dec: 9 },
  base: { name: 'Base', sym: 'ETH', ni: 'base', tag: 'BASE', dec: 18 },
  bsc: { name: 'BNB Chain', sym: 'BNB', ni: 'bsc', tag: 'BNB', dec: 18 },
  ethereum: { name: 'Ethereum', sym: 'ETH', ni: 'eth', tag: 'ETH', dec: 18 },
};
const mem = {};
export const list = kind => store.get('acc:' + kind, []).concat(mem[kind] || []);
const save = (kind, arr) => { const ok = store.set('acc:' + kind, arr.filter(a => !(mem[kind] || []).includes(a))); emit('accounts', kind); return ok; };
export const addrOf = a => a.addr || a.pub;
export const find = (kind, addr) => list(kind).find(a => addrOf(a) === addr) || null;
export const all = () => Object.keys(KINDS).flatMap(k => list(k).map(a => ({ kind: k, ...a })));
export const zec = () => { const z = store.get('zec', ''); return isZec(z) ? z : ''; };

export function create(kind) {
  const made = Date.now();
  const a = kind === 'solana' ? (k => ({ pub: k.pub, secret: k.secret, made, saved: false }))(S.newKey()) : (p => ({ addr: H.addressOf(p), priv: p, made, saved: false }))(H.newKey());
  const arr = list(kind); arr.unshift(a); const ok = save(kind, arr);
  if (!ok) { mem[kind] = (mem[kind] || []).concat(a); emit('accounts', kind); }
  return { a, ok };
}
export function keyFile(kind, a) {
  const body = kind === 'solana' ? { app: 'zerps', kind, address: a.pub, secretKey: a.secret } : { app: 'zerps', kind, address: a.addr, privateKey: a.priv };
  body.created = new Date(a.made || Date.now()).toISOString();
  body.note = 'Anyone with this file controls this account. Keep it offline. ZERPS will never ask you for it.';
  download(`zerps-${kind}-${addrOf(a).slice(0, 8)}.json`, JSON.stringify(body, null, 2));
  const arr = list(kind), x = arr.find(y => addrOf(y) === addrOf(a)); if (x) { x.saved = true; save(kind, arr); }
}
export function importKey(text, tabKind) {
  let j; try { j = JSON.parse(text); } catch { throw new Error('That file is not a key file'); }
  let kind = j && KINDS[j.kind] ? j.kind : tabKind, a;
  if (Array.isArray(j) || (j && Array.isArray(j.secretKey))) { const k = S.keyFromSecret(Array.isArray(j) ? j : j.secretKey); kind = 'solana'; a = { pub: k.pub, secret: k.secret }; }
  else if (j && /^0x[0-9a-fA-F]{64}$/.test(j.privateKey || '')) {
    if (kind === 'solana') throw new Error('That is an EVM key. Open the Hyperliquid, Base, BNB or Ethereum tab, then import it.');
    a = { addr: H.addressOf(j.privateKey), priv: j.privateKey };
  } else throw new Error('No key found in that file');
  if (find(kind, addrOf(a))) throw new Error('That account is already here');
  const arr = list(kind); arr.unshift({ ...a, made: Date.now(), saved: true }); save(kind, arr);
  return { kind, a };
}
export function remove(kind, addr) { save(kind, list(kind).filter(a => addrOf(a) !== addr)); }

// ---------- balances
export const usdcSpot = s => { const b = ((s && s.balances) || []).find(x => x.coin === 'USDC'); return b ? Math.max(0, Number(b.total) - Number(b.hold || 0)) : 0; };
const bal = new Map();
export const cachedBalance = (kind, addr) => bal.get(kind + ':' + addr) || null;
export async function balanceOf(kind, addr) {
  let r;
  if (kind === 'hl') {
    const [p, s] = await Promise.all([hl('clearinghouseState', { user: addr }), hl('spotClearinghouseState', { user: addr })]);
    const spot = usdcSpot(s), eq = Number((p && p.marginSummary && p.marginSummary.accountValue) || 0), wd = Number((p && p.withdrawable) || 0);
    r = { value: spot + eq, text: `${fix(spot + eq, 2)} USDC`, spot, eq, wd, state: p, spotState: s };
  } else if (kind === 'solana') { const l = await S.balance(addr); r = { value: l / 1e9, text: `${amt(l / 1e9, 4)} SOL`, lamports: l }; }
  else { const w = await E.balance(kind, addr); r = { value: Number(w) / 1e18, text: `${amt(Number(w) / 1e18, 5)} ${KINDS[kind].sym}`, wei: w }; }
  r.t = Date.now(); bal.set(kind + ':' + addr, r); emit('balance', { kind, addr, r }); return r;
}
export const label = (kind, a) => { const b = cachedBalance(kind, addrOf(a)); return `${KINDS[kind].name} · ${short(addrOf(a))}${b ? ' · ' + b.text : ''}`; };

// fill a <select> with accounts of some kinds; keep the current choice when it still exists
export function fillSelect(sel, kinds, empty) {
  const cur = sel.value, opts = kinds.flatMap(k => list(k).map(a => [`${k}:${addrOf(a)}`, label(k, a)]));
  sel.innerHTML = opts.length ? opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('') : `<option value="">${esc(empty)}</option>`;
  if (opts.some(([v]) => v === cur)) sel.value = cur;
  sel.disabled = !opts.length;
  return opts.length;
}
export function picked(sel) { const [kind, addr] = String(sel.value || '').split(':'); if (!KINDS[kind]) return null; const a = find(kind, addr); return a ? { kind, a, addr } : null; }

// ---------- the panel
let tab = 'hl';
function row(kind, a) {
  const ad = addrOf(a), b = cachedBalance(kind, ad), h = hue(ad), arm = armed === ad;
  const ex = kind === 'hl' ? explorer.hl(ad) : explorer[kind](ad);
  return `<div class="acc" data-a="${esc(ad)}">
    <span class="av" style="background:hsl(${h} 85% 62%)">${KINDS[kind].tag}</span>
    <div class="ad"><b><button class="cpy" type="button" data-copy="${esc(ad)}" title="Copy the address">${esc(short(ad, 6))}</button></b><span class="${a.saved ? '' : 'warn'}">${b ? esc(b.text) : 'Reading balance…'} · ${a.saved ? 'key file saved' : 'key not saved yet'}</span></div>
    <div class="ac"><button class="btn sm ${a.saved ? 'ghost' : 'hot'}" type="button" data-act="key">Key file</button><a class="btn sm ghost" href="${ex}" target="_blank" rel="noopener">Explorer</a><button class="btn sm ghost" type="button" data-act="rm">${arm ? 'Sure? Remove' : 'Remove'}</button></div>
  </div>`;
}
let armed = null, armT;
export function render() {
  const arr = list(tab);
  $('#accList').innerHTML = arr.length ? arr.map(a => row(tab, a)).join('') : `<div class="empty">No ${KINDS[tab].name} account yet. A new one has no history at all: it exists only in this browser until it receives funds.</div>`;
  const n = all().length; $('#vaultCount').textContent = n ? `${n} in this browser` : 'In this browser';
  $$('#vaultTabs .chip').forEach(c => c.classList.toggle('on', c.dataset.v === tab));
}
async function refresh() { await Promise.allSettled(list(tab).map(a => balanceOf(tab, addrOf(a)))); render(); }
export function setTab(k) { if (!KINDS[k]) return; tab = k; render(); refresh(); }

// do any of this browser's Hyperliquid accounts touch each other, or a wallet they came from? Read from Hyperliquid's ledger.
async function selfCheck(btn) {
  const out = $('#accCheckOut'), L = list('hl'); if (!L.length) { out.innerHTML = ''; return say($('#accMsg'), 'Make a Hyperliquid account first.', 'err'); }
  await busy(btn, async () => {
    const mine = new Map(L.map(a => [a.addr.toLowerCase(), a.addr])), rows = [];
    for (const a of L) {
      let led; try { led = await hl('userNonFundingLedgerUpdates', { user: a.addr, startTime: 0 }); } catch { rows.push(`<div class="w"><span><b>${esc(short(a.addr, 4))}</b> Hyperliquid did not answer.</span></div>`); continue; }
      led = Array.isArray(led) ? led : []; const me = a.addr.toLowerCase(), links = new Set(); let dep = 0, inn = 0;
      for (const x of led) { const d = x.delta || {}; if (d.type === 'deposit') dep++; const other = (d.user || '').toLowerCase() === me ? (d.destination || '').toLowerCase() : (d.destination || '').toLowerCase() === me ? (d.user || '').toLowerCase() : ''; if (other && other !== me) { if (mine.has(other)) links.add(mine.get(other)); else inn++; } }
      if (!led.length) rows.push(`<div class="g"><span><b>${esc(short(a.addr, 4))}</b> has no history yet: nothing links it to anything.</span></div>`);
      else if (links.size) rows.push(`<div class="r"><span><b>${esc(short(a.addr, 4))}</b> moved money with your other account${links.size > 1 ? 's' : ''} ${[...links].map(x => `<b>${esc(short(x, 4))}</b>`).join(', ')}. Those accounts are now linked in public.</span></div>`);
      else if (dep) rows.push(`<div class="w"><span><b>${esc(short(a.addr, 4))}</b> took ${dep} deposit${dep > 1 ? 's' : ''} from Arbitrum. Whoever sent ${dep > 1 ? 'them' : 'it'} is tied to this account.</span></div>`);
      else rows.push(`<div class="g"><span><b>${esc(short(a.addr, 4))}</b> only moved money with outside accounts (${inn} move${inn === 1 ? '' : 's'}), none of them yours.</span></div>`);
    }
    out.innerHTML = `<div class="ckl">${rows.join('')}</div>`; say($('#accMsg'), '');
  });
}
export function init() {
  $('#accCheck').addEventListener('click', e => selfCheck(e.currentTarget));
  const m = $('#accMsg');
  $('#vaultTabs').addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) setTab(c.dataset.v); });
  $('#accNew').addEventListener('click', () => {
    const { a, ok } = create(tab); render(); refresh();
    say(m, ok ? `New ${KINDS[tab].name} account ready: <b>${esc(short(addrOf(a), 6))}</b>. Save its key file now. It is the only way back into this account if this browser forgets it.` : 'This browser will not store anything, so the account lasts only until you leave the page. Save its key file now.', ok ? 'ok' : 'err');
  });
  $('#accFile').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const { kind, a } = importKey(await f.text(), tab); setTab(kind); say(m, `Imported ${KINDS[kind].name} account ${esc(short(addrOf(a), 6))}.`, 'ok'); }
    catch (err) { say(m, errHtml(err), 'err'); }
  });
  $('#accList').addEventListener('click', e => {
    const cp = e.target.closest('[data-copy]'); if (cp) return copy(cp.dataset.copy, 'Address copied');
    const b = e.target.closest('[data-act]'); if (!b) return;
    const ad = b.closest('.acc').dataset.a, a = find(tab, ad); if (!a) return;
    if (b.dataset.act === 'key') { keyFile(tab, a); say(m, 'Key file downloaded. Keep it offline: anyone who has it controls the account.', 'ok'); render(); return; }
    if (!a.saved) { say(m, 'Save this account\'s key file first. Removing it without one loses the account and anything in it for good.', 'err'); return; }
    if (armed !== ad) { armed = ad; clearTimeout(armT); armT = setTimeout(() => { armed = null; render(); }, 3500); render(); return; }
    armed = null; remove(tab, ad); render(); say(m, 'Removed from this browser. The key file still opens it.', '');
  });
  const zi = $('#zecAddr'); zi.value = store.get('zec', '') || '';
  const info = $('#zecInfo');
  const check = () => { const v = zi.value.trim(), ok = isZec(v), d = v ? describeZec(v) : null; zi.classList.toggle('good', ok); zi.classList.toggle('bad', !!v && !ok); info.textContent = d ? d.text : ''; info.className = 'small zinfo ' + (d ? (d.ok ? 'up' : 'dn') : ''); if (ok) store.set('zec', v); else if (!v) store.set('zec', ''); emit('zec', ok ? v : ''); };
  zi.addEventListener('input', check); check();
  on('accounts', () => render());
  on('balance', ({ kind }) => { if (kind === tab) render(); });
  render();
  poll($('#vault'), 30000, refresh);
}
