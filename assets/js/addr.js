// Address decoding, the way wallets do it. Zcash: base58check (t1, t3), bech32 (zs), and unified addresses (bech32m,
// F4Jumble with BLAKE2b, typed receivers, ZIP 316). Monero: its block-wise base58 and a Keccak-256 checksum.
import { blake2b, sha256, keccak_256 } from './vendor/noble.js';
const te = new TextEncoder();
const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// ---------- bech32 and bech32m, without the 90-character limit (unified addresses are longer)
const CS = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function polymod(v) { const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1; for (const x of v) { const b = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ x; for (let i = 0; i < 5; i++) if ((b >>> i) & 1) c ^= G[i]; } return c >>> 0; }
const hrpx = h => [...[...h].map(c => c.charCodeAt(0) >> 5), 0, ...[...h].map(c => c.charCodeAt(0) & 31)];
const M = 0x2bc830a3;
export function bech32Decode(s) {
  if (s !== s.toLowerCase() && s !== s.toUpperCase()) throw new Error('Mixed upper and lower case');
  s = s.toLowerCase(); const p = s.lastIndexOf('1'); if (p < 1 || p + 7 > s.length) throw new Error('Not a bech32 string');
  const hrp = s.slice(0, p), data = [...s.slice(p + 1)].map(c => { const i = CS.indexOf(c); if (i < 0) throw new Error(`"${c}" is not a bech32 character`); return i; });
  const pm = polymod([...hrpx(hrp), ...data]), variant = pm === 1 ? 'bech32' : pm === M ? 'bech32m' : null;
  if (!variant) throw new Error('The checksum does not match: a character is wrong or missing');
  return { hrp, words: data.slice(0, -6), variant };
}
export function convert(data, from, to, pad) {
  let acc = 0, bits = 0; const out = [], maxv = (1 << to) - 1, maxacc = (1 << (from + to - 1)) - 1;
  for (const v of data) { acc = ((acc << from) | v) & maxacc; bits += from; while (bits >= to) { bits -= to; out.push((acc >> bits) & maxv); } }
  if (pad) { if (bits) out.push((acc << (to - bits)) & maxv); } else if (bits >= from || ((acc << (to - bits)) & maxv)) throw new Error('Bad padding');
  return out;
}
export function bech32Encode(hrp, bytes, variant = 'bech32') {
  const w = convert(bytes, 8, 5, true), pm = polymod([...hrpx(hrp), ...w, 0, 0, 0, 0, 0, 0]) ^ (variant === 'bech32m' ? M : 1);
  return hrp + '1' + [...w, ...[0, 1, 2, 3, 4, 5].map(i => (pm >>> (5 * (5 - i))) & 31)].map(x => CS[x]).join('');
}

// ---------- F4Jumble (ZIP 316): a 4-round Feistel over BLAKE2b, so a changed byte scrambles the whole address
const pers = (tag, i, j = 0) => { const p = new Uint8Array(16); p.set(te.encode(tag)); p[13] = i; p[14] = j & 255; p[15] = j >> 8; return p; };
const H = (i, u, n) => blake2b(u, { dkLen: n, personalization: pers('UA_F4Jumble_H', i) });
function G(i, u, n) { const out = new Uint8Array(n); for (let j = 0, o = 0; o < n; j++, o += 64) out.set(blake2b(u, { dkLen: 64, personalization: pers('UA_F4Jumble_G', i, j) }).subarray(0, Math.min(64, n - o)), o); return out; }
const xor = (a, b) => a.map((x, i) => x ^ b[i]);
const sizes = n => { const L = Math.min(64, Math.floor(n / 2)); return [L, n - L]; };
export function f4jumble(m) { const [L, R] = sizes(m.length), a = m.subarray(0, L), b = m.subarray(L), x = xor(b, G(0, a, R)), y = xor(a, H(0, x, L)), d = xor(x, G(1, y, R)), c = xor(y, H(1, d, L)); return Uint8Array.from([...c, ...d]); }
export function f4unjumble(m) { const [L, R] = sizes(m.length), c = m.subarray(0, L), d = m.subarray(L), y = xor(c, H(1, d, L)), x = xor(d, G(1, y, R)), a = xor(y, H(0, x, L)), b = xor(x, G(0, a, R)); return Uint8Array.from([...a, ...b]); }

// ---------- base58 and base58check
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58enc(bytes) { let x = 0n; for (const b of bytes) x = (x << 8n) | BigInt(b); let s = ''; while (x > 0n) { s = B58[Number(x % 58n)] + s; x /= 58n; } for (const b of bytes) { if (b) break; s = '1' + s; } return s; }
function b58dec(s) { let x = 0n; for (const c of s) { const i = B58.indexOf(c); if (i < 0) throw new Error(`"${c}" is not a base58 character`); x = x * 58n + BigInt(i); } const out = []; while (x > 0n) { out.unshift(Number(x & 255n)); x >>= 8n; } for (const c of s) { if (c !== '1') break; out.unshift(0); } return Uint8Array.from(out); }
const dsha = b => sha256(sha256(b));
export const b58check = p => b58enc(Uint8Array.from([...p, ...dsha(p).subarray(0, 4)]));
export function b58checkDecode(s) { const b = b58dec(s); if (b.length < 5) throw new Error('Too short'); const p = b.subarray(0, -4); if (!eq(b.subarray(-4), dsha(p).subarray(0, 4))) throw new Error('The checksum does not match: a character is wrong or missing'); return p; }

// ---------- Zcash
const TPRE = { '1cb8': ['t1', 'p2pkh', 'main'], '1cbd': ['t3', 'p2sh', 'main'], '1d25': ['tm', 'p2pkh', 'test'], '1cba': ['t2', 'p2sh', 'test'] };
export const tAddr = (kind, bytes20, net = 'main') => b58check(Uint8Array.from([...(net === 'main' ? (kind === 'p2pkh' ? [0x1c, 0xb8] : [0x1c, 0xbd]) : (kind === 'p2pkh' ? [0x1d, 0x25] : [0x1c, 0xba])), ...bytes20]));
export const zsAddr = (bytes43, net = 'main') => bech32Encode(net === 'main' ? 'zs' : 'ztestsapling', bytes43, 'bech32');
const TYPE = { 0: 'p2pkh', 1: 'p2sh', 2: 'sapling', 3: 'orchard', 0xe0: 'expiry-height', 0xe1: 'expiry-time' };
export function decodeUA(s) {
  const { hrp, words, variant } = bech32Decode(s);
  if (!['u', 'utest', 'uregtest'].includes(hrp)) throw new Error('Not a unified address');
  if (variant !== 'bech32m') throw new Error('Unified addresses use bech32m, this one uses bech32');
  const raw = Uint8Array.from(convert(words, 5, 8, false));
  if (raw.length < 48) throw new Error('Too short to be a unified address');
  const un = f4unjumble(raw), pad = new Uint8Array(16); pad.set(te.encode(hrp));
  if (!eq(un.subarray(-16), pad)) throw new Error('The padding check failed, so this is not a valid unified address');
  const body = un.subarray(0, -16), items = []; let i = 0;
  const cs = () => { const f = body[i++]; if (f < 0xfd) return f; if (f === 0xfd) { const v = body[i] | (body[i + 1] << 8); i += 2; return v; } if (f === 0xfe) { const v = (body[i] | (body[i + 1] << 8) | (body[i + 2] << 16)) + body[i + 3] * 2 ** 24; i += 4; return v; } throw new Error('Typecode too large'); };
  let last = -1;
  while (i < body.length) {
    const t = cs(), l = cs(); if (i + l > body.length) throw new Error('A receiver runs past the end');
    if (t <= last) throw new Error('Receivers are out of order'); last = t;
    const data = body.slice(i, i + l); i += l;
    if ((t === 0 || t === 1) && l !== 20) throw new Error('A transparent receiver must be 20 bytes');
    if ((t === 2 || t === 3) && l !== 43) throw new Error('A shielded receiver must be 43 bytes');
    items.push({ t, type: TYPE[t] || 'unknown', data });
  }
  if (!items.some(x => x.t <= 3 || !TYPE[x.t])) throw new Error('No receivers inside');
  if (items.some(x => x.t === 0) && items.some(x => x.t === 1)) throw new Error('A unified address cannot hold both kinds of transparent receiver');
  return { net: hrp === 'u' ? 'main' : 'test', items };
}
// ---------- Monero: base58 in 8-byte blocks, then a Keccak-256 checksum
const ENC = [0, 2, 3, 5, 6, 7, 9, 10, 11];
function xb58(s) {
  const full = Math.floor(s.length / 11), rem = s.length % 11, lastN = ENC.indexOf(rem); if (lastN < 0) throw new Error('Wrong length for a Monero address');
  const out = [];
  for (let k = 0; k * 11 < s.length; k++) {
    const chunk = s.slice(k * 11, k * 11 + 11), n = k < full ? 8 : lastN; let x = 0n;
    for (const c of chunk) { const i = B58.indexOf(c); if (i < 0) throw new Error(`"${c}" is not a base58 character`); x = x * 58n + BigInt(i); }
    const b = []; for (let j = 0; j < n; j++) { b.unshift(Number(x & 255n)); x >>= 8n; } if (x) throw new Error('A block overflows'); out.push(...b);
  }
  return Uint8Array.from(out);
}
const XNET = { 18: ['standard', 'main'], 19: ['integrated', 'main'], 42: ['subaddress', 'main'], 53: ['standard', 'test'], 54: ['integrated', 'test'], 63: ['subaddress', 'test'], 24: ['standard', 'stage'], 25: ['integrated', 'stage'], 36: ['subaddress', 'stage'] };
export function decodeXMR(s) {
  const b = xb58(s), tag = b[0], kind = XNET[tag]; if (!kind) throw new Error('Unknown Monero network byte');
  const n = kind[0] === 'integrated' ? 73 : 65; if (b.length !== n + 4) throw new Error('Wrong length for this kind of Monero address');
  if (!eq(b.subarray(n), keccak_256(b.subarray(0, n)).subarray(0, 4))) throw new Error('The checksum does not match: a character is wrong or missing');
  return { kind: kind[0], net: kind[1], tag, spend: hex(b.subarray(1, 33)), view: hex(b.subarray(33, 65)), pid: kind[0] === 'integrated' ? hex(b.subarray(65, 73)) : null, check: hex(b.subarray(n)) };
}
// one entry point for anything a person might paste
export function decode(input) {
  const s = String(input || '').trim(); if (!s) throw new Error('Paste an address');
  if (/^u(test|regtest)?1/i.test(s)) { const u = decodeUA(s); return { coin: 'zec', kind: 'unified', ...u }; }
  if (/^z(s|testsapling)1/i.test(s)) { const { hrp, words, variant } = bech32Decode(s); if (variant !== 'bech32') throw new Error('Sapling addresses use bech32'); const d = convert(words, 5, 8, false); if (d.length !== 43) throw new Error('A Sapling address holds 43 bytes'); return { coin: 'zec', kind: 'sapling', net: hrp === 'zs' ? 'main' : 'test', data: Uint8Array.from(d) }; }
  if (/^t[1-3m]/.test(s)) { const p = b58checkDecode(s); const k = TPRE[hex(p.subarray(0, 2))]; if (!k || p.length !== 22) throw new Error('Not a Zcash transparent address'); return { coin: 'zec', kind: 'transparent', sub: k[1], net: k[2], data: p.subarray(2) }; }
  if (/^[1-9A-HJ-NP-Za-km-z]{95}$|^[1-9A-HJ-NP-Za-km-z]{106}$/.test(s)) return { coin: 'xmr', ...decodeXMR(s) };
  throw new Error('That does not look like a Zcash or Monero address');
}
export const isZecAddr = s => { try { return decode(s).coin === 'zec'; } catch { return false; } };
export { hex };
