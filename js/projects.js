/* Galeria de projetos: cada miniatura é um vídeo curto, em loop, navegando no site real. */

export const PROJECTS = [
  { id: 'passo-america', title: 'Passo América', host: 'passoamerica.com', url: 'https://passoamerica.com/',
    desc: 'Site do podcast sobre imigração para os Estados Unidos, com episódios, busca e vídeos integrados.',
    long: 'Site do podcast Passo América, feito em parceria com a equipe da Kaminski Law Immigration. Apresenta o episódio em destaque com vídeo, resumo e busca por assuntos (green card, visto…), e a grade com as transmissões anteriores.',
    tags: ['Next.js', 'Podcast', 'Vídeo', 'Busca'] },
  { id: 'fernando-sanchez', title: 'Fernando Sanchez Beleza', host: 'fernandosanchezbeleza.com', url: 'https://fernandosanchezbeleza.com/',
    desc: 'Site de um salão de beleza em Orlando com mais de 30 anos de experiência, serviços e loja.',
    long: 'Site institucional do salão Fernando Sanchez Beleza, em Orlando. Apresenta cortes, colorações, mechas e alongamentos, mostra o trabalho do profissional e conta com loja integrada.',
    tags: ['WordPress', 'Elementor', 'WooCommerce', 'Institucional'] },
  { id: 'paraiso-tropical', title: 'Balneário Paraíso Tropical', host: 'paraisotropicalbr222.com.br', url: 'https://paraisotropicalbr222.com.br/',
    desc: 'Site de um balneário em Açailândia-MA, com chalés, camping, restaurante e capela para eventos.',
    long: 'Site do Balneário Paraíso Tropical, em Açailândia (MA): águas cristalinas, natureza preservada, chalés, camping, restaurante e capela para eventos, com horários de funcionamento e informações para a visita.',
    tags: ['Turismo', 'Landing page', 'Responsivo'] },
  { id: 'portal-fsb', title: 'FSB Production', host: 'portalfsb.com', url: 'https://portalfsb.com/pt/',
    desc: 'Portal de uma produtora que une eventos, audiovisual, marcas, conteúdo e tecnologia.',
    long: 'Portal da FSB Production: “Experiências que ficam. Marcas que crescem.” Reúne eventos, audiovisual, marcas, produtos, conteúdo e tecnologia em uma única experiência, com versão em português.',
    tags: ['Next.js', 'React', 'Institucional', 'Multi-idioma'] },
  { id: 'florescer', title: 'Florescer 2026', host: 'inscricaoflorescer.com', url: 'https://inscricaoflorescer.com/',
    desc: 'Aplicativo web do Congresso Florescer 2026 com programação dia a dia, instalável no celular.',
    long: 'Aplicativo web do Congresso Florescer 2026: programação completa dia a dia, navegação por dias do evento e instalação no celular como app, em tela cheia e com suporte offline.',
    tags: ['PWA', 'Evento', 'Offline', 'Mobile'] },
  { id: 'nexora', title: 'Nexora Building Materials', host: 'marckusp.github.io/nexus', url: 'https://marckusp.github.io/nexus/',
    desc: 'Site de uma fabricante de materiais de construção, com animação de construção guiada pelo scroll.',
    long: 'Projeto conceito da Nexora Building Materials, fabricante de materiais de construção para o mercado americano. O topo é uma animação em canvas que monta a casa conforme você rola a página, seguida de números, os quatro sistemas construtivos, galeria de obras com filtro (residencial, comercial e industrial), formulário de orçamento e versão em português e inglês.',
    tags: ['Conceito', 'GSAP', 'Canvas', 'Multi-idioma'] }
];

// Cada miniatura é um vídeo curto em loop (site no desktop + no celular, lado a lado). Enquanto carrega, mostra um skeleton.
export function initProjects({ grid, modal, reduced }) {
  grid.innerHTML = PROJECTS.map((p, i) => `
    <article class="card reveal" data-id="${p.id}" style="--d:${(i % 3) * 0.08}s" tabindex="0" role="button" aria-label="Abrir projeto ${p.title}">
      <div class="card-art skel">
        <video muted loop playsinline preload="none" poster="assets/projects/${p.id}.jpg" aria-hidden="true" data-src="assets/projects/${p.id}.mp4"></video>
        <span class="card-year mono">${p.host}</span>
      </div>
      <div class="card-body">
        <h3>${p.title}</h3>
        <p>${p.desc}</p>
        <ul class="tags">${p.tags.map(t => `<li>${t}</li>`).join('')}</ul>
      </div>
      <span class="card-arrow" aria-hidden="true">↗</span>
    </article>`).join('');

  const ready = box => box.classList.remove('skel');
  function hook(v, box) {                                   // o skeleton também sai quando o vídeo carrega ou falha
    v.addEventListener('loadeddata', () => ready(box), { once: true });
    v.addEventListener('error', () => ready(box), { once: true });
  }
  // 1) o pôster (já baixado com a página) aparece na hora; o vídeo só o substitui quando estiver pronto
  grid.querySelectorAll('.card').forEach(el => {
    const art = el.querySelector('.card-art'), img = new Image();
    img.onload = () => ready(art);
    img.src = el.querySelector('video').getAttribute('poster');
  });
  // 2) o vídeo começa a baixar antes de o cartão chegar à tela (no modo "economizar dados" só quando ele aparece)
  function load(card) {
    const v = card.querySelector('video');
    if (v.getAttribute('src')) return;
    hook(v, card.querySelector('.card-art')); v.preload = 'auto'; v.src = v.dataset.src;
  }
  const saveData = !!navigator.connection?.saveData;
  const loader = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { load(e.target); loader.unobserve(e.target); } }), { rootMargin: saveData ? '0px' : '800px 0px' });
  // 3) toca só enquanto o cartão está na tela
  const io = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target.querySelector('video');
    if (e.isIntersecting) { load(e.target); if (!reduced) v.play().catch(() => {}); }
    else v.pause();
  }), { rootMargin: '120px 0px', threshold: 0.2 });

  grid.querySelectorAll('.card').forEach((el, i) => {
    const p = PROJECTS[i];
    loader.observe(el); io.observe(el);
    el.addEventListener('click', () => openModal(p));
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openModal(p); } });
  });

  const mv = modal.querySelector('[data-m=video]'), mbox = modal.querySelector('.modal-media');
  function openModal(p) {
    modal.querySelector('[data-m=title]').textContent = p.title;
    modal.querySelector('[data-m=year]').textContent = p.host;
    modal.querySelector('[data-m=long]').textContent = p.long;
    modal.querySelector('[data-m=tags]').innerHTML = p.tags.map(t => `<li>${t}</li>`).join('');
    modal.querySelector('[data-m=demo]').href = p.url;
    mbox.classList.add('skel'); hook(mv, mbox);
    mv.poster = `assets/projects/${p.id}.jpg`; mv.src = `assets/projects/${p.id}.mp4`;
    if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
    if (!reduced) mv.play().catch(() => {});
  }
  modal.addEventListener('close', () => { mv.pause(); mv.setAttribute('src', ''); });
  modal.addEventListener('click', e => { if (e.target === modal || e.target.closest('[data-close]')) modal.close(); });
}
