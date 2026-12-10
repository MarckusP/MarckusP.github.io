/* Orquestra o site: preloader → cena 3D → hero (DEV em partículas) → seções que se remontam. */
import { createPreloader } from './preloader.js';
import { createDevText, loadDevFonts } from './dev-text.js';
import { initProjects } from './projects.js';

/* >>> EDITE AQUI seus dados de contato <<< */
const CONFIG = {
  email: 'marcosmarcospaulo42@gmail.com',
  github: 'https://github.com/MarckusP',
  linkedin: 'https://www.linkedin.com/in/marcos-paulo-429a361b7/',
  whatsapp: 'https://wa.me/5599984258486'
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = () => innerWidth <= 820;

/* ---------- preloader ---------- */
const pre = createPreloader({ root: $('#preloader'), canvas: $('#preCanvas'), numEl: $('#preNum'), reduced });
pre.start();

const progress = { dom: 0, fonts: 0, scene: 0 };
const pushProgress = () => pre.setReal(progress.dom * 0.1 + progress.fonts * 0.3 + progress.scene * 0.6);
progress.dom = 1; pushProgress();

/* ---------- boot ---------- */
let scene = null;
const fontsP = loadDevFonts().then(() => { progress.fonts = 1; pushProgress(); });
const sceneP = import('./scene.js')
  .then(async m => {
    progress.scene = 0.45; pushProgress();
    scene = await m.createScene({ canvas: $('#stage'), mobile: isMobile(), reduced });
    progress.scene = 1; pushProgress();
  })
  .catch(err => { console.warn('Cena 3D indisponível (WebGL/Three.js):', err); progress.scene = 1; pushProgress(); });

Promise.all([fontsP, sceneP]).then(async () => {
  const dev = createDevText($('#devCanvas'), { reduced });
  dev.prepare();
  await pre.ready;                                  // resolve no instante da explosão
  document.body.classList.remove('is-loading');
  document.body.classList.add('is-ready');
  scene?.intro();
  dev.start();
  revealHero();
}).catch(err => { console.error(err); document.body.classList.remove('is-loading'); document.body.classList.add('is-ready'); $$('.reveal').forEach(e => e.classList.add('in')); $('#preloader')?.remove(); });

function revealHero() {
  $$('#hero .reveal').forEach((el, i) => { el.style.setProperty('--d', `${0.12 + i * 0.1}s`); requestAnimationFrame(() => el.classList.add('in')); });
}

/* ---------- navegação ---------- */
const nav = $('#nav'), burger = $('#burger');
burger.addEventListener('click', () => {
  const open = nav.classList.toggle('menu-open'); document.body.classList.toggle('menu-open', open);
  burger.setAttribute('aria-expanded', String(open)); burger.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
});
$$('#navLinks a, .nav-cta, .brand').forEach(a => a.addEventListener('click', () => {
  nav.classList.remove('menu-open'); document.body.classList.remove('menu-open'); burger.setAttribute('aria-expanded', 'false');
}));

/* ---------- seção ativa + cena + scroll ---------- */
const sections = $$('[data-scene]');
const navLinks = $$('[data-nav]');
let active = '', ticking = false;
function onScroll() {
  ticking = false;
  const y = scrollY;
  nav.classList.toggle('scrolled', y > 24);
  scene?.setScroll(y / innerHeight);
  const mid = y + innerHeight * 0.42;
  let cur = sections[0].dataset.scene;
  for (const s of sections) if (s.offsetTop <= mid) cur = s.dataset.scene;
  if (cur !== active) {
    active = cur;
    scene?.setSection(cur);                         // o campo de partículas explode e se remonta
    navLinks.forEach(a => a.classList.toggle('active', a.dataset.nav === cur));
  }
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ---------- reveal ao rolar + contadores ---------- */
function countUp(el) {
  const to = +el.dataset.count, suf = el.dataset.suffix || '';
  if (reduced) { el.textContent = to + suf; return; }
  const t0 = performance.now(), dur = 1400;
  (function f(now) { const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(to * e) + suf; if (p < 1) requestAnimationFrame(f); })(t0);
}
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in'); io.unobserve(e.target);
  const c = $('[data-count]', e.target); if (c) countUp(c);
}), { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
function observeReveals(root = document) { $$('.reveal', root).forEach(el => { if (!el.closest('#hero')) io.observe(el); }); }

/* ---------- galeria de projetos ---------- */
initProjects({ grid: $('#cards'), modal: $('#projModal'), reduced });
observeReveals();

/* ---------- contato ---------- */
$('#lnkMail').href = `mailto:${CONFIG.email}`;
$('#lnkGit').href = CONFIG.github; $('#lnkIn').href = CONFIG.linkedin; $('#lnkWa').href = CONFIG.whatsapp;
$('#year').textContent = new Date().getFullYear();
/* formulário → abre o WhatsApp com a mensagem pronta (formatação *negrito* do próprio WhatsApp) */
$('#form').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, st = $('#formStatus');
  const d = new FormData(f), v = k => String(d.get(k) ?? '').trim();
  if (!f.checkValidity() || !v('nome') || !v('msg')) { f.reportValidity(); st.textContent = 'Preencha todos os campos para enviar.'; return; }
  const text = [
    'Olá, Marcos! Vim pelo seu site e quero conversar sobre um projeto.',
    '',
    `*Nome:* ${v('nome')}`,
    `*E-mail:* ${v('email')}`,
    '',
    '*Mensagem:*',
    v('msg')
  ].join('\n');
  const url = `${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;
  const link = (extra = {}) => Object.assign(document.createElement('a'), { href: url, target: '_blank', rel: 'noopener', ...extra });
  link().click();
  st.textContent = 'Abrindo o WhatsApp… ';
  st.append(link({ textContent: 'Não abriu? Toque aqui.' }));
});

/* pacotes: preenche a mensagem e leva até o formulário */
$$('[data-plan]').forEach(b => b.addEventListener('click', () => {
  const t = $('#form textarea'); t.value = b.dataset.plan + '\n\n';
  $('#form').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
  setTimeout(() => t.focus({ preventScroll: true }), 500);
}));
