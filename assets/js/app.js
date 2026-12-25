// ZERPS boot: the route map, the tape, the line down the page, reveals, and every tool.
import { $, $$, esc, CONFIG, api, perps, PRIV, ch24, px, pct, emit, on, copy, short } from './core.js';
import { RouteMap } from './map.js';
import * as vault from './vault.js';
import * as routes from './routes.js';
import * as P from './perps.js';
import * as spot from './spot.js';
import * as glass from './glass.js';
import * as desk from './desk.js';
import * as receipts from './receipts.js';
import { initStory } from './story.js';
import * as xray from './xray.js';
import * as funding from './funding.js';
import { decodeIn } from './motion.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const safe = (n, f) => { try { f(); } catch (e) { console.error(n, e); } };

// ---------- headings that rise word by word
function split(el) {
  let i = 0;
  const walk = node => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 3) {
        const parts = ch.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
        for (const p of parts) { if (!p) continue; if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); continue; } const w = document.createElement('span'); w.className = 'w'; const s = document.createElement('span'); s.textContent = p; s.style.setProperty('--i', i++); w.appendChild(s); frag.appendChild(w); }
        node.replaceChild(frag, ch);
      } else if (ch.nodeType === 1) walk(ch);
    }
  };
  walk(el); el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
}
function reveals() {
  $$('.split').forEach(split);
  const els = $$('.rv, .split, .sign');
  if (still || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('vis')); return; }
  // siblings that reveal together pop in one after another
  for (const par of new Set($$('.rv').map(e => e.parentElement))) {
    const kids = [...par.children].filter(e => e.classList.contains('rv') && !(e.getAttribute('style') || '').includes('--d'));
    if (kids.length > 1) kids.forEach((e, i) => e.style.setProperty('--d', Math.min(i * 70, 490) + 'ms'));
  }
  // section labels decode as they arrive
  const show = e => { if (e.classList.contains('vis')) return; e.classList.add('vis'); if (e.classList.contains('sign')) { const n = e.querySelector('.nm'); if (n) decodeIn(n, n.dataset.t || (n.dataset.t = n.textContent), 650); } };
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .06 });
  els.forEach(e => io.observe(e));
  // after a jump to an anchor, everything above the screen is shown too
  const sweep = () => { const h = innerHeight; for (const e of els) if (!e.classList.contains('vis') && e.getBoundingClientRect().top < h * .95) show(e); };
  addEventListener('hashchange', () => setTimeout(sweep, 60)); setTimeout(sweep, 400);
  let t; addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(sweep, 120); }, { passive: true });
}

// ---------- the line down the page, the nav, the bar
function line() {
  const rail = $('#rail'), fill = $('#railFill'), pk = $('#railPk'), secs = $$('main section[data-st]');
  const stops = secs.map(s => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rail-stop'; b.setAttribute('aria-label', s.dataset.st); b.innerHTML = `<b>${esc(s.dataset.st)}</b>`; b.addEventListener('click', () => s.scrollIntoView({ behavior: still ? 'auto' : 'smooth' })); rail.appendChild(b); return b; });
  let fr = [];
  const measure = () => { const max = Math.max(1, document.documentElement.scrollHeight - innerHeight); fr = secs.map(s => Math.min(1, Math.max(0, (s.offsetTop - innerHeight * .35) / max))); stops.forEach((b, i) => { b.style.top = (fr[i] * 100) + '%'; }); };
  const links = $$('#nav a'), top = $('#topbar');
  const tick = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - innerHeight), f = Math.min(1, scrollY / max);
    fill.style.height = (f * 100) + '%'; pk.style.top = (f * 100) + '%';
    const hzr = hz && hz.sec.getBoundingClientRect(), inHz = hzr && hzr.top < innerHeight * .5 && hzr.bottom > innerHeight * .5;
    rail.classList.toggle('show', scrollY > innerHeight * .6 && !inHz);
    top.classList.toggle('solid', scrollY > 12 || top.classList.contains('open'));
    let cur = -1; fr.forEach((x, i) => { if (f + 1e-4 >= x) cur = i; });
    stops.forEach((b, i) => { b.classList.toggle('lit', i <= cur); b.classList.toggle('cur', i === cur); });
    const id = cur >= 0 ? secs[cur].id : ''; links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
    hero(); flow(); hzTick(); routeTick();
  };
  measure(); tick();
  addEventListener('scroll', () => requestAnimationFrame(tick), { passive: true });
  addEventListener('resize', () => { measure(); tick(); });
  new ResizeObserver(() => { measure(); tick(); }).observe(document.body);
  const menu = $('#menuBtn');
  menu.addEventListener('click', () => { const o = top.classList.toggle('open'); menu.setAttribute('aria-expanded', String(o)); tick(); });
  links.forEach(a => a.addEventListener('click', () => { top.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); }));
}
// the hero lifts away as you scroll; the shield-in diagram lights stop by stop
// how it works: vertical scroll drives a horizontal card track while the section is pinned
let hz = null;
function hzSetup() {
  const sec = $('#hood'), track = $('#hzTrack'); if (!sec || !track) return;
  const wide = () => innerWidth > 900 && !still;
  const size = () => { if (!wide()) { sec.style.height = ''; track.style.transform = ''; hz = null; return; } const dist = Math.max(0, track.scrollWidth - track.parentElement.clientWidth + 64); sec.style.height = (innerHeight + dist) + 'px'; hz = { sec, track, dist }; };
  size(); addEventListener('resize', size); new ResizeObserver(size).observe(track);
}
function hzTick() {
  if (!hz) return; const r = hz.sec.getBoundingClientRect(), span = hz.sec.offsetHeight - innerHeight, k = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
  hz.track.style.transform = `translate3d(${(-k * hz.dist).toFixed(1)}px,0,0)`; const bar = $('#hzBar'); if (bar) bar.style.width = (k * 100).toFixed(1) + '%';
  hz.track.querySelectorAll('.hz-card').forEach((c, i, all) => { const cr = c.getBoundingClientRect(), on = cr.left < innerWidth * .82 && cr.right > innerWidth * .1; c.classList.toggle('on', on); });
}
function hero() {
  const h = $('.hero-in'); if (!h || still) return; const y = scrollY, k = Math.min(1, y / (innerHeight * .9));
  h.style.transform = `translate3d(0,${y * .28}px,0) scale(${1 - k * .04})`; h.style.opacity = String(1 - k * 1.1);
}
function flow() {
  const f = $('#flowline'); if (!f) return; const r = f.getBoundingClientRect(), p = (innerHeight * .92 - r.top) / (innerHeight * .55);
  const lit = still ? 9 : Math.floor(Math.max(0, Math.min(1, p)) * 4.99);
  $$('.fnode', f).forEach((n, i) => n.classList.toggle('lit', i < lit)); $$('.fwire', f).forEach((w, i) => w.classList.toggle('lit', i < lit - 1));
}

// ---------- embers drifting up behind every section, so the page never sits still
function embers() {
  const c = $('#bgfx'); if (!c || still) return;
  const g = c.getContext('2d'), P = []; let W = 0, H = 0, dpr = 1, last = 0;
  const size = () => { dpr = Math.min(1.5, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); };
  size(); addEventListener('resize', size);
  for (let i = 0; i < (innerWidth < 720 ? 34 : 64); i++) P.push({ x: Math.random(), y: Math.random(), v: .006 + Math.random() * .016, r: .6 + Math.random() * 1.3, a: .12 + Math.random() * .3, o: Math.random() < .7, s: Math.random() * 6.28 });
  const tick = now => {
    requestAnimationFrame(tick); if (document.hidden || now - last < 42) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    for (const p of P) {
      p.y -= p.v * dt; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
      const x = p.x * W + Math.sin(now / 1700 + p.s) * 9, y = p.y * H;
      g.globalAlpha = p.a * (.6 + .4 * Math.sin(now / 900 + p.s)); g.fillStyle = p.o ? '#FF8A2A' : '#F4B728'; g.beginPath(); g.arc(x, y, p.r, 0, 6.283); g.fill();
    }
  };
  requestAnimationFrame(tick);
}

// ---------- Hyperliquid prices for everything that shows them
let map;
function quotesFor() { const q = {}; for (const [k, m] of perps.by) { const c = ch24(m); q[k] = { px: px(m.mark), ch: c == null ? '' : pct(c, 1), up: c == null ? null : c >= 0 }; } return q; }
let taped = false;
function tape() {
  const el = $('#tape'); if (!perps.list.length) return;
  const pv = PRIV.filter(n => perps.by.has(n)), top = perps.list.filter(m => !PRIV.includes(m.name)).sort((a, b) => (b.vol || 0) - (a.vol || 0)).slice(0, 22).map(m => m.name), names = pv.concat(top);
  if (!taped) {
    const one = names.map(n => `<button type="button" class="${PRIV.includes(n) ? 'pv' : ''}" data-m="${esc(n)}"><i></i>${esc(n)} <b data-k="${esc(n)}">—</b> <em data-c="${esc(n)}"></em></button>`).join('');
    el.innerHTML = one + one; taped = true;
  }
  $$('[data-k]', el).forEach(b => { const m = perps.by.get(b.dataset.k); if (m) b.textContent = px(m.mark); });
  $$('[data-c]', el).forEach(b => { const m = perps.by.get(b.dataset.c), c = ch24(m); b.textContent = pct(c, 2); b.className = c == null ? '' : c >= 0 ? 'up' : 'dn'; b.style.fontStyle = 'normal'; });
}
let fails = 0;
async function pollPerps() {
  try {
    const j = await api('perps', {}, 12000);
    perps.list = j.markets || []; perps.by = new Map(perps.list.map(m => [m.name, m])); perps.t = j.t || Date.now(); perps.ok = true; fails = 0;
    emit('perps', perps);
  } catch (e) {
    fails++; perps.ok = false;
    const s = $('#perpState'); s.textContent = 'Hyperliquid unreachable · retrying'; s.className = 'state mono bad';
    if (!perps.list.length) emit('perps', perps);
  }
  setTimeout(pollPerps, document.hidden ? 15000 : Math.min(30000, 4000 * (1 + fails)));
}

// ---------- the contract address, only once it exists
function ca() {
  if (!CONFIG.ca) return;
  const c = CONFIG.ca;
  $('#caPill').hidden = false; $('#caPill code').textContent = short(c, 4);
  const h = $('#heroCA'); h.hidden = false; h.querySelector('code').textContent = short(c, 6); h.addEventListener('click', () => copy(c, 'Contract address copied'));
  const box = $('#caBox'); box.classList.add('live');
  box.innerHTML = `<div><b>$ZERPS contract address</b><code>${esc(c)}</code><span>This is the only one. Anything else using the name is not ZERPS.</span></div><div class="row"><button class="btn hot" type="button" id="caCopy">Copy</button><a class="btn ghost" href="https://pump.fun/coin/${esc(c)}" target="_blank" rel="noopener">pump.fun</a><a class="btn ghost" href="https://dexscreener.com/solana/${esc(c)}" target="_blank" rel="noopener">Chart</a>${CONFIG.x ? `<a class="btn ghost" href="${esc(CONFIG.x)}" target="_blank" rel="noopener">X</a>` : ''}</div>`;
  $('#caCopy').addEventListener('click', () => copy(c, 'Contract address copied'));
}

// the cursor lights the edge of whatever card it is over
function cardLight() {
  if (still || matchMedia('(hover: none)').matches) return;
  let cur = null;
  addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.card'); if (cur && cur !== c) { cur.style.removeProperty('--mx'); cur.style.removeProperty('--my'); } cur = c; if (!c) return;
    const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (e.clientX - r.left) + 'px'); c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });
}
// lists animate their rows in the first time they fill
function freshRows() {
  if (still) return;
  for (const id of ['#mkList', '#spList', '#pcList', '#fbList', '#glassTrades']) {
    const el = $(id); if (!el) continue; let done = false;
    new MutationObserver((_, mo) => { if (done || !el.querySelector('button, .pc-row, .trow')) return; done = true; mo.disconnect(); el.classList.add('fresh'); setTimeout(() => el.classList.remove('fresh'), 1400); }).observe(el, { childList: true });
  }
}
// a route line draws itself down the side of each section as you scroll through it
const sroutes = [];
function sectionRoutes() {
  if (still) return;
  const NS = 'http://www.w3.org/2000/svg', D = ['M50 0 C92 110 8 230 50 340 S92 560 50 680 S8 880 50 1000', 'M50 0 C8 140 92 250 50 380 S8 600 50 720 S92 900 50 1000'];
  $$('main section.st').forEach((sec, i) => {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'sroute'); svg.setAttribute('viewBox', '0 0 100 1000'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<path d="${D[i % 2]}" class="b"/><path d="${D[i % 2]}" class="f" pathLength="1"/>`;
    sec.appendChild(svg); sroutes.push({ sec, f: svg.querySelector('.f') });
  });
}
function routeTick() { const h = innerHeight; for (const r of sroutes) { const b = r.sec.getBoundingClientRect(); if (b.bottom < -50 || b.top > h + 50) continue; const k = Math.min(1, Math.max(0, (h * .85 - b.top) / b.height)); r.f.style.strokeDashoffset = (1 - k).toFixed(4); } }
// the hero map leans gently with the cursor
function heroLean() {
  if (still || matchMedia('(hover: none)').matches) return;
  const hero = $('.hero'), cv = $('#map'); if (!hero || !cv) return; let raf = 0, tx = 0, ty = 0;
  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5) * -18; ty = ((e.clientY - r.top) / r.height - .5) * -12; if (!raf) raf = requestAnimationFrame(() => { raf = 0; cv.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(1.03)`; }); });
  hero.addEventListener('pointerleave', () => { cv.style.transform = ''; });
}
function boot() {
  safe('hz', hzSetup); safe('reveals', reveals); safe('line', line); safe('ca', ca); safe('story', initStory); safe('embers', embers); safe('light', cardLight); safe('rows', freshRows); safe('routes', sectionRoutes); safe('lean', heroLean);
  safe('map', () => {
    map = new RouteMap($('#map'), { pick: (w, h) => (w < 760 && w / h < .9 ? 'tall' : 'hero'), onStop: t => { if (perps.by.has(t)) P.select(t, true); } });
  });
  $('#tape').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) P.select(b.dataset.m, true); });
  on('perps', () => { safe('tape', tape); safe('mapq', () => map && map.setQuotes(quotesFor())); safe('perps', P.onData); });
  for (const [n, m] of [['vault', vault], ['routes', routes], ['perps', P], ['funding', funding], ['spot', spot], ['glass', glass], ['xray', xray], ['desk', desk], ['receipts', receipts]]) safe(n, () => m.init());
  pollPerps();
}
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
