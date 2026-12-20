(function () {
  'use strict';

  var OWNER_HANDLE = 'inrryoff';
  var BADGE_META = {
    owner: { label: 'Criador & Dono', defaultRole: 'Criador & Mantenedor' },
    maintainer: { label: 'Mantenedor', defaultRole: 'Mantenedor do Projeto' },
    code: { label: 'Dev / Código', defaultRole: 'Desenvolvimento & Código' },
    reviewer: { label: 'Revisor', defaultRole: 'Revisão de Código & PRs' },
    tester: { label: 'Tester / QA', defaultRole: 'Testes & Qualidade' },
    docs: { label: 'Documentação', defaultRole: 'Documentação & Guias' },
    contributor: { label: 'Contribuidor (sem animação)', defaultRole: 'Bug Reports & Sugestões' }
  };

  var gateEl = document.getElementById('admin-gate');
  var gateMsgEl = document.getElementById('admin-gate-msg');
  var workspaceEl = document.getElementById('admin-workspace');
  var statSponsors = document.getElementById('admin-stat-sponsors');
  var statTiers = document.getElementById('admin-stat-tiers');
  var statContributors = document.getElementById('admin-stat-contributors');
  var simCountInput = document.getElementById('admin-sim-count');
  var simBannerCheck = document.getElementById('admin-sim-banner');
  var openSimLink = document.getElementById('admin-open-sim');
  var form = document.getElementById('admin-contrib-form');
  var submitBtn = document.getElementById('admin-submit-btn');
  var cancelBtn = document.getElementById('admin-cancel-btn');
  var editingLogin = '';
  var badgeSelect = document.getElementById('contrib-badge');
  var fxPickerEl = document.getElementById('admin-fx-picker');
  var fxOptionsEl = document.getElementById('admin-fx-options');
  var sealAnimSelect = document.getElementById('contrib-seal-anim');
  var previewStageEl = document.getElementById('admin-preview-stage');
  var previewReplayBtn = document.getElementById('admin-preview-replay');
  var previewNoteEl = document.getElementById('admin-preview-note');
  var listEl = document.getElementById('admin-contrib-list');
  var feedbackEl = document.getElementById('admin-feedback');
  var selectedCardFx = 'circuit';
  var currentPreviewCard = null;
  var avatarDebounceTimer = null;
  var lastPreviewAvatarLogin = '';

  var BADGE_RANK_MAP = {
    owner: 'owner',
    maintainer: 'maintainer',
    code: 'dev',
    reviewer: 'reviewer',
    tester: 'tester',
    docs: 'docs',
    contributor: 'contributor'
  };
  var BADGE_PREVIEW_TITLE = {
    owner: 'Criador & Dono',
    maintainer: 'Mantenedor',
    code: 'Dev / Código',
    reviewer: 'Revisor',
    tester: 'Tester / QA',
    docs: 'Documentação',
    contributor: 'Contribuidor'
  };

  function isFxEligible(_badgeKey) {
    return true;
  }

  function isBurstFx(fxKey) {
    if (window.tpCardFx && typeof window.tpCardFx.isBurstFx === 'function') {
      return window.tpCardFx.isBurstFx(fxKey);
    }
    return fxKey === 'hsr' || fxKey === 'sovereign' || fxKey === 'nova' || fxKey === 'void' || fxKey === 'prism';
  }

  function normalizeSealAnim(raw) {
    if (window.tpCardFx && typeof window.tpCardFx.normalizeSealAnim === 'function') {
      return window.tpCardFx.normalizeSealAnim(raw);
    }
    return typeof raw === 'string' && raw.trim() ? raw.trim().toLowerCase() : 'auto';
  }

  function normalizeFx(raw, badgeKey) {
    if (window.tpCardFx && typeof window.tpCardFx.normalizeFx === 'function') {
      return window.tpCardFx.normalizeFx(raw, badgeKey);
    }
    if (!isFxEligible(badgeKey)) return 'none';
    return raw || (badgeKey === 'owner' ? 'hsr' : 'none');
  }

  function createMiniSealSvg(rank) {
    var wrap = el('span', 'tp-seal-emblem tp-seal-' + rank);
    wrap.setAttribute('aria-hidden', 'true');
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 28 28');
    svg.setAttribute('width', '22');
    svg.setAttribute('height', '22');
    svg.setAttribute('fill', 'none');
    var colorMap = {
      owner: '#facc15',
      maintainer: '#2dd4bf',
      dev: '#c084fc',
      reviewer: '#38bdf8',
      tester: '#4ade80',
      docs: '#fcd34d',
      contributor: '#94a3b8'
    };
    var stroke = colorMap[rank] || '#5eead4';
    var poly = document.createElementNS(ns, 'polygon');
    poly.setAttribute('points', '14,2 24,8 24,20 14,26 4,20 4,8');
    poly.setAttribute('stroke', stroke);
    poly.setAttribute('stroke-width', '1.8');
    poly.setAttribute('fill', 'rgba(15, 23, 42, 0.72)');
    var core = document.createElementNS(ns, 'circle');
    core.setAttribute('cx', '14');
    core.setAttribute('cy', '14');
    core.setAttribute('r', rank === 'owner' ? '4.5' : '3.5');
    core.setAttribute('fill', stroke);
    svg.appendChild(poly);
    svg.appendChild(core);
    wrap.appendChild(svg);
    return wrap;
  }

  function renderFxPicker() {
    if (!fxPickerEl || !fxOptionsEl) return;
    fxPickerEl.hidden = false;
    var badgeKey = badgeSelect ? badgeSelect.value : 'code';
    var presets = (window.tpCardFx && Array.isArray(window.tpCardFx.PRESETS)) ? window.tpCardFx.PRESETS : [];
    fxOptionsEl.replaceChildren();
    var activeKey = normalizeFx(selectedCardFx, badgeKey);
    selectedCardFx = activeKey;
    var groupLabels = { epic: 'Épicas / Explosão', ambient: 'Atmosféricas / Tech', clean: 'Limpa' };
    var lastGroup = '';
    presets.forEach(function (preset) {
      var grp = preset.group || 'clean';
      if (grp !== lastGroup) {
        lastGroup = grp;
        fxOptionsEl.appendChild(el('span', 'admin-fx-group-label', groupLabels[grp] || grp));
      }
      var btn = el('button', 'admin-fx-option' + (preset.key === activeKey ? ' is-active' : ''));
      btn.type = 'button';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', preset.key === activeKey ? 'true' : 'false');
      btn.title = preset.desc;
      var swatch = el('span', 'admin-fx-swatch');
      swatch.style.background = 'linear-gradient(135deg, ' + preset.accent + ' 0%, ' + preset.secondary + ' 100%)';
      btn.appendChild(swatch);
      btn.appendChild(el('span', '', preset.label));
      btn.addEventListener('click', function () {
        selectedCardFx = preset.key;
        renderFxPicker();
        renderLivePreview(isBurstFx(preset.key));
      });
      fxOptionsEl.appendChild(btn);
    });
    if (previewReplayBtn) {
      previewReplayBtn.hidden = !isBurstFx(activeKey);
    }
  }

  function renderLivePreview(triggerBurstNow) {
    if (!previewStageEl) return;
    var loginRaw = ((document.getElementById('contrib-login') || {}).value || '').trim().replace(/^@/, '');
    var nameRaw = ((document.getElementById('contrib-name') || {}).value || '').trim();
    var badgeKey = normalizeBadge(badgeSelect ? badgeSelect.value : 'code', loginRaw || 'preview');
    var roleRaw = ((document.getElementById('contrib-role') || {}).value || '').trim();
    var urlRaw = ((document.getElementById('contrib-url') || {}).value || '').trim();

    var displayLogin = /^[A-Za-z0-9-]+$/.test(loginRaw) ? loginRaw : 'usuario';
    var displayName = nameRaw || (loginRaw ? loginRaw : 'Nome do Membro');
    var displayRole = roleRaw || (BADGE_META[badgeKey] ? BADGE_META[badgeKey].defaultRole : 'Contribuição');
    var rank = BADGE_RANK_MAP[badgeKey] || 'dev';
    var fxKey = normalizeFx(selectedCardFx, badgeKey);
    var motionLevel = (rank === 'owner' || rank === 'maintainer') ? 'card' : (rank === 'contributor' ? 'static' : 'seal');

    var card = currentPreviewCard;
    if (!card || card.parentNode !== previewStageEl) {
      previewStageEl.replaceChildren();
      card = el('article', 'sponsor-card');
      card.innerHTML = '';
      var head = el('div', 'sponsor-card-head');
      var avatarWrap = el('span', 'sponsor-avatar sponsor-avatar-fallback', displayLogin.slice(0, 1).toUpperCase());
      avatarWrap.setAttribute('data-pv-avatar', '1');
      var identity = el('div', 'sponsor-identity');
      var nameLink = el('span', 'sponsor-name', displayName);
      nameLink.setAttribute('data-pv-name', '1');
      var handleSpan = el('span', 'sponsor-handle', '@' + displayLogin);
      handleSpan.setAttribute('data-pv-handle', '1');
      identity.appendChild(nameLink);
      identity.appendChild(handleSpan);
      head.appendChild(avatarWrap);
      head.appendChild(identity);
      card.appendChild(head);

      var tierBox = el('div', 'sponsor-tier-box');
      var sealRow = el('div', 'sponsor-seal-wrap');
      sealRow.setAttribute('data-pv-seal', '1');
      tierBox.appendChild(sealRow);
      card.appendChild(tierBox);

      var footerMeta = el('div', 'sponsor-card-footer');
      var roleP = el('p', 'sponsor-meta', displayRole);
      roleP.setAttribute('data-pv-role', '1');
      footerMeta.appendChild(roleP);
      var linkEl = el('span', 'sponsor-personal-link sponsor-contrib-link', 'Ver contribuições ↗');
      linkEl.setAttribute('data-pv-link', '1');
      linkEl.hidden = true;
      footerMeta.appendChild(linkEl);
      card.appendChild(footerMeta);

      previewStageEl.appendChild(card);
      currentPreviewCard = card;
    }

    card.setAttribute('data-tier', rank);
    card.setAttribute('data-motion', motionLevel);
    card.querySelector('[data-pv-name]').textContent = displayName;
    card.querySelector('[data-pv-handle]').textContent = '@' + displayLogin;
    card.querySelector('[data-pv-role]').textContent = displayRole;
    var pvLink = card.querySelector('[data-pv-link]');
    if (pvLink) pvLink.hidden = !safeHttpsUrl(urlRaw, '');

    var sealAnimKey = normalizeSealAnim(sealAnimSelect ? sealAnimSelect.value : 'auto');
    var sealRowEl = card.querySelector('[data-pv-seal]');
    if (sealRowEl && sealRowEl.getAttribute('data-rank') !== rank) {
      sealRowEl.setAttribute('data-rank', rank);
      sealRowEl.replaceChildren();
      sealRowEl.appendChild(createMiniSealSvg(rank));
      sealRowEl.appendChild(el('span', 'sponsor-tier-label', BADGE_PREVIEW_TITLE[badgeKey] || 'Dev / Código'));
    }
    var sealEmblemEl = sealRowEl ? sealRowEl.querySelector('.tp-seal-emblem') : null;
    if (sealEmblemEl && window.tpCardFx && typeof window.tpCardFx.applySealAnim === 'function') {
      window.tpCardFx.applySealAnim(sealEmblemEl, sealAnimKey);
    }

    var currentFx = card.getAttribute('data-fx') || 'none';
    if (currentFx !== fxKey) {
      if (window.tpCardFx && typeof window.tpCardFx.applyCardFx === 'function') {
        window.tpCardFx.applyCardFx(card, fxKey);
      }
    }
    if (triggerBurstNow && fxKey !== 'none' && window.tpCardFx && typeof window.tpCardFx.replayBurst === 'function') {
      window.tpCardFx.replayBurst(card);
    }

    if (previewNoteEl) {
      if (fxKey !== 'none' && window.tpCardFx) {
        var preset = window.tpCardFx.getPreset(fxKey);
        previewNoteEl.textContent = preset.label + ' — ' + preset.desc + (isBurstFx(fxKey) ? '. Clique no card ou em "Testar explosão".' : '.');
      } else {
        previewNoteEl.textContent = 'Modo Clássico selecionado (apenas brilho diagonal suave ou estático).';
      }
    }

    // Debounce GitHub avatar requests while typing @login
    var validLogin = /^[A-Za-z0-9-]+$/.test(loginRaw) ? loginRaw : '';
    if (validLogin !== lastPreviewAvatarLogin) {
      if (avatarDebounceTimer) window.clearTimeout(avatarDebounceTimer);
      avatarDebounceTimer = window.setTimeout(function () {
        lastPreviewAvatarLogin = validLogin;
        var curAvatar = card.querySelector('[data-pv-avatar]');
        if (!curAvatar) return;
        var initial = (validLogin || 'U').slice(0, 1).toUpperCase();
        if (!validLogin) {
          var fbEmpty = el('span', 'sponsor-avatar sponsor-avatar-fallback', initial);
          fbEmpty.setAttribute('data-pv-avatar', '1');
          curAvatar.parentNode.replaceChild(fbEmpty, curAvatar);
          return;
        }
        var img = document.createElement('img');
        img.src = 'https://github.com/' + encodeURIComponent(validLogin) + '.png?size=96';
        img.alt = 'Preview de @' + validLogin;
        img.width = 48;
        img.height = 48;
        img.className = 'sponsor-avatar';
        img.referrerPolicy = 'no-referrer';
        img.decoding = 'async';
        img.setAttribute('data-pv-avatar', '1');
        img.addEventListener('error', function () {
          if (img.parentNode) {
            var fb = el('span', 'sponsor-avatar sponsor-avatar-fallback', initial);
            fb.setAttribute('data-pv-avatar', '1');
            img.parentNode.replaceChild(fb, img);
          }
        });
        curAvatar.parentNode.replaceChild(img, curAvatar);
      }, validLogin ? 260 : 0);
    }
  }
  var importJsonBtn = document.getElementById('admin-import-json');
  var copyJsonBtn = document.getElementById('admin-copy-json');
  var downloadJsonBtn = document.getElementById('admin-download-json');

  var contributors = [];
  var seedContributors = [];
  var firestoreLoaded = false;
  var feedbackTimer = null;
  var unsubscribeLive = null;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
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

  function normalizeBadge(raw, login) {
    if (typeof raw === 'string' && BADGE_META[raw]) return raw;
    if (raw === 'dev') return 'code';
    if (typeof login === 'string' && login.trim().toLowerCase() === OWNER_HANDLE) return 'owner';
    return 'code';
  }

  function isOwner() {
    var user = window.tpAuth && typeof window.tpAuth.getUser === 'function' ? window.tpAuth.getUser() : null;
    if (!user) return false;
    if (user.isAdmin === true) return true;
    if (typeof user.handle !== 'string') return false;
    return user.handle.trim().toLowerCase() === OWNER_HANDLE;
  }

  function formatErrorMessage(err, fallback) {
    var raw = err && err.message ? String(err.message) : '';
    try {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') raw = parsed.error;
    } catch (_ignored) {
      // Plain error message
    }
    if (/Missing or insufficient permissions|PERMISSION_DENIED/i.test(raw)) {
      return 'Sem permissão no Firestore. Verifique se entrou com @' + OWNER_HANDLE + ' e se já publicou as regras atualizadas (firebase deploy --only firestore:rules).';
    }
    return raw || fallback;
  }

  function showFeedback(msg, persist) {
    if (!feedbackEl) return;
    feedbackEl.textContent = msg;
    if (feedbackTimer) {
      window.clearTimeout(feedbackTimer);
      feedbackTimer = null;
    }
    if (!persist && msg) {
      feedbackTimer = window.setTimeout(function () {
        if (feedbackEl.textContent === msg) feedbackEl.textContent = '';
      }, 4500);
    }
  }

  function syncImportButton() {
    if (!importJsonBtn) return;
    var showImport = firestoreLoaded && contributors.length === 0 && seedContributors.length > 0;
    importJsonBtn.hidden = !showImport;
    importJsonBtn.classList.toggle('is-hidden', !showImport);
  }

  function updateSimLink() {
    if (!openSimLink) return;
    var n = parseInt(simCountInput && simCountInput.value ? simCountInput.value : '10', 10);
    if (!Number.isFinite(n) || n < 1) n = 1;
    if (n > 24) n = 24;
    if (simCountInput) simCountInput.value = String(n);
    var url = 'patrocinadores.html?simular=' + n;
    if (simBannerCheck && simBannerCheck.checked) url += '&banner=1';
    openSimLink.href = url;
  }

  function buildJsonString() {
    var exportList = contributors.map(function (c) {
      var bKey = normalizeBadge(c.badge, c.login);
      var obj = {
        login: c.login,
        name: c.name,
        badge: bKey,
        role: c.role || '',
        avatarUrl: c.avatarUrl || '',
        profileUrl: c.profileUrl || '',
        highlightUrl: c.highlightUrl || ''
      };
      obj.cardFx = normalizeFx(c.cardFx, bKey);
      obj.sealAnim = normalizeSealAnim(c.sealAnim);
      return obj;
    });
    var payload = {
      updatedAt: new Date().toISOString().slice(0, 10),
      contributors: exportList
    };
    return JSON.stringify(payload, null, 2) + '\n';
  }

  function setCancelVisible(show, isEditingExisting) {
    if (cancelBtn) cancelBtn.hidden = !show;
    if (submitBtn && !submitBtn.disabled) {
      submitBtn.textContent = isEditingExisting ? 'Salvar alteração' : 'Adicionar / Atualizar';
    }
  }

  function resetEditorForm(silent) {
    if (!form) return;
    form.reset();
    editingLogin = '';
    if (badgeSelect) badgeSelect.value = 'code';
    selectedCardFx = 'circuit';
    if (sealAnimSelect) sealAnimSelect.value = 'auto';
    setCancelVisible(false, false);
    renderFxPicker();
    renderLivePreview(false);
    if (!silent) showFeedback('Edição cancelada.', true);
  }

  if (cancelBtn) {
    cancelBtn.addEventListener('click', function () {
      resetEditorForm(false);
    });
  }

  if (form) {
    form.addEventListener('input', function () {
      setCancelVisible(true, Boolean(editingLogin));
    });
    form.addEventListener('change', function () {
      setCancelVisible(true, Boolean(editingLogin));
    });
  }

  function loadIntoForm(item) {
    if (!form || !item) return;
    editingLogin = String(item.login || '').toLowerCase();
    setCancelVisible(true, true);
    var loginEl = document.getElementById('contrib-login');
    var nameEl = document.getElementById('contrib-name');
    var roleEl = document.getElementById('contrib-role');
    var urlEl = document.getElementById('contrib-url');
    if (loginEl) loginEl.value = item.login || '';
    if (nameEl) nameEl.value = item.name || '';
    var bKey = normalizeBadge(item.badge, item.login);
    if (badgeSelect) badgeSelect.value = bKey;
    selectedCardFx = normalizeFx(item.cardFx, bKey);
    if (sealAnimSelect) sealAnimSelect.value = normalizeSealAnim(item.sealAnim);
    if (roleEl) roleEl.value = item.role || '';
    if (urlEl) urlEl.value = item.highlightUrl || '';
    renderFxPicker();
    renderLivePreview(true);
    if (loginEl) loginEl.focus();
  }

  function renderContributorsList() {
    if (statContributors) statContributors.textContent = String(contributors.length);
    syncImportButton();
    if (!listEl) return;
    listEl.replaceChildren();
    if (!contributors.length) {
      var msg = firestoreLoaded
        ? 'Nenhum contribuidor salvo no Firestore ainda. Adicione abaixo ou clique em "Importar base inicial".'
        : 'Carregando contribuidores do Firestore…';
      listEl.appendChild(el('p', 'sponsors-wall-sub', msg));
      return;
    }
    var frag = document.createDocumentFragment();
    contributors.forEach(function (item, idx) {
      var badgeKey = normalizeBadge(item.badge, item.login);
      var badgeLabel = (BADGE_META[badgeKey] && BADGE_META[badgeKey].label) || 'Dev / Código';

      var row = el('div', 'admin-contrib-row');
      var info = el('div', 'admin-contrib-info');
      var titleRow = el('strong', '', item.name + ' (@' + item.login + ')');
      var fxKeyRow = normalizeFx(item.cardFx, badgeKey);
      if (isFxEligible(badgeKey) && fxKeyRow !== 'none' && window.tpCardFx) {
        var pMeta = window.tpCardFx.getPreset(fxKeyRow);
        titleRow.appendChild(el('span', 'admin-contrib-fx-tag', 'FX: ' + pMeta.shortLabel));
      }
      info.appendChild(titleRow);
      info.appendChild(el('span', 'sponsors-wall-sub', badgeLabel + ' · ' + (item.role || '')));
      row.appendChild(info);

      var actions = el('div', 'admin-contrib-actions');
      var editBtn = el('button', 'tool-btn', 'Editar');
      editBtn.type = 'button';
      editBtn.addEventListener('click', function () {
        loadIntoForm(item);
      });

      var upBtn = el('button', 'tool-btn', '↑');
      upBtn.type = 'button';
      upBtn.disabled = idx === 0;
      upBtn.setAttribute('aria-label', 'Mover para cima');
      upBtn.addEventListener('click', function () {
        if (!window.tpContributorsStore || idx === 0) return;
        var reordered = contributors.slice();
        var tmp = reordered[idx - 1];
        reordered[idx - 1] = reordered[idx];
        reordered[idx] = tmp;
        upBtn.disabled = true;
        window.tpContributorsStore.reorderContributors(reordered)
          .then(function () {
            contributors = reordered;
            renderContributorsList();
            showFeedback('Ordem atualizada direto no Firestore!');
          })
          .catch(function (err) {
            showFeedback(formatErrorMessage(err, 'Erro ao reordenar no Firestore.'), true);
            renderContributorsList();
          });
      });

      var rmBtn = el('button', 'tool-btn admin-btn-danger', 'Remover');
      rmBtn.type = 'button';
      rmBtn.addEventListener('click', function () {
        if (!window.tpContributorsStore) return;
        rmBtn.disabled = true;
        rmBtn.textContent = 'Removendo…';
        window.tpContributorsStore.removeContributor(item.login)
          .then(function () {
            contributors = contributors.filter(function (c) {
              return c.login.toLowerCase() !== item.login.toLowerCase();
            });
            renderContributorsList();
            showFeedback('@' + item.login + ' removido do Firestore e do mural público!');
          })
          .catch(function (err) {
            rmBtn.disabled = false;
            rmBtn.textContent = 'Remover';
            showFeedback(formatErrorMessage(err, 'Erro ao remover do Firestore.'), true);
          });
      });

      actions.appendChild(editBtn);
      actions.appendChild(upBtn);
      actions.appendChild(rmBtn);
      row.appendChild(actions);
      frag.appendChild(row);
    });
    listEl.appendChild(frag);
  }

  function startFirestoreSync() {
    if (!window.tpContributorsStore || typeof window.tpContributorsStore.subscribeContributors !== 'function') {
      return;
    }
    if (typeof unsubscribeLive === 'function') return;
    unsubscribeLive = window.tpContributorsStore.subscribeContributors(
      function (fsList) {
        firestoreLoaded = true;
        contributors = Array.isArray(fsList) ? fsList : [];
        renderContributorsList();
      },
      function (err) {
        firestoreLoaded = true;
        renderContributorsList();
        showFeedback(formatErrorMessage(err, 'Não foi possível conectar ao Firestore.'), true);
      }
    );
  }

  function syncAccess() {
    var allowed = isOwner();
    if (gateEl) {
      gateEl.hidden = allowed;
      gateEl.classList.toggle('is-hidden', allowed);
    }
    if (workspaceEl) {
      workspaceEl.hidden = !allowed;
      workspaceEl.classList.toggle('is-hidden', !allowed);
    }
    if (allowed) {
      startFirestoreSync();
    } else {
      if (typeof unsubscribeLive === 'function') {
        unsubscribeLive();
        unsubscribeLive = null;
      }
      if (gateMsgEl) {
        var user = window.tpAuth && typeof window.tpAuth.getUser === 'function' ? window.tpAuth.getUser() : null;
        if (user && user.handle) {
          gateMsgEl.textContent = 'Você entrou como @' + user.handle + '. Este painel é exclusivo para @' + OWNER_HANDLE + '.';
        } else {
          gateMsgEl.textContent = 'Faça login com a conta GitHub @' + OWNER_HANDLE + ' no botão do canto superior esquerdo para acessar o painel.';
        }
      }
    }
  }

  if (simCountInput) simCountInput.addEventListener('input', updateSimLink);
  if (simBannerCheck) simBannerCheck.addEventListener('change', updateSimLink);
  updateSimLink();

  if (badgeSelect) {
    badgeSelect.addEventListener('change', function () {
      // Animação agora é desacoplada do selo: mantém a escolha atual do usuário ao trocar o cargo
      renderFxPicker();
      renderLivePreview(false);
    });
  }
  if (sealAnimSelect) {
    sealAnimSelect.addEventListener('change', function () {
      renderLivePreview(false);
    });
  }
  ['contrib-login', 'contrib-name', 'contrib-role', 'contrib-url'].forEach(function (id) {
    var field = document.getElementById(id);
    if (field) {
      field.addEventListener('input', function () { renderLivePreview(false); });
    }
  });
  if (previewReplayBtn) {
    previewReplayBtn.addEventListener('click', function () {
      if (currentPreviewCard && window.tpCardFx && typeof window.tpCardFx.replayBurst === 'function') {
        window.tpCardFx.replayBurst(currentPreviewCard);
      }
    });
  }
  renderFxPicker();
  renderLivePreview(false);

  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!isOwner()) {
        showFeedback('Entre com @' + OWNER_HANDLE + ' para salvar no Firestore.');
        return;
      }
      if (!window.tpContributorsStore || typeof window.tpContributorsStore.saveContributor !== 'function') {
        showFeedback('Módulo Firestore indisponível nesta página.', true);
        return;
      }
      var rawLogin = (document.getElementById('contrib-login').value || '').trim().replace(/^@/, '');
      var rawName = (document.getElementById('contrib-name').value || '').trim();
      var rawBadge = badgeSelect ? badgeSelect.value : 'code';
      var badgeKey = normalizeBadge(rawBadge, rawLogin);
      var rawRole = (document.getElementById('contrib-role').value || '').trim();
      var rawUrl = (document.getElementById('contrib-url').value || '').trim();
      if (!rawLogin || !/^[A-Za-z0-9-]+$/.test(rawLogin)) {
        showFeedback('Informe um @login válido do GitHub (letras, números e hífen).');
        return;
      }
      var finalRole = rawRole || (BADGE_META[badgeKey] ? BADGE_META[badgeKey].defaultRole : 'Contribuição');
      var safeHighlight = rawUrl ? safeHttpsUrl(rawUrl, '') : '';
      if (rawUrl && !safeHighlight) {
        showFeedback('O link opcional precisa começar com https://');
        return;
      }
      var entry = {
        login: rawLogin,
        name: rawName || rawLogin,
        badge: badgeKey,
        role: finalRole,
        avatarUrl: 'https://github.com/' + encodeURIComponent(rawLogin) + '.png?size=96',
        profileUrl: 'https://github.com/' + encodeURIComponent(rawLogin),
        highlightUrl: safeHighlight,
        cardFx: normalizeFx(selectedCardFx, badgeKey),
        sealAnim: normalizeSealAnim(sealAnimSelect ? sealAnimSelect.value : 'auto')
      };
      var existingIdx = contributors.findIndex(function (c) {
        return c.login.toLowerCase() === rawLogin.toLowerCase();
      });
      var targetOrder = existingIdx >= 0 ? (contributors[existingIdx].order || existingIdx) : contributors.length;

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Salvando…';
      }

      window.tpContributorsStore.saveContributor(entry, targetOrder)
        .then(function (saved) {
          var nextItem = Object.assign({}, saved.data);
          if (existingIdx >= 0) contributors[existingIdx] = nextItem;
          else contributors.push(nextItem);
          resetEditorForm(true);
          renderContributorsList();
          showFeedback('Salvo no Firestore com selo "' + BADGE_META[badgeKey].label + '"! O mural público já foi atualizado na hora.', true);
        })
        .catch(function (err) {
          showFeedback(formatErrorMessage(err, 'Erro ao salvar no Firestore.'), true);
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Adicionar / Atualizar';
          }
        });
    });
  }

  if (importJsonBtn) {
    importJsonBtn.addEventListener('click', function () {
      if (!isOwner() || !window.tpContributorsStore || !seedContributors.length) return;
      importJsonBtn.disabled = true;
      importJsonBtn.textContent = 'Importando…';
      window.tpContributorsStore.importContributors(seedContributors)
        .then(function (count) {
          showFeedback(count + ' registro(s) importado(s) para o Firestore com sucesso!', true);
        })
        .catch(function (err) {
          showFeedback(formatErrorMessage(err, 'Erro ao importar contributors.json.'), true);
        })
        .finally(function () {
          importJsonBtn.disabled = false;
          importJsonBtn.textContent = 'Importar base inicial';
        });
    });
  }

  if (copyJsonBtn) {
    copyJsonBtn.addEventListener('click', function () {
      var jsonStr = buildJsonString();
      if (!navigator.clipboard) {
        showFeedback('Não foi possível copiar automaticamente; use "Baixar backup JSON".');
        return;
      }
      navigator.clipboard.writeText(jsonStr).then(function () {
        showFeedback('Backup JSON copiado para a área de transferência!');
      }).catch(function () {
        showFeedback('Não foi possível copiar; use "Baixar backup JSON".');
      });
    });
  }

  if (downloadJsonBtn) {
    downloadJsonBtn.addEventListener('click', function () {
      var blob = new Blob([buildJsonString()], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'contributors.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showFeedback('Backup contributors.json baixado!');
    });
  }

  fetch('./sponsors.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data) return;
      if (statSponsors) statSponsors.textContent = String(Array.isArray(data.sponsors) ? data.sponsors.length : 0);
      if (statTiers) statTiers.textContent = String(Array.isArray(data.tiers) ? data.tiers.length : 0);
    })
    .catch(function () {});

  fetch('./contributors.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      seedContributors = data && Array.isArray(data.contributors) ? data.contributors.slice() : [];
      syncImportButton();
    })
    .catch(function () {});

  window.addEventListener('pagehide', function () {
    if (typeof unsubscribeLive === 'function') {
      unsubscribeLive();
      unsubscribeLive = null;
    }
  });

  document.addEventListener('tp:authchange', syncAccess);
  document.addEventListener('DOMContentLoaded', syncAccess);
  syncAccess();
})();
