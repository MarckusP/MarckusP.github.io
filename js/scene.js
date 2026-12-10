/* Cena 3D do site:
   • logo M em partículas + órbita + ponte de partículas (hero) — se desmonta ao rolar a página;
   • campo de partículas que explode e se remonta em uma forma diferente a cada seção. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export async function createScene({ canvas, mobile: mobile0 = false, reduced = false }) {
  let mobile = mobile0;
  const D = mobile ? 0.6 : 1;                                // densidade (menos partículas no celular)

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.setClearColor(0x000000, 1);
  renderer.setSize(innerWidth, innerHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0.4, 13);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), mobile ? 0.9 : 1.1, 0.6, 0.05);
  composer.addPass(bloom);

  /* ================= LOGO ================= */
  const M_FULL = [[-2.2,-1.8],[-2.2,2.0],[0,0.3],[2.2,2.0],[2.2,-1.8],[1.45,-1.8],[1.45,0.52],[0,-0.6],[-1.45,0.52],[-1.45,-1.8]];
  const M_CORE = [[-1.0,-0.077],[0,-0.85],[1.0,-0.077],[1.0,-0.727],[0,-1.5],[-1.0,-0.727]];
  const DEPTH = 0.75, CORE_Z = 0;

  function inPoly(x, y, P) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xi, yi] = P[i], [xj, yj] = P[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  const pos = [], bright = [], sizes = [];
  const push = (x, y, z, b, s) => { pos.push(x, y, z); bright.push(b); sizes.push(s); };

  function faces(P, zc, count) {
    for (let n = 0; n < count;) {
      const x = rnd(-2.3, 2.2), y = rnd(-2.0, 2.1);
      if (!inPoly(x, y, P)) continue;
      const z = zc + (Math.random() < 0.6 ? DEPTH / 2 : -DEPTH / 2);
      push(x, y, z + gauss() * 0.006, rnd(0.25, 0.65), rnd(0.9, 1.6)); n++;
    }
  }
  function strip(path, count, edgeBoost, zc = 0) {
    const segs = []; let L = 0;
    for (let i = 0; i < path.length; i++) {
      const a = path[i], b = path[(i + 1) % path.length];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push([a, b, l]); L += l;
    }
    for (const [a, b, l] of segs) {
      const k = Math.round(count * l / L);
      for (let i = 0; i < k; i++) {
        const t = Math.random(), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        push(x, y, zc + rnd(-DEPTH / 2, DEPTH / 2), rnd(0.2, 0.55), rnd(0.9, 1.5));
        const zE = zc + (Math.random() < 0.5 ? DEPTH / 2 : -DEPTH / 2);
        push(x + gauss() * 0.003, y + gauss() * 0.003, zE, edgeBoost * rnd(0.8, 1.2), rnd(1.3, 2.2));
      }
      for (let i = 0; i < 30 * D; i++) push(a[0], a[1], zc + rnd(-DEPTH / 2, DEPTH / 2), edgeBoost, 1.6);
    }
  }
  faces(M_FULL, 0, 11000 * D);
  strip(M_FULL, 5000 * D, 1.5, 0);
  faces(M_CORE, CORE_Z, 4000 * D);
  strip(M_CORE, 2500 * D, 1.4, CORE_Z);

  { // simetria: só a metade esquerda é gerada e espelhada
    const n = pos.length / 3, P = [], B = [], S = [];
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (x > 0) continue;
      P.push(x, y, z); B.push(bright[i]); S.push(sizes[i]);
      if (x < 0) { P.push(-x, y, z); B.push(bright[i]); S.push(sizes[i]); }
    }
    pos.length = bright.length = sizes.length = 0;
    for (const v of P) pos.push(v);
    for (let i = 0; i < B.length; i++) { bright.push(B[i]); sizes.push(S[i]); }
  }
  const logoCount = pos.length / 3;

  const ORBIT = { a: 4.9, b: 1.55, tilt: 0.28 };
  function orbitPoint(t, out = new THREE.Vector3(), r = 1) {
    const x = Math.cos(t) * ORBIT.a * r, y = Math.sin(t) * ORBIT.b * r;
    const c = Math.cos(ORBIT.tilt), s = Math.sin(ORBIT.tilt);
    return out.set(x * c - y * s, x * s + y * c + 0.15, Math.sin(t) * 1.8 * r);
  }
  const BANDS = [[0.86, 0.9, 0.5], [0.92, 0.975, 1.0], [0.985, 1.005, 1.6], [1.025, 1.07, 0.7], [1.09, 1.1, 0.4]];
  const RING = Math.round(9000 * D);
  const ringT = new Float32Array(RING), ringR = new Float32Array(RING), ringDy = new Float32Array(RING), ringSpd = new Float32Array(RING);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < RING; i++) {
    ringT[i] = Math.random() * Math.PI * 2;
    const [r0, r1, b] = BANDS[(Math.random() * BANDS.length) | 0];
    ringR[i] = rnd(r0, r1); ringDy[i] = gauss() * 0.006; ringSpd[i] = 0.09 / Math.pow(ringR[i], 1.5);
    orbitPoint(ringT[i], tmp, ringR[i]);
    push(tmp.x, tmp.y, tmp.z, b * rnd(0.7, 1.3), rnd(1.0, 1.8));
  }
  const DUST = Math.round(1200 * D);
  for (let i = 0; i < DUST; i++) push(rnd(-12, 12), rnd(-7, 7), rnd(-8, 3), rnd(0.05, 0.3), rnd(0.5, 1.6));

  // ponte: sai do topo da perna direita → órbita → base da perna esquerda
  const PORT_OUT = [1.825, 2.0], PORT_IN = [-1.825, -1.8];
  function nearestOrbitT(x, y) {
    let best = 0, bd = 1e9;
    for (let i = 0; i < 1440; i++) { const t = i / 1440 * Math.PI * 2; orbitPoint(t, tmp); const d = Math.hypot(tmp.x - x, tmp.y - y); if (d < bd) { bd = d; best = t; } }
    return best;
  }
  const T_OUT = nearestOrbitT(PORT_OUT[0] + 1.9, PORT_OUT[1] - 0.3), T_IN = nearestOrbitT(PORT_IN[0] - 1.9, PORT_IN[1] + 0.1);
  const RIDE_SPEED = 0.45;
  const TRAV = Math.round(1400 * D);
  const travStart = logoCount + RING + DUST;
  const trav = [];
  function spawnTraveler(i, now, first) {
    const tOut = T_OUT + gauss() * 0.3, tIn = T_IN + gauss() * 0.3, r = Math.random();
    const laps = r < 0.65 ? 0 : r < 0.88 ? 1 : 2;
    let arc = tIn - tOut; while (arc <= 0.3) arc += Math.PI * 2; arc += laps * Math.PI * 2;
    const ride = arc / (RIDE_SPEED * rnd(0.75, 1.25)), b1 = rnd(1.8, 3.6), b2 = rnd(1.8, 3.6), dur = b1 + ride + b2;
    trav[i] = {
      tOut, arc, ride, b1, b2, dur, rad: rnd(0.95, 1.06), t0: first ? now - Math.random() * dur : now,
      s: [rnd(1.45, 2.2), rnd(1.2, 2.0), rnd(-DEPTH / 2, DEPTH / 2)], e: [rnd(-2.2, -1.45), rnd(-1.8, -1.0), rnd(-DEPTH / 2, DEPTH / 2)],
      c1: [gauss() * 0.45, rnd(0.2, 1.0), gauss() * 0.35], c2: [gauss() * 0.45, -rnd(0.1, 0.6), gauss() * 0.35],
      w: [gauss() * 0.03, gauss() * 0.03, gauss() * 0.03]
    };
  }
  for (let i = 0; i < TRAV; i++) { spawnTraveler(i, 0, true); push(0, 0, 0, rnd(1.0, 1.6), rnd(1.1, 1.7)); }

  const total = pos.length / 3;
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array(pos), 3); posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('aBright', new THREE.BufferAttribute(new Float32Array(bright), 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(sizes), 1));
  const seeds = new Float32Array(total); for (let i = 0; i < total; i++) seeds[i] = Math.random() * 100;
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const alphaAttr = new THREE.BufferAttribute(new Float32Array(total).fill(1), 1); alphaAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aAlpha', alphaAttr);

  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uIntro: { value: 0 }, uFade: { value: 0 },
      uTrail: { value: Array.from({ length: 48 }, () => new THREE.Vector4(9, 9, 0, 0)) },
      uTanHalf: { value: Math.tan(THREE.MathUtils.degToRad(20)) }, uAspect: { value: innerWidth / innerHeight }
    },
    vertexShader: `
      attribute float aBright, aSize, aSeed, aAlpha;
      uniform float uTime, uPR, uIntro, uFade, uTanHalf, uAspect;
      uniform vec4 uTrail[48];
      varying float vB, vG;
      void main(){
        vec3 p = position;
        p += 0.012 * vec3(sin(uTime*1.3+aSeed), cos(uTime*1.1+aSeed*1.7), sin(uTime*.9+aSeed*2.3));
        vec3 scatter = vec3(sin(aSeed*12.9), cos(aSeed*78.2), sin(aSeed*37.7)) * 9.0;
        p = mix(scatter, p, smoothstep(0.0,1.0,clamp(uIntro*1.4 - fract(aSeed)*0.4,0.0,1.0)));
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        vec2 k = vec2(uAspect, 1.0) * uTanHalf * -mv.z;
        float R = 0.02 * -mv.z;
        vec2 drag = vec2(0.0); float hit = 0.0;
        for (int i = 0; i < 48; i++) {
          vec4 t = uTrail[i];
          float w = smoothstep(R, 0.0, length(mv.xy - t.xy * k));
          drag += t.zw * k * w; hit += w * length(t.zw);
        }
        float dl = length(drag);
        drag *= min(1.0, R * 1.2 / max(dl, 1e-4));
        mv.xy += drag * 0.8;
        float f = clamp(hit * 8.0, 0.0, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.65 + 0.35*sin(uTime*2.5 + aSeed*6.0);
        vB = aBright * tw * aAlpha * (1.0 + f * 0.5) * uFade;
        vG = step(0.9, fract(aSeed * 7.31));
        gl_PointSize = aSize * uPR * (12.0 / -mv.z) * (0.8 + 0.4*tw);
      }`,
    fragmentShader: `
      varying float vB, vG;
      void main(){
        vec2 c = gl_PointCoord - .5; float d = length(c);
        float a = smoothstep(.5, 0., d); a *= a;
        gl_FragColor = vec4(mix(vec3(.949,.941,.922), vec3(.773,.627,.349), vG) * vB, a * vB);
      }`
  });
  const logo = new THREE.Group();
  const points = new THREE.Points(geo, mat); points.frustumCulled = false;
  logo.add(points);
  logo.rotation.set(0.08, 0, 0);
  scene.add(logo);

  /* ================= CAMPO QUE SE REMONTA POR SEÇÃO ================= */
  const FN = Math.round((mobile ? 4200 : 8000));
  const FORMS = {
    hero() { const a = new Float32Array(FN * 3); for (let i = 0; i < FN; i++) { a[i*3] = gauss() * 5.4; a[i*3+1] = gauss() * 2.9; a[i*3+2] = gauss() * 2.6 - 1.5; } return a; },
    sobre() { // dupla hélice (DNA do código)
      const a = new Float32Array(FN * 3);
      for (let i = 0; i < FN; i++) {
        const strand = i % 5, t = rnd(-1, 1), ang = t * 5.2 + (strand === 1 ? Math.PI : 0), r = 1.9;
        let x, y = t * 5.4, z;
        if (strand < 2) { x = Math.cos(ang) * r + gauss() * 0.05; z = Math.sin(ang) * r + gauss() * 0.05; }
        else { const s = rnd(-1, 1), a0 = t * 5.2; x = Math.cos(a0) * r * s; z = Math.sin(a0) * r * s; y += gauss() * 0.02; }
        a[i*3] = x; a[i*3+1] = y; a[i*3+2] = z;
      }
      return a;
    },
    tecnologias() { // reticulado 3D (a "matriz" da stack)
      const n = Math.ceil(Math.cbrt(FN)), sp = 0.7, a = new Float32Array(FN * 3);
      for (let i = 0; i < FN; i++) {
        const ix = i % n, iy = Math.floor(i / n) % n, iz = Math.floor(i / (n * n));
        a[i*3] = (ix - (n - 1) / 2) * sp; a[i*3+1] = (iy - (n - 1) / 2) * sp * 0.8; a[i*3+2] = (iz - (n - 1) / 2) * sp - 1;
      }
      return a;
    },
    projetos() { // lençol de onda (galeria)
      const n = Math.ceil(Math.sqrt(FN)), a = new Float32Array(FN * 3);
      for (let i = 0; i < FN; i++) {
        const ix = i % n, iz = Math.floor(i / n), x = (ix / n - 0.5) * 18, z = (iz / n - 0.5) * 10;
        a[i*3] = x; a[i*3+1] = Math.sin(x * 0.55) * Math.cos(z * 0.8) * 1.1 - 1.2; a[i*3+2] = z - 1;
      }
      return a;
    },
    processo() { // nó toroidal: ciclo contínuo (descobrir → entregar → evoluir)
      const a = new Float32Array(FN * 3);
      for (let i = 0; i < FN; i++) {
        const t = rnd(0, Math.PI * 2), r = Math.cos(3 * t) + 2.2;
        a[i*3] = r * Math.cos(2 * t) * 1.5 + gauss() * 0.1; a[i*3+1] = r * Math.sin(2 * t) * 1.5 + gauss() * 0.1; a[i*3+2] = -Math.sin(3 * t) * 1.6 + gauss() * 0.1;
      }
      return a;
    },
    contato() { // planeta + anel: o "M" fecha o ciclo
      const a = new Float32Array(FN * 3), nS = Math.floor(FN * 0.72);
      for (let i = 0; i < FN; i++) {
        if (i < nS) { const y = 1 - (i / (nS - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963; const R = 3.0 + gauss() * 0.03; a[i*3] = Math.cos(th) * r * R; a[i*3+1] = y * R; a[i*3+2] = Math.sin(th) * r * R; }
        else { const t = rnd(0, Math.PI * 2), rr = 1 + rnd(-0.05, 0.08), x0 = Math.cos(t) * 5.6 * rr, y0 = Math.sin(t) * 1.5 * rr, c = Math.cos(0.28), s = Math.sin(0.28); a[i*3] = x0 * c - y0 * s; a[i*3+1] = x0 * s + y0 * c; a[i*3+2] = Math.sin(t) * 1.8 + gauss() * 0.04; }
      }
      return a;
    }
  };
  const cache = {};
  const getForm = name => cache[name] || (cache[name] = (FORMS[name] || FORMS.hero)());

  const fromAttr = new THREE.BufferAttribute(new Float32Array(getForm('hero')), 3); fromAttr.setUsage(THREE.DynamicDrawUsage);
  const toAttr = new THREE.BufferAttribute(new Float32Array(getForm('hero')), 3); toAttr.setUsage(THREE.DynamicDrawUsage);
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', fromAttr); fgeo.setAttribute('aTo', toAttr);
  const fseeds = new Float32Array(FN); for (let i = 0; i < FN; i++) fseeds[i] = Math.random() * 100;
  fgeo.setAttribute('aSeed', new THREE.BufferAttribute(fseeds, 1));
  const fmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uMix: { value: 1 }, uPR: { value: renderer.getPixelRatio() }, uAlpha: { value: 0 } },
    vertexShader: `
      attribute vec3 aTo; attribute float aSeed;
      uniform float uTime, uMix, uPR, uAlpha;
      varying float vA, vG;
      void main(){
        float e = uMix*uMix*(3.0-2.0*uMix);
        vec3 p = mix(position, aTo, e);
        float burst = sin(3.14159265*e);
        vec3 dir = vec3(sin(aSeed*12.9898), cos(aSeed*78.233), sin(aSeed*37.719));
        p += dir * burst * (3.0 + 5.0*fract(aSeed*3.7));
        p += 0.07*vec3(sin(uTime*.5+aSeed*6.0), cos(uTime*.4+aSeed*3.0), sin(uTime*.35+aSeed*9.0));
        vec4 mv = modelViewMatrix*vec4(p,1.0);
        gl_Position = projectionMatrix*mv;
        float tw = .6+.4*sin(uTime*1.6+aSeed*10.0);
        vA = uAlpha*tw*(0.35+0.65*fract(aSeed*7.13))*(1.0+burst*0.8);
        vG = step(0.9, fract(aSeed*5.31));
        gl_PointSize = uPR*(1.0+1.7*fract(aSeed*3.1))*(10.0/-mv.z);
      }`,
    fragmentShader: `
      varying float vA, vG;
      void main(){
        float d = length(gl_PointCoord-.5); float a = smoothstep(.5,0.,d); a*=a;
        gl_FragColor = vec4(mix(vec3(.949,.941,.922), vec3(.773,.627,.349), vG)*vA, a*vA);
      }`
  });
  const field = new THREE.Points(fgeo, fmat); field.frustumCulled = false;
  const fieldGroup = new THREE.Group(); fieldGroup.add(field); scene.add(fieldGroup);

  let curForm = 'hero', mixT = 1, mixDur = reduced ? 0.01 : 2.0, alphaTarget = 0.35;
  const ALPHA = { hero: 0.35, sobre: 1.0, tecnologias: 0.9, projetos: 0.9, processo: 1.0, contato: 1.0 };
  function setSection(name) {
    if (name === curForm || !FORMS[name]) return;
    const f = fromAttr.array, t = toAttr.array, e = mixT * mixT * (3 - 2 * mixT);
    for (let i = 0; i < f.length; i++) f[i] += (t[i] - f[i]) * e;      // congela a posição atual como novo ponto de partida
    t.set(getForm(name));
    fromAttr.needsUpdate = toAttr.needsUpdate = true;
    mixT = 0; curForm = name; alphaTarget = ALPHA[name] ?? 0.5;
  }

  /* ================= LAYOUT (desktop × mobile) ================= */
  let camR = 13, logoScale = 0.8, logoX = 4, logoY = 0, visH = 9.5, fieldScale = 1, scrollP = 0, introT0 = -1, introAmt = reduced ? 1 : 0;
  const camTarget = new THREE.Vector3(0, 0.4, 0);
  function layout() {
    mobile = innerWidth <= 820;
    const aspect = innerWidth / innerHeight;
    camera.aspect = aspect; camera.updateProjectionMatrix();
    camR = 13; visH = 2 * camR * Math.tan(THREE.MathUtils.degToRad(20));
    const visW = visH * aspect;
    if (!mobile) {
      // O "M" e o anel de partículas inteiros ficam no espaço livre à direita do texto do hero: sem cortar na borda e sem cobrir o texto.
      // A projeção é calculada de verdade (perspectiva + balanço horizontal da câmera), então vale para qualquer proporção de tela.
      const copy = document.querySelector('.hero-copy'), wpp = visW / innerWidth;             // wpp = unidades de mundo por pixel
      const left = ((copy ? copy.getBoundingClientRect().right : innerWidth * 0.55) + 24 - innerWidth / 2) * wpp;
      const right = (innerWidth / 2 - innerWidth * 0.025) * wpp;                              // 2,5% de folga na borda direita (o brilho do bloom vaza ~25 px)
      const THETA = [0.06, 0.32, 0.58];                                                       // extremos e meio do balanço da câmera (ver tick)
      const screenX = (x, z, th) => camR * (x * Math.cos(th) - z * Math.sin(th)) / (camR - (x * Math.sin(th) + z * Math.cos(th)));
      const ringRight = (X, S) => { let m = -1e9; for (const th of THETA) for (let i = 0; i < 48; i++) { orbitPoint(i / 48 * 6.2832, tmp, 1.1); m = Math.max(m, screenX(X + tmp.x * S, tmp.z * S, th)); } return m; };
      const mLeft = (X, S) => Math.min(...THETA.flatMap(th => [-DEPTH / 2, DEPTH / 2].map(z => screenX(X - 2.2 * S, z * S, th))));
      let S = 0.82, X = 0;
      for (; S > 0.45; S -= 0.01) {                                                           // maior escala em que tudo cabe
        let lo = -visW, hi = visW;                                                            // X em que o anel encosta na folga da direita
        for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (ringRight(mid, S) > right) hi = mid; else lo = mid; }
        X = lo; if (mLeft(X, S) >= left) break;                                               // e o "M" não passa sobre o texto
      }
      logoScale = S; logoX = X;
      logoY = Math.min(-0.1 + visH * 0.2, visH * 0.5 - visH * (96 / innerHeight) - 2.5 * logoScale + 0.32);   // +20% da altura, mas o topo do anel sempre abaixo do menu
    }
    else { logoScale = Math.min(0.6, visW * 0.98 / 10.6); logoX = 0; logoY = visH * 0.225; }
    fieldScale = mobile ? 0.5 : Math.min(1, aspect / 1.6);
    mat.uniforms.uAspect.value = aspect;
  }
  layout();
  let lastW = innerWidth, lastH = innerHeight;
  function onResize() {
    if (innerWidth === lastW && Math.abs(innerHeight - lastH) < 140) return;   // barra de endereço do celular
    lastW = innerWidth; lastH = innerHeight;
    renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
    layout();
  }
  addEventListener('resize', onResize);
  composer.setSize(innerWidth, innerHeight);

  /* ================= ARRASTO DO CURSOR ================= */
  const mouseNDC = new THREE.Vector2(), lastNDC = new THREE.Vector2(); let mouseSeen = false;
  const trail = []; const TRAIL_N = 48, TRAIL_LIFE = 0.3;
  addEventListener('pointermove', e => {
    mouseNDC.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (!mouseSeen) { lastNDC.copy(mouseNDC); mouseSeen = true; }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { mouseSeen = false; });

  /* ================= LOOP ================= */
  const A = posAttr.array, AL = alphaAttr.array;
  const pL = new THREE.Vector3(), pO = new THREE.Vector3(), ctrl = new THREE.Vector3();
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const clock = new THREE.Clock();
  let alphaNow = 0, live = false, warm = 2;

  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05), now = clock.elapsedTime;
    mat.uniforms.uTime.value = now; fmat.uniforms.uTime.value = now;

    if (introT0 >= 0 && introAmt < 1) introAmt = clamp((now - introT0) / 2.8);
    const heroP = clamp(scrollP);
    mat.uniforms.uIntro.value = introAmt * (1 - smooth(0.08, 0.72, heroP));       // rolar desmonta o logo
    const fade = introT0 >= 0 || reduced ? 1 - smooth(0.62, 0.98, heroP) : 0;
    mat.uniforms.uFade.value = fade;

    if (fade > 0.01) {
      for (let i = 0; i < RING; i++) {
        ringT[i] += ringSpd[i] * dt; orbitPoint(ringT[i], tmp, ringR[i]);
        const k = (logoCount + i) * 3; A[k] = tmp.x; A[k + 1] = tmp.y + ringDy[i]; A[k + 2] = tmp.z;
      }
      for (let i = 0; i < TRAV; i++) {
        let tr = trav[i];
        if (now - tr.t0 > tr.dur) { spawnTraveler(i, now); tr = trav[i]; }
        const el = now - tr.t0, k = (travStart + i) * 3; let f = 1;
        if (el < tr.b1 || el > tr.b1 + tr.ride) {
          const out = el < tr.b1, e = ease(out ? el / tr.b1 : (el - tr.b1 - tr.ride) / tr.b2);
          const L = out ? tr.s : tr.e, C = out ? tr.c1 : tr.c2;
          pL.set(L[0], L[1], L[2]); orbitPoint(out ? tr.tOut : tr.tOut + tr.arc, pO, tr.rad);
          const S = out ? pL : pO, E = out ? pO : pL;
          if (out) ctrl.set(E.x - 0.2 + C[0], pL.y + C[1], (S.z + E.z) / 2 + C[2]);
          else ctrl.set((S.x + E.x) / 2 + C[0], Math.min(S.y, E.y) + C[1], (S.z + E.z) / 2 + C[2]);
          const u = 1 - e;
          A[k] = u*u*S.x + 2*u*e*ctrl.x + e*e*E.x + tr.w[0]; A[k+1] = u*u*S.y + 2*u*e*ctrl.y + e*e*E.y + tr.w[1]; A[k+2] = u*u*S.z + 2*u*e*ctrl.z + e*e*E.z + tr.w[2];
          f = out ? Math.min(1, el / 0.6) : Math.min(1, (tr.dur - el) / 0.6);
        } else {
          orbitPoint(tr.tOut + tr.arc * (el - tr.b1) / tr.ride, pO, tr.rad);
          A[k] = pO.x + tr.w[0]; A[k+1] = pO.y + tr.w[1]; A[k+2] = pO.z + tr.w[2];
        }
        AL[travStart + i] = f * 1.2;
      }
      posAttr.needsUpdate = true; alphaAttr.needsUpdate = true;

      if (mouseSeen) {
        const dx = mouseNDC.x - lastNDC.x, dy = mouseNDC.y - lastNDC.y;
        if (dx || dy) {
          const steps = Math.min(8, Math.ceil(Math.hypot(dx * camera.aspect, dy) / 0.02));
          for (let s = 1; s <= steps; s++) trail.push({ x: lastNDC.x + dx * s / steps, y: lastNDC.y + dy * s / steps, dx: dx / steps, dy: dy / steps, life: 1 });
          lastNDC.copy(mouseNDC);
        }
      }
      while (trail.length > TRAIL_N) trail.shift();
      const T = mat.uniforms.uTrail.value;
      for (let i = 0; i < TRAIL_N; i++) {
        const t = trail[i - (TRAIL_N - trail.length)];
        if (!t) { T[i].set(9, 9, 0, 0); continue; }
        t.life -= dt / TRAIL_LIFE;
        const l = Math.max(0, t.life), e = l * l * (3 - 2 * l);
        T[i].set(t.x, t.y, t.dx * e * 8.0, t.dy * e * 8.0);
      }
      while (trail.length && trail[0].life <= 0) trail.shift();
    }
    logo.visible = fade > 0.01;
    logo.position.set(logoX, logoY + Math.sin(now * 0.6) * 0.08 + heroP * visH * 0.5, 0);
    logo.scale.setScalar(logoScale);

    // campo
    if (mixT < 1) mixT = Math.min(1, mixT + dt / mixDur);
    fmat.uniforms.uMix.value = mixT;
    alphaNow += (alphaTarget * smooth(0, 1, introAmt) - alphaNow) * (1 - Math.exp(-dt * 3));
    fmat.uniforms.uAlpha.value = alphaNow;
    fieldGroup.scale.setScalar(fieldScale);
    fieldGroup.rotation.y = (reduced ? 0 : now * 0.045) + scrollP * 0.35;
    fieldGroup.rotation.x = Math.sin(now * 0.07) * 0.08;

    bloom.strength = (mobile ? 0.9 : 1.0) + Math.sin(now * 0.8) * 0.12;
    if (!reduced) {
      const theta = 0.32 + 0.26 * Math.sin(now * 0.07), elev = 0.12 + 0.07 * Math.sin(now * 0.05 + 1.0);
      camera.position.set(camTarget.x + camR * Math.sin(theta) * Math.cos(elev), camTarget.y + camR * Math.sin(elev), camTarget.z + camR * Math.cos(theta) * Math.cos(elev));
    } else camera.position.set(2.2, 0.8, camR);
    camera.lookAt(camTarget);

    if (live || warm-- > 0) composer.render();          // antes do intro só aquece os shaders (poupa CPU sob o preloader)
    requestAnimationFrame(tick);
  }
  tick();

  return {
    intro() { live = true; introT0 = clock.elapsedTime; if (reduced) introAmt = 1; },
    setScroll(p) { scrollP = p; },
    setSection
  };
}
