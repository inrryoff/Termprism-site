import { assetUrl } from './assets-config.js';

const gfontsLink = document.getElementById('gfonts-css');
if (gfontsLink && gfontsLink.media !== 'all') {
  const activateFonts = () => { gfontsLink.media = 'all'; };
  if (gfontsLink.sheet) {
    activateFonts();
  } else {
    gfontsLink.addEventListener('load', activateFonts, { once: true });
    window.setTimeout(activateFonts, 1200);
  }
}

const SHOWCASE_GIFS = [
  {
    id: 'showcase-hero',
    title: 'Termprism Principal · Waves + Cyberpunk',
    subtitle: 'Entrada procedural caractere a caractere em ponto fixo Q16.16',
    cli: 'cat banner.txt | tprism -e waves --preset cyberpunk',
    width: 640,
    height: 214,
    src: assetUrl('gifs/showcase-hero.gif')
  },
  {
    id: 'showcase-presets',
    title: 'Grade de Presets · Cyberpunk, Matrix, Dracula & Fire',
    subtitle: 'Paletas senoidais e gradientes duplos calibrados',
    cli: 'tprism banner.txt --preset matrix',
    simUrl: 'simulador.html?preset=matrix&reveal=none',
    width: 720,
    height: 240,
    src: assetUrl('gifs/showcase-presets.gif')
  },
  {
    id: 'showcase-reveal',
    title: 'Matriz de Revelação · Decrypt, Matrix, Burn & VHS',
    subtitle: 'Ciclos determinísticos em tempo virtual monotônico',
    cli: 'tprism banner.txt -wr -R -s 2.5',
    simUrl: 'simulador.html?preset=cyberpunk&reveal=decrypt&wr=1&speed=2.5',
    width: 720,
    height: 240,
    src: assetUrl('gifs/showcase-reveal.gif')
  }
];

const PRESETS = [
  ['cyberpunk', 'Modo 0 · Arco-íris 45°'], ['retro', 'Modo 4 · Ondas quentes'],
  ['matrix', 'Modo 10 · Cascata verde 90°'], ['sunset', 'Modo 1 · Pôr-do-sol'],
  ['vaporwave', 'Modo 3 · Rosa e roxo'], ['ocean', 'Modo 6 · Plasma oceânico'],
  ['forest', 'Modo 2 · Verde floresta'], ['blood', 'Modo 8 · Vinheta vermelha'],
  ['hacker', 'Modo 0 · Terminal verde'], ['synthwave', 'Modo 3 · Neon roxo/rosa'],
  ['dracula', 'Modo 1 · Roxo para rosa'], ['aurora', 'Modo 5 · Radial boreal'],
  ['neon_tokyo', 'Modo 4 · Rosa e violeta'], ['fire', 'Modo 3 · Chama 120°'],
  ['lava', 'Modo 8 · Brasa laranja'], ['ice', 'Modo 11 · Pulso glacial'],
  ['galaxy', 'Modo 5 · Radial espacial'], ['toxic', 'Modo 10 · Matrix radioativa'],
  ['midnight', 'Modo 0 · Azul noturno'], ['rose', 'Modo 1 · Carmesim e rosa'],
  ['vapor2', 'Modo 6 · Plasma pastel'], ['wormhole', 'Modo 12 · Túnel azul/roxo'],
  ['vortex', 'Modo 12 · Túnel rosa'], ['diamond', 'Modo 13 · Losango ciano'],
  ['prism', 'Modo 13 · Prismático'], ['chaos', 'Modo 14 · Turbulência fria'],
  ['acid', 'Modo 14 · Turbulência ácida'], ['nebula', 'Modo 14 · Turbulência galáctica'],
  ['radar', 'Modo 15 · Sonar verde'], ['scanner', 'Modo 15 · Scanner azul 45°'],
  ['crt', 'Modo 15 · Fósforo âmbar CRT']
];

const REVEALS = [
  ['waves', 'Ondas luminosas'], ['beams', 'Feixes cruzados'],
  ['rain', 'Gotas verticais'], ['decrypt', 'Decodificação em cifra'],
  ['matrix', 'Cascata katakana'], ['wipe', 'Varredura angular'],
  ['scattered', 'Surgimento aleatório'], ['burn', 'Ignição em brasa'],
  ['expand', 'Expansão radial'], ['middleout', 'Abertura central'],
  ['sweep', 'Camada fantasma'], ['print', 'Impressão sequencial'],
  ['rings', 'Anéis concêntricos'], ['vhstape', 'Glitch estilo VHS']
];

const MODES = [
  [0, 'Gradiente Horizontal'], [1, 'Sunset Vertical'], [2, 'Fase Uniforme'], [3, 'Gradiente Vertical'],
  [4, 'Ondas Senoidais'], [5, 'Radial Concêntrico'], [6, 'Plasma Clássico'], [7, 'Plasma Dual'],
  [8, 'Vinheta Vertical'], [9, 'Espiral Trigonométrica'], [10, 'Matrix Digital'], [11, 'Pulso Radial'],
  [12, 'Túnel em Perspectiva'], [13, 'Diamante Manhattan'], [14, 'Turbulência Fractal'], [15, 'Scan Line CRT']
];

const GALLERY_GIFS = [
  ...PRESETS.map(([name, sub]) => ({
    cat: 'preset',
    tag: 'Preset',
    name,
    sub,
    cli: `cat banner.txt | tprism --preset ${name}`,
    simUrl: `simulador.html?preset=${encodeURIComponent(name)}&reveal=none`,
    src: assetUrl(`gifs/presets/${name}.gif`)
  })),
  ...REVEALS.map(([name, sub]) => ({
    cat: 'reveal',
    tag: 'Revelação',
    name,
    sub,
    cli: `cat banner.txt | tprism -e ${name} --preset cyberpunk`,
    simUrl: `simulador.html?preset=cyberpunk&reveal=${encodeURIComponent(name)}&wr=1`,
    src: assetUrl(`gifs/reveal/${name}.gif`)
  })),
  ...MODES.map(([num, label]) => ({
    cat: 'mode',
    tag: 'Modo Q16.16',
    name: `Modo ${num} · ${label}`,
    sub: `Shader procedural -m ${num}`,
    cli: `cat banner.txt | tprism -m ${num}`,
    simUrl: `simulador.html?mode=${num}&reveal=none`,
    src: assetUrl(`gifs/modes/mode-${num}.gif`)
  }))
];

const FEATURED_IMAGES = [
  {
    id: 'official-prism',
    title: 'Prisma Óptico Espectral',
    category: 'showcase',
    description: 'Arte conceitual da engine Q16.16 e refração cromática do Termprism.',
    imageUrl: assetUrl('hero-prism.webp'),
    cliCommand: 'cat banner.txt | tprism -e waves --preset cyberpunk',
    simUrl: 'simulador.html?preset=cyberpunk&reveal=waves'
  }
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

let activeFilter = 'all';
let searchTerm = '';

const showcaseGrid = document.getElementById('showcase-grid');
const catalogGrid = document.getElementById('gif-catalog-grid');
const imageGrid = document.getElementById('image-suite-grid');
const lbModal = document.getElementById('lightbox-modal');
const lbImg = document.getElementById('lb-img');
const lbTitle = document.getElementById('lb-title');
const lbMeta = document.getElementById('lb-meta');
const lbDesc = document.getElementById('lb-desc');
const lbCopyBtn = document.getElementById('lb-copy-btn');
const lbDownloadBtn = document.getElementById('lb-download-btn');
const lbTryBtn = document.getElementById('lb-try-btn');

function closeLightbox() {
  lbModal.hidden = true;
  lbImg.removeAttribute('src');
  lbImg.alt = '';
}

function openLightbox({ title, meta, desc, src, width, height, cli, simUrl }) {
  lbTitle.textContent = title || '';
  lbMeta.textContent = meta || '';
  lbDesc.textContent = desc || cli || '';
  if (width && height) {
    lbImg.width = width;
    lbImg.height = height;
  } else {
    lbImg.width = 640;
    lbImg.height = 214;
  }
  if (src) {
    lbImg.src = src;
  } else {
    lbImg.removeAttribute('src');
  }
  lbImg.alt = title || '';
  lbDownloadBtn.href = src || '#';
  if (lbTryBtn) {
    lbTryBtn.hidden = !simUrl;
    lbTryBtn.href = simUrl || 'simulador.html';
  }
  if (cli) {
    lbCopyBtn.hidden = false;
    lbCopyBtn.textContent = 'Copiar comando CLI';
    lbCopyBtn.onclick = () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(cli).then(() => {
        lbCopyBtn.textContent = 'Copiado!';
        window.setTimeout(() => { lbCopyBtn.textContent = 'Copiar comando CLI'; }, 1500);
      }).catch(() => {});
    };
  } else {
    lbCopyBtn.hidden = true;
  }
  lbModal.hidden = false;
}

function makeTryLink(simUrl, label = 'Testar agora') {
  const link = el('a', 'try-mini', label);
  link.href = simUrl || 'simulador.html';
  link.addEventListener('click', (e) => e.stopPropagation());
  return link;
}

function makeCopyBtn(text, label = 'Copiar CLI') {
  const btn = el('button', 'copy-mini', label);
  btn.type = 'button';
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(text).then(() => {
      btn.textContent = 'Copiado';
      btn.classList.add('copied');
      window.setTimeout(() => {
        btn.textContent = label;
        btn.classList.remove('copied');
      }, 1500);
    }).catch(() => {});
  });
  return btn;
}

function renderShowcases() {
  const existingCards = showcaseGrid.querySelectorAll('.gallery-card');
  if (existingCards.length === SHOWCASE_GIFS.length) {
    SHOWCASE_GIFS.forEach((item, idx) => {
      const card = existingCards[idx];
      const mediaBtn = card.querySelector('.gallery-media-btn');
      if (mediaBtn && !mediaBtn.dataset.lbBound) {
        mediaBtn.dataset.lbBound = '1';
        mediaBtn.addEventListener('click', () => openLightbox({
          title: item.title,
          meta: 'Destaque',
          desc: item.subtitle,
          src: item.src,
          width: item.width || 640,
          height: item.height || 214,
          cli: item.cli,
          simUrl: item.simUrl
        }));
      }
      const cliBar = card.querySelector('.gallery-cli-bar');
      if (cliBar && !cliBar.querySelector('.gallery-card-actions')) {
        const actions = el('div', 'gallery-card-actions');
        if (item.simUrl) actions.appendChild(makeTryLink(item.simUrl, 'Testar'));
        actions.appendChild(makeCopyBtn(item.cli, 'Copiar'));
        cliBar.appendChild(actions);
      }
    });
    return;
  }
  showcaseGrid.textContent = '';
  SHOWCASE_GIFS.forEach((item, idx) => {
    const card = el('article', 'gallery-card');
    const mediaBtn = el('button', 'gallery-media-btn');
    mediaBtn.type = 'button';
    mediaBtn.setAttribute('aria-label', `Ampliar ${item.title}`);
    const img = el('img', '');
    img.src = item.src;
    img.alt = item.title;
    img.width = item.width || 640;
    img.height = item.height || 214;
    if (idx === 0) {
      img.loading = 'eager';
      img.fetchPriority = 'high';
    } else {
      img.loading = 'lazy';
    }
    img.decoding = 'async';
    mediaBtn.appendChild(img);
    mediaBtn.addEventListener('click', () => openLightbox({
      title: item.title,
      meta: 'Destaque',
      desc: item.subtitle,
      src: item.src,
      width: item.width || 640,
      height: item.height || 214,
      cli: item.cli,
      simUrl: item.simUrl
    }));

    const body = el('div', 'gallery-card-body');
    body.appendChild(el('h3', '', item.title));
    body.appendChild(el('p', 'gallery-card-sub', item.subtitle));
    const cliBar = el('div', 'gallery-cli-bar');
    cliBar.appendChild(el('code', '', item.cli));
    const actions = el('div', 'gallery-card-actions');
    if (item.simUrl) actions.appendChild(makeTryLink(item.simUrl, 'Testar'));
    actions.appendChild(makeCopyBtn(item.cli, 'Copiar'));
    cliBar.appendChild(actions);
    body.appendChild(cliBar);
    card.append(mediaBtn, body);
    showcaseGrid.appendChild(card);
  });
}

function renderGifCatalog() {
  catalogGrid.textContent = '';
  const term = searchTerm.trim().toLowerCase();
  const filtered = GALLERY_GIFS.filter((item) => {
    if (activeFilter !== 'all' && item.cat !== activeFilter) return false;
    if (!term) return true;
    return `${item.name} ${item.sub} ${item.cli} ${item.tag}`.toLowerCase().includes(term);
  });

  if (!filtered.length) {
    catalogGrid.appendChild(el('p', 'gallery-empty', 'Nenhum item corresponde ao filtro atual.'));
    return;
  }

  for (const item of filtered) {
    const card = el('article', 'gallery-card gallery-card-compact');
    const mediaBtn = el('button', 'gallery-media-btn');
    mediaBtn.type = 'button';
    mediaBtn.setAttribute('aria-label', `Ampliar ${item.name}`);
    const img = el('img', '');
    img.src = item.src;
    img.alt = item.name;
    img.width = 640;
    img.height = 214;
    img.loading = 'lazy';
    img.decoding = 'async';
    mediaBtn.appendChild(img);
    mediaBtn.addEventListener('click', () => openLightbox({
      title: item.name,
      width: 640,
      height: 214,
      meta: item.tag,
      desc: item.sub,
      src: item.src,
      cli: item.cli,
      simUrl: item.simUrl
    }));

    const body = el('div', 'gallery-card-body');
    const topRow = el('div', 'gallery-card-top');
    topRow.appendChild(el('span', 'gallery-tag', item.tag));
    const topActions = el('div', 'gallery-card-actions');
    if (item.simUrl) topActions.appendChild(makeTryLink(item.simUrl, 'Testar agora'));
    topActions.appendChild(makeCopyBtn(item.cli, 'CLI'));
    topRow.appendChild(topActions);
    body.appendChild(topRow);
    body.appendChild(el('h3', '', item.name));
    body.appendChild(el('p', 'gallery-card-sub', item.sub));
    card.append(mediaBtn, body);
    catalogGrid.appendChild(card);
  }
}

function renderImages() {
  imageGrid.textContent = '';
  for (const item of FEATURED_IMAGES) {
    const card = el('article', 'gallery-card');
    const mediaBtn = el('button', 'gallery-media-btn gallery-media-cover');
    mediaBtn.type = 'button';
    mediaBtn.setAttribute('aria-label', `Ampliar ${item.title}`);
    const img = el('img', '');
    img.src = item.imageUrl;
    img.alt = item.title;
    img.width = 960;
    img.height = 536;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    mediaBtn.appendChild(img);
    mediaBtn.addEventListener('click', () => openLightbox({
      title: item.title,
      width: 960,
      height: 536,
      meta: item.category,
      desc: item.description,
      src: item.imageUrl,
      cli: item.cliCommand,
      simUrl: item.simUrl
    }));

    const body = el('div', 'gallery-card-body');
    const topRow = el('div', 'gallery-card-top');
    topRow.appendChild(el('span', 'gallery-tag', item.category));
    const topActions = el('div', 'gallery-card-actions');
    if (item.simUrl) topActions.appendChild(makeTryLink(item.simUrl, 'Testar agora'));
    if (item.cliCommand) topActions.appendChild(makeCopyBtn(item.cliCommand, 'CLI'));
    topRow.appendChild(topActions);
    body.appendChild(topRow);
    body.appendChild(el('h3', '', item.title));
    if (item.description) body.appendChild(el('p', 'gallery-card-sub', item.description));
    if (item.cliCommand) body.appendChild(el('code', 'gallery-cli', item.cliCommand));
    card.append(mediaBtn, body);
    imageGrid.appendChild(card);
  }
}

document.querySelectorAll('#gif-filter-bar .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#gif-filter-bar .seg-btn').forEach((b) => {
      b.classList.remove('is-active');
      b.setAttribute('aria-pressed', 'false');
    });
    btn.classList.add('is-active');
    btn.setAttribute('aria-pressed', 'true');
    activeFilter = btn.getAttribute('data-filter') || 'all';
    renderGifCatalog();
  });
});

document.getElementById('gif-search-input').addEventListener('input', (e) => {
  searchTerm = e.target.value || '';
  renderGifCatalog();
});

document.querySelectorAll('[data-close-lb]').forEach((b) =>
  b.addEventListener('click', closeLightbox)
);
lbModal.addEventListener('click', (e) => {
  if (e.target === lbModal) closeLightbox();
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !lbModal.hidden) closeLightbox();
});

renderShowcases();
renderGifCatalog();
renderImages();
