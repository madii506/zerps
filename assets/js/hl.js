// Hyperliquid, signed in the browser. A port of the official Python SDK's signing (msgpack action hash, EIP-712
// "phantom agent" for exchange actions, EIP-712 user-signed actions for transfers). Keys never leave the page.
import { secp256k1, keccak_256 } from './vendor/noble.js';

const te = new TextEncoder();
export const hex = u8 => Array.from(u8, b => b.toString(16).padStart(2, '0')).join('');
export const unhex = h => { h = h.replace(/^0x/, ''); const o = new Uint8Array(h.length / 2); for (let i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16); return o; };
const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const be = (v, n) => { let x = BigInt(v); const o = new Uint8Array(n); for (let i = n - 1; i >= 0; i--) { o[i] = Number(x & 255n); x >>= 8n; } return o; };

// ---- msgpack, the subset the SDK's actions use (maps, arrays, str, bool, nil, ints)
function mp(v, out) {
  if (v === null || v === undefined) { out.push(0xc0); return; }
  if (v === true) { out.push(0xc3); return; }
  if (v === false) { out.push(0xc2); return; }
  if (typeof v === 'bigint' || (typeof v === 'number' && Number.isInteger(v))) {
    const x = BigInt(v);
    if (x >= 0n) {
      if (x < 128n) out.push(Number(x));
      else if (x < 256n) out.push(0xcc, Number(x));
      else if (x < 65536n) out.push(0xcd, ...be(x, 2));
      else if (x < 4294967296n) out.push(0xce, ...be(x, 4));
      else out.push(0xcf, ...be(x, 8));
    } else {
      if (x >= -32n) out.push(Number(x & 255n));
      else if (x >= -128n) out.push(0xd0, Number(x & 255n));
      else if (x >= -32768n) out.push(0xd1, ...be(x & 0xffffn, 2));
      else if (x >= -2147483648n) out.push(0xd2, ...be(x & 0xffffffffn, 4));
      else out.push(0xd3, ...be(x & 0xffffffffffffffffn, 8));
    }
    return;
  }
  if (typeof v === 'number') { const b = new DataView(new ArrayBuffer(8)); b.setFloat64(0, v); out.push(0xcb, ...new Uint8Array(b.buffer)); return; }
  if (typeof v === 'string') {
    const b = te.encode(v), n = b.length;
    if (n < 32) out.push(0xa0 | n); else if (n < 256) out.push(0xd9, n); else if (n < 65536) out.push(0xda, ...be(n, 2)); else out.push(0xdb, ...be(n, 4));
    out.push(...b); return;
  }
  if (Array.isArray(v)) { const n = v.length; if (n < 16) out.push(0x90 | n); else if (n < 65536) out.push(0xdc, ...be(n, 2)); else out.push(0xdd, ...be(n, 4)); for (const x of v) mp(x, out); return; }
  if (typeof v === 'object') { const ks = Object.keys(v), n = ks.length; if (n < 16) out.push(0x80 | n); else if (n < 65536) out.push(0xde, ...be(n, 2)); else out.push(0xdf, ...be(n, 4)); for (const k of ks) { mp(k, out); mp(v[k], out); } return; }
  throw new Error('msgpack: unsupported value');
}
export const packb = v => { const out = []; mp(v, out); return Uint8Array.from(out); };

export function actionHash(action, vault, nonce, expiresAfter) {
  let d = cat(packb(action), be(nonce, 8));
  d = vault ? cat(d, [1], unhex(vault)) : cat(d, [0]);
  if (expiresAfter != null) d = cat(d, [0], be(expiresAfter, 8));
  return keccak_256(d);
}

// ---- EIP-712
const DOMAIN_TYPES = [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }];
const typeStr = (name, fields) => `${name}(${fields.map(f => `${f.type} ${f.name}`).join(',')})`;
function word(type, v) {
  if (type === 'string') return keccak_256(te.encode(v));
  if (type === 'bytes32') return v instanceof Uint8Array ? v : unhex(v);
  if (type === 'bool') return be(v ? 1 : 0, 32);
  if (type === 'address') return be(BigInt(v), 32);
  if (/^uint/.test(type)) return be(BigInt(v), 32);
  throw new Error('eip712: type ' + type);
}
const hashStruct = (name, fields, msg) => keccak_256(cat(keccak_256(te.encode(typeStr(name, fields))), ...fields.map(f => word(f.type, msg[f.name]))));
function digest712(domain, name, fields, msg) {
  const ds = hashStruct('EIP712Domain', DOMAIN_TYPES, domain);
  return keccak_256(cat([0x19, 0x01], ds, hashStruct(name, fields, msg)));
}
function signDigest(d, priv) {
  const s = secp256k1.sign(d, unhex(priv), { lowS: true });
  return { r: '0x' + s.r.toString(16), s: '0x' + s.s.toString(16), v: 27 + s.recovery };
}

// exchange actions (orders, cancels, leverage): sign a phantom agent whose connectionId is the action hash
export function signL1(action, priv, nonce, { vault = null, expiresAfter = null, mainnet = true } = {}) {
  const h = actionHash(action, vault, nonce, expiresAfter);
  const dom = { name: 'Exchange', version: '1', chainId: 1337, verifyingContract: '0x0000000000000000000000000000000000000000' };
  return signDigest(digest712(dom, 'Agent', [{ name: 'source', type: 'string' }, { name: 'connectionId', type: 'bytes32' }], { source: mainnet ? 'a' : 'b', connectionId: h }), priv);
}
// user-signed actions (moving money): EIP-712 over the action's own fields
export const TYPES = {
  usdSend: ['HyperliquidTransaction:UsdSend', [['hyperliquidChain', 'string'], ['destination', 'string'], ['amount', 'string'], ['time', 'uint64']]],
  spotSend: ['HyperliquidTransaction:SpotSend', [['hyperliquidChain', 'string'], ['destination', 'string'], ['token', 'string'], ['amount', 'string'], ['time', 'uint64']]],
  withdraw3: ['HyperliquidTransaction:Withdraw', [['hyperliquidChain', 'string'], ['destination', 'string'], ['amount', 'string'], ['time', 'uint64']]],
  usdClassTransfer: ['HyperliquidTransaction:UsdClassTransfer', [['hyperliquidChain', 'string'], ['amount', 'string'], ['toPerp', 'bool'], ['nonce', 'uint64']]],
};
export function signUser(action, priv, mainnet = true) {
  const [name, f] = TYPES[action.type]; const fields = f.map(([n, t]) => ({ name: n, type: t }));
  action.signatureChainId = '0x66eee'; action.hyperliquidChain = mainnet ? 'Mainnet' : 'Testnet';
  const dom = { name: 'HyperliquidSignTransaction', version: '1', chainId: parseInt(action.signatureChainId, 16), verifyingContract: '0x0000000000000000000000000000000000000000' };
  return signDigest(digest712(dom, name, fields, action), priv);
}

// ---- keys and numbers
export function newKey() { const k = secp256k1.utils.randomPrivateKey(); return '0x' + hex(k); }
export function addressOf(priv) {
  const pub = secp256k1.getPublicKey(unhex(priv), false).slice(1);
  const a = hex(keccak_256(pub).slice(-20)), h = hex(keccak_256(te.encode(a)));
  return '0x' + [...a].map((c, i) => (parseInt(h[i], 16) >= 8 ? c.toUpperCase() : c)).join('');
}
export function floatToWire(x) {
  let r = Number(x).toFixed(8);
  if (Math.abs(parseFloat(r) - x) >= 1e-12) throw new Error('A number rounds badly for the exchange');
  r = r.replace(/\.?0+$/, ''); if (r === '-0' || r === '') r = '0';
  return r;
}
// a market order is an IOC limit at mid +- slippage: 5 significant figures, at most 6 - szDecimals decimals (perps)
export function slipPx(mid, isBuy, slip, szDec) {
  const px = mid * (isBuy ? 1 + slip : 1 - slip);
  const d = Math.max(0, 6 - szDec), p = Number(px.toPrecision(5));
  return Number(p.toFixed(d));
}
export const roundSz = (sz, szDec) => Number((Math.floor(sz * 10 ** szDec + 1e-9) / 10 ** szDec).toFixed(szDec));
export const orderAction = (asset, isBuy, px, sz, reduceOnly, tif = 'Ioc') => ({ type: 'order', orders: [{ a: asset, b: isBuy, p: floatToWire(px), s: floatToWire(sz), r: reduceOnly, t: { limit: { tif } } }], grouping: 'na' });
// nonces must be unique and rising for each signer; the time in ms, bumped if two land in the same ms
let lastNonce = 0;
export function nonce() { const n = Math.max(Date.now(), lastNonce + 1); lastNonce = n; return n; }
// order wires, field order exactly as the SDK builds them
export const orderWire = (a, b, px, sz, r, t) => ({ a, b, p: floatToWire(px), s: floatToWire(sz), r, t });
export const limitT = tif => ({ limit: { tif } });
export const triggerT = (px, tpsl) => ({ trigger: { isMarket: true, triggerPx: floatToWire(px), tpsl } });
// a price the exchange accepts: 5 significant figures and at most 6 - szDecimals decimals; whole numbers always pass
export function pxRound(p, szDec) { p = Number(p); if (Math.abs(p) >= 1e5) return Math.round(p); const d = Math.max(0, 6 - szDec); return Number(Number(p.toPrecision(5)).toFixed(d)); }
