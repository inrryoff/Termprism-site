(function () {
  'use strict';

  var OWNER_LOGIN = 'inrryoff';
  var SPONSOR_URL = 'https://github.com/sponsors/inrryoff';
  var toggleBtn = document.getElementById('sponsor-toggle-btn');
  var closeBtn = document.getElementById('sponsor-close-btn');
  var embedPanel = document.getElementById('sponsor-embed-panel');
  var grid = document.getElementById('sponsors-grid');
  var statusEl = document.getElementById('sponsors-count');
  var updatedEl = document.getElementById('sponsors-updated');
  var tiersGrid = document.getElementById('sponsor-tiers-grid');
  var tiersSubEl = document.getElementById('sponsors-tiers-sub');
  var tierFilterButtons = document.querySelectorAll('[data-tier-filter]');
  var muralFilterButtons = document.querySelectorAll('[data-mural-filter]');

  var allTiers = [];
  var activeTierFilter = 'all';
  var activeMuralFilter = 'all';
  var MURAL_CACHE_KEY = 'tp_mural_cache_v1';
  var MURAL_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
  var lastSponsorsData = null;
  var lastContributorsData = { contributors: [] };
  var firestoreContributors = null;
  var unsubscribeFirestore = null;
  var muralNodeMap = Object.create(null);
  var lastEmptyMode = '';
  var lastRenderedAuthHandle = null;
  var lastRenderedPersonalLogin = '';
  var lastTiersSig = '';
  var lastFirestoreSig = '';

  function safeJsonStringify(obj) {
    try { return JSON.stringify(obj); } catch (_err) { return ''; }
  }

  function readMuralCache() {
    try {
      var raw = window.localStorage.getItem(MURAL_CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      if (typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt > MURAL_CACHE_MAX_AGE_MS) {
        window.localStorage.removeItem(MURAL_CACHE_KEY);
        return null;
      }
      return parsed;
    } catch (_err) {
      return null;
    }
  }

  function saveMuralCache() {
    try {
      var payload = {
        sponsorsData: lastSponsorsData || { sponsors: [], tiers: [] },
        contributorsData: lastContributorsData || { contributors: [] },
        firestoreContributors: Array.isArray(firestoreContributors) ? firestoreContributors : null,
        savedAt: Date.now()
      };
      window.localStorage.setItem(MURAL_CACHE_KEY, JSON.stringify(payload));
    } catch (_err) {
      // Ignore quota/storage errors
    }
  }

  function contribListSignature(list) {
    if (!Array.isArray(list) || list.length === 0) return '[]';
    return list.map(function (c) {
      if (!c || typeof c !== 'object') return '';
      return [
        c.login || '',
        c.name || '',
        c.badge || '',
        c.role || '',
        c.avatarUrl || '',
        c.profileUrl || '',
        c.highlightUrl || '',
        c.cardFx || '',
        c.sealAnim || '',
        typeof c.order === 'number' ? c.order : ''
      ].join('|');
    }).join(';;');
  }

  function entryCardSignature(item, seal) {
    return [
      item.login || '',
      item.name || '',
      item.avatarUrl || '',
      item.profileUrl || '',
      item.highlightUrl || '',
      seal ? seal.rank : '',
      seal ? seal.title : '',
      seal ? seal.motionLevel : '',
      typeof item.amountUsd === 'number' ? item.amountUsd : '',
      item.isOneTime === true ? '1' : '0',
      item.isSponsor ? '1' : '0',
      item.isContributor ? '1' : '0',
      item.isOwner ? '1' : '0',
      item.devRole || '',
      item.cardFx || '',
      item.sealAnim || '',
      typeof item.createdAt === 'string' ? item.createdAt.slice(0, 10) : ''
    ].join('|');
  }

  function prefersReducedMotion() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_err) {
      return false;
    }
  }

  var sponsorIframe = document.getElementById('sponsor-embed-iframe');
  var sponsorFrameWrap = document.getElementById('sponsor-embed-frame-wrap');
  var sponsorConsentGate = document.getElementById('sponsor-consent-gate');
  var sponsorAllowBtn = document.getElementById('sponsor-allow-embed-btn');

  function syncSponsorIframeConsent() {
    if (!sponsorIframe || !sponsorFrameWrap || !sponsorConsentGate) return;
    var allowed = Boolean(window.tpConsent && typeof window.tpConsent.hasExternal === 'function' && window.tpConsent.hasExternal());
    if (allowed) {
      var targetSrc = sponsorIframe.getAttribute('data-src');
      if (targetSrc && sponsorIframe.getAttribute('src') !== targetSrc) {
        sponsorIframe.setAttribute('src', targetSrc);
      }
      sponsorFrameWrap.hidden = false;
      sponsorConsentGate.hidden = true;
    } else {
      if (sponsorIframe.hasAttribute('src')) {
        sponsorIframe.removeAttribute('src');
      }
      sponsorFrameWrap.hidden = true;
      sponsorConsentGate.hidden = false;
    }
  }

  if (sponsorAllowBtn) {
    sponsorAllowBtn.addEventListener('click', function () {
      if (window.tpConsent && typeof window.tpConsent.setExternal === 'function') {
        window.tpConsent.setExternal(true);
      }
      syncSponsorIframeConsent();
    });
  }

  document.addEventListener('tp:consentchange', syncSponsorIframeConsent);
  syncSponsorIframeConsent();

  function setSponsorPanelOpen(open, shouldScroll) {
    if (!toggleBtn || !embedPanel) return;
    toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    embedPanel.hidden = !open;
    if (open) syncSponsorIframeConsent();
    if (open && shouldScroll) {
      embedPanel.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'nearest'
      });
    }
  }

  if (toggleBtn && embedPanel) {
    toggleBtn.addEventListener('click', function () {
      var isOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
      setSponsorPanelOpen(!isOpen, !isOpen);
    });
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        setSponsorPanelOpen(false, false);
        toggleBtn.focus();
      });
    }
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !embedPanel.hidden) {
        setSponsorPanelOpen(false, false);
        toggleBtn.focus();
      }
    });
    document.addEventListener('click', function (event) {
      var trigger = event.target && event.target.closest ? event.target.closest('[data-open-sponsor-card]') : null;
      if (!trigger) return;
      event.preventDefault();
      setSponsorPanelOpen(true, true);
    });
    if (window.location.hash === '#patrocinar') {
      setSponsorPanelOpen(true, true);
    }
  }

  function safeHttpsUrl(url, fallback) {
    if (typeof url !== 'string' || !url.trim()) return fallback;
    try {
      var parsed = new URL(url, window.location.origin);
      if (parsed.protocol === 'https:') return parsed.href;
    } catch (_err) {
      return fallback;
    }
    return fallback;
  }

  function stripLeadingSymbols(text) {
    if (typeof text !== 'string') return '';
    return text.replace(/^[\u2190-\u2BFF\uFE0F\u200D\uD800-\uDBFF\uDC00-\uDFFF\s]+/, '').trim();
  }

  function formatDate(iso) {
    if (!iso || typeof iso !== 'string') return '';
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    try {
      return d.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch (_err) {
      return '';
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
  }

  function svgNode(tag, attrs) {
    var node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, String(attrs[k]));
      });
    }
    return node;
  }

  function getAuthUser() {
    if (window.tpAuth && typeof window.tpAuth.getUser === 'function') {
      return window.tpAuth.getUser();
    }
    return null;
  }

  function appendAvatar(container, avatarUrl, altText, imgClass, fallbackClass, initial, size) {
    if (!avatarUrl) {
      container.appendChild(el('div', fallbackClass, initial));
      return;
    }
    var img = el('img', imgClass);
    img.src = avatarUrl;
    img.alt = altText;
    img.width = size;
    img.height = size;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', function () {
      if (img.parentNode === container) {
        container.replaceChild(el('div', fallbackClass, initial), img);
      }
    });
    container.appendChild(img);
  }

  // Classificacao visual e prioridade de cada tipo de contribuicao:
  // owner (topo + card + selo)
  // maintainer (card + selo animados — pode ter varios mantenedores)
  // legend ($30+/mes) e founder ($25+ unico) -> card + selo animados
  // guardian ($12+/mes), builder ($10+ unico), code, reviewer, tester -> animacao bem feita so no selo
  // booster ($5+/mes), spark ($3+ unico), supporter ($2+/mes), docs -> animacao leve so no selo
  // contributor (bug reports / ajuda pontual) -> selo unico SEM animacao
  function resolveSealSpec(opts) {
    var devBadge = opts && typeof opts.devBadge === 'string' ? opts.devBadge.trim().toLowerCase() : '';
    var isOwner = (opts && opts.isOwner === true) || devBadge === 'owner';
    if (isOwner) {
      return {
        rank: 'owner',
        motionLevel: 'card',
        priority: 10000,
        title: 'Criador & Dono',
        shortLabel: 'Dono'
      };
    }

    if (devBadge === 'maintainer') {
      return {
        rank: 'maintainer',
        motionLevel: 'card',
        priority: 8000,
        title: 'Mantenedor',
        shortLabel: 'Mantenedor'
      };
    }

    var isSponsor = opts && opts.isSponsor === true;
    if (isSponsor) {
      var rawTitle = stripLeadingSymbols(opts.tierName || '');
      var lower = rawTitle.toLowerCase();
      var amount = typeof opts.amountUsd === 'number' && Number.isFinite(opts.amountUsd) ? opts.amountUsd : 0;
      var isOneTime = opts.isOneTime === true;

      if (lower.indexOf('legado') >= 0 || lower.indexOf('lend') >= 0 || (!isOneTime && amount >= 25)) {
        return {
          rank: 'legend',
          motionLevel: 'card',
          priority: 500 + amount,
          title: rawTitle || 'Patrocinador Legado',
          shortLabel: 'Legado'
        };
      }
      if (lower.indexOf('patrono') >= 0 || lower.indexOf('fundador') >= 0 || (isOneTime && amount >= 20)) {
        return {
          rank: 'founder',
          motionLevel: 'card',
          priority: 450 + amount,
          title: rawTitle || 'Patrono Fundador',
          shortLabel: 'Fundador'
        };
      }
      if (lower.indexOf('guardi') >= 0 || (!isOneTime && amount >= 10)) {
        return {
          rank: 'guardian',
          motionLevel: 'seal-medium',
          priority: 320 + amount,
          title: rawTitle || 'Guardião do Núcleo',
          shortLabel: 'Guardião'
        };
      }
      if (lower.indexOf('construtor') >= 0 || (isOneTime && amount >= 8)) {
        return {
          rank: 'builder',
          motionLevel: 'seal-medium',
          priority: 280 + amount,
          title: rawTitle || 'Construtor de Recursos',
          shortLabel: 'Construtor'
        };
      }
      if (lower.indexOf('impulsionador') >= 0 || (!isOneTime && amount >= 4)) {
        return {
          rank: 'booster',
          motionLevel: 'seal-light',
          priority: 200 + amount,
          title: rawTitle || 'Impulsionador',
          shortLabel: 'Impulso'
        };
      }
      if (lower.indexOf('rápido') >= 0 || lower.indexOf('rapido') >= 0 || lower.indexOf('caf') >= 0 || isOneTime) {
        return {
          rank: 'spark',
          motionLevel: 'seal-light',
          priority: 160 + amount,
          title: rawTitle || 'Apoio Rápido',
          shortLabel: 'Único'
        };
      }
      return {
        rank: 'supporter',
        motionLevel: 'seal-light',
        priority: 120 + amount,
        title: rawTitle || 'Apoiador',
        shortLabel: 'Apoiador'
      };
    }

    if (devBadge === 'reviewer') {
      return {
        rank: 'reviewer',
        motionLevel: 'seal-medium',
        priority: 94,
        title: 'Revisor de Código',
        shortLabel: 'Revisor'
      };
    }
    if (devBadge === 'tester') {
      return {
        rank: 'tester',
        motionLevel: 'seal-medium',
        priority: 91,
        title: 'Tester / QA',
        shortLabel: 'Tester'
      };
    }
    if (devBadge === 'docs') {
      return {
        rank: 'docs',
        motionLevel: 'seal-light',
        priority: 84,
        title: 'Documentação',
        shortLabel: 'Docs'
      };
    }
    if (devBadge === 'contributor') {
      return {
        rank: 'contributor',
        motionLevel: 'none',
        priority: 60,
        title: 'Contribuidor',
        shortLabel: 'Contrib.'
      };
    }

    return {
      rank: 'dev',
      motionLevel: 'seal-medium',
      priority: 96,
      title: 'Dev / Código',
      shortLabel: 'DEV'
    };
  }

  function createSealBadgeSvg(rank) {
    var wrap = el('span', 'tp-seal-emblem tp-seal-' + rank);
    wrap.setAttribute('aria-hidden', 'true');
    var svg = svgNode('svg', {
      viewBox: '0 0 28 28',
      width: 28,
      height: 28,
      fill: 'none',
      class: 'tp-seal-svg'
    });

    if (rank === 'owner') {
      svg.appendChild(svgNode('polygon', {
        points: '14,2 25,8.5 25,19.5 14,26 3,19.5 3,8.5',
        class: 'tp-seal-ring',
        stroke: 'currentColor',
        'stroke-width': 1.4
      }));
      svg.appendChild(svgNode('path', {
        d: 'M7.5 18.5L6.5 10.5L11 13.5L14 8L17 13.5L21.5 10.5L20.5 18.5H7.5Z',
        class: 'tp-seal-core',
        stroke: 'currentColor',
        'stroke-width': 1.6,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('line', {
        x1: 8.5, y1: 21, x2: 19.5, y2: 21,
        stroke: 'currentColor',
        'stroke-width': 1.6,
        'stroke-linecap': 'round'
      }));
    } else if (rank === 'legend') {
      svg.appendChild(svgNode('circle', {
        cx: 14, cy: 14, r: 11.5,
        class: 'tp-seal-orbit',
        stroke: 'currentColor',
        'stroke-width': 1.25,
        'stroke-dasharray': '3 3'
      }));
      svg.appendChild(svgNode('polygon', {
        points: '14,4.5 16.7,10.2 23,11 18.3,15.3 19.5,21.5 14,18.4 8.5,21.5 9.7,15.3 5,11 11.3,10.2',
        class: 'tp-seal-core',
        stroke: 'currentColor',
        'stroke-width': 1.5,
        'stroke-linejoin': 'round'
      }));
    } else if (rank === 'founder') {
      svg.appendChild(svgNode('polygon', {
        points: '14,2.5 24,10 20.5,24.5 7.5,24.5 4,10',
        class: 'tp-seal-ring',
        stroke: 'currentColor',
        'stroke-width': 1.35,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('polygon', {
        points: '14,7 20,14 14,21.5 8,14',
        class: 'tp-seal-core',
        stroke: 'currentColor',
        'stroke-width': 1.55,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('line', {
        x1: 14, y1: 7, x2: 14, y2: 21.5,
        class: 'tp-seal-beam',
        stroke: 'currentColor',
        'stroke-width': 1.25
      }));
    } else if (rank === 'guardian') {
      svg.appendChild(svgNode('circle', {
        cx: 14, cy: 14, r: 12,
        class: 'tp-seal-orbit',
        stroke: 'currentColor',
        'stroke-width': 1.2,
        'stroke-dasharray': '10 6'
      }));
      svg.appendChild(svgNode('path', {
        d: 'M14 5.5L20.5 8.5V14.2C20.5 18.2 17.7 21.4 14 22.8C10.3 21.4 7.5 18.2 7.5 14.2V8.5L14 5.5Z',
        class: 'tp-seal-core',
        stroke: 'currentColor',
        'stroke-width': 1.6,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('polyline', {
        points: '11.2,14.2 13.2,16.2 17.2,12',
        stroke: 'currentColor',
        'stroke-width': 1.6,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
    } else if (rank === 'builder') {
      svg.appendChild(svgNode('circle', {
        cx: 14, cy: 14, r: 10,
        class: 'tp-seal-gear',
        stroke: 'currentColor',
        'stroke-width': 2.2,
        'stroke-dasharray': '2.4 2.8'
      }));
      svg.appendChild(svgNode('polygon', {
        points: '14,8.5 19,14 14,19.5 9,14',
        class: 'tp-seal-core',
        stroke: 'currentColor',
        'stroke-width': 1.5,
        'stroke-linejoin': 'round'
      }));
    } else if (rank === 'maintainer') {
      svg.appendChild(svgNode('polygon', {
        points: '14,2.5 24.5,8.5 24.5,19.5 14,25.5 3.5,19.5 3.5,8.5',
        class: 'tp-seal-orbit',
        stroke: 'currentColor',
        'stroke-width': 1.35,
        'stroke-dasharray': '7 3'
      }));
      svg.appendChild(svgNode('polygon', {
        points: '14,7.5 19.5,14 14,20.5 8.5,14',
        class: 'tp-seal-core',
        stroke: 'currentColor',
        'stroke-width': 1.6,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('circle', {
        cx: 14, cy: 14, r: 2,
        fill: 'currentColor'
      }));
    } else if (rank === 'reviewer') {
      svg.appendChild(svgNode('path', {
        d: 'M3.5 14C6 9 9.7 6.8 14 6.8C18.3 6.8 22 9 24.5 14C22 19 18.3 21.2 14 21.2C9.7 21.2 6 19 3.5 14Z',
        class: 'tp-seal-ring',
        stroke: 'currentColor',
        'stroke-width': 1.45,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('circle', {
        cx: 14, cy: 14, r: 4.5,
        class: 'tp-seal-scan',
        stroke: 'currentColor',
        'stroke-width': 1.45
      }));
      svg.appendChild(svgNode('polyline', {
        points: '11.8,14.1 13.3,15.6 16.5,12.2',
        stroke: 'currentColor',
        'stroke-width': 1.55,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
    } else if (rank === 'tester') {
      svg.appendChild(svgNode('path', {
        d: 'M10.5 5H17.5M11.5 5V10.2L6.8 19.2C6.1 20.6 7.1 22.2 8.7 22.2H19.3C20.9 22.2 21.9 20.6 21.2 19.2L16.5 10.2V5',
        class: 'tp-seal-ring',
        stroke: 'currentColor',
        'stroke-width': 1.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('polyline', {
        points: '9.5,17.2 12,17.2 13.4,14.5 15,18.6 16.4,16.5 18.5,16.5',
        class: 'tp-seal-wave',
        stroke: 'currentColor',
        'stroke-width': 1.5,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
    } else if (rank === 'docs') {
      svg.appendChild(svgNode('path', {
        d: 'M6 6.5H12.5C13.3 6.5 14 7.2 14 8V21.5C14 20.7 13.3 20 12.5 20H6V6.5Z',
        stroke: 'currentColor',
        'stroke-width': 1.5,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('path', {
        d: 'M22 6.5H15.5C14.7 6.5 14 7.2 14 8V21.5C14 20.7 14.7 20 15.5 20H22V6.5Z',
        stroke: 'currentColor',
        'stroke-width': 1.5,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('line', {
        x1: 17.2, y1: 11, x2: 19.8, y2: 11,
        class: 'tp-seal-bookmark',
        stroke: 'currentColor',
        'stroke-width': 1.5,
        'stroke-linecap': 'round'
      }));
    } else if (rank === 'contributor') {
      svg.appendChild(svgNode('polygon', {
        points: '14,4 23,9 23,19 14,24 5,19 5,9',
        stroke: 'currentColor',
        'stroke-width': 1.45,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('polyline', {
        points: '10.5,14.2 13,16.7 17.8,11.6',
        stroke: 'currentColor',
        'stroke-width': 1.65,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
    } else if (rank === 'dev') {
      svg.appendChild(svgNode('rect', {
        x: 3, y: 4.5, width: 22, height: 19, rx: 4,
        class: 'tp-seal-ring',
        stroke: 'currentColor',
        'stroke-width': 1.35
      }));
      svg.appendChild(svgNode('polyline', {
        points: '9.5,11 6.5,14 9.5,17',
        stroke: 'currentColor',
        'stroke-width': 1.55,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('polyline', {
        points: '18.5,11 21.5,14 18.5,17',
        stroke: 'currentColor',
        'stroke-width': 1.55,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('line', {
        x1: 12.2, y1: 17.5, x2: 15.8, y2: 10.5,
        class: 'tp-seal-cursor',
        stroke: 'currentColor',
        'stroke-width': 1.6,
        'stroke-linecap': 'round'
      }));
    } else if (rank === 'booster') {
      svg.appendChild(svgNode('polyline', {
        points: '8,13.5 14,7.5 20,13.5',
        class: 'tp-seal-chev-top',
        stroke: 'currentColor',
        'stroke-width': 1.85,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('polyline', {
        points: '8,19.5 14,13.5 20,19.5',
        class: 'tp-seal-chev-bot',
        stroke: 'currentColor',
        'stroke-width': 1.85,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }));
    } else if (rank === 'spark') {
      svg.appendChild(svgNode('polygon', {
        points: '15.5,4 8,15 13.5,15 12,24 20.5,12.5 14.8,12.5',
        class: 'tp-seal-core',
        stroke: 'currentColor',
        'stroke-width': 1.65,
        'stroke-linejoin': 'round'
      }));
    } else {
      svg.appendChild(svgNode('path', {
        d: 'M7 13H18.5V17.5C18.5 20.3 16.2 22.5 13.4 22.5H12.1C9.3 22.5 7 20.3 7 17.5V13Z',
        stroke: 'currentColor',
        'stroke-width': 1.55,
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgNode('path', {
        d: 'M18.5 14H20.3C21.5 14 22.5 15 22.5 16.2C22.5 17.4 21.5 18.4 20.3 18.4H18.5',
        stroke: 'currentColor',
        'stroke-width': 1.5,
        'stroke-linecap': 'round'
      }));
      svg.appendChild(svgNode('path', {
        d: 'M10.5 9.5C10.5 8 11.8 7.5 11.8 6',
        class: 'tp-seal-steam',
        stroke: 'currentColor',
        'stroke-width': 1.45,
        'stroke-linecap': 'round'
      }));
      svg.appendChild(svgNode('path', {
        d: 'M15 9.5C15 8 16.3 7.5 16.3 6',
        class: 'tp-seal-steam tp-seal-steam-2',
        stroke: 'currentColor',
        'stroke-width': 1.45,
        'stroke-linecap': 'round'
      }));
    }

    wrap.appendChild(svg);
    return wrap;
  }

  function renderEmptyState(mode) {
    if (!grid) return;
    grid.replaceChildren();
    var card = el('div', 'sponsor-empty');
    if (mode === 'contributors') {
      card.appendChild(el('h3', 'sponsor-empty-title', 'Nenhum contribuidor listado ainda'));
      card.appendChild(
        el(
          'p',
          'sponsor-empty-desc',
          'Quem envia código, shaders ou documentação para o Termprism aparece aqui com selo exclusivo.'
        )
      );
      var guideCta = el('a', 'btn-secondary', 'Ver guia de contribuição');
      guideCta.href = 'guia.html';
      card.appendChild(guideCta);
    } else {
      card.appendChild(el('h3', 'sponsor-empty-title', 'Ainda não há patrocinadores por aqui'));
      card.appendChild(
        el(
          'p',
          'sponsor-empty-desc',
          'Seja o primeiro a apoiar o Termprism no GitHub Sponsors. Cada plano desbloqueia um selo único e animado direto no mural.'
        )
      );
      var cta = el('a', 'btn-primary', 'Patrocinar o projeto');
      cta.href = SPONSOR_URL;
      cta.target = '_blank';
      cta.rel = 'noopener noreferrer';
      cta.setAttribute('data-open-sponsor-card', '');
      card.appendChild(cta);
    }
    grid.appendChild(card);
  }

  function renderSponsorInviteCard() {
    var box = el('article', 'sponsor-card sponsor-invite-card');
    var head = el('div', 'sponsor-invite-head');
    head.appendChild(createSealBadgeSvg('legend'));
    var titleWrap = el('div', 'sponsor-identity');
    titleWrap.appendChild(el('strong', 'sponsor-name', 'Seja o primeiro patrocinador'));
    titleWrap.appendChild(el('span', 'sponsor-handle', 'Selos únicos para cada plano'));
    head.appendChild(titleWrap);
    box.appendChild(head);
    box.appendChild(
      el(
        'p',
        'sponsor-invite-copy',
        'Planos básicos, médios, únicos e legado ganham selos próprios no mural.'
      )
    );
    var cta = el('a', 'btn-primary sponsor-invite-btn', 'Patrocinar o projeto');
    cta.href = SPONSOR_URL;
    cta.target = '_blank';
    cta.rel = 'noopener noreferrer';
    cta.setAttribute('data-open-sponsor-card', '');
    box.appendChild(cta);
    return box;
  }

  function renderPersonalBanner(item, authUser) {
    var login = item.login || (authUser && authUser.handle ? authUser.handle : 'apoiador');
    var name = item.name || (authUser && authUser.displayName ? authUser.displayName : login);
    var profileUrl = safeHttpsUrl(item.profileUrl, 'https://github.com/' + encodeURIComponent(login));
    var avatarUrl = safeHttpsUrl(item.avatarUrl, safeHttpsUrl(authUser && authUser.photoURL, ''));
    var seal = item.seal || resolveSealSpec(item);
    var amount = typeof item.amountUsd === 'number' && Number.isFinite(item.amountUsd) && item.amountUsd > 0
      ? '$' + item.amountUsd
      : '';
    var kindLabel = item.isOneTime === true ? 'Pagamento único' : 'Apoio mensal';
    var dateStr = formatDate(item.createdAt);

    var banner = el('article', 'sponsor-personal-banner');
    banner.setAttribute('data-tier', seal.rank);
    banner.setAttribute('aria-label', 'Destaque pessoal do patrocinador ' + name);

    var left = el('div', 'sponsor-personal-main');
    appendAvatar(
      left,
      avatarUrl,
      'Foto de perfil de @' + login,
      'sponsor-personal-avatar',
      'sponsor-personal-avatar sponsor-avatar-fallback',
      login.slice(0, 1).toUpperCase(),
      64
    );

    var copy = el('div', 'sponsor-personal-copy');
    copy.appendChild(el('span', 'sponsor-personal-kicker', 'Você é patrocinador · em destaque para sua conta'));
    copy.appendChild(el('h3', 'sponsor-personal-title', 'Obrigado, ' + name + ' (@' + login + ')!'));
    copy.appendChild(
      el(
        'p',
        'sponsor-personal-desc',
        'Seu apoio ajuda a manter o Termprism aberto, rápido e evoluindo. Este banner exclusivo aparece no topo só para você.'
      )
    );

    var metaRow = el('div', 'sponsor-personal-meta');
    metaRow.appendChild(el('span', '', dateStr ? kindLabel + ' · ' + dateStr : kindLabel));
    var sep = el('span', 'sponsor-personal-sep', '·');
    sep.setAttribute('aria-hidden', 'true');
    metaRow.appendChild(sep);
    var link = el('a', 'sponsor-personal-link', 'Ver perfil no GitHub ↗');
    link.href = profileUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    metaRow.appendChild(link);
    copy.appendChild(metaRow);
    left.appendChild(copy);
    banner.appendChild(left);

    var side = el('div', 'sponsor-personal-tier');
    side.appendChild(createSealBadgeSvg(seal.rank));
    side.appendChild(el('span', 'sponsor-personal-tier-tag', 'Seu selo'));
    side.appendChild(el('strong', 'sponsor-tier-label', seal.title));
    if (amount) {
      side.appendChild(el('span', 'sponsor-personal-amount', item.isOneTime === true ? amount : amount + '/mês'));
    }
    banner.appendChild(side);

    return banner;
  }

  function createOwnerHsrFx() {
    var fx = el('div', 'tp-owner-fx');
    fx.setAttribute('aria-hidden', 'true');

    fx.appendChild(el('span', 'tp-owner-nebula'));
    fx.appendChild(el('span', 'tp-owner-ring tp-owner-ring-a'));
    fx.appendChild(el('span', 'tp-owner-ring tp-owner-ring-b'));
    fx.appendChild(el('span', 'tp-owner-slash tp-owner-slash-a'));
    fx.appendChild(el('span', 'tp-owner-slash tp-owner-slash-b'));

    var burst = el('span', 'tp-owner-burst');
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('class', 'tp-owner-star-svg');
    svg.setAttribute('focusable', 'false');
    var outerStar = document.createElementNS(ns, 'path');
    outerStar.setAttribute('d', 'M60 4 C64 40 80 56 116 60 C80 64 64 80 60 116 C56 80 40 64 4 60 C40 56 56 40 60 4 Z');
    outerStar.setAttribute('class', 'tp-owner-star-outer');
    var innerStar = document.createElementNS(ns, 'path');
    innerStar.setAttribute('d', 'M60 28 C62.5 47 73 57.5 92 60 C73 62.5 62.5 73 60 92 C57.5 73 47 62.5 28 60 C47 57.5 57.5 47 60 28 Z');
    innerStar.setAttribute('class', 'tp-owner-star-inner');
    var coreDot = document.createElementNS(ns, 'circle');
    coreDot.setAttribute('cx', '60');
    coreDot.setAttribute('cy', '60');
    coreDot.setAttribute('r', '5.5');
    coreDot.setAttribute('class', 'tp-owner-star-core');
    svg.appendChild(outerStar);
    svg.appendChild(innerStar);
    svg.appendChild(coreDot);
    burst.appendChild(svg);
    fx.appendChild(burst);

    var sparks = el('span', 'tp-owner-sparks');
    for (var i = 1; i <= 8; i++) {
      sparks.appendChild(el('i', 'tp-owner-spark tp-spark-' + i));
    }
    fx.appendChild(sparks);
    return fx;
  }

  function attachOwnerHsrFx(card) {
    card.appendChild(createOwnerHsrFx());
    var burstTimer = null;
    var lastTriggerAt = 0;
    function triggerBurst() {
      if (prefersReducedMotion()) return;
      var now = Date.now();
      if (now - lastTriggerAt < 550) return;
      lastTriggerAt = now;
      card.classList.remove('is-bursting');
      // Force tiny reflow only on explicit user interaction to replay anime burst cleanly
      void card.offsetWidth;
      card.classList.add('is-bursting');
      if (burstTimer) window.clearTimeout(burstTimer);
      burstTimer = window.setTimeout(function () {
        card.classList.remove('is-bursting');
        burstTimer = null;
      }, 1300);
    }
    card.addEventListener('pointerenter', triggerBurst);
    card.addEventListener('click', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('a')) return;
      triggerBurst();
    });
  }

  function renderMuralCard(item) {
    var login = item.login || 'membro';
    var name = item.name || login;
    var profileUrl = safeHttpsUrl(item.profileUrl, 'https://github.com/' + encodeURIComponent(login));
    var avatarUrl = safeHttpsUrl(item.avatarUrl, 'https://github.com/' + encodeURIComponent(login) + '.png?size=96');
    var seal = item.seal || resolveSealSpec(item);
    var amount = typeof item.amountUsd === 'number' && Number.isFinite(item.amountUsd) && item.amountUsd > 0
      ? '$' + item.amountUsd
      : '';

    var card = el('article', 'sponsor-card');
    card.setAttribute('data-tier', seal.rank);
    card.setAttribute('data-motion', seal.motionLevel);
    card.setAttribute('data-login', login.toLowerCase());
    var fxKey = 'none';
    if (window.tpCardFx && typeof window.tpCardFx.resolveEffectiveFx === 'function') {
      fxKey = window.tpCardFx.resolveEffectiveFx(item, seal);
    } else if (seal.rank === 'owner') {
      fxKey = 'hsr';
    }
    if (fxKey !== 'none') {
      if (window.tpCardFx && typeof window.tpCardFx.applyCardFx === 'function') {
        window.tpCardFx.applyCardFx(card, fxKey);
      } else {
        attachOwnerHsrFx(card);
      }
    }

    var head = el('div', 'sponsor-card-head');
    appendAvatar(
      head,
      avatarUrl,
      'Foto de perfil de @' + login,
      'sponsor-avatar',
      'sponsor-avatar sponsor-avatar-fallback',
      login.slice(0, 1).toUpperCase(),
      48
    );

    var identity = el('div', 'sponsor-identity');
    var nameLink = el('a', 'sponsor-name', name);
    nameLink.href = profileUrl;
    nameLink.target = '_blank';
    nameLink.rel = 'noopener noreferrer';
    identity.appendChild(nameLink);
    identity.appendChild(el('span', 'sponsor-handle', '@' + login));
    head.appendChild(identity);
    card.appendChild(head);

    var tierBox = el('div', 'sponsor-tier-box');
    var sealRow = el('div', 'sponsor-seal-wrap');
    var sealEl = createSealBadgeSvg(seal.rank);
    if (!item.isSponsor && window.tpCardFx && typeof window.tpCardFx.applySealAnim === 'function') {
      window.tpCardFx.applySealAnim(sealEl, item.sealAnim || 'auto');
    }
    sealRow.appendChild(sealEl);
    sealRow.appendChild(el('span', 'sponsor-tier-label', seal.title));
    tierBox.appendChild(sealRow);
    if (amount) {
      tierBox.appendChild(el('span', 'sponsor-tier-amount', item.isOneTime === true ? amount : amount + '/m'));
    }
    card.appendChild(tierBox);

    var footerMeta = el('div', 'sponsor-card-footer');
    if (item.isOwner && item.devRole) {
      footerMeta.appendChild(el('p', 'sponsor-meta', item.devRole));
    } else if (item.isSponsor && item.isContributor && item.devRole) {
      footerMeta.appendChild(el('p', 'sponsor-meta', 'Patrocinador · ' + item.devRole));
    } else if (item.isSponsor) {
      var kindLabel = item.isOneTime === true ? 'Pagamento único' : 'Apoio mensal';
      var dateStr = formatDate(item.createdAt);
      footerMeta.appendChild(el('p', 'sponsor-meta', dateStr ? kindLabel + ' · ' + dateStr : kindLabel));
    } else {
      footerMeta.appendChild(el('p', 'sponsor-meta', item.devRole || 'Contribuidor de código'));
    }

    var highlightUrl = safeHttpsUrl(item.highlightUrl, '');
    if (highlightUrl) {
      var commitsLink = el('a', 'sponsor-personal-link sponsor-contrib-link', 'Ver contribuições ↗');
      commitsLink.href = highlightUrl;
      commitsLink.target = '_blank';
      commitsLink.rel = 'noopener noreferrer';
      footerMeta.appendChild(commitsLink);
    }
    card.appendChild(footerMeta);

    return card;
  }

  function parseSimulationOptions() {
    try {
      var params = new URLSearchParams(window.location.search || '');
      var raw = params.get('simular');
      if (raw === null || raw === '' || raw === '0' || raw === 'false') {
        return { enabled: false, count: 0, forceBanner: false };
      }
      var parsed = parseInt(raw, 10);
      var count = Number.isFinite(parsed) && parsed > 1 ? Math.min(parsed, 24) : 10;
      var forceBanner = params.get('banner') === '1' || params.get('banner') === 'true';
      return { enabled: true, count: count, forceBanner: forceBanner };
    } catch (_err) {
      return { enabled: false, count: 0, forceBanner: false };
    }
  }

  var simOptions = parseSimulationOptions();
  var simNoticeEl = null;

  var DEMO_PROFILES = [
    { login: 'bia_term', name: 'Beatriz Alves', tierName: 'Patrocinador Legado', amountUsd: 30, isOneTime: false },
    { login: 'diego_wasm', name: 'Diego Pereira', tierName: 'Patrono Fundador', amountUsd: 25, isOneTime: true },
    { login: 'ana_demo', name: 'Ana Souza', tierName: 'Guardião do Núcleo', amountUsd: 12, isOneTime: false },
    { login: 'julia_nix', name: 'Júlia Ferreira', tierName: 'Construtor de Recursos', amountUsd: 10, isOneTime: true },
    { login: 'lucas_dev', name: 'Lucas Mendes', tierName: 'Impulsionador', amountUsd: 5, isOneTime: false },
    { login: 'rafael_sh', name: 'Rafael Lima', tierName: 'Apoio Rápido', amountUsd: 3, isOneTime: true },
    { login: 'mari_codes', name: 'Mariana Costa', tierName: 'Apoiador', amountUsd: 2, isOneTime: false },
    { login: 'bruno_tty', name: 'Bruno Dias', tierName: 'Guardião do Núcleo', amountUsd: 12, isOneTime: false },
    { login: 'camila_ux', name: 'Camila Oliveira', tierName: 'Construtor de Recursos', amountUsd: 10, isOneTime: true },
    { login: 'pedro_c99', name: 'Pedro Rocha', tierName: 'Impulsionador', amountUsd: 5, isOneTime: false },
    { login: 'tiago_git', name: 'Tiago Santos', tierName: 'Apoio Rápido', amountUsd: 3, isOneTime: true },
    { login: 'sofia_oss', name: 'Sofia Martins', tierName: 'Apoiador', amountUsd: 2, isOneTime: false }
  ];

  var DEMO_DEVS = [
    {
      login: 'helena_core',
      name: 'Helena Duarte',
      badge: 'maintainer',
      role: 'Co-mantenedora & CI Multiplataforma',
      highlightUrl: 'https://github.com/inrryoff/Termprism/commits/main'
    },
    {
      login: 'caio_shaders',
      name: 'Caio Ribeiro',
      badge: 'code',
      role: 'Shaders Q16.16 & LUTs',
      highlightUrl: 'https://github.com/inrryoff/Termprism/commits/main'
    },
    {
      login: 'marcos_review',
      name: 'Marcos Tavares',
      badge: 'reviewer',
      role: 'Revisão de C11 & Segurança',
      highlightUrl: 'https://github.com/inrryoff/Termprism/pulls'
    },
    {
      login: 'lara_qa',
      name: 'Lara Nunes',
      badge: 'tester',
      role: 'Testes Termux, Android & WASM',
      highlightUrl: 'https://github.com/inrryoff/Termprism/actions'
    },
    {
      login: 'gabriel_docs',
      name: 'Gabriel Mota',
      badge: 'docs',
      role: 'Guia de Uso & Exemplos CLI',
      highlightUrl: 'https://github.com/inrryoff/Termprism/commits/main'
    },
    {
      login: 'nina_issue',
      name: 'Nina Campos',
      badge: 'contributor',
      role: 'Bug Report #42 · Fallback TrueColor',
      highlightUrl: 'https://github.com/inrryoff/Termprism/issues'
    }
  ];

  function buildSimulatedSponsors(baseData, authUser) {
    var total = simOptions.count;
    var items = [];
    var nowMs = Date.now();
    var tiers = baseData && Array.isArray(baseData.tiers) ? baseData.tiers : [];
    var pickTier = function (idx, fallback) {
      if (!tiers.length) return fallback;
      var ordered = tiers.slice().sort(function (a, b) {
        return (b.amountUsd || 0) - (a.amountUsd || 0);
      });
      var t = ordered[idx % ordered.length];
      if (!t || typeof t !== 'object') return fallback;
      return {
        tierName: typeof t.title === 'string' && t.title.trim() ? t.title.trim() : fallback.tierName,
        amountUsd: typeof t.amountUsd === 'number' && t.amountUsd > 0 ? t.amountUsd : fallback.amountUsd,
        isOneTime: t.isOneTime === true
      };
    };

    var userHandle = authUser && typeof authUser.handle === 'string' ? authUser.handle.trim() : '';
    var userName = authUser && typeof authUser.displayName === 'string' ? authUser.displayName.trim() : '';
    var userPhoto = authUser ? safeHttpsUrl(authUser.photoURL, '') : '';
    var activeSimUser = null;

    if (userHandle && userHandle.toLowerCase() !== OWNER_LOGIN) {
      var userTier = pickTier(2, { tierName: 'Guardião do Núcleo', amountUsd: 12, isOneTime: false });
      items.push({
        login: userHandle,
        name: userName || userHandle,
        avatarUrl: userPhoto,
        profileUrl: 'https://github.com/' + encodeURIComponent(userHandle),
        tierName: userTier.tierName,
        amountUsd: userTier.amountUsd,
        isOneTime: userTier.isOneTime,
        createdAt: new Date(nowMs - 2 * 86400000).toISOString()
      });
      activeSimUser = { handle: userHandle, displayName: userName || userHandle, photoURL: userPhoto };
    } else if (simOptions.forceBanner) {
      var demoTier = pickTier(0, { tierName: 'Patrocinador Legado', amountUsd: 30, isOneTime: false });
      items.push({
        login: 'voce_demo',
        name: 'Seu Perfil (demo)',
        avatarUrl: '',
        profileUrl: SPONSOR_URL,
        tierName: demoTier.tierName,
        amountUsd: demoTier.amountUsd,
        isOneTime: demoTier.isOneTime,
        createdAt: new Date(nowMs - 86400000).toISOString()
      });
      activeSimUser = { handle: 'voce_demo', displayName: 'Seu Perfil (demo)', photoURL: '' };
    }

    for (var i = 0; items.length < total; i++) {
      var base = DEMO_PROFILES[i % DEMO_PROFILES.length];
      var suffix = i >= DEMO_PROFILES.length ? '_' + (Math.floor(i / DEMO_PROFILES.length) + 1) : '';
      var tier = pickTier(i, base);
      var login = base.login + suffix;
      items.push({
        login: login,
        name: base.name + (suffix ? ' #' + (Math.floor(i / DEMO_PROFILES.length) + 1) : ''),
        avatarUrl: '',
        profileUrl: SPONSOR_URL,
        tierName: tier.tierName,
        amountUsd: tier.amountUsd,
        isOneTime: tier.isOneTime,
        createdAt: new Date(nowMs - (i + 3) * 86400000).toISOString()
      });
    }

    return {
      list: items,
      overrideAuthUser: activeSimUser
    };
  }

  function ensureSimNotice() {
    if (!simOptions.enabled || !grid || !grid.parentNode) return;
    if (simNoticeEl) return;
    simNoticeEl = el('div', 'sponsor-sim-notice');
    simNoticeEl.setAttribute('role', 'status');
    simNoticeEl.appendChild(
      el('span', 'sponsor-sim-text', 'Modo de simulação ativo (' + simOptions.count + ' apoiadores + contribuidores fictícios apenas para testar os selos — nenhum dado real foi alterado).')
    );
    var exitLink = el('a', 'sponsor-sim-exit', 'Sair da simulação');
    exitLink.href = window.location.pathname || './patrocinadores';
    simNoticeEl.appendChild(exitLink);
    grid.parentNode.insertBefore(simNoticeEl, grid);
  }

  function mergeCommunityEntries(sponsorsList, contributorsList) {
    var byKey = Object.create(null);
    var ordered = [];

    function upsert(loginRaw) {
      var clean = typeof loginRaw === 'string' && loginRaw.trim() ? loginRaw.trim() : 'membro';
      var key = clean.toLowerCase();
      if (!byKey[key]) {
        byKey[key] = {
          login: clean,
          name: clean,
          avatarUrl: 'https://github.com/' + encodeURIComponent(clean) + '.png?size=96',
          profileUrl: 'https://github.com/' + encodeURIComponent(clean),
          isOwner: key === OWNER_LOGIN,
          isSponsor: false,
          isContributor: false,
          tierName: '',
          amountUsd: 0,
          isOneTime: false,
          createdAt: '',
          devBadge: '',
          devRole: '',
          cardFx: '',
          sealAnim: '',
          highlightUrl: ''
        };
        ordered.push(byKey[key]);
      }
      return byKey[key];
    }

    contributorsList.forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      var entry = upsert(c.login || 'dev');
      entry.isContributor = true;
      if (typeof c.badge === 'string' && c.badge.trim()) {
        entry.devBadge = c.badge.trim().toLowerCase();
        if (entry.devBadge === 'owner') entry.isOwner = true;
      } else {
        entry.devBadge = entry.isOwner ? 'owner' : 'code';
      }
      if (typeof c.name === 'string' && c.name.trim()) entry.name = c.name.trim();
      if (typeof c.avatarUrl === 'string' && c.avatarUrl.trim()) entry.avatarUrl = c.avatarUrl.trim();
      if (typeof c.profileUrl === 'string' && c.profileUrl.trim()) entry.profileUrl = c.profileUrl.trim();
      if (typeof c.role === 'string' && c.role.trim()) entry.devRole = c.role.trim();
      if (typeof c.cardFx === 'string' && c.cardFx.trim()) entry.cardFx = c.cardFx.trim().toLowerCase();
      if (typeof c.sealAnim === 'string' && c.sealAnim.trim()) entry.sealAnim = c.sealAnim.trim().toLowerCase();
      if (typeof c.highlightUrl === 'string' && c.highlightUrl.trim()) entry.highlightUrl = c.highlightUrl.trim();
    });

    sponsorsList.forEach(function (s) {
      if (!s || typeof s !== 'object') return;
      var entry = upsert(s.login || 'apoiador');
      entry.isSponsor = true;
      if (typeof s.name === 'string' && s.name.trim()) entry.name = s.name.trim();
      if (typeof s.avatarUrl === 'string') entry.avatarUrl = s.avatarUrl;
      if (typeof s.profileUrl === 'string' && s.profileUrl.trim()) entry.profileUrl = s.profileUrl.trim();
      if (typeof s.tierName === 'string' && s.tierName.trim()) entry.tierName = s.tierName.trim();
      if (typeof s.amountUsd === 'number' && Number.isFinite(s.amountUsd)) entry.amountUsd = s.amountUsd;
      entry.isOneTime = s.isOneTime === true;
      if (typeof s.createdAt === 'string' && s.createdAt.trim()) entry.createdAt = s.createdAt.trim();
    });

    ordered.forEach(function (entry, idx) {
      entry.seal = resolveSealSpec(entry);
      entry._idx = idx;
    });

    ordered.sort(function (a, b) {
      var diff = (b.seal.priority || 0) - (a.seal.priority || 0);
      if (diff !== 0) return diff;
      if (b.amountUsd !== a.amountUsd) return b.amountUsd - a.amountUsd;
      return a._idx - b._idx;
    });

    return ordered;
  }

  function renderMural() {
    var data = lastSponsorsData || { sponsors: [], tiers: [] };
    var authUser = getAuthUser();
    var sponsorsList;
    var remoteContribs = Array.isArray(lastContributorsData.contributors)
      ? lastContributorsData.contributors.slice()
      : [];
    var contributorsList = Array.isArray(firestoreContributors) && firestoreContributors.length > 0
      ? firestoreContributors.slice()
      : remoteContribs;

    if (simOptions.enabled) {
      ensureSimNotice();
      var sim = buildSimulatedSponsors(data, authUser);
      sponsorsList = sim.list;
      if (sim.overrideAuthUser) {
        authUser = sim.overrideAuthUser;
      }
      var hasOwner = contributorsList.some(function (c) {
        return c && typeof c.login === 'string' && c.login.trim().toLowerCase() === OWNER_LOGIN;
      });
      if (!hasOwner) {
        contributorsList.unshift({
          login: OWNER_LOGIN,
          name: 'inrryoff',
          role: 'Criador & Mantenedor (C11 / WASM / Site)',
          avatarUrl: 'https://github.com/inrryoff.png?size=96',
          profileUrl: 'https://github.com/inrryoff',
          highlightUrl: 'https://github.com/inrryoff/Termprism/commits/main'
        });
      }
      DEMO_DEVS.forEach(function (d) {
        var exists = contributorsList.some(function (c) {
          return c && c.login && c.login.toLowerCase() === d.login.toLowerCase();
        });
        if (!exists) contributorsList.push(d);
      });
    } else {
      sponsorsList = Array.isArray(data.sponsors) ? data.sponsors.filter(function (item) {
        return item && typeof item === 'object';
      }) : [];
    }

    var merged = mergeCommunityEntries(sponsorsList, contributorsList);
    var sponsorCount = merged.filter(function (e) { return e.isSponsor; }).length;
    var devCount = merged.filter(function (e) { return e.isContributor; }).length;

    if (statusEl) {
      if (simOptions.enabled) {
        statusEl.textContent = sponsorCount + ' patrocinadores · ' + devCount + ' contribuidores (simulação visual)';
      } else if (sponsorCount === 0 && devCount > 0) {
        statusEl.textContent = devCount === 1
          ? 'Criador e mantenedor em destaque · seja o primeiro patrocinador'
          : devCount + ' contribuidores no projeto · seja o primeiro patrocinador';
      } else if (sponsorCount === 0) {
        statusEl.textContent = 'Nenhum patrocinador ainda';
      } else {
        var sWord = sponsorCount === 1 ? '1 patrocinador' : sponsorCount + ' patrocinadores';
        var cWord = devCount === 1 ? '1 contribuidor' : devCount + ' contribuidores';
        statusEl.textContent = devCount > 0 ? sWord + ' · ' + cWord : sWord + ' apoiando o projeto';
      }
    }

    if (updatedEl) {
      if (simOptions.enabled) {
        updatedEl.textContent = 'Dados fictícios · não salvos';
      } else if (data && data.updatedAt) {
        var formatted = formatDate(data.updatedAt);
        if (formatted) {
          updatedEl.textContent = 'Atualizado em ' + formatted;
        }
      }
    }

    if (!grid) return;

    var filtered = merged.filter(function (entry) {
      if (activeMuralFilter === 'sponsors') return entry.isSponsor;
      if (activeMuralFilter === 'contributors') return entry.isContributor || entry.isOwner;
      return true;
    });

    var authHandle = authUser && typeof authUser.handle === 'string'
      ? authUser.handle.trim().toLowerCase()
      : '';

    var personalMatch = null;
    var others = [];
    filtered.forEach(function (entry) {
      var loginLower = entry.login.toLowerCase();
      if (!personalMatch && entry.isSponsor && authHandle && loginLower === authHandle) {
        personalMatch = entry;
      } else {
        others.push(entry);
      }
    });

    lastRenderedAuthHandle = authHandle;
    lastRenderedPersonalLogin = personalMatch ? personalMatch.login.toLowerCase() : '';

    if (!personalMatch && others.length === 0) {
      if (lastEmptyMode !== activeMuralFilter || grid.querySelector('.sponsor-empty') === null) {
        muralNodeMap = Object.create(null);
        renderEmptyState(activeMuralFilter);
        lastEmptyMode = activeMuralFilter;
      }
      return;
    }
    lastEmptyMode = '';

    // Keyed DOM reconciliation: keep unchanged cards & avatar <img> nodes intact
    // so contributors never blink, reload, or restart animations on refresh.
    var desired = [];
    if (personalMatch) {
      var pSeal = personalMatch.seal || resolveSealSpec(personalMatch);
      desired.push({
        key: 'personal:' + personalMatch.login.toLowerCase(),
        sig: 'p|' + entryCardSignature(personalMatch, pSeal) + '|' + (authUser && authUser.photoURL || ''),
        build: function () { return renderPersonalBanner(personalMatch, authUser); }
      });
    }
    others.forEach(function (entry) {
      var seal = entry.seal || resolveSealSpec(entry);
      desired.push({
        key: 'card:' + entry.login.toLowerCase(),
        sig: 'c|' + entryCardSignature(entry, seal),
        build: function () { return renderMuralCard(entry); }
      });
    });
    if (activeMuralFilter === 'all' && sponsorCount === 0 && !simOptions.enabled) {
      desired.push({
        key: 'invite',
        sig: 'invite:v1',
        build: renderSponsorInviteCard
      });
    }

    // Clear non-card placeholder nodes (e.g. initial loading message or empty box)
    Array.prototype.slice.call(grid.children).forEach(function (child) {
      if (!child.getAttribute || !child.getAttribute('data-mural-key')) {
        child.remove();
      }
    });

    var nextMap = Object.create(null);
    var seenKeys = Object.create(null);
    var desiredNodes = [];
    desired.forEach(function (spec) {
      if (seenKeys[spec.key]) return;
      seenKeys[spec.key] = true;
      var cached = muralNodeMap[spec.key];
      if (cached && cached.sig === spec.sig && cached.node) {
        nextMap[spec.key] = cached;
        desiredNodes.push(cached.node);
        return;
      }
      // Remove o nó antigo quando a assinatura do mesmo card muda
      if (cached && cached.node && cached.node.parentNode === grid) {
        cached.node.remove();
      }
      var node = spec.build();
      node.setAttribute('data-mural-key', spec.key);
      nextMap[spec.key] = { node: node, sig: spec.sig };
      desiredNodes.push(node);
    });

    Object.keys(muralNodeMap).forEach(function (oldKey) {
      var prev = muralNodeMap[oldKey];
      var next = nextMap[oldKey];
      if (prev && prev.node && prev.node.parentNode === grid && (!next || next.node !== prev.node)) {
        prev.node.remove();
      }
    });

    desiredNodes.forEach(function (node, idx) {
      var currentAtIdx = grid.children[idx];
      if (currentAtIdx !== node) {
        grid.insertBefore(node, currentAtIdx || null);
      }
    });

    // Garante que nenhum nó órfão/duplicado permaneça no grid
    while (grid.children.length > desiredNodes.length) {
      var extra = grid.lastElementChild || grid.lastChild;
      if (!extra) break;
      extra.remove();
    }
    muralNodeMap = nextMap;
  }

  function renderTiersEmpty() {
    if (!tiersGrid) return;
    tiersGrid.replaceChildren();
    var box = el('div', 'sponsor-empty');
    box.appendChild(el('h3', 'sponsor-empty-title', 'Nenhum plano encontrado nesta categoria'));
    box.appendChild(
      el(
        'p',
        'sponsor-empty-desc',
        'Os planos são sincronizados automaticamente do GitHub Sponsors. Você também pode conferir todas as opções diretamente lá.'
      )
    );
    var cta = el('a', 'btn-primary', 'Abrir no GitHub Sponsors');
    cta.href = SPONSOR_URL;
    cta.target = '_blank';
    cta.rel = 'noopener noreferrer';
    box.appendChild(cta);
    tiersGrid.appendChild(box);
  }

  function renderTierCard(item) {
    var amount = typeof item.amountUsd === 'number' && Number.isFinite(item.amountUsd) && item.amountUsd > 0
      ? '$' + item.amountUsd
      : '';
    var isOneTime = item.isOneTime === true;
    var kindLabel = isOneTime ? 'Único' : 'Mensal';
    var priceLabel = isOneTime ? amount : (amount ? amount + '/mês' : '');
    var rawTitle = typeof item.title === 'string' && item.title.trim() ? item.title.trim() : 'Apoio ao Termprism';
    var seal = resolveSealSpec({
      isSponsor: true,
      tierName: rawTitle,
      amountUsd: item.amountUsd,
      isOneTime: isOneTime
    });
    var description = typeof item.description === 'string' ? item.description.trim() : '';
    var fallbackUrl = SPONSOR_URL + '?frequency=' + (isOneTime ? 'one-time' : 'recurring');
    var href = safeHttpsUrl(item.url, fallbackUrl);

    var card = el('a', 'sponsor-tier-card');
    card.setAttribute('data-tier', seal.rank);
    card.setAttribute('data-motion', seal.motionLevel);
    card.href = href;
    card.target = '_blank';
    card.rel = 'noopener noreferrer';

    var top = el('div', 'sponsor-tier-top');
    top.appendChild(el('span', 'sponsor-tier-price', priceLabel || 'Apoiar'));
    top.appendChild(el('span', 'sponsor-tier-kind', kindLabel));
    card.appendChild(top);

    var titleRow = el('div', 'sponsor-tier-title-row');
    titleRow.appendChild(createSealBadgeSvg(seal.rank));
    titleRow.appendChild(el('h3', '', seal.title));
    card.appendChild(titleRow);

    if (description) {
      card.appendChild(el('p', '', description));
    }

    return card;
  }

  function renderTiers() {
    if (!tiersGrid) return;
    var filtered = allTiers.filter(function (item) {
      if (!item || typeof item !== 'object') return false;
      if (activeTierFilter === 'recurring') return item.isOneTime !== true;
      if (activeTierFilter === 'one-time') return item.isOneTime === true;
      return true;
    });

    if (tiersSubEl) {
      if (allTiers.length === 0) {
        tiersSubEl.textContent = 'Planos gerenciados diretamente no GitHub Sponsors.';
      } else {
        var recurringCount = allTiers.filter(function (t) { return t && t.isOneTime !== true; }).length;
        var oneTimeCount = allTiers.length - recurringCount;
        tiersSubEl.textContent =
          'Sincronizados automaticamente do GitHub Sponsors (' +
          recurringCount + ' mensais · ' + oneTimeCount + ' únicos) — cada um libera seu selo próprio no mural.';
      }
    }

    if (filtered.length === 0) {
      if (lastTiersSig !== 'empty:' + activeTierFilter) {
        lastTiersSig = 'empty:' + activeTierFilter;
        renderTiersEmpty();
      }
      return;
    }

    var nextTiersSig = activeTierFilter + ':' + safeJsonStringify(filtered);
    if (nextTiersSig === lastTiersSig) return;
    lastTiersSig = nextTiersSig;

    tiersGrid.replaceChildren();
    var frag = document.createDocumentFragment();
    filtered.forEach(function (item) {
      frag.appendChild(renderTierCard(item));
    });
    tiersGrid.appendChild(frag);
  }

  Array.prototype.forEach.call(tierFilterButtons, function (btn) {
    btn.addEventListener('click', function () {
      var mode = btn.getAttribute('data-tier-filter') || 'all';
      activeTierFilter = mode;
      Array.prototype.forEach.call(tierFilterButtons, function (other) {
        var selected = other === btn;
        other.classList.toggle('is-active', selected);
        other.setAttribute('aria-pressed', selected ? 'true' : 'false');
      });
      renderTiers();
    });
  });

  function setMuralFilter(mode) {
    activeMuralFilter = mode || 'all';
    Array.prototype.forEach.call(muralFilterButtons, function (other) {
      var selected = (other.getAttribute('data-mural-filter') || 'all') === activeMuralFilter;
      other.classList.toggle('is-active', selected);
      other.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    renderMural();
  }

  Array.prototype.forEach.call(muralFilterButtons, function (btn) {
    btn.addEventListener('click', function () {
      setMuralFilter(btn.getAttribute('data-mural-filter') || 'all');
    });
  });

  document.addEventListener('tp:authchange', function () {
    var authUser = getAuthUser();
    var handle = authUser && typeof authUser.handle === 'string' ? authUser.handle.trim().toLowerCase() : '';
    if (simOptions.enabled) {
      if (handle !== lastRenderedAuthHandle) renderMural();
      return;
    }
    if (handle === lastRenderedAuthHandle) return;
    var hadPersonal = Boolean(lastRenderedPersonalLogin);
    var sponsors = lastSponsorsData && Array.isArray(lastSponsorsData.sponsors) ? lastSponsorsData.sponsors : [];
    var matchesSponsor = Boolean(handle) && sponsors.some(function (s) {
      return s && typeof s.login === 'string' && s.login.trim().toLowerCase() === handle;
    });
    if (hadPersonal || matchesSponsor) {
      renderMural();
    } else {
      lastRenderedAuthHandle = handle;
    }
  });

  if (!grid && !tiersGrid) return;

  // Instant synchronous hydration from localStorage cache so ALL contributors
  // appear immediately on refresh without waiting for Firestore or wiping the grid.
  var cachedMural = readMuralCache();
  if (cachedMural) {
    if (cachedMural.sponsorsData && typeof cachedMural.sponsorsData === 'object') {
      lastSponsorsData = cachedMural.sponsorsData;
      allTiers = Array.isArray(lastSponsorsData.tiers) ? lastSponsorsData.tiers : [];
    }
    if (cachedMural.contributorsData && typeof cachedMural.contributorsData === 'object') {
      lastContributorsData = cachedMural.contributorsData;
    }
    if (Array.isArray(cachedMural.firestoreContributors) && cachedMural.firestoreContributors.length > 0) {
      firestoreContributors = cachedMural.firestoreContributors;
      lastFirestoreSig = contribListSignature(firestoreContributors);
    }
    renderMural();
    renderTiers();
  }

  Promise.all([
    fetch('./sponsors.json', { cache: 'no-cache' })
      .then(function (resp) { return resp.ok ? resp.json() : null; })
      .catch(function () { return null; }),
    fetch('./contributors.json', { cache: 'no-cache' })
      .then(function (resp) { return resp.ok ? resp.json() : null; })
      .catch(function () { return null; })
  ]).then(function (results) {
    var nextSponsors = results[0] || lastSponsorsData || { sponsors: [], tiers: [] };
    var nextContribs = results[1] || lastContributorsData || { contributors: [] };
    var sponsorsChanged = safeJsonStringify(nextSponsors) !== safeJsonStringify(lastSponsorsData);
    var contribsChanged = safeJsonStringify(nextContribs) !== safeJsonStringify(lastContributorsData);
    lastSponsorsData = nextSponsors;
    lastContributorsData = nextContribs;
    allTiers = Array.isArray(lastSponsorsData.tiers) ? lastSponsorsData.tiers : [];
    if (!cachedMural || sponsorsChanged || (contribsChanged && (!firestoreContributors || firestoreContributors.length === 0))) {
      renderMural();
    }
    if (!cachedMural || sponsorsChanged) {
      renderTiers();
    }
    if (sponsorsChanged || contribsChanged) {
      saveMuralCache();
    }
  });

  // Leitura pública leve via Firestore REST API (sem SDK pesado de 112 KiB nem ERR_TIMED_OUT de Listen/channel)
  (function fetchContributorsPublicRest() {
    var cfg = window.TERMPRISM_FIREBASE_CONFIG || {};
    var projectId = cfg.projectId || 'termprism';
    var dbId = cfg.firestoreDatabaseId || 'ai-studio-neonxcodecorrect-b140e9b5-ee1d-48e2-ad85-bb22347867d1';
    var restUrl = 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(projectId) +
      '/databases/' + encodeURIComponent(dbId) + '/documents/contributors?pageSize=100';

    function fieldVal(f) {
      if (!f) return '';
      if (typeof f.stringValue === 'string') return f.stringValue;
      if (typeof f.integerValue !== 'undefined') return Number(f.integerValue);
      if (typeof f.doubleValue !== 'undefined') return Number(f.doubleValue);
      if (typeof f.booleanValue === 'boolean') return f.booleanValue;
      return '';
    }

    function parseRestDocs(json) {
      var docs = json && Array.isArray(json.documents) ? json.documents : [];
      var list = docs.map(function (doc) {
        var f = doc.fields || {};
        var login = String(fieldVal(f.login) || '').trim();
        return {
          login: login,
          name: String(fieldVal(f.name) || login),
          badge: String(fieldVal(f.badge) || 'code'),
          role: String(fieldVal(f.role) || ''),
          avatarUrl: String(fieldVal(f.avatarUrl) || ('https://github.com/' + encodeURIComponent(login) + '.png?size=96')),
          profileUrl: String(fieldVal(f.profileUrl) || ('https://github.com/' + encodeURIComponent(login))),
          highlightUrl: String(fieldVal(f.highlightUrl) || ''),
          cardFx: String(fieldVal(f.cardFx) || ''),
          sealAnim: String(fieldVal(f.sealAnim) || 'auto'),
          order: Number(fieldVal(f.order) || 0)
        };
      }).filter(function (c) { return Boolean(c.login); });
      list.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
      return list;
    }

    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctrl ? window.setTimeout(function () { ctrl.abort(); }, 6000) : null;
    fetch(restUrl, ctrl ? { signal: ctrl.signal, cache: 'no-cache' } : { cache: 'no-cache' })
      .then(function (resp) { return resp.ok ? resp.json() : null; })
      .then(function (json) {
        if (!json) return;
        var normalized = parseRestDocs(json);
        if (!normalized.length) return;
        var sig = contribListSignature(normalized);
        if (sig === lastFirestoreSig) return;
        lastFirestoreSig = sig;
        firestoreContributors = normalized;
        renderMural();
        saveMuralCache();
      })
      .catch(function () {
        // Fallback silencioso para contributors.json
      })
      .finally(function () {
        if (timer) window.clearTimeout(timer);
      });
  })();
})();
