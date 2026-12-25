// EVM wallets for spot on Base, BNB Chain and Ethereum: keys made here, legacy EIP-155 transactions signed here,
// broadcast through the site's relay. ERC-20 calls are built by hand.
import { secp256k1, keccak_256 } from './vendor/noble.js';
import { hex, unhex, newKey, addressOf } from './hl.js';
export { newKey, addressOf };
const cat = (...a) => { const n = a.reduce((s, x) => s + x.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const big = v => { let x = BigInt(v); if (x === 0n) return new Uint8Array(0); const o = []; while (x > 0n) { o.unshift(Number(x & 255n)); x >>= 8n; } return Uint8Array.from(o); };
const lenp = (n, off) => (n < 56 ? Uint8Array.of(off + n) : cat(Uint8Array.of(off + 55 + big(n).length), big(n)));
function rlp(x) {
  if (x instanceof Uint8Array) return x.length === 1 && x[0] < 0x80 ? x : cat(lenp(x.length, 0x80), x);
  const p = cat(...x.map(rlp)); return cat(lenp(p.length, 0xc0), p);
}
export const CHAINS = {
  base: { id: 8453, sym: 'ETH', name: 'Base', scan: 'https://basescan.org' },
  bsc: { id: 56, sym: 'BNB', name: 'BNB Chain', scan: 'https://bscscan.com' },
  ethereum: { id: 1, sym: 'ETH', name: 'Ethereum', scan: 'https://etherscan.io' },
};
export const NATIVE = '0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeeeEEeE';
export function signLegacy({ nonce, gasPrice, gas, to, value = 0n, data = '0x', chainId }, priv) {
  const base = [big(nonce), big(gasPrice), big(gas), unhex(to), big(value), unhex(data)];
  const h = keccak_256(rlp([...base, big(chainId), new Uint8Array(0), new Uint8Array(0)]));
  const s = secp256k1.sign(h, unhex(priv), { lowS: true });
  return '0x' + hex(rlp([...base, big(BigInt(chainId) * 2n + 35n + BigInt(s.recovery)), big(s.r), big(s.s)]));
}
const pad = a => a.replace(/^0x/, '').toLowerCase().padStart(64, '0');
export const erc20 = {
  balanceOf: o => '0x70a08231' + pad(o),
  allowance: (o, s) => '0xdd62ed3e' + pad(o) + pad(s),
  approve: (s, amt) => '0x095ea7b3' + pad(s) + BigInt(amt).toString(16).padStart(64, '0'),
  decimals: () => '0x313ce567',
};
export async function erpc(chain, method, params = []) {
  const r = await fetch('/api/z?a=erpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chain, method, params }) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error((j && j.error) || `RPC ${r.status}`);
  if (j.error) throw new Error(j.error.message || String(j.error));
  return j.result;
}
export const balance = async (chain, a) => BigInt(await erpc(chain, 'eth_getBalance', [a, 'latest']));
export const tokenBalance = async (chain, token, a) => BigInt(await erpc(chain, 'eth_call', [{ to: token, data: erc20.balanceOf(a) }, 'latest']) || '0x0');
export const decimalsOf = async (chain, token) => Number(BigInt(await erpc(chain, 'eth_call', [{ to: token, data: erc20.decimals() }, 'latest']) || '0x12'));
// build, sign and send one transaction from a browser key
export async function sendTx(chain, priv, { to, value = 0n, data = '0x', gasHint = null }) {
  const from = addressOf(priv), c = CHAINS[chain];
  const [nonce, gp] = await Promise.all([erpc(chain, 'eth_getTransactionCount', [from, 'pending']), erpc(chain, 'eth_gasPrice', [])]);
  const gasPrice = BigInt(gp) * 115n / 100n;
  let gas;
  try { gas = BigInt(await erpc(chain, 'eth_estimateGas', [{ from, to, value: '0x' + BigInt(value).toString(16), data }])) * 125n / 100n; }
  catch (e) { if (gasHint) gas = BigInt(gasHint) * 130n / 100n; else throw e; }
  const raw = signLegacy({ nonce: BigInt(nonce), gasPrice, gas, to, value: BigInt(value), data, chainId: c.id }, priv);
  return erpc(chain, 'eth_sendRawTransaction', [raw]);
}
export async function waitTx(chain, hash, ms = 180000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const r = await erpc(chain, 'eth_getTransactionReceipt', [hash]).catch(() => null); if (r && r.status) { if (r.status !== '0x1') throw new Error('The transaction reverted'); return r; } await new Promise(z => setTimeout(z, 2500)); }
  throw new Error('Not confirmed yet. Check the explorer.');
}
