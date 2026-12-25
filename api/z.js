// ZERPS API, one function. Hyperliquid relays (market data, and signed actions passed through untouched), NEAR Intents
// routes from and back to Zcash (into a Hyperliquid account or a wallet on Solana, Base, BNB Chain, Ethereum), Zcash and
// Monero data, a live board of privacy coins on four chains, swap relays (Jupiter, PumpPortal, KyberSwap), RPC relays
// with short method lists, and a Solana wallet link check.
// It never sees a private key: every transaction is signed in the browser.
const env = process.env;
const clean = v => String(v ?? '').trim();
const ONECLICK = () => clean(env.ONECLICK_BASE) || 'https://1click.chaindefuser.com';
const JUP = () => clean(env.JUP_BASE) || 'https://lite-api.jup.ag';
const PUMP = () => clean(env.PUMPPORTAL_BASE) || 'https://pumpportal.fun';
const CG = () => clean(env.CG_BASE) || 'https://api.coingecko.com';
const BC = () => clean(env.BC_BASE) || 'https://api.blockchair.com';
const DS = () => clean(env.DS_BASE) || 'https://api.dexscreener.com';
const GT = () => clean(env.GT_BASE) || 'https://api.geckoterminal.com';
const KY = () => clean(env.KYBER_BASE) || 'https://aggregator-api.kyberswap.com';
const KY_ID = 'zerps';
const HL = () => clean(env.HL_BASE) || 'https://api.hyperliquid.xyz';
const SOL_RPCS = () => (clean(env.SOL_RPC) ? clean(env.SOL_RPC).split(',').map(clean) : []).concat(['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com']);
const EVM = {
  ethereum: { id: 1, rpcs: ['https://ethereum-rpc.publicnode.com', 'https://eth.llamarpc.com', 'https://cloudflare-eth.com'], gt: 'eth', ni: 'eth' },
  base: { id: 8453, rpcs: ['https://mainnet.base.org', 'https://base-rpc.publicnode.com'], gt: 'base', ni: 'base' },
  bsc: { id: 56, rpcs: ['https://bsc-dataseed.bnbchain.org', 'https://bsc-rpc.publicnode.com'], gt: 'bsc', ni: 'bsc' },
};
const CHAINS = new Set(['solana', 'base', 'bsc', 'ethereum']);
const GT_NET = { solana: 'solana', base: 'base', bsc: 'bsc', ethereum: 'eth' };
const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const HEX20 = /^0x[0-9a-fA-F]{40}$/;
const ZEC_RE = [/^(t1|t3)[1-9A-HJ-NP-Za-km-z]{33}$/, /^u1[02-9ac-hj-np-z]{100,300}$/, /^zs1[02-9ac-hj-np-z]{60,}$/];
const isZec = a => ZEC_RE.some(r => r.test(a));
const n = v => { const x = Number(v); return isFinite(x) ? x : null; };

async function get(url, { method = 'GET', body = null, headers = {}, timeout = 12000, raw = false } = {}) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), timeout);
  try {
    const r = await fetch(url, { method, body: body == null ? undefined : typeof body === 'string' ? body : JSON.stringify(body), headers: { accept: 'application/json', ...(body != null ? { 'content-type': 'application/json' } : {}), ...headers }, signal: c.signal });
    if (raw) return r;
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {}
    if (!r.ok) { const e = new Error((j && (j.message || j.error || (j.errors && j.errors[0] && j.errors[0].title))) || text.slice(0, 160) || r.status); e.status = r.status; throw e; }
    return j;
  } finally { clearTimeout(t); }
}
const cache = new Map();
async function cached(key, ms, fn) { const c = cache.get(key); if (c && Date.now() - c.t < ms) return c.v; const v = await fn(); cache.set(key, { t: Date.now(), v }); return v; }
const thin = (arr, max) => { if (!Array.isArray(arr) || arr.length <= max) return arr || []; const step = arr.length / max, out = []; for (let i = 0; i < max; i++) out.push(arr[Math.floor(i * step)]); out.push(arr[arr.length - 1]); return out; };

// ---------- Solana RPC with fallbacks
async function solCall(method, params) {
  let last;
  for (const u of SOL_RPCS()) {
    try { const j = await get(u, { method: 'POST', body: { jsonrpc: '2.0', id: 1, method, params }, timeout: 10000 }); if (j && j.error && /429|rate/i.test(j.error.message || '')) { last = new Error(j.error.message); continue; } return j; }
    catch (e) { last = e; }
  }
  throw last || new Error('No RPC answered');
}
async function solBatch(calls) {
  for (const u of SOL_RPCS()) {
    try { const j = await get(u, { method: 'POST', body: calls.map((c, i) => ({ jsonrpc: '2.0', id: i, method: c[0], params: c[1] })), timeout: 15000 }); if (Array.isArray(j)) return j.sort((a, b) => a.id - b.id).map(x => x.result ?? null); } catch {}
  }
  const out = []; for (const c of calls) { try { out.push((await solCall(c[0], c[1])).result ?? null); } catch { out.push(null); } } return out;
}
const SOL_OK = new Set(['getBalance', 'getLatestBlockhash', 'sendTransaction', 'getSignatureStatuses', 'getTokenAccountsByOwner', 'getAccountInfo', 'getSlot']);
// ---------- EVM RPC with fallbacks
async function evmCall(chain, method, params) {
  const c = EVM[chain]; if (!c) throw new Error('Unknown chain');
  let last;
  for (const u of c.rpcs) {
    try { const j = await get(u, { method: 'POST', body: { jsonrpc: '2.0', id: 1, method, params }, timeout: 12000 }); if (j && j.error && /429|rate|limit/i.test(j.error.message || '')) { last = new Error(j.error.message); continue; } return j; }
    catch (e) { last = e; }
  }
  throw last || new Error('No RPC answered');
}
const EVM_OK = new Set(['eth_chainId', 'eth_blockNumber', 'eth_getBalance', 'eth_getTransactionCount', 'eth_gasPrice', 'eth_estimateGas', 'eth_call', 'eth_sendRawTransaction', 'eth_getTransactionReceipt']);

// ---------- Zcash and Monero
const bcTime = v => { if (!v) return null; const t = Date.parse(String(v).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(v)) ? '' : 'Z')); return isFinite(t) ? Math.floor(t / 1000) : null; };
async function net() {
  const bc = await cached('bc', 300000, async () => { const [z, x] = await Promise.allSettled([get(`${BC()}/zcash/stats`), get(`${BC()}/monero/stats`)]); return { z: z.status === 'fulfilled' ? z.value : null, x: x.status === 'fulfilled' ? x.value : null }; });
  const stats = v => (v && v.data ? { height: v.data.best_block_height ?? (v.data.blocks ? v.data.blocks - 1 : null), time: bcTime(v.data.best_block_time), tx24: v.data.transactions_24h ?? null, mempool: v.data.mempool_transactions ?? null, hashrate: n(v.data.hashrate_24h), blocks24: v.data.blocks_24h ?? null, supply: n(v.data.circulation) } : null);
  return { zcash: stats(bc && bc.z), monero: stats(bc && bc.x), t: Math.floor(Date.now() / 1000) };
}
const MAJORS = ['zcash', 'monero', 'dash', 'zano', 'zcoin', 'zencash', 'pirate-chain', 'beam', 'secret', 'oasis-network', 'railgun', 'aleo', 'verge'];
async function markets() {
  return cached('mk', 60000, async () => {
    const j = await get(`${CG()}/api/v3/coins/markets?vs_currency=usd&ids=${MAJORS.join(',')}&sparkline=true&price_change_percentage=1h,24h,7d`);
    return (Array.isArray(j) ? j : []).map(c => ({ id: c.id, sym: String(c.symbol || '').toUpperCase(), name: c.name, img: c.image || null, price: n(c.current_price), ch1h: n(c.price_change_percentage_1h_in_currency), ch24: n(c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h), ch7: n(c.price_change_percentage_7d_in_currency), mcap: n(c.market_cap), vol: n(c.total_volume), rank: c.market_cap_rank ?? null, high24: n(c.high_24h), low24: n(c.low_24h), ath: n(c.ath), spark: thin(c.sparkline_in_7d && c.sparkline_in_7d.price, 60) })).filter(c => (c.mcap || 0) >= 250000).sort((a, b) => (b.mcap || 0) - (a.mcap || 0));
  });
}
async function chart(id, days) {
  if (!MAJORS.includes(id)) throw new Error('Unknown coin');
  const d = [1, 7, 30, 90].includes(days) ? days : 7;
  return cached(`ch:${id}:${d}`, d === 1 ? 90000 : 300000, async () => {
    const j = await get(`${CG()}/api/v3/coins/${id}/market_chart?vs_currency=usd&days=${d}`);
    return { id, days: d, prices: thin((j && j.prices) || [], 180).map(([t, p]) => [Math.round(t / 1000), p]) };
  });
}
// ---------- the board: privacy coins on four chains, found on DexScreener, checked against Jupiter on Solana
const QUERIES = ['zcash', 'zec', 'monero', 'xmr', 'privacy', 'shielded', 'railgun'];
// names nobody should see on this board
const BAD = /n[i1!][g9]{2}|f[a@4]g{1,2}[o0e3]t|r[e3]t[a@4]rd|k[i1]ke\b|ch[i1]nk|tr[a@4]nn(y|ie)|c[u*]nt\b|wh[o0]re|h[i1]tler|n[a@4]z[i1]\b|sp[i1]c\b|j[e3]wb/i;
async function board() {
  return cached('board', 45000, async () => {
    const res = await Promise.allSettled(QUERIES.map(q => get(`${DS()}/latest/dex/search?q=${q}`)));
    const pairs = res.flatMap(r => (r.status === 'fulfilled' && r.value && r.value.pairs) || []);
    const best = new Map();
    for (const p of pairs) {
      if (!CHAINS.has(p.chainId) || !p.baseToken || !p.baseToken.address) continue;
      const k = p.chainId + ':' + p.baseToken.address.toLowerCase();
      const s = (p.volume && p.volume.h24 || 0) + (p.liquidity && p.liquidity.usd || 0) * 0.05;
      const cur = best.get(k); if (!cur || s > cur._s) best.set(k, Object.assign(p, { _s: s }));
    }
    const rows = [...best.values()].map(p => ({
      chain: p.chainId, addr: p.baseToken.address, sym: p.baseToken.symbol, name: p.baseToken.name, pair: p.pairAddress, dex: p.dexId, quote: p.quoteToken && p.quoteToken.symbol,
      price: n(p.priceUsd), m5: n(p.priceChange && p.priceChange.m5), h1: n(p.priceChange && p.priceChange.h1), h24: n(p.priceChange && p.priceChange.h24),
      vol: n(p.volume && p.volume.h24), liq: n(p.liquidity && p.liquidity.usd), fdv: n(p.fdv), mcap: n(p.marketCap), created: p.pairCreatedAt ? Math.floor(p.pairCreatedAt / 1000) : null,
      bad: BAD.test(String(p.baseToken.name || '') + ' ' + String(p.baseToken.symbol || '')),
      txns: ((p.txns && p.txns.h24 && p.txns.h24.buys) || 0) + ((p.txns && p.txns.h24 && p.txns.h24.sells) || 0), img: (p.info && p.info.imageUrl) || null, url: p.url || null,
      verified: false, organic: null, holders: null, dec: null, curve: false,
    }));
    const sol = rows.filter(r => r.chain === 'solana');
    if (sol.length) {
      const j = await get(`${JUP()}/tokens/v2/search?query=${sol.slice(0, 100).map(r => r.addr).join(',')}`).catch(() => []);
      const by = new Map((Array.isArray(j) ? j : []).map(t => [t.id, t]));
      for (const r of sol) {
        const t = by.get(r.addr); if (!t) continue;
        r.verified = !!t.isVerified; r.organic = n(t.organicScore); r.holders = t.holderCount ?? null; r.dec = t.decimals ?? null; r.img = r.img || t.icon || null;
        if (t.usdPrice) r.price = n(t.usdPrice); if (t.liquidity) r.liq = n(t.liquidity); if (t.mcap) r.mcap = n(t.mcap);
        r.curve = t.bondingCurve != null && Number(t.bondingCurve) < 100 && /pump/i.test(String(t.launchpad || ''));
        r.launchpad = t.launchpad || null;
      }
    }
    // a pool that claims more liquidity than ten times the coin's whole value is not a real market
    const sane = r => r.verified || !(r.fdv && r.liq && r.liq > r.fdv * 10);
    const trust = r => (r.verified ? 'verified' : r.chain !== 'solana' && (r.liq || 0) >= 25000 && r.txns >= 30 && sane(r) ? 'listed' : 'unverified');
    for (const r of rows) r.trust = trust(r);
    const out = rows.filter(r => r.price != null && !r.bad && sane(r)).sort((a, b) => (a.trust === 'verified' ? -1 : 0) - (b.trust === 'verified' ? -1 : 0) || (b.vol || 0) - (a.vol || 0));
    return { rows: out.slice(0, 140), t: Math.floor(Date.now() / 1000) };
  });
}
// ---------- charts for on-chain coins: the coin's top pool on GeckoTerminal
const TF = { '1h': ['minute', 1, 60], '4h': ['minute', 5, 48], '1d': ['minute', 15, 96], '7d': ['hour', 2, 84], '30d': ['hour', 12, 60] };
async function ohlcv(chain, addr, tf) {
  const net = GT_NET[chain]; if (!net) throw new Error('Unknown chain');
  if (!(chain === 'solana' ? B58.test(addr) : HEX20.test(addr))) throw new Error('Bad token address');
  const [unit, agg, limit] = TF[tf] || TF['1d'];
  const pools = await cached(`gtp:${chain}:${addr}`, 600000, () => get(`${GT()}/api/v2/networks/${net}/tokens/${addr}/pools?page=1`));
  const pool = pools && pools.data && pools.data[0] && pools.data[0].attributes && pools.data[0].attributes.address; if (!pool) throw new Error('No pool found for this coin');
  return cached(`gto:${chain}:${pool}:${tf}`, 30000, async () => {
    const j = await get(`${GT()}/api/v2/networks/${net}/pools/${pool}/ohlcv/${unit}?aggregate=${agg}&limit=${limit}&currency=usd&token=${addr}`);
    const list = ((j && j.data && j.data.attributes && j.data.attributes.ohlcv_list) || []).slice().sort((a, b) => a[0] - b[0]);
    return { pool, tf, list };
  });
}
// ---------- NEAR Intents 1Click: from Zcash to a fresh wallet, and back
const NI = {
  zec: { asset: 'nep141:zec.omft.near', sym: 'ZEC', ok: isZec },
  sol: { asset: 'nep141:sol.omft.near', sym: 'SOL', ok: a => B58.test(a) },
  eth: { asset: 'nep141:eth.omft.near', sym: 'ETH', ok: a => HEX20.test(a) },
  base: { asset: 'nep141:base.omft.near', sym: 'ETH', ok: a => HEX20.test(a) },
  bsc: { asset: 'nep141:bnb.omdep.near', sym: 'BNB', ok: a => HEX20.test(a) },
  hl: { asset: '1cs_v1:hypercore:hip1:0x6d1e7cde53ba9467b783cb7c530ce054', sym: 'USDC', ok: a => HEX20.test(a) },
};
async function prices() {
  return cached('px', 60000, async () => {
    const t = await get(`${ONECLICK()}/v0/tokens`);
    const by = new Map((Array.isArray(t) ? t : []).map(x => [x.assetId, x]));
    const out = {}; for (const [k, v] of Object.entries(NI)) { const x = by.get(v.asset); out[k] = x ? n(x.price) : null; }
    return out;
  });
}
async function quote(b) {
  const from = NI[clean(b.from)], to = NI[clean(b.to)]; if (!from || !to || from === to) throw new Error('Unknown route');
  if (from !== NI.zec && to !== NI.zec) throw new Error('Every route here starts or ends in Zcash');
  const amount = clean(b.amount); if (!/^\d{1,30}$/.test(amount) || /^0+$/.test(amount)) throw new Error('Bad amount');
  if (!to.ok(clean(b.recipient))) throw new Error('The recipient address does not fit this route');
  if (!from.ok(clean(b.refundTo))) throw new Error('The refund address does not fit this route');
  const dry = b.dry !== false;
  const j = await get(`${ONECLICK()}/v0/quote`, { method: 'POST', timeout: 20000, headers: clean(env.ONECLICK_JWT) ? { authorization: `Bearer ${clean(env.ONECLICK_JWT)}` } : {}, body: {
    dry, swapType: 'EXACT_INPUT', slippageTolerance: 100, originAsset: from.asset, depositType: 'ORIGIN_CHAIN', destinationAsset: to.asset, amount,
    refundTo: clean(b.refundTo), refundType: 'ORIGIN_CHAIN', recipient: clean(b.recipient), recipientType: 'DESTINATION_CHAIN',
    deadline: new Date(Date.now() + 2 * 3600e3).toISOString(), quoteWaitingTimeMs: 3000,
  } });
  const q = j && j.quote; if (!q || !q.amountOut) throw new Error('NEAR Intents had no quote for that');
  if (!dry && !q.depositAddress) throw new Error('NEAR Intents gave no deposit address');
  return { from: clean(b.from), to: clean(b.to), inSym: from.sym, outSym: to.sym, amountIn: q.amountIn, amountInFormatted: q.amountInFormatted, amountInUsd: q.amountInUsd, amountOut: q.amountOut, amountOutFormatted: q.amountOutFormatted, amountOutUsd: q.amountOutUsd, minAmountOut: q.minAmountOut, timeEstimate: q.timeEstimate, depositAddress: q.depositAddress || null, depositMemo: q.depositMemo || null, deadline: q.deadline || null };
}
async function status(dep) {
  const j = await get(`${ONECLICK()}/v0/status?depositAddress=${encodeURIComponent(dep)}`);
  const d = (j && j.swapDetails) || {};
  return { status: j && j.status, amountOut: d.amountOutFormatted || d.amountOut || null, originTxs: (d.originChainTxHashes || []).map(x => x.hash || x), destinationTxs: (d.destinationChainTxHashes || []).map(x => x.hash || x), refunded: d.refundedAmountFormatted || d.refundedAmount || null };
}
// ---------- link check on Solana: funding trail and shared counterparties
function transfers(tx) {
  const out = [];
  const ixs = ((tx && tx.transaction && tx.transaction.message && tx.transaction.message.instructions) || []).concat(...(((tx && tx.meta && tx.meta.innerInstructions) || []).map(x => x.instructions || [])));
  for (const ix of ixs) { const p = ix && ix.parsed; if (ix && ix.program === 'system' && p && (p.type === 'transfer' || p.type === 'transferWithSeed') && p.info) out.push({ from: p.info.source, to: p.info.destination, lamports: Number(p.info.lamports) }); }
  return out;
}
async function sigsOf(a) { const r = await solCall('getSignaturesForAddress', [a, { limit: 1000, commitment: 'confirmed' }]); return (r && r.result) || []; }
async function funder(a, sigs) {
  const oldest = sigs.slice(-4).reverse().filter(s => !s.err);
  const txs = await solBatch(oldest.map(s => ['getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]]));
  for (let i = 0; i < txs.length; i++) { const t = transfers(txs[i]).find(x => x.to === a && x.from !== a && x.lamports > 0); if (t) return { ...t, sig: oldest[i].signature, t: oldest[i].blockTime }; }
  return null;
}
async function trace(w) {
  const sigs = await sigsOf(w);
  const res = { sigs: sigs.length, more: sigs.length >= 1000, first: sigs.length ? sigs[sigs.length - 1].blockTime : null, last: sigs.length ? sigs[0].blockTime : null, trail: [], peers: [] };
  if (!sigs.length) return res;
  const recent = sigs.slice(0, 40).filter(s => !s.err);
  const txs = await solBatch(recent.map(s => ['getTransaction', [s.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }]]));
  const peers = new Map();
  for (const t of txs) for (const x of transfers(t)) {
    if (x.from === w && x.to !== w) { const p = peers.get(x.to) || { addr: x.to, n: 0, in: 0, out: 0 }; p.n++; p.out += x.lamports; peers.set(x.to, p); }
    if (x.to === w && x.from !== w) { const p = peers.get(x.from) || { addr: x.from, n: 0, in: 0, out: 0 }; p.n++; p.in += x.lamports; peers.set(x.from, p); }
  }
  res.peers = [...peers.values()].sort((a, b) => b.n - a.n || (b.in + b.out) - (a.in + a.out));
  if (!res.more) { let cur = w, s = sigs; for (let hop = 0; hop < 3; hop++) { const f = await funder(cur, s); if (!f) break; res.trail.push(f); cur = f.from; s = await sigsOf(cur); if (s.length >= 1000) break; } }
  return res;
}
async function linkCheck(a, b) {
  const [A, B] = await Promise.all([trace(a), trace(b)]);
  const pa = new Map(A.peers.map(x => [x.addr, x])), pb = new Map(B.peers.map(x => [x.addr, x]));
  const d1 = pa.get(b), d2 = pb.get(a);
  const direct = d1 || d2 ? { n: Math.max(d1 ? d1.n : 0, d2 ? d2.n : 0), lamports: Math.max(d1 ? d1.in + d1.out : 0, d2 ? d2.in + d2.out : 0) } : null;
  const fa = A.trail.map(h => h.from), fb = B.trail.map(h => h.from);
  const fundedBy = fb.includes(a) ? 'a' : fa.includes(b) ? 'b' : null;
  const sharedFunders = fa.filter(x => fb.includes(x) && x !== a && x !== b);
  const sharedPeers = [...pa.keys()].filter(k => pb.has(k) && k !== a && k !== b).map(k => ({ addr: k, a: pa.get(k).n, b: pb.get(k).n })).sort((x, y) => y.a + y.b - (x.a + x.b)).slice(0, 8);
  const verdict = direct || fundedBy ? 'linked' : sharedFunders.length ? 'funder' : sharedPeers.length ? 'overlap' : 'none';
  const sum = t => ({ sigs: t.sigs, more: t.more, first: t.first, last: t.last, funders: t.trail.length });
  return { verdict, direct, fundedBy, sharedFunders, sharedPeers, a: sum(A), b: sum(B) };
}

// ---------- Hyperliquid: public market data, and signed actions relayed untouched (the server never signs anything)
const HL_INFO = new Set(['metaAndAssetCtxs', 'allMids', 'candleSnapshot', 'l2Book', 'recentTrades', 'clearinghouseState', 'spotClearinghouseState', 'openOrders', 'frontendOpenOrders', 'userFills', 'spotMeta', 'predictedFundings', 'fundingHistory', 'perpsAtOpenInterestCap', 'userNonFundingLedgerUpdates']);
const HL_ACT = new Set(['order', 'cancel', 'updateLeverage', 'usdClassTransfer', 'spotSend', 'withdraw3']);
async function hlInfo(b) {
  const type = clean(b.type); if (!HL_INFO.has(type)) throw new Error('That Hyperliquid request is not relayed');
  const body = { type };
  if (b.user !== undefined) { if (!HEX20.test(clean(b.user))) throw new Error('Not an address'); body.user = clean(b.user).toLowerCase(); }
  if (type === 'l2Book' || type === 'recentTrades') body.coin = clean(b.coin).slice(0, 20);
  if (type === 'fundingHistory') { body.coin = clean(b.coin).slice(0, 20); body.startTime = Math.max(Date.now() - 30 * 86400e3, Number(b.startTime) || Date.now() - 7 * 86400e3); }
  if (type === 'userNonFundingLedgerUpdates') body.startTime = Math.max(0, Number(b.startTime) || 0);
  if (type === 'candleSnapshot') {
    const r = b.req || {}; const iv = ['1m', '5m', '15m', '1h', '4h', '1d'].includes(r.interval) ? r.interval : '1h';
    body.req = { coin: clean(r.coin).slice(0, 20), interval: iv, startTime: Math.max(0, Number(r.startTime) || 0), endTime: Number(r.endTime) || Date.now() };
  }
  const key = JSON.stringify(body), ttl = type === 'metaAndAssetCtxs' || type === 'allMids' ? 3000 : type === 'recentTrades' || type === 'l2Book' ? 1500 : type === 'candleSnapshot' ? 20000 : type === 'predictedFundings' || type === 'perpsAtOpenInterestCap' ? 30000 : type === 'fundingHistory' ? 300000 : type === 'spotMeta' ? 600000 : 0;
  const j = ttl ? await cached('hl:' + key, ttl, () => get(`${HL()}/info`, { method: 'POST', body, timeout: 10000 })) : await get(`${HL()}/info`, { method: 'POST', body, timeout: 10000 });
  // an active account can have thousands of fills: send the newest 300
  if (type === 'userFills' && Array.isArray(j)) return j.slice().sort((x, y) => (y.time || 0) - (x.time || 0)).slice(0, 300);
  if (type === 'userNonFundingLedgerUpdates' && Array.isArray(j)) return j.slice().sort((x, y) => (y.time || 0) - (x.time || 0)).slice(0, 200);
  // every venue's next funding, in one small list: [coin, [[venue, rate, hours, next], …]]
  if (type === 'predictedFundings' && Array.isArray(j)) return j.map(([coin, vs]) => [coin, (vs || []).map(([v, x]) => [v, x ? n(x.fundingRate) : null, x ? x.fundingIntervalHours || null : null, x ? x.nextFundingTime || null : null])]);
  return j;
}
async function hlMarkets() {
  return cached('hlm', 3000, async () => {
    const j = await get(`${HL()}/info`, { method: 'POST', body: { type: 'metaAndAssetCtxs' }, timeout: 10000 });
    const u = (j && j[0] && j[0].universe) || [], c = (j && j[1]) || [];
    return u.map((m, i) => ({ i, name: m.name, dec: m.szDecimals, lev: m.maxLeverage, delisted: !!m.isDelisted, only: !!m.onlyIsolated, mark: n(c[i] && c[i].markPx), mid: n(c[i] && c[i].midPx), prev: n(c[i] && c[i].prevDayPx), vol: n(c[i] && c[i].dayNtlVlm), oi: n(c[i] && c[i].openInterest), fund: n(c[i] && c[i].funding), oracle: n(c[i] && c[i].oraclePx) })).filter(m => !m.delisted);
  });
}
async function hlExchange(b) {
  const a = b && b.action; if (!a || !HL_ACT.has(a.type)) throw new Error('That Hyperliquid action is not relayed');
  const sig = b.signature || {}; if (!/^0x[0-9a-f]{1,64}$/i.test(String(sig.r)) || !/^0x[0-9a-f]{1,64}$/i.test(String(sig.s)) || ![27, 28].includes(Number(sig.v))) throw new Error('Bad signature');
  if (!Number.isFinite(Number(b.nonce))) throw new Error('Bad nonce');
  return get(`${HL()}/exchange`, { method: 'POST', timeout: 15000, body: { action: a, nonce: Number(b.nonce), signature: { r: sig.r, s: sig.s, v: Number(sig.v) }, vaultAddress: null, expiresAfter: null } });
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  let s = ''; for await (const c of req) { s += c; if (s.length > 300000) break; } try { return JSON.parse(s || '{}'); } catch { return {}; }
}
function send(res, code, body, maxAge = 0) {
  res.statusCode = code;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', maxAge ? `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 2}` : 'no-store');
  res.end(JSON.stringify(body));
}
export default async function handler(req, res) {
  const u = new URL(req.url, 'http://x'), q = Object.fromEntries(u.searchParams), a = q.a;
  try {
    if (a === 'net') return send(res, 200, await net(), 30);
    if (a === 'markets') return send(res, 200, { coins: await markets() }, 60);
    if (a === 'chart') return send(res, 200, await chart(clean(q.id), Number(q.days) || 7), 90);
    if (a === 'board') return send(res, 200, await board(), 45);
    if (a === 'ohlcv') return send(res, 200, await ohlcv(clean(q.chain), clean(q.addr), clean(q.tf)), 30);
    if (a === 'prices') return send(res, 200, await prices(), 60);
    if (a === 'perps') return send(res, 200, { markets: await hlMarkets(), t: Date.now() }, 3);
    if (a === 'status') { if (!clean(q.d)) throw new Error('No deposit address'); return send(res, 200, await status(clean(q.d))); }
    if (a === 'link') { const A = clean(q.w1), Bw = clean(q.w2); if (!B58.test(A) || !B58.test(Bw)) throw new Error('Not a Solana address'); if (A === Bw) throw new Error('That is the same wallet twice'); return send(res, 200, await linkCheck(A, Bw), 20); }
    if (a === 'jtok') {
      const id = clean(q.id); if (!B58.test(id)) throw new Error('Not a Solana address');
      const j = await get(`${JUP()}/tokens/v2/search?query=${id}`); const t = (Array.isArray(j) ? j : []).find(x => x.id === id); if (!t) throw new Error('Jupiter does not know this token');
      return send(res, 200, { id: t.id, symbol: t.symbol, name: t.name, decimals: t.decimals, price: n(t.usdPrice), verified: !!t.isVerified, launchpad: t.launchpad || null }, 30);
    }
    if (a === 'jq') {
      if (!B58.test(clean(q.in)) || !B58.test(clean(q.out)) || !/^\d{1,20}$/.test(clean(q.amt))) throw new Error('Bad quote request');
      const j = await get(`${JUP()}/swap/v1/quote?inputMint=${q.in}&outputMint=${q.out}&amount=${q.amt}&slippageBps=${Math.min(1000, Math.max(10, Number(q.bps) || 150))}&restrictIntermediateTokens=true`);
      if (!j || !j.outAmount) throw new Error('No route');
      return send(res, 200, j);
    }
    if (a === 'kq') {
      const chain = clean(q.chain); if (!EVM[chain]) throw new Error('Unknown chain');
      if (!HEX20.test(clean(q.in)) || !HEX20.test(clean(q.out)) || !/^\d{1,40}$/.test(clean(q.amt))) throw new Error('Bad quote request');
      const j = await get(`${KY()}/${chain}/api/v1/routes?tokenIn=${q.in}&tokenOut=${q.out}&amountIn=${q.amt}&gasInclude=true`, { headers: { 'x-client-id': KY_ID } });
      const d = j && j.data; if (!d || !d.routeSummary) throw new Error((j && j.message) || 'No route');
      return send(res, 200, { routeSummary: d.routeSummary, routerAddress: d.routerAddress });
    }
    if (a === 'icon') {
      const src = clean(q.u); let url; try { url = new URL(src); } catch { throw new Error('Bad icon'); }
      if (url.protocol !== 'https:' || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/.test(url.hostname)) throw new Error('Bad icon');
      const r = await get(url.href, { raw: true, timeout: 8000, headers: { accept: 'image/*' } });
      const type = r.headers.get('content-type') || ''; if (!r.ok || !/^image\//.test(type)) throw new Error('Not an image');
      const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > 700000) throw new Error('Too big');
      res.statusCode = 200; res.setHeader('content-type', type); res.setHeader('cache-control', 'public, max-age=86400, s-maxage=86400'); return res.end(buf);
    }
    if (req.method !== 'POST') throw new Error('Unknown request');
    const b = await readBody(req);
    if (a === 'rpc') {
      if (!SOL_OK.has(b.method)) throw new Error('That RPC method is not relayed');
      const j = await solCall(b.method, Array.isArray(b.params) ? b.params : []);
      return send(res, 200, { result: j.result ?? null, error: j.error || null });
    }
    if (a === 'erpc') {
      const chain = clean(b.chain); if (!EVM[chain]) throw new Error('Unknown chain');
      if (!EVM_OK.has(b.method)) throw new Error('That RPC method is not relayed');
      const j = await evmCall(chain, b.method, Array.isArray(b.params) ? b.params : []);
      return send(res, 200, { result: j.result ?? null, error: j.error || null });
    }
    if (a === 'hl') return send(res, 200, await hlInfo(b));
    if (a === 'hlx') return send(res, 200, await hlExchange(b));
    if (a === 'quote') return send(res, 200, await quote(b));
    if (a === 'submit') { if (!clean(b.txHash) || !clean(b.depositAddress)) throw new Error('Missing'); await get(`${ONECLICK()}/v0/deposit/submit`, { method: 'POST', body: { txHash: clean(b.txHash), depositAddress: clean(b.depositAddress) } }).catch(() => null); return send(res, 200, { ok: true }); }
    if (a === 'jswap') {
      if (!b.quoteResponse || !B58.test(clean(b.userPublicKey))) throw new Error('Bad swap request');
      const j = await get(`${JUP()}/swap/v1/swap`, { method: 'POST', timeout: 20000, body: { quoteResponse: b.quoteResponse, userPublicKey: clean(b.userPublicKey), wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true, prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1000000, priorityLevel: 'medium' } } } });
      if (!j || !j.swapTransaction) throw new Error('Jupiter built no transaction');
      return send(res, 200, { tx: j.swapTransaction });
    }
    if (a === 'trade') {
      const act = clean(b.action); if (!['buy', 'sell'].includes(act)) throw new Error('Bad action');
      if (!B58.test(clean(b.publicKey)) || !B58.test(clean(b.mint))) throw new Error('Bad address');
      const body = { publicKey: clean(b.publicKey), action: act, mint: clean(b.mint), denominatedInSol: b.denominatedInSol === 'false' ? 'false' : 'true', amount: b.amount, slippage: Math.min(50, Math.max(1, Number(b.slippage) || 10)), priorityFee: Math.min(.01, Math.max(0, Number(b.priorityFee) || .0005)), pool: clean(b.pool) || 'auto' };
      const r = await get(`${PUMP()}/api/trade-local`, { method: 'POST', body, raw: true, timeout: 20000 });
      const buf = Buffer.from(await r.arrayBuffer());
      if (r.status !== 200) throw new Error(`PumpPortal refused: ${buf.toString('utf8').slice(0, 120) || r.status}${/bad request/i.test(buf.toString('utf8')) ? ' (often: the wallet has too little SOL)' : ''}`);
      return send(res, 200, { tx: buf.toString('base64') });
    }
    if (a === 'kb') {
      const chain = clean(b.chain); if (!EVM[chain]) throw new Error('Unknown chain');
      if (!b.routeSummary || !HEX20.test(clean(b.sender))) throw new Error('Bad swap request');
      const j = await get(`${KY()}/${chain}/api/v1/route/build`, { method: 'POST', timeout: 20000, headers: { 'x-client-id': KY_ID }, body: { routeSummary: b.routeSummary, sender: clean(b.sender), recipient: clean(b.sender), slippageTolerance: Math.min(1000, Math.max(10, Number(b.bps) || 150)), deadline: Math.floor(Date.now() / 1000) + 1200, source: KY_ID } });
      const d = j && j.data; if (!d || !d.data || !HEX20.test(clean(d.routerAddress))) throw new Error((j && j.message) || 'KyberSwap built no transaction');
      return send(res, 200, { to: d.routerAddress, data: d.data, value: d.transactionValue || null, gas: d.gas || null, amountIn: d.amountIn, amountOut: d.amountOut });
    }
    throw new Error('Unknown request');
  } catch (e) {
    return send(res, e.status && e.status >= 400 && e.status < 500 ? 400 : (/^(Bad|Not|Unknown|Empty|Missing|That|The|No |Every|Jupiter)/.test(e.message) ? 400 : 502), { error: String(e.message || e).slice(0, 220) });
  }
}
