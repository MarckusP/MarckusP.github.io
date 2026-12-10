/* Motor de partículas 2D (mola + explosão + ponteiro).
   Usado pelo texto "DEV" e pelas miniaturas dos projetos. Um único loop para todos. */

const ptr = { x: -9999, y: -9999, on: false };
addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = e.pointerType !== 'touch' || e.buttons > 0; }, { passive: true });
document.addEventListener('pointerleave', () => { ptr.on = false; });

const sims = new Set();
let last = 0, raf = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  let any = false;
  for (const s of sims) if (s.active) { s.step(dt); any = true; }
  raf = any ? requestAnimationFrame(loop) : 0;
}
export function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }

const rnd = (a, b) => a + Math.random() * (b - a);

export class Particles2D {
  constructor(canvas, { n = 1200, size = 1.6, rgb = '242,240,235', accent = '197,160,89', goldShare = 0.1, pointer = true, radius = 70 } = {}) {
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.n = n; this.size = size; this.rgb = rgb; this.pointer = pointer; this.radius = radius;
    this.x = new Float32Array(n); this.y = new Float32Array(n);
    this.vx = new Float32Array(n); this.vy = new Float32Array(n);
    this.tx = new Float32Array(n); this.ty = new Float32Array(n);
    this.k = new Float32Array(n); this.ph = new Float32Array(n); this.sz = new Float32Array(n);
    this.perm = new Uint32Array(n); this.gold = new Uint8Array(n); this.accent = accent;
    for (let i = 0; i < n; i++) { this.k[i] = rnd(9, 24); this.ph[i] = rnd(0, 6.283); this.sz[i] = size * rnd(0.7, 1.45); this.perm[i] = i; this.gold[i] = Math.random() < goldShare ? 1 : 0; }
    for (let i = n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [this.perm[i], this.perm[j]] = [this.perm[j], this.perm[i]]; }
    this.hold = 0; this.morphT = 0; this.morphDur = 1; this.time = 0; this.active = false; this.w = 0; this.h = 0; this.onTick = null;
    sims.add(this);
  }
  resize() {
    const r = this.c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = r.width; this.h = r.height;
    this.c.width = Math.max(1, Math.round(r.width * dpr)); this.c.height = Math.max(1, Math.round(r.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  start() { this.active = true; wake(); }
  stop() { this.active = false; }
  /** pts = [x0,y0,x1,y1,...] em px CSS; cada partícula recebe um alvo (embaralhado) */
  setTargets(pts) {
    const m = pts.length / 2, n = this.n; if (!m) return;
    for (let i = 0; i < n; i++) {
      const j = Math.min(m - 1, Math.floor(this.perm[i] / n * m));
      const jit = m < n ? 0.9 : 0;
      this.tx[i] = pts[j * 2] + (Math.random() - 0.5) * jit;
      this.ty[i] = pts[j * 2 + 1] + (Math.random() - 0.5) * jit;
    }
  }
  /** espalha as partículas por uma área (estado inicial antes de se montar) */
  scatter(spread = 1.4) {
    const cx = this.w / 2, cy = this.h / 2;
    for (let i = 0; i < this.n; i++) {
      const a = rnd(0, 6.283), d = Math.sqrt(Math.random()) * Math.max(this.w, this.h) * spread;
      this.x[i] = cx + Math.cos(a) * d; this.y[i] = cy + Math.sin(a) * d * 0.7;
      this.vx[i] = this.vy[i] = 0;
    }
  }
  /** desmonta: impulso radial + redemoinho; as molas ficam fracas por um instante */
  explode(power = 1, dur = 0.55) {
    const cx = this.w / 2, cy = this.h / 2;
    for (let i = 0; i < this.n; i++) {
      let dx = this.x[i] - cx, dy = this.y[i] - cy; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const sp = rnd(90, 420) * power;
      this.vx[i] += dx * sp - dy * sp * 0.45 + rnd(-60, 60);
      this.vy[i] += dy * sp + dx * sp * 0.45 + rnd(-60, 60);
    }
    this.hold = dur;
  }
  /** mistura: as partículas se rearranjam nos novos alvos em espiral suave, sem sair da área do canvas */
  morph(dur = 1.1) { this.morphDur = dur; this.morphT = dur; }
  step(dt) {
    this.time += dt; this.hold -= dt;
    const mt = this.morphT > 0 ? (this.morphT -= dt, 1 - Math.max(0, this.morphT) / this.morphDur) : -1;   // 0→1 durante a mistura
    const swirl = mt >= 0 ? Math.sin(Math.PI * mt) : 0, W = this.w, Hh = this.h;
    const weak = this.hold > 0, n = this.n, t = this.time;
    let px = 0, py = 0, usePtr = false;
    if (this.pointer && ptr.on) {
      const r = this.c.getBoundingClientRect(); px = ptr.x - r.left; py = ptr.y - r.top;
      usePtr = px > -this.radius && py > -this.radius && px < r.width + this.radius && py < r.height + this.radius;
    }
    const R = this.radius, R2 = R * R;
    for (let i = 0; i < n; i++) {
      const kk = weak ? 0.4 : this.k[i] * (mt >= 0 ? 0.28 + 0.72 * mt : 1), damp = weak ? 1.3 : 2 * Math.sqrt(kk) * (mt >= 0 ? 1.05 : 0.82);
      const tx = this.tx[i] + Math.sin(t * 1.7 + this.ph[i]) * 0.55, ty = this.ty[i] + Math.cos(t * 1.4 + this.ph[i]) * 0.55;
      const ddx = tx - this.x[i], ddy = ty - this.y[i];
      let ax = ddx * kk - this.vx[i] * damp, ay = ddy * kk - this.vy[i] * damp;
      if (swirl > 0) { ax += -ddy * kk * 1.15 * swirl; ay += ddx * kk * 1.15 * swirl; }   // curva: as partículas se misturam em vez de ir em linha reta
      if (usePtr) {
        const dx = this.x[i] - px, dy = this.y[i] - py, d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 1) { const d = Math.sqrt(d2), f = 1 - d / R; ax += (dx / d) * f * f * 1500 - (dy / d) * f * 380; ay += (dy / d) * f * f * 1500 + (dx / d) * f * 380; }
      }
      this.vx[i] += ax * dt; this.vy[i] += ay * dt;
      this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt;
      if (mt >= 0) {                                    // mantém tudo dentro do quadro
        if (this.x[i] < 2) { this.x[i] = 2; this.vx[i] = Math.abs(this.vx[i]) * 0.4; } else if (this.x[i] > W - 2) { this.x[i] = W - 2; this.vx[i] = -Math.abs(this.vx[i]) * 0.4; }
        if (this.y[i] < 2) { this.y[i] = 2; this.vy[i] = Math.abs(this.vy[i]) * 0.4; } else if (this.y[i] > Hh - 2) { this.y[i] = Hh - 2; this.vy[i] = -Math.abs(this.vy[i]) * 0.4; }
      }
    }
    if (this.onTick) this.onTick(dt);
    this.draw();
  }
  draw() {
    const ctx = this.ctx, n = this.n, gold = this.gold;
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.globalCompositeOperation = 'lighter';
    for (let pass = 0; pass < 2; pass++) {              // 0 = branco gelo · 1 = dourado champagne (~10% das partículas)
      const rgb = pass ? this.accent : this.rgb;
      ctx.fillStyle = `rgba(${rgb},.78)`;
      for (let i = 0; i < n; i++) { if (gold[i] !== pass) continue; const s = this.sz[i]; ctx.fillRect(this.x[i] - s / 2, this.y[i] - s / 2, s, s); }
      ctx.fillStyle = `rgba(${rgb},.9)`;
      for (let i = 0; i < n; i++) {
        if (gold[i] !== pass) continue;
        const v2 = this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i];
        if (v2 > 9000) { const s = this.sz[i] * 1.5; ctx.fillRect(this.x[i] - s / 2, this.y[i] - s / 2, s, s); }
      }
    }
  }
}
