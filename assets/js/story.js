// The break: a pinned scroll scene. A packet leaves your public wallet, goes dark inside the shielded pool,
// and a solver pays a fresh account from its own funds. Scroll drives the story; time drives the motion.
const OR = '#FF6B00', GD = '#F4B728', INK = '#F6F1E9', DIM = '#8d867b';
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const seg = (p, a, b) => ease((p - a) / (b - a));
export function initStory() {
  const sec = document.getElementById('story'), cv = document.getElementById('storyCv'); if (!sec || !cv) return;
  const g = cv.getContext('2d'), steps = [...sec.querySelectorAll('.sx')], bar = document.getElementById('storyBar');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1, p = 0, vis = false, raf = 0, t0 = performance.now(), cur = -1;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const SW = Array.from({ length: 140 }, () => ({ r: .25 + rnd() * .75, a: rnd() * 6.283, s: (.25 + rnd()) * (rnd() < .5 ? 1 : -1), z: rnd() }));
  const PEERS = Array.from({ length: 9 }, (_, i) => ({ a: -1.9 + i * .475 + rnd() * .18, d: .55 + rnd() * .5 }));
  const resize = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); draw(); };
  const progress = () => { const r = sec.getBoundingClientRect(), span = r.height - innerHeight; p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0; };
  function node(x, y, r, col, label, sub, alpha = 1, fill = '#000') {
    g.globalAlpha = alpha; g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    g.lineWidth = Math.max(2.5, r * .12); g.strokeStyle = col; g.stroke();
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'top'; g.font = `700 ${Math.max(11, r * .32)}px ZM, ui-monospace, monospace`;
    g.fillText(label, x, y + r + 14); if (sub) { g.fillStyle = DIM; g.font = `500 ${Math.max(10.5, r * .27)}px ZM, ui-monospace, monospace`; g.fillText(sub, x, y + r + 14 + Math.max(15, r * .42)); }
    g.globalAlpha = 1;
  }
  function line(x1, y1, x2, y2, k, col, w, alpha = 1, dash = null) {
    if (k <= 0) return; g.globalAlpha = alpha; g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; if (dash) g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  function packet(x, y, col, r) { const gr = g.createRadialGradient(x, y, 0, x, y, r * 4); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 4, 0, 6.283); g.fill(); g.fillStyle = '#FFF6EA'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
  function draw() {
    if (!W) return; const t = (performance.now() - t0) / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const tall = W < 720 && H > W * 1.1, narrow = W < 720, m = Math.min(W, H);
    let A, P, F, S, R, PR;
    if (tall) { R = W * .072; PR = W * .19; A = [W * .5, H * .17]; P = [W * .5, H * .385]; F = [W * .5, H * .62]; S = [W * .85, H * .53]; }
    else { R = m * .062; PR = m * .15; const cy = H * .41; A = [W * .17, cy]; P = [W * .5, cy]; F = [W * .83, cy]; S = [W * .67, cy - m * .22]; }
    const toward = (a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [[a[0] + dx / L * ra, a[1] + dy / L * ra], [b[0] - dx / L * rb, b[1] - dy / L * rb]]; };
    const lerp = (u, v, k) => [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k];
    const ln = (u, v, k, col, w, al, dash) => line(u[0], u[1], v[0], v[1], k, col, w, al, dash);
    const [a1, p1] = toward(A, P, R, PR), [s1, f1] = toward(S, F, R * .72, R), away = Math.atan2(A[1] - P[1], A[0] - P[0]);
    // 1 · the public web around your wallet
    const pub = 1 - seg(p, .3, .5) * .75;
    for (const q of PEERS) { const pr = R * (tall ? 2.4 : 3.2) * q.d, x = A[0] + Math.cos(away + q.a) * pr, y = A[1] + Math.sin(away + q.a) * pr; line(A[0], A[1], x, y, 1, '#5b554d', 1.2, .7 * pub); g.globalAlpha = .9 * pub; g.fillStyle = '#2a2622'; g.beginPath(); g.arc(x, y, R * .22, 0, 6.283); g.fill(); g.globalAlpha = 1; }
    // the pool: a gold ring with notes swirling inside
    const into = seg(p, .05, .34), dark = seg(p, .34, .56);
    for (const s of SW) { const a = s.a + t * s.s * .6, rr = PR * s.r; g.globalAlpha = .25 + s.z * .55; g.fillStyle = s.z > .7 ? GD : '#FFE6C8'; g.beginPath(); g.arc(P[0] + Math.cos(a) * rr, P[1] + Math.sin(a) * rr * .92, 1 + s.z * 1.6, 0, 6.283); g.fill(); }
    g.globalAlpha = 1; g.lineWidth = 3; g.strokeStyle = GD; g.beginPath(); g.arc(P[0], P[1], PR, 0, 6.283); g.stroke();
    g.globalAlpha = .35 + .2 * Math.sin(t * 2); g.lineWidth = 1.5; g.beginPath(); g.arc(P[0], P[1], PR + 10 + 6 * Math.sin(t * 1.3), 0, 6.283); g.stroke(); g.globalAlpha = 1;
    const lx = tall ? P[0] : P[0], ly = P[1] + PR + 16;
    g.fillStyle = GD; g.textAlign = 'center'; g.textBaseline = 'top'; g.font = `700 ${Math.max(11, R * .32)}px ZM, ui-monospace, monospace`; g.fillText('ZCASH SHIELDED POOL', lx, ly);
    g.fillStyle = DIM; g.font = `500 ${Math.max(10.5, R * .27)}px ZM, ui-monospace, monospace`; g.fillText('sender · receiver · amount encrypted', lx, ly + Math.max(15, R * .42));
    // your wallet to the pool: a public line that goes dark once it enters
    ln(a1, p1, into, OR, 4, 1 - dark * .85);
    if (into > 0 && into < 1) { const q = lerp(a1, p1, into); packet(q[0], q[1], 'rgba(255,107,0,.8)', 5); }
    if (dark > 0 && dark < 1) { g.globalAlpha = 1 - dark; packet(P[0] + Math.cos(t * 3) * PR * .4 * (1 - dark), P[1] + Math.sin(t * 3) * PR * .3, 'rgba(244,183,40,.8)', 4); g.globalAlpha = 1; }
    node(A[0], A[1], R, OR, 'YOUR WALLET', 'public, linked', 1);
    // the solver appears and pays the fresh account from its own funds
    const sol = seg(p, .56, .66), pay = seg(p, .64, .88), fresh = seg(p, .7, .9);
    if (sol > 0) {
      node(S[0], S[1], R * .72, '#cdc6ba', 'SOLVER', 'its own funds', sol);
      ln(s1, f1, pay, GD, 3.5, sol);
      if (pay > 0 && pay < 1) { const q = lerp(s1, f1, pay); packet(q[0], q[1], 'rgba(244,183,40,.85)', 5); }
    }
    node(F[0], F[1], R, fresh > .5 ? GD : '#3a352f', 'FRESH ACCOUNT', fresh > .5 ? 'no history' : 'not funded yet', .45 + .55 * fresh, fresh > .5 ? '#1b1400' : '#000');
    if (fresh > .5) { g.globalAlpha = (fresh - .5) * 2 * (.5 + .5 * Math.sin(t * 2.4)); g.strokeStyle = GD; g.lineWidth = 2; g.beginPath(); g.arc(F[0], F[1], R + 10 + 8 * ((t * .8) % 1), 0, 6.283); g.stroke(); g.globalAlpha = 1; }
    // and the link that is not there
    const none = seg(p, .86, .97);
    if (none > 0) {
      let u, v, c; if (tall) { const x = W * .11; u = [x, A[1]]; v = [x, F[1]]; } else { const y = A[1] + m * .27; u = [A[0], y]; v = [F[0], y]; }
      c = lerp(u, v, .5); ln(u, v, none, 'rgba(255,90,76,.75)', 2, 1, [6, 8]);
      g.globalAlpha = none; g.fillStyle = '#000'; g.beginPath(); g.arc(c[0], c[1], 15, 0, 6.283); g.fill(); g.strokeStyle = '#ff5a4c'; g.lineWidth = 2.5; g.stroke();
      g.beginPath(); g.moveTo(c[0] - 6, c[1] - 6); g.lineTo(c[0] + 6, c[1] + 6); g.moveTo(c[0] + 6, c[1] - 6); g.lineTo(c[0] - 6, c[1] + 6); g.stroke();
      g.fillStyle = '#ff8a7f'; g.font = `600 ${narrow ? 11 : 12}px ZM, ui-monospace, monospace`; g.textAlign = 'center'; g.textBaseline = 'top';
      if (tall) { g.save(); g.translate(c[0] - 24, c[1]); g.rotate(-Math.PI / 2); g.textBaseline = 'middle'; g.fillText('NO LINK ON ANY CHAIN', 0, 0); g.restore(); } else g.fillText('NO LINK ON ANY CHAIN', c[0], c[1] + 22);
      g.globalAlpha = 1;
    }
    const k = p < .36 ? 0 : p < .66 ? 1 : 2;
    if (k !== cur) { cur = k; steps.forEach((s, i) => s.classList.toggle('on', i === k)); }
    if (bar) bar.style.width = (p * 100).toFixed(1) + '%';
  }
  let last = 0;
  const loop = now => { raf = 0; if (!vis || document.hidden) return; if (!now || now - last > 24) { last = now || 0; draw(); } if (!still) raf = requestAnimationFrame(loop); };
  const go = () => { if (!raf && vis && !document.hidden) raf = requestAnimationFrame(loop); };
  new ResizeObserver(resize).observe(cv);
  new IntersectionObserver(es => { vis = es.some(e => e.isIntersecting); progress(); go(); }).observe(sec);
  addEventListener('scroll', () => { progress(); if (still) draw(); else go(); }, { passive: true });
  document.addEventListener('visibilitychange', go);
  progress(); resize();
}
