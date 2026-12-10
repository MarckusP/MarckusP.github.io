/* Preloader: 0,8 s só com a órbita → enquanto carrega (0–100) a órbita se junta no centro → explode → revela o site. */

export function createPreloader({ root, canvas, numEl, reduced = false }) {
  const ctx = canvas.getContext('2d');
  const mobile = innerWidth < 820;
  const N = mobile ? 1500 : 2600;
  const TILT = 0.28, T_ORBIT = 0.8, T_GATHER = 1.9;     // s: só órbita | tempo mínimo da contagem
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

  const BANDS = [[.86, .9], [.92, .975], [.985, 1.005], [1.025, 1.07], [1.09, 1.1]];
  const th = new Float32Array(N), rr = new Float32Array(N), om = new Float32Array(N), br = new Float32Array(N);
  const px = new Float32Array(N), py = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const b = BANDS[(Math.random() * BANDS.length) | 0];
    th[i] = rnd(0, 6.2832); rr[i] = rnd(b[0], b[1]); om[i] = 0.55 / Math.pow(rr[i], 1.5); br[i] = rnd(.35, 1);
  }

  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, A = 0, B = 0;
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = W / 2; cy = H / 2; A = Math.min(W * 0.42, 460); B = A * 0.3;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  }
  resize(); addEventListener('resize', resize);

  let phase = 'orbit', t = 0, shown = 0, real = 0, tPh = 0, running = false, last = 0, flash = 0;
  let resolveReady; const ready = new Promise(r => { resolveReady = r; });
  let done; const finished = new Promise(r => { done = r; });
  const cT = Math.cos(TILT), sT = Math.sin(TILT);

  function frame(now) {
    if (!running) return;
    const rdt = Math.min(0.25, (now - last) / 1000 || 0.016), dt = Math.min(0.05, rdt); last = now; t += rdt; tPh += rdt;   // tempo real: não trava em máquinas lentas

    if (phase === 'orbit' || phase === 'gather') {
      const tg = clamp((t - T_ORBIT) / T_GATHER);
      const target = Math.min(tg, real);
      shown += (target - shown) * (1 - Math.exp(-rdt * 7));
      if (t > T_ORBIT && phase === 'orbit') { phase = 'gather'; numEl.parentElement.classList.add('show'); }
      if (phase === 'gather' && target >= 1 && shown > 0.994) { shown = 1; phase = 'implode'; tPh = 0; }
    }
    let s = phase === 'orbit' ? 1 : 1 - 0.975 * ease(shown);
    if (phase === 'implode') s = 0.025 * (1 - clamp(tPh / 0.2) * 0.6);
    numEl.textContent = String(Math.round(shown * 100)).padStart(3, '0');

    if (phase === 'implode' && tPh > 0.2) {     // BOOM: cada partícula ganha velocidade radial a partir de onde está
      phase = 'explode'; tPh = 0; flash = 1;
      const k = (W / 1300 + 0.5);
      for (let i = 0; i < N; i++) {
        let dx = px[i] - cx, dy = py[i] - cy; const d = Math.hypot(dx, dy) || 1;
        const a = Math.random() * 6.2832, mix = d < 3 ? 1 : 0.35;
        dx = dx / d * (1 - mix) + Math.cos(a) * mix; dy = dy / d * (1 - mix) + Math.sin(a) * mix;
        const sp = rnd(260, 1500) * k;
        vx[i] = dx * sp; vy[i] = dy * sp * 0.8;
      }
      numEl.parentElement.classList.remove('show');
    }

    // fundo com rastro (mais forte durante a explosão)
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = phase === 'explode' ? 'rgba(0,0,0,.2)' : 'rgba(0,0,0,.34)';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    const fadeIn = clamp(t / 0.35);
    if (phase !== 'explode') {
      const spin = 1 + shown * 3;
      for (let i = 0; i < N; i++) {
        th[i] += om[i] * dt * spin;
        const wob = 1 + Math.sin(th[i] * 7 + t * 3) * 0.045 * shown;
        const r = rr[i] * s * wob;
        const x0 = Math.cos(th[i]) * A * r, y0 = Math.sin(th[i]) * B * r;
        const x = cx + x0 * cT - y0 * sT, y = cy + x0 * sT + y0 * cT;
        px[i] = x; py[i] = y;
        const depth = (Math.sin(th[i]) + 1) / 2;
        const a = (0.22 + 0.78 * depth) * br[i] * fadeIn * (phase === 'implode' ? 1.6 : 1);
        ctx.globalAlpha = Math.min(1, a);
        const sz = 0.9 + depth * 1.2;
        ctx.fillStyle = i % 10 === 0 ? '#C5A059' : '#F2F0EB'; ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      }
    } else {
      const drag = Math.exp(-dt * 2.4);
      for (let i = 0; i < N; i++) {
        vx[i] *= drag; vy[i] *= drag; px[i] += vx[i] * dt; py[i] += vy[i] * dt;
        const sp = Math.hypot(vx[i], vy[i]);
        ctx.globalAlpha = Math.min(1, (0.25 + sp / 500) * Math.max(0, 1 - tPh / 1.6));
        const sz = 1 + Math.min(1.8, sp / 400);
        ctx.fillStyle = i % 10 === 0 ? '#C5A059' : '#F2F0EB'; ctx.fillRect(px[i] - sz / 2, py[i] - sz / 2, sz, sz);
      }
      // clarão central
      if (flash > 0.01) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * (0.1 + (1 - flash) * 0.4));
        g.addColorStop(0, `rgba(197,160,89,${flash * 0.5})`); g.addColorStop(1, 'rgba(197,160,89,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        flash *= Math.exp(-dt * 5.5);
      }
      if (tPh > 0.38 && resolveReady) { resolveReady(); resolveReady = null; root.classList.add('is-leaving'); }
      if (tPh > 1.5) { running = false; root.remove(); removeEventListener('resize', resize); done(); return; }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  return {
    ready, finished,
    setReal(v) { real = Math.max(real, clamp(v)); },
    start() {
      if (reduced) { root.remove(); resolveReady(); resolveReady = null; done(); return; }
      running = true; last = performance.now(); requestAnimationFrame(frame);
    }
  };
}
