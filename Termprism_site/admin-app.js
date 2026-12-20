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
  var badgeSelect = document.getElementById('contrib-badge');
  var listEl = document.getElementById('admin-contrib-list');
  var feedbackEl = document.getElementById('admin-feedback');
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
      return 'Sem permissão no Firestore. Verifique se entrou com a conta GitHub @' + OWNER_HANDLE + '.';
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
      return {
        login: c.login,
        name: c.name,
        badge: normalizeBadge(c.badge, c.login),
        role: c.role || '',
        avatarUrl: c.avatarUrl || '',
        profileUrl: c.profileUrl || '',
        highlightUrl: c.highlightUrl || ''
      };
    });
    var payload = {
      updatedAt: new Date().toISOString().slice(0, 10),
      contributors: exportList
    };
    return JSON.stringify(payload, null, 2) + '\n';
  }

  function loadIntoForm(item) {
    if (!form || !item) return;
    var loginEl = document.getElementById('contrib-login');
    var nameEl = document.getElementById('contrib-name');
    var roleEl = document.getElementById('contrib-role');
    var urlEl = document.getElementById('contrib-url');
    if (loginEl) loginEl.value = item.login || '';
    if (nameEl) nameEl.value = item.name || '';
    if (badgeSelect) badgeSelect.value = normalizeBadge(item.badge, item.login);
    if (roleEl) roleEl.value = item.role || '';
    if (urlEl) urlEl.value = item.highlightUrl || '';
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
      info.appendChild(el('strong', '', item.name + ' (@' + item.login + ')'));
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
        highlightUrl: safeHighlight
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
          form.reset();
          if (badgeSelect) badgeSelect.value = 'code';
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
