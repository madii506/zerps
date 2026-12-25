// Address X-ray (take any Zcash or Monero address apart) and a private ZEC payment request (ZIP 321) with a QR code.
import { $, esc, say, copy, store, emit, errHtml } from './core.js';
import { decode, tAddr, zsAddr, hex, decodeUA } from './addr.js';
import { decodeAll } from './motion.js';
import { qrSvg } from './vendor/qr.js';

const part = (badge, cls, title, body, value) => `<div class="xr-part"><span class="xr-b ${cls}">${badge}</span><div><b>${title}</b><p>${body}</p>${value ? `<code data-decode="${esc(value)}">${esc(value)}</code>` : ''}</div></div>`;
function render(d, raw) {
  if (d.coin === 'xmr') {
    const kinds = { standard: 'A standard Monero address', subaddress: 'A Monero subaddress', integrated: 'An integrated Monero address' };
    const notes = { standard: 'It is two public keys. For every payment the sender mixes them with a fresh random number into a one-time stealth address, so this address itself never appears on the chain.', subaddress: 'One wallet can give every sender a different subaddress, and nobody can tell that they belong together.', integrated: 'A standard address with an 8-byte payment ID built in, so the receiver can tell payments apart.' };
    return `<div class="xr-h"><span class="badge xmr">XMR</span><div><b>${kinds[d.kind]}</b><span>${d.net === 'main' ? 'Mainnet' : d.net === 'test' ? 'Testnet' : 'Stagenet'} · network byte ${d.tag} · checksum ✓ (Keccak-256)</span></div></div>
      <p class="xr-note">${notes[d.kind]}</p>
      ${part('KEY', 'gold', 'Public spend key', 'Used to build each one-time output. The matching private key spends.', d.spend)}
      ${part('KEY', 'gold', 'Public view key', 'Lets the wallet find its payments. Whoever holds the private view key can see incoming funds, not spend them.', d.view)}
      ${d.pid ? part('ID', 'dim', 'Payment ID', 'Eight bytes the receiver uses to match a payment.', d.pid) : ''}`;
  }
  if (d.kind === 'unified') {
    const by = t => d.items.find(x => x.t === t), O = by(3), S = by(2), P = by(0) || by(1), unk = d.items.filter(x => x.type === 'unknown'), exp = d.items.filter(x => x.t >= 0xe0 && x.t <= 0xe1);
    const shielded = !!(O || S), n = d.items.filter(x => x.t <= 3 || x.type === 'unknown').length;
    let html = `<div class="xr-h"><span class="badge zec">ZEC</span><div><b>A unified address with ${n} receiver${n === 1 ? '' : 's'}</b><span>${d.net === 'main' ? 'Mainnet' : 'Testnet'} · bech32m ✓ · F4Jumble ✓ · padding ✓</span></div></div>
      <p class="xr-note">${shielded ? 'A wallet that pays this address picks the most private receiver it supports, Orchard first.' : 'This address has no shielded receiver, so every payment to it is public.'}${P ? ' It also carries a transparent receiver: anyone who pays that part leaves a public trail.' : ' It has no transparent receiver, so no payment to it can be public.'}</p>`;
    if (O) html += part('ORCHARD', 'gold', 'Orchard receiver · shielded', 'The private pool, with Halo 2 proofs. Sender, receiver and amount stay encrypted. 11-byte diversifier, then the 32-byte transmission key:', hex(O.data));
    if (S) html += part('SAPLING', 'gold', 'Sapling receiver · shielded', 'Since NU8, ZIP 219 stops new value from entering the Sapling pool, so wallets pay the Orchard receiver instead. As a standalone address:', zsAddr(S.data, d.net));
    if (P) html += part('PUBLIC', 'red', `Transparent receiver · ${P.t === 0 ? 'P2PKH' : 'P2SH'}`, 'Public like Bitcoin. This is the transparent address hidden inside:', tAddr(P.t === 0 ? 'p2pkh' : 'p2sh', P.data, d.net));
    for (const e of exp) { const v = e.data.reduce((s, b, i) => s + b * 2 ** (8 * i), 0); html += part('EXPIRES', 'dim', e.t === 0xe0 ? 'Expiry height' : 'Expiry time', e.t === 0xe0 ? `Wallets should not pay this address after block ${v.toLocaleString('en-US')}.` : `Wallets should not pay this address after ${new Date(v * 1000).toUTCString()}.`); }
    for (const u of unk) html += part('NEW', 'dim', `Receiver type 0x${u.t.toString(16)}`, 'A receiver type this page does not know yet. Wallets skip what they do not understand.', hex(u.data));
    return html;
  }
  if (d.kind === 'sapling') return `<div class="xr-h"><span class="badge zec">ZEC</span><div><b>A Sapling address</b><span>${d.net === 'main' ? 'Mainnet' : 'Testnet'} · bech32 ✓ · 43 bytes</span></div></div><p class="xr-note">Shielded, but since NU8, ZIP 219 stops new value from entering the Sapling pool. Ask senders to pay a unified address with an Orchard receiver instead.</p>${part('SAPLING', 'gold', 'Sapling receiver', '11-byte diversifier, then the 32-byte transmission key:', hex(d.data))}`;
  return `<div class="xr-h"><span class="badge zec">ZEC</span><div><b>A transparent address · ${d.sub === 'p2pkh' ? 't1, pay to a key' : 't3, pay to a script'}</b><span>${d.net === 'main' ? 'Mainnet' : 'Testnet'} · base58check ✓</span></div></div><p class="xr-note">Public like Bitcoin: every payment, its amount and the other side are on the chain for anyone to read. Shield what arrives here before you use it.</p>${part('PUBLIC', 'red', '20-byte key hash', 'What the address commits to:', hex(d.data))}`;
}
// ZIP 321: zcash:<address>?amount=…&memo=<base64url>&message=…
const b64url = u8 => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
function request() {
  const m = $('#rqMsg'), out = $('#rqOut'), a = $('#rqAddr').value.trim(), amt = $('#rqAmt').value.trim(), memo = $('#rqMemo').value;
  let d; try { d = decode(a); if (d.coin !== 'zec') throw new Error('Use a Zcash address here.'); } catch (e) { out.innerHTML = ''; return say(m, errHtml(e), 'err'); }
  const shielded = d.kind === 'sapling' || (d.kind === 'unified' && d.items.some(x => x.t === 2 || x.t === 3));
  const q = [];
  if (amt) { if (!/^\d{1,8}(\.\d{1,8})?$/.test(amt) || Number(amt) <= 0 || Number(amt) > 21e6) { out.innerHTML = ''; return say(m, 'An amount is a number of ZEC with up to 8 decimals.', 'err'); } q.push('amount=' + amt.replace(/^0+(?=\d)/, '')); }
  if (memo) { if (!shielded) { out.innerHTML = ''; return say(m, 'Memos only travel with shielded payments, and this address has no shielded receiver.', 'err'); } const b = new TextEncoder().encode(memo); if (b.length > 512) { out.innerHTML = ''; return say(m, `A memo holds 512 bytes; this one is ${b.length}.`, 'err'); } q.push('memo=' + b64url(b)); }
  const uri = 'zcash:' + a + (q.length ? '?' + q.join('&') : '');
  out.innerHTML = `<div class="dep"><div class="qr">${qrSvg(uri, { cell: 4, quiet: 3 })}</div><div><b>Payment request</b><code>${esc(uri)}</code><p>${shielded ? 'Scan it with a Zcash wallet such as Zashi. The memo is encrypted, so only you will read it.' : 'This address is transparent, so the payment will be public.'}</p><div class="row"><button class="btn sm hot" type="button" data-copy="${esc(uri)}">Copy link</button></div></div></div>`;
  say(m, '');
}
export function init() {
  $('#xrForm').addEventListener('submit', e => {
    e.preventDefault(); const v = $('#xrIn').value.trim(), out = $('#xrOut'), m = $('#xrMsg');
    try { const d = decode(v); out.innerHTML = render(d, v) + (d.coin === 'zec' ? `<div class="row"><button class="btn sm ghost" type="button" id="xrUse">Use as my Zcash address</button></div>` : ''); decodeAll(out); say(m, ''); out.dataset.addr = v; }
    catch (err) { out.innerHTML = ''; say(m, errHtml(err), 'err'); }
  });
  $('#xrOut').addEventListener('click', e => {
    if (e.target.closest('#xrUse')) { const a = $('#xrOut').dataset.addr; const zi = $('#zecAddr'); zi.value = a; zi.dispatchEvent(new Event('input')); say($('#xrMsg'), 'Saved as your Zcash address for refunds and shield-outs.', 'ok'); }
  });
  $('#rqGo').addEventListener('click', request);
  $('#rqOut').addEventListener('click', e => { const c = e.target.closest('[data-copy]'); if (c) copy(c.dataset.copy, 'Payment link copied'); });
  const cnt = $('#rqCount'); $('#rqMemo').addEventListener('input', e => { const n = new TextEncoder().encode(e.target.value).length; cnt.textContent = `${n} / 512 bytes`; cnt.classList.toggle('dn', n > 512); });
}
// a short description of a Zcash address, for the account panel
export function describeZec(a) {
  try {
    const d = decode(a); if (d.coin !== 'zec') return null;
    if (d.kind === 'unified') { const has = t => d.items.some(x => x.t === t); return { ok: true, text: `Unified address ✓ · ${[has(3) && 'Orchard', has(2) && 'Sapling', (has(0) || has(1)) && 'transparent'].filter(Boolean).join(' + ')}` }; }
    if (d.kind === 'sapling') return { ok: true, text: 'Sapling address ✓ · a unified address is better since NU8' };
    return { ok: true, text: 'Transparent address ✓ · public, shield what arrives' };
  } catch (e) { return { ok: false, text: e.message }; }
}
