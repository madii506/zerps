// The ZERPS route map: orange and gold lines, packets with comet tails, coin stops that show live Hyperliquid prices.
// The banner's own composition, plus layouts for a full-screen hero on wide and tall screens.
const OR = '#FF6B00', GD = '#F4B728';
export const COIN = { BNB: ['#F0B90B', '#1b1400'], ZEC: ['#F4B728', '#1b1400'], XMR: ['#FF6600', '#fff'], BTC: ['#F7931A', '#fff'], ETH: ['#7C83E8', '#fff'], SOL: ['#9B5CF6', '#fff'], HYPE: ['#5EE6C0', '#06231c'], DASH: ['#1C8DF3', '#fff'], ZEN: ['#2E6BF0', '#fff'], DOGE: ['#C9A635', '#1b1400'], SUI: ['#4DA2FF', '#fff'], LTC: ['#C7C9CF', '#16181c'], AVAX: ['#E84142', '#fff'], LINK: ['#2A5ADA', '#fff'] };

const LAYOUT = {
  banner: {
    W: 1500, H: 500, zone: { x0: 250, x1: 1250, y0: 170, y1: 335 }, hole: [750, 254, 560, 120],
    R: [
      ['M-40 96 C120 60 210 40 330 84 S500 146 620 100 S760 -10 820 -40', OR, 11], ['M-40 330 C70 300 150 330 200 400 S260 520 330 540', OR, 11],
      ['M1090 -40 C1100 60 1170 120 1280 104 S1450 30 1540 60', OR, 11], ['M1540 220 C1440 230 1400 300 1330 360 S1180 430 1120 540', OR, 11],
      ['M480 540 C540 450 640 430 720 470 S860 560 930 540', OR, 11], ['M940 -40 C930 30 980 70 1040 50 S1090 0 1090 -40', OR, 11],
      ['M-40 440 C160 420 300 388 450 404 S700 474 860 446 S1100 384 1250 420 S1440 474 1540 452', OR, 9],
      ['M-40 160 C80 150 150 176 230 162 S350 116 420 126', GD, 4], ['M1540 400 C1460 390 1420 460 1340 470 S1240 520 1200 540', GD, 4],
      ['M760 -40 C800 40 860 50 900 20 S960 -20 980 -40', GD, 4], ['M-40 470 C40 450 90 480 120 540', GD, 4],
      ['M300 -40 C330 30 420 56 510 34 S600 -10 640 -40', GD, 4], ['M1540 150 C1470 158 1430 182 1390 196 S1330 206 1300 214', GD, 4],
      ['M560 -40 C600 20 700 30 760 0', GD, 4], ['M1180 540 C1210 500 1280 490 1330 510 S1400 560 1420 540', GD, 4],
    ],
    STOPS: [[0, .3, 'ZEC', 32, 1], [0, .74, 'SOL', 21], [1, .5, 'XMR', 30, 1], [2, .34, 'HYPE', 25], [2, .8, 'ETH', 22], [3, .4, 'BTC', 26], [3, .85, 'DASH', 21], [4, .5, 'ZEN', 20], [5, .5, 'BNB', 17],
      [7, .46, 'DOGE', 16], [8, .55, 'SUI', 17], [6, .38, 'LTC', 18], [6, .78, 'AVAX', 19], [12, .6, 'LINK', 16]],
    PK: [[0, 0, 1], [0, .5, 1], [0, .25, 2], [1, .2, 1], [1, .7, -1], [2, .1, 1], [2, .6, 1], [3, .35, 1], [3, .85, 1], [3, .05, 2], [4, .4, 1], [4, .9, -1], [5, .7, 1],
      [6, .1, 1], [6, .45, 2], [6, .8, -1], [6, .3, 3], [7, .15, 1], [7, .65, 1], [8, .5, 1], [9, .3, 1], [10, .8, 1], [11, .4, -1], [12, .2, 1], [13, .5, 1], [14, .3, -1], [2, .35, 2], [4, .15, 2], [1, .45, 2], [5, .2, -2]],
  },
  hero: {
    W: 1600, H: 1000, zone: { x0: 360, x1: 1240, y0: 205, y1: 810 }, hole: [800, 515, 520, 320],
    R: [
      ['M-40 250 C90 200 210 150 340 172 S540 226 660 168 S800 50 860 -40', OR, 12],
      ['M-40 380 C80 370 200 410 250 520 S290 720 220 812 S120 960 180 1040', OR, 12],
      ['M1120 -40 C1150 90 1250 186 1380 170 S1560 106 1640 120', OR, 12],
      ['M1640 330 C1520 350 1440 430 1400 540 S1380 750 1300 846 S1200 980 1180 1040', OR, 12],
      ['M560 1040 C620 930 740 884 860 908 S1040 1000 1100 1040', OR, 12],
      ['M960 -40 C950 60 1010 136 1080 118 S1150 30 1150 -40', OR, 12],
      ['M-40 938 C180 908 330 868 480 886 S760 974 940 954 S1240 864 1400 884 S1580 934 1640 924', OR, 10],
      ['M-40 300 C70 292 140 316 220 306 S330 266 380 274', GD, 4],
      ['M1640 760 C1560 752 1520 800 1480 860 S1420 960 1400 1040', GD, 4],
      ['M800 -40 C830 40 880 74 920 54 S970 4 990 -40', GD, 4],
      ['M-40 700 C40 690 100 720 130 800 S150 900 100 960', GD, 4],
      ['M300 -40 C330 40 410 80 500 60 S590 8 620 -40', GD, 4],
      ['M1640 236 C1560 242 1510 268 1470 286 S1400 302 1360 308', GD, 4],
      ['M620 1040 C650 990 710 978 770 996', GD, 4],
      ['M1240 1040 C1270 990 1340 972 1400 992 S1480 1050 1500 1040', GD, 4],
      ['M1640 560 C1580 568 1540 596 1520 640', GD, 4],
    ],
    STOPS: [[0, .27, 'ZEC', 36, 1], [0, .7, 'SOL', 23], [1, .58, 'XMR', 33, 1], [2, .42, 'HYPE', 27], [2, .84, 'ETH', 24], [3, .4, 'BTC', 29], [3, .8, 'DASH', 23], [4, .5, 'ZEN', 22], [5, .5, 'BNB', 19],
      [7, .5, 'DOGE', 17], [8, .5, 'SUI', 18], [6, .2, 'LTC', 19], [6, .62, 'AVAX', 20], [12, .55, 'LINK', 17]],
    PK: [[0, 0, 1], [0, .5, 1], [0, .25, 2], [1, .2, 1], [1, .7, -1], [2, .1, 1], [2, .6, 1], [3, .35, 1], [3, .85, 1], [3, .05, 2], [4, .4, 1], [4, .9, -1], [5, .7, 1],
      [6, .1, 1], [6, .45, 2], [6, .8, -1], [6, .3, 3], [7, .15, 1], [7, .65, 1], [8, .5, 1], [9, .3, 1], [10, .8, 1], [11, .4, -1], [12, .2, 1], [13, .5, 1], [14, .3, -1], [15, .5, 1], [2, .35, 2], [4, .15, 2], [1, .45, 2], [5, .2, -2]],
  },
  tall: {
    W: 600, H: 1000, zone: { x0: -100, x1: 700, y0: 300, y1: 826 }, hole: [300, 560, 360, 330],
    R: [
      ['M-40 210 C60 170 150 150 250 186 S420 250 520 200 S620 130 660 120', OR, 9], ['M170 -40 C160 40 110 96 40 118 S-20 136 -40 146', OR, 9],
      ['M380 -40 C400 80 470 156 540 142 S630 106 660 116', OR, 9], ['M-40 902 C70 862 170 842 270 878 S450 952 550 914 S630 882 660 888', OR, 9],
      ['M120 1040 C150 970 230 950 310 984 S410 1050 430 1040', OR, 9], ['M-40 262 C50 254 110 270 190 260', GD, 3.5],
      ['M660 852 C590 844 550 864 520 878', GD, 3.5], ['M230 -40 C250 30 300 64 360 44', GD, 3.5], ['M460 1040 C480 994 540 976 600 994 S650 1024 660 1030', GD, 3.5],
      ['M-40 964 C30 954 80 984 100 1040', GD, 3.5], ['M660 250 C600 256 560 276 530 296', GD, 3.5],
    ],
    STOPS: [[0, .3, 'ZEC', 25, 1], [0, .66, 'SOL', 17], [3, .4, 'XMR', 24, 1], [3, .72, 'BTC', 19], [2, .4, 'HYPE', 16], [4, .55, 'ETH', 16]],
    PK: [[0, 0, 1], [0, .5, 1], [0, .25, 2], [1, .5, 1], [2, .2, 1], [2, .7, -1], [3, .1, 1], [3, .5, 2], [3, .8, -1], [4, .3, 1], [5, .6, 1], [6, .2, -1], [7, .4, 1], [8, .3, 1], [9, .7, 1], [10, .5, 1]],
  },
};

// SVG path (M, C, S only) to a sampled polyline with lengths
function sample(d) {
  const t = d.match(/[MCS]|-?\d*\.?\d+/g); let i = 0, cmd = 'M', x = 0, y = 0, cx = 0, cy = 0; const pts = [];
  const n = () => parseFloat(t[i++]);
  const seg = (x0, y0, x1, y1, x2, y2, x3, y3) => { for (let k = pts.length ? 1 : 0; k <= 36; k++) { const u = k / 36, m = 1 - u; pts.push([m * m * m * x0 + 3 * m * m * u * x1 + 3 * m * u * u * x2 + u * u * u * x3, m * m * m * y0 + 3 * m * m * u * y1 + 3 * m * u * u * y2 + u * u * u * y3]); } };
  while (i < t.length) {
    if (/[MCS]/.test(t[i])) cmd = t[i++];
    if (cmd === 'M') { x = n(); y = n(); cx = x; cy = y; }
    else if (cmd === 'C') { const a = n(), b = n(), c = n(), e = n(), f = n(), g = n(); seg(x, y, a, b, c, e, f, g); cx = c; cy = e; x = f; y = g; }
    else { const a = 2 * x - cx, b = 2 * y - cy, c = n(), e = n(), f = n(), g = n(); seg(x, y, a, b, c, e, f, g); cx = c; cy = e; x = f; y = g; }
  }
  const L = [0]; for (let k = 1; k < pts.length; k++) L.push(L[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
  return { pts, L, len: L[L.length - 1] };
}
function at(p, s) {
  const d = ((s % 1) + 1) % 1 * p.len; let lo = 0, hi = p.L.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.L[m] < d) lo = m; else hi = m; }
  const k = (d - p.L[lo]) / (p.L[hi] - p.L[lo] || 1), a = p.pts[lo], b = p.pts[hi];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
const cache = {};
function prep(name) {
  if (cache[name]) return cache[name];
  const L = LAYOUT[name]; let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const paths = L.R.map(([d]) => sample(d)), { W, H, zone } = L;
  const inZone = (x, y, pad = 0) => x > zone.x0 - pad && x < zone.x1 + pad && y > zone.y0 - pad && y < zone.y1 + pad;
  const EMBER = Array.from({ length: Math.round(W * H / 16000) }, () => ({ x: rnd() * W, y: rnd() * H, k: rnd() < .6 ? 1 : 2, r: .9 + rnd() * 1.4, a: .35 + rnd() * .5, sw: rnd() * 6.28 }));
  const DUST = Array.from({ length: Math.round(W * H / 4700) }, () => ({ x: rnd() * W, y: rnd() * H, r: rnd() < .15 ? 1.6 : .9, ph: rnd(), k: rnd() < .5 ? 1 : 2, a: .25 + rnd() * .5 })).filter(d => !inZone(d.x, d.y, 20));
  const GLINT = Array.from({ length: 14 }, () => { let x, y, g = 0; do { x = 60 + rnd() * (W - 120); y = 30 + rnd() * (H - 60); } while (inZone(x, y, 40) && ++g < 50); return { x, y, ph: rnd(), s: 7 + rnd() * 7 }; });
  return (cache[name] = { ...L, paths, inZone, EMBER, DUST, GLINT });
}
const glowSprite = (() => { let c; return () => { if (c) return c; c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,140,40,.9)'); r.addColorStop(.35, 'rgba(255,107,0,.45)'); r.addColorStop(1, 'rgba(255,107,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; }; })();
const goldSprite = (() => { let c; return () => { if (c) return c; c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,120,.9)'); r.addColorStop(.35, 'rgba(244,183,40,.4)'); r.addColorStop(1, 'rgba(244,183,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; }; })();

export class RouteMap {
  constructor(canvas, { pick = () => 'hero', onStop = null, labels = true } = {}) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.pick = pick; this.onStop = onStop; this.labels = labels;
    this.quotes = {}; this.hover = -1; this.t0 = performance.now(); this.vis = true; this.last = 0; this.frame = this.frame.bind(this);
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver(es => { this.vis = es.some(e => e.isIntersecting); if (this.vis) this.go(); }, { rootMargin: '100px' }).observe(canvas);
    document.addEventListener('visibilitychange', () => this.go());
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerleave', () => { this.hover = -1; canvas.style.cursor = ''; });
    canvas.addEventListener('click', e => { this.move(e); if (this.hover >= 0 && this.onStop) this.onStop(this.L.STOPS[this.hover][2]); });
    this.resize();
  }
  setQuotes(q) { this.quotes = q || {}; if (this.still) this.draw(.37); }
  resize() {
    const r = this.c.getBoundingClientRect(); if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, r.width < 720 ? 1.5 : 2);
    this.w = r.width; this.h = r.height; this.dpr = dpr;
    this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
    this.L = prep(this.pick(r.width, r.height));
    const s = Math.max(r.width / this.L.W, r.height / this.L.H); this.s = s; this.ox = (r.width - this.L.W * s) / 2; this.oy = (r.height - this.L.H * s) / 2;
    this.bake(); this.draw(this.still ? .37 : (performance.now() - this.t0) / 6000);
    this.go();
  }
  // the lines and their glow do not move: draw them once
  bake() {
    const { W, H, R, hole } = this.L, b = this.bg || (this.bg = document.createElement('canvas'));
    b.width = this.c.width; b.height = this.c.height; const g = b.getContext('2d');
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, this.w, this.h);
    g.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
    const warm = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * .62); warm.addColorStop(0, 'rgba(255,107,0,.085)'); warm.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = warm; g.fillRect(-W, -H, W * 3, H * 3);
    g.lineCap = 'round'; g.lineJoin = 'round';
    if ('filter' in g) { g.save(); g.filter = `blur(${Math.max(2, 7 * this.s * this.dpr)}px)`; g.globalAlpha = .17; for (const [d, c, w] of R) if (c === OR) { g.strokeStyle = OR; g.lineWidth = w * 2.6; g.stroke(new Path2D(d)); } g.restore(); }
    const order = R.map((r, i) => i).sort((a, b) => R[a][2] - R[b][2]);
    for (const k of order) { const [d, c, w] = R[k]; g.globalAlpha = w < 6 ? .6 : 1; g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); }
    g.globalAlpha = 1;
    const [hx, hy, rx, ry] = hole; g.save(); g.translate(hx, hy); g.scale(1, ry / rx);
    const dk = g.createRadialGradient(0, 0, 0, 0, 0, rx); dk.addColorStop(0, 'rgba(0,0,0,.72)'); dk.addColorStop(.62, 'rgba(0,0,0,.5)'); dk.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = dk; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
  }
  stopXY(i, t) { const [ri, u] = this.L.STOPS[i]; const q = at(this.L.paths[ri], u); return [q[0], q[1] + Math.sin((t + i * .13) * Math.PI * 2) * 2.2]; }
  move(e) {
    if (!this.L) return; const r = this.c.getBoundingClientRect(); const x = (e.clientX - r.left - this.ox) / this.s, y = (e.clientY - r.top - this.oy) / this.s;
    const t = (performance.now() - this.t0) / 6000; let hit = -1;
    this.L.STOPS.forEach((st, i) => { const [sx, sy] = this.stopXY(i, t); if (Math.hypot(sx - x, sy - y) < st[3] + 10) hit = i; });
    this.hover = hit; this.c.style.cursor = hit >= 0 && this.onStop ? 'pointer' : '';
    if (this.still) this.draw(.37);
  }
  go() { if (this.still || this.raf || !this.vis || document.hidden) return; this.raf = requestAnimationFrame(this.frame); }
  frame(now) {
    this.raf = 0; if (!this.vis || document.hidden) return;
    if (now - this.last > (this.w < 720 ? 1000 / 30 : 1000 / 45)) { this.last = now; this.draw((now - this.t0) / 6000); }
    this.go();
  }
  draw(t) {
    const g = this.g, L = this.L; if (!L || !this.bg) return;
    const TAU = Math.PI * 2, { W, H, R, paths, STOPS, PK, inZone } = L;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bg, 0, 0);
    g.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
    g.fillStyle = '#FFE6C8';
    for (const d of L.DUST) { g.globalAlpha = d.a * (.35 + .65 * (.5 + .5 * Math.sin((t * d.k + d.ph) * TAU))); g.beginPath(); g.arc(d.x, d.y, d.r, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    const glow = glowSprite(), gold = goldSprite();
    for (const [i, s0, laps] of PK) {
      const p = paths[i], fat = R[i][2] > 6, pos = s0 + laps * t, dir = Math.sign(laps), trail = (fat ? 120 : 70) / p.len;
      g.fillStyle = '#FFE3C2';
      for (let j = 12; j >= 1; j--) { const q = at(p, pos - dir * trail * j / 12); g.globalAlpha = .55 * (1 - j / 13); g.beginPath(); g.arc(q[0], q[1], (fat ? 5.4 : 3) * (1 - j / 14), 0, TAU); g.fill(); }
      const q = at(p, pos), gs = fat ? 34 : 22; g.globalAlpha = 1; g.drawImage(fat ? glow : gold, q[0] - gs, q[1] - gs, gs * 2, gs * 2);
      g.fillStyle = '#FFF6EA'; g.beginPath(); g.arc(q[0], q[1], fat ? 6 : 3.4, 0, TAU); g.fill();
    }
    STOPS.forEach(([ri, u, tk, r, ping], n) => {
      const [x, y] = this.stopXY(n, t), [fill, ink] = COIN[tk] || ['#444', '#fff'], hov = n === this.hover, rr = r * (hov ? 1.12 : 1);
      for (const ph of ping ? [0, .5] : [n * .17 % 1]) {
        const k = ((ping ? t * 2 : t) + ph) % 1; g.globalAlpha = (1 - k) * (ping ? .55 : .35); g.strokeStyle = fill; g.lineWidth = ping ? 2.4 : 1.6;
        g.beginPath(); g.arc(x, y, rr + 6 + k * (ping ? 36 : 22), 0, TAU); g.stroke();
      }
      g.globalAlpha = 1; g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, rr + 5, 0, TAU); g.fill();
      g.fillStyle = fill; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
      g.globalAlpha = .12; g.fillStyle = '#fff'; g.beginPath(); g.arc(x - rr * .3, y - rr * .35, rr * .55, 0, TAU); g.fill(); g.globalAlpha = 1;
      const fs = tk.length > 3 ? rr * .5 : rr * .58; g.fillStyle = ink; g.font = `800 ${fs}px Inter, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(tk, x, y + fs * .04);
      const q = this.labels && this.quotes[tk];
      if (q && q.px) {
        const ly = y + rr + 20, f1 = Math.max(11, rr * .42);
        g.font = `600 ${f1}px ZM, ui-monospace, monospace`; const t1 = q.px, t2 = q.ch || '', w1 = g.measureText(t1).width; g.font = `700 ${f1 * .92}px ZM, ui-monospace, monospace`; const w2 = t2 ? g.measureText(t2).width + 8 : 0;
        const bw = w1 + w2 + 16, bh = f1 + 12; g.globalAlpha = hov ? .95 : .78; g.fillStyle = '#000'; g.strokeStyle = hov ? 'rgba(255,107,0,.8)' : 'rgba(255,232,206,.18)'; g.lineWidth = 1;
        g.beginPath(); g.roundRect ? g.roundRect(x - bw / 2, ly - bh / 2, bw, bh, bh / 2) : g.rect(x - bw / 2, ly - bh / 2, bw, bh); g.fill(); g.stroke(); g.globalAlpha = 1;
        g.textAlign = 'left'; g.font = `600 ${f1}px ZM, ui-monospace, monospace`; g.fillStyle = '#F6F1E9'; g.fillText(t1, x - bw / 2 + 8, ly + 1);
        if (t2) { g.font = `700 ${f1 * .92}px ZM, ui-monospace, monospace`; g.fillStyle = q.up ? '#38d39a' : q.up === false ? '#ff5a4c' : '#8d867b'; g.fillText(t2, x - bw / 2 + 8 + w1 + 8, ly + 1); }
        if (hov && this.onStop) { g.textAlign = 'center'; g.font = `600 ${f1 * .9}px Inter, system-ui, sans-serif`; g.fillStyle = '#FF8A2A'; g.fillText(`Trade ${tk} →`, x, ly + bh); }
      }
    });
    for (const e of L.EMBER) {
      const y = ((e.y - e.k * t * H) % H + H) % H, x = e.x + Math.sin((t * e.k + e.sw) * TAU) * 6; if (inZone(x, y, 30)) continue;
      g.globalAlpha = e.a * .4; g.strokeStyle = '#FF8A2A'; g.lineWidth = e.r; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 9); g.stroke();
      g.globalAlpha = e.a; g.fillStyle = '#FFD7A8'; g.beginPath(); g.arc(x, y, e.r, 0, TAU); g.fill();
    }
    g.strokeStyle = '#FFF3E2'; g.lineWidth = 1.4;
    for (const gl of L.GLINT) { const k = Math.max(0, Math.sin((t + gl.ph) * TAU)) ** 8; if (k < .03) continue; const r2 = gl.s * k; g.globalAlpha = k * .9; g.beginPath(); g.moveTo(gl.x - r2, gl.y); g.lineTo(gl.x + r2, gl.y); g.moveTo(gl.x, gl.y - r2); g.lineTo(gl.x, gl.y + r2); g.stroke(); }
    g.globalAlpha = 1;
  }
}
// a still of the map for the share card
export function stillOf(name, w, h, t = .37, dim = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.style.width = w + 'px'; c.style.height = h + 'px';
  const fake = { c, g: c.getContext('2d'), quotes: {}, labels: false, hover: -1, dpr: 1, w, h, L: prep(name) };
  const s = Math.max(w / fake.L.W, h / fake.L.H); Object.assign(fake, { s, ox: (w - fake.L.W * s) / 2, oy: (h - fake.L.H * s) / 2 });
  RouteMap.prototype.bake.call(fake); RouteMap.prototype.draw.call(Object.assign(fake, { stopXY: RouteMap.prototype.stopXY }), t);
  if (dim < 1) { const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 - dim; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
  return c;
}
