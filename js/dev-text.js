/* "DEV" em partículas: a cada ciclo o texto se desmonta e se remonta em outra fonte. */
import { Particles2D } from './particles2d.js';

export const DEV_FONTS = [
  { family: 'Orbitron', weight: 800 },
  { family: 'Bebas Neue', weight: 400 },
  { family: 'Playfair Display', weight: 900 },
  { family: 'Press Start 2P', weight: 400 },
  { family: 'Syne', weight: 800 },
  { family: 'Rubik Mono One', weight: 400 },
  { family: 'JetBrains Mono', weight: 800 },
  { family: 'Space Grotesk', weight: 700 }
];

export async function loadDevFonts() {
  const t = new Promise(r => setTimeout(r, 3500));   // não trava o carregamento se estiver offline
  const loads = DEV_FONTS.map(f => document.fonts.load(`${f.weight} 100px "${f.family}"`, '.DEV').catch(() => {}));
  await Promise.race([Promise.all(loads), t]);
}

export function createDevText(canvas, { text = '.DEV', hold = 3.6, reduced = false } = {}) {
  const sim = new Particles2D(canvas, { n: window.innerWidth < 820 ? 1100 : 1700, size: 1.7, radius: 80 });
  let idx = 0, timer = 0;

  function sample(f) {
    const w = Math.max(40, Math.round(sim.w)), h = Math.max(20, Math.round(sim.h));
    const oc = document.createElement('canvas'); oc.width = w; oc.height = h;
    const c = oc.getContext('2d', { willReadFrequently: true });
    c.font = `${f.weight} 100px "${f.family}", system-ui, sans-serif`;
    let m = c.measureText(text);
    const tw = (m.actualBoundingBoxLeft || 0) + (m.actualBoundingBoxRight || m.width), th = (m.actualBoundingBoxAscent || 70) + (m.actualBoundingBoxDescent || 0);
    const size = Math.min(w * 0.94 / tw, h * 0.84 / th) * 100;
    c.font = `${f.weight} ${size}px "${f.family}", system-ui, sans-serif`;
    m = c.measureText(text);
    const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent, left = m.actualBoundingBoxLeft || 0, right = m.actualBoundingBoxRight || m.width;
    c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
    c.fillText(text, (w - (left + right)) / 2 + left, h / 2 + (asc - desc) / 2);
    const d = c.getImageData(0, 0, w, h).data;
    let count = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 128) count++;
    const step = Math.max(1, Math.floor(Math.sqrt(count / sim.n)));
    const pts = [];
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (d[(y * w + x) * 4 + 3] > 128) pts.push(x + step / 2, y + step / 2);
    return new Float32Array(pts);
  }
  function apply(scatterFirst) {
    const f = DEV_FONTS[idx];
    sim.resize();
    sim.setTargets(sample(f));
    if (scatterFirst) sim.scatter(1.1);
  }
  sim.onTick = dt => {
    if (reduced) return;
    timer += dt;
    if (timer > hold) { idx = (idx + 1) % DEV_FONTS.length; apply(false); sim.morph(1.2); timer = 0; }   // mistura direto para a próxima fonte
  };
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => apply(false), 160); });

  return {
    prepare() { apply(true); },              // posiciona as partículas espalhadas (antes do reveal)
    start() { sim.start(); },
    sim
  };
}
