(function () {
  'use strict';

  var PRESETS = [
    // Épicas / Explosão
    { key: 'hsr', group: 'epic', label: 'Explosão Astral (HSR)', shortLabel: 'HSR', accent: '#facc15', secondary: '#00e5b0', desc: 'Estrela de 4 pontas, anéis dourados e cortes cósmicos' },
    { key: 'sovereign', group: 'epic', label: 'Coroa Soberana', shortLabel: 'Soberana', accent: '#fde047', secondary: '#38bdf8', desc: 'Estrela dupla imperial, choque duplo e raios dourados' },
    { key: 'nova', group: 'epic', label: 'Supernova Solar', shortLabel: 'Nova', accent: '#fb923c', secondary: '#fb7185', desc: 'Clarão solar em cruz com ondas quentes e brasas' },
    { key: 'void', group: 'epic', label: 'Fenda Quântica', shortLabel: 'Void', accent: '#c084fc', secondary: '#f472b6', desc: 'Portal hexagonal em rotação e cortes de fenda' },
    { key: 'prism', group: 'epic', label: 'Prisma Espectral', shortLabel: 'Prism', accent: '#22d3ee', secondary: '#a78bfa', desc: 'Dispersão cromática em diamante estilo Termprism' },
    // Atmosféricas / Tech
    { key: 'aurora', group: 'ambient', label: 'Aurora Boreal', shortLabel: 'Aurora', accent: '#2dd4bf', secondary: '#818cf8', desc: 'Ondas luminosas suaves em esmeralda, ciano e índigo' },
    { key: 'matrix', group: 'ambient', label: 'Chuva Matrix', shortLabel: 'Matrix', accent: '#4ade80', secondary: '#059669', desc: 'Feixes verticais de código em cascata contínua' },
    { key: 'pulse', group: 'ambient', label: 'Pulso Cibernético', shortLabel: 'Pulso', accent: '#38bdf8', secondary: '#00e5b0', desc: 'Anéis de radar concêntricos respirando no fundo' },
    { key: 'circuit', group: 'ambient', label: 'Circuito Neon', shortLabel: 'Circuito', accent: '#22d3ee', secondary: '#c084fc', desc: 'Trilhas diagonais e nós de energia em pulso' },
    { key: 'ember', group: 'ambient', label: 'Brasa Calma', shortLabel: 'Brasa', accent: '#fbbf24', secondary: '#fb7185', desc: 'Faíscas quentes subindo suavemente no card' },
    // Limpa
    { key: 'none', group: 'clean', label: 'Brilho Clássico', shortLabel: 'Clássico', accent: '#5eead4', secondary: '#334155', desc: 'Apenas o brilho diagonal suave ou estático' }
  ];

  var SEAL_ANIMS = [
    { key: 'auto', label: 'Padrão do selo' },
    { key: 'float', label: 'Flutuar suave' },
    { key: 'spin', label: 'Girar devagar' },
    { key: 'pulse', label: 'Pulsar ritmo' },
    { key: 'glow', label: 'Brilho estelar' },
    { key: 'static', label: 'Estático (sem animação)' }
  ];

  // Patrocínio permanece acoplado ao tier/selo — mais detalhado nos tiers altos/maior impacto
  var SPONSOR_TIER_FX = {
    legend: 'sovereign',
    founder: 'nova',
    guardian: 'prism',
    builder: 'aurora',
    booster: 'pulse',
    spark: 'ember',
    supporter: 'none'
  };

  var VALID_KEYS = PRESETS.map(function (p) { return p.key; });
  var VALID_SEAL_ANIMS = SEAL_ANIMS.map(function (s) { return s.key; });

  function isEligibleBadge(badge) {
    // Desacoplado: qualquer cargo/selo de contribuidor pode receber qualquer animação
    return typeof badge === 'string' && badge.trim().length > 0;
  }

  function defaultFxForBadge(badge) {
    var b = typeof badge === 'string' ? badge.trim().toLowerCase() : '';
    if (b === 'owner') return 'hsr';
    if (b === 'maintainer') return 'prism';
    if (b === 'code' || b === 'dev') return 'circuit';
    if (b === 'reviewer') return 'pulse';
    if (b === 'tester') return 'matrix';
    if (b === 'docs') return 'aurora';
    return 'none';
  }

  function normalizeFx(raw, badge) {
    if (typeof raw === 'string') {
      var clean = raw.trim().toLowerCase();
      if (VALID_KEYS.indexOf(clean) >= 0) return clean;
    }
    return defaultFxForBadge(badge);
  }

  function normalizeSealAnim(raw) {
    if (typeof raw === 'string') {
      var clean = raw.trim().toLowerCase();
      if (VALID_SEAL_ANIMS.indexOf(clean) >= 0) return clean;
    }
    return 'auto';
  }

  function getSponsorTierFx(rank) {
    if (typeof rank === 'string' && SPONSOR_TIER_FX[rank]) {
      return SPONSOR_TIER_FX[rank];
    }
    return 'none';
  }

  function resolveEffectiveFx(item, seal) {
    var rank = seal && seal.rank ? seal.rank : '';
    // Se for patrocinador puro (ou não escolheu FX próprio de contribuidor), usa FX automático do tier
    if (item && item.isSponsor && !item.isContributor) {
      return getSponsorTierFx(rank);
    }
    var hasExplicitContribFx = item && typeof item.cardFx === 'string' && VALID_KEYS.indexOf(item.cardFx.trim().toLowerCase()) >= 0;
    if (hasExplicitContribFx) {
      var chosen = item.cardFx.trim().toLowerCase();
      // Se também for patrocinador e contribuidor deixou 'none', preserva a recompensa visual do tier
      if (item.isSponsor && chosen === 'none') {
        return getSponsorTierFx(rank);
      }
      return chosen;
    }
    if (item && item.isSponsor) {
      return getSponsorTierFx(rank);
    }
    return defaultFxForBadge(item && item.devBadge ? item.devBadge : rank);
  }

  function getPreset(key) {
    for (var i = 0; i < PRESETS.length; i++) {
      if (PRESETS[i].key === key) return PRESETS[i];
    }
    return PRESETS[PRESETS.length - 1];
  }

  function isBurstFx(fxKey) {
    return fxKey === 'hsr' || fxKey === 'sovereign' || fxKey === 'nova' || fxKey === 'void' || fxKey === 'prism';
  }

  function el(tag, className) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function prefersReducedMotion() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (_err) {
      return false;
    }
  }

  function buildSvgForPreset(fxKey) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 120 120');
    svg.setAttribute('class', 'tp-owner-star-svg');
    svg.setAttribute('focusable', 'false');

    if (fxKey === 'sovereign') {
      var outerRays = document.createElementNS(ns, 'path');
      outerRays.setAttribute('d', 'M60 2 C64 38 82 56 118 60 C82 64 64 82 60 118 C56 82 38 64 2 60 C38 56 56 38 60 2 Z');
      outerRays.setAttribute('class', 'tp-owner-star-outer');
      var diagStar = document.createElementNS(ns, 'path');
      diagStar.setAttribute('d', 'M22 22 C49 44 71 44 98 22 C76 49 76 71 98 98 C71 76 49 76 22 98 C44 71 44 49 22 22 Z');
      diagStar.setAttribute('class', 'tp-owner-star-diag');
      var innerSov = document.createElementNS(ns, 'path');
      innerSov.setAttribute('d', 'M60 26 C63 46 74 57 94 60 C74 63 63 74 60 94 C57 74 46 63 26 60 C46 57 57 46 60 26 Z');
      innerSov.setAttribute('class', 'tp-owner-star-inner');
      var coreSov = document.createElementNS(ns, 'circle');
      coreSov.setAttribute('cx', '60');
      coreSov.setAttribute('cy', '60');
      coreSov.setAttribute('r', '6.5');
      coreSov.setAttribute('class', 'tp-owner-star-core');
      svg.appendChild(outerRays);
      svg.appendChild(diagStar);
      svg.appendChild(innerSov);
      svg.appendChild(coreSov);
      return svg;
    }

    if (fxKey === 'nova') {
      var corona = document.createElementNS(ns, 'path');
      corona.setAttribute('d', 'M60 2 L67 45 L108 18 L75 53 L118 60 L75 67 L108 102 L67 75 L60 118 L53 75 L12 102 L45 67 L2 60 L45 53 L12 18 L53 45 Z');
      corona.setAttribute('class', 'tp-owner-star-outer');
      var innerNova = document.createElementNS(ns, 'path');
      innerNova.setAttribute('d', 'M60 24 L65 50 L96 60 L65 70 L60 96 L55 70 L24 60 L55 50 Z');
      innerNova.setAttribute('class', 'tp-owner-star-inner');
      var dotNova = document.createElementNS(ns, 'circle');
      dotNova.setAttribute('cx', '60');
      dotNova.setAttribute('cy', '60');
      dotNova.setAttribute('r', '7');
      dotNova.setAttribute('class', 'tp-owner-star-core');
      svg.appendChild(corona);
      svg.appendChild(innerNova);
      svg.appendChild(dotNova);
      return svg;
    }

    if (fxKey === 'void') {
      var hexOuter = document.createElementNS(ns, 'polygon');
      hexOuter.setAttribute('points', '60,6 106,33 106,87 60,114 14,87 14,33');
      hexOuter.setAttribute('class', 'tp-owner-star-outer tp-void-poly');
      var hexInner = document.createElementNS(ns, 'polygon');
      hexInner.setAttribute('points', '60,24 91,60 60,96 29,60');
      hexInner.setAttribute('class', 'tp-owner-star-inner');
      var coreVoid = document.createElementNS(ns, 'circle');
      coreVoid.setAttribute('cx', '60');
      coreVoid.setAttribute('cy', '60');
      coreVoid.setAttribute('r', '6');
      coreVoid.setAttribute('class', 'tp-owner-star-core');
      svg.appendChild(hexOuter);
      svg.appendChild(hexInner);
      svg.appendChild(coreVoid);
      return svg;
    }

    if (fxKey === 'prism') {
      var triOuter = document.createElementNS(ns, 'polygon');
      triOuter.setAttribute('points', '60,8 110,92 10,92');
      triOuter.setAttribute('class', 'tp-owner-star-outer tp-prism-poly');
      var diamond = document.createElementNS(ns, 'polygon');
      diamond.setAttribute('points', '60,22 92,60 60,98 28,60');
      diamond.setAttribute('class', 'tp-owner-star-inner');
      var corePrism = document.createElementNS(ns, 'circle');
      corePrism.setAttribute('cx', '60');
      corePrism.setAttribute('cy', '60');
      corePrism.setAttribute('r', '5.5');
      corePrism.setAttribute('class', 'tp-owner-star-core');
      svg.appendChild(triOuter);
      svg.appendChild(diamond);
      svg.appendChild(corePrism);
      return svg;
    }

    // Default: HSR 4-point Astral starburst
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
    return svg;
  }

  function buildFxElement(fxKey) {
    if (!fxKey || fxKey === 'none') return null;
    var fx = el('div', 'tp-owner-fx tp-fx-' + fxKey);
    fx.setAttribute('aria-hidden', 'true');

    if (fxKey === 'aurora') {
      fx.appendChild(el('span', 'tp-fx-aurora-wave tp-aurora-a'));
      fx.appendChild(el('span', 'tp-fx-aurora-wave tp-aurora-b'));
      var motes = el('span', 'tp-fx-motes');
      for (var a = 1; a <= 5; a++) motes.appendChild(el('i', 'tp-fx-mote tp-mote-' + a));
      fx.appendChild(motes);
      return fx;
    }

    if (fxKey === 'matrix') {
      fx.appendChild(el('span', 'tp-fx-matrix-glow'));
      for (var m = 1; m <= 7; m++) {
        fx.appendChild(el('i', 'tp-fx-stream tp-stream-' + m));
      }
      return fx;
    }

    if (fxKey === 'pulse') {
      fx.appendChild(el('span', 'tp-fx-pulse-glow'));
      fx.appendChild(el('span', 'tp-fx-radar tp-radar-a'));
      fx.appendChild(el('span', 'tp-fx-radar tp-radar-b'));
      fx.appendChild(el('span', 'tp-fx-radar tp-radar-c'));
      return fx;
    }

    if (fxKey === 'circuit') {
      fx.appendChild(el('span', 'tp-fx-circuit-grid'));
      fx.appendChild(el('span', 'tp-fx-trace tp-trace-1'));
      fx.appendChild(el('span', 'tp-fx-trace tp-trace-2'));
      fx.appendChild(el('span', 'tp-fx-trace tp-trace-3'));
      fx.appendChild(el('span', 'tp-fx-node tp-node-1'));
      fx.appendChild(el('span', 'tp-fx-node tp-node-2'));
      return fx;
    }

    if (fxKey === 'ember') {
      fx.appendChild(el('span', 'tp-fx-ember-glow'));
      for (var e = 1; e <= 7; e++) {
        fx.appendChild(el('i', 'tp-fx-ember tp-ember-' + e));
      }
      return fx;
    }

    // Explosões épicas (hsr, sovereign, nova, void, prism)
    fx.appendChild(el('span', 'tp-owner-nebula'));
    fx.appendChild(el('span', 'tp-owner-ring tp-owner-ring-a'));
    fx.appendChild(el('span', 'tp-owner-ring tp-owner-ring-b'));
    fx.appendChild(el('span', 'tp-owner-slash tp-owner-slash-a'));
    fx.appendChild(el('span', 'tp-owner-slash tp-owner-slash-b'));

    var burst = el('span', 'tp-owner-burst');
    burst.appendChild(buildSvgForPreset(fxKey));
    fx.appendChild(burst);

    var sparks = el('span', 'tp-owner-sparks');
    for (var i = 1; i <= 8; i++) {
      sparks.appendChild(el('i', 'tp-owner-spark tp-spark-' + i));
    }
    fx.appendChild(sparks);
    return fx;
  }

  function replayBurst(card) {
    if (!card || prefersReducedMotion()) return;
    var fx = card.getAttribute('data-fx') || '';
    if (!fx || fx === 'none' || !isBurstFx(fx)) return;
    card.classList.remove('is-bursting');
    void card.offsetWidth;
    card.classList.add('is-bursting');
    if (card._tpBurstTimer) window.clearTimeout(card._tpBurstTimer);
    card._tpBurstTimer = window.setTimeout(function () {
      card.classList.remove('is-bursting');
      card._tpBurstTimer = null;
    }, 1300);
  }

  function applyCardFx(card, fxKey) {
    if (!card) return;
    var existing = card.querySelector('.tp-owner-fx');
    if (existing) existing.remove();

    var clean = VALID_KEYS.indexOf(fxKey) >= 0 ? fxKey : 'none';
    if (clean === 'none') {
      card.removeAttribute('data-fx');
      card.classList.remove('is-bursting');
      return;
    }

    card.setAttribute('data-fx', clean);
    var fxEl = buildFxElement(clean);
    if (fxEl) {
      if (card.firstChild) card.insertBefore(fxEl, card.firstChild);
      else card.appendChild(fxEl);
    }

    if (!card._tpFxBound && isBurstFx(clean)) {
      card._tpFxBound = true;
      var lastTriggerAt = 0;
      function trigger() {
        var now = Date.now();
        if (now - lastTriggerAt < 550) return;
        lastTriggerAt = now;
        replayBurst(card);
      }
      card.addEventListener('pointerenter', trigger);
      card.addEventListener('click', function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest('a')) return;
        trigger();
      });
    }
  }

  function applySealAnim(sealWrap, sealAnim) {
    if (!sealWrap) return;
    var clean = normalizeSealAnim(sealAnim);
    if (clean === 'auto') {
      sealWrap.removeAttribute('data-seal-anim');
    } else {
      sealWrap.setAttribute('data-seal-anim', clean);
    }
  }

  // ── Round 7: Pausa animações de cards fora da tela ──
  function initSponsorCardVisibility() {
    if (typeof IntersectionObserver !== 'function') return;
    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var entry = entries[i];
        var card = entry.target;
        if (entry.isIntersecting) {
          card.classList.remove('tp-card-offscreen');
        } else {
          card.classList.add('tp-card-offscreen');
        }
      }
    }, { rootMargin: '140px 0px 140px 0px', threshold: 0.01 });

    function observeCards() {
      var cards = document.querySelectorAll('.sponsor-card');
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        if (c.dataset.tpVisBound === '1') continue;
        c.dataset.tpVisBound = '1';
        io.observe(c);
      }
    }

    var scheduled = false;
    function scheduleObserve() {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(function () {
        scheduled = false;
        observeCards();
      });
    }

    observeCards();
    if (typeof MutationObserver === 'function' && document.body) {
      var mo = new MutationObserver(scheduleObserve);
      mo.observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSponsorCardVisibility, { once: true });
  } else {
    initSponsorCardVisibility();
  }
  // ── Fim Round 7 ──

  window.tpCardFx = {
    PRESETS: PRESETS,
    SEAL_ANIMS: SEAL_ANIMS,
    SPONSOR_TIER_FX: SPONSOR_TIER_FX,
    VALID_KEYS: VALID_KEYS,
    VALID_SEAL_ANIMS: VALID_SEAL_ANIMS,
    isEligibleBadge: isEligibleBadge,
    isBurstFx: isBurstFx,
    defaultFxForBadge: defaultFxForBadge,
    normalizeFx: normalizeFx,
    normalizeSealAnim: normalizeSealAnim,
    getSponsorTierFx: getSponsorTierFx,
    resolveEffectiveFx: resolveEffectiveFx,
    getPreset: getPreset,
    buildFxElement: buildFxElement,
    applyCardFx: applyCardFx,
    applySealAnim: applySealAnim,
    replayBurst: replayBurst
  };
})();
