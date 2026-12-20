(function () {
  'use strict';

  var OWNER_HANDLE = 'inrryoff';
  var DRAFT_KEY = 'tp_contributors_draft_v1';
  var GH_CONTENTS_API = 'https://api.github.com/repos/inrryoff/Termprism-site/contents/Termprism_site/contributors.json';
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
  var badgeSelect = document.getElementById('contrib-badge');
  var listEl = document.getElementById('admin-contrib-list');
  var feedbackEl = document.getElementById('admin-feedback');
  var publishBtn = document.getElementById('admin-publish-github');
  var resetDraftBtn = document.getElementById('admin-reset-draft');
  var copyJsonBtn = document.getElementById('admin-copy-json');
  var downloadJsonBtn = document.getElementById('admin-download-json');

  var contributors = [];
  var remoteContributors = null;
  var feedbackTimer = null;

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
    if (!user || typeof user.handle !== 'string') return false;
    return user.handle.trim().toLowerCase() === OWNER_HANDLE;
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
      }, 4200);
    }
  }

  function readDraft() {
    try {
      var raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.contributors)) return null;
      return parsed;
    } catch (_err) {
      return null;
    }
  }

  function saveDraft(dirty, extra) {
    try {
      var payload = {
        contributors: contributors.slice(),
        dirty: Boolean(dirty),
        savedAt: Date.now()
      };
      if (extra && extra.publishedAt) payload.publishedAt = extra.publishedAt;
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
    } catch (_err) {
      // Ignore storage errors
    }
    syncDraftButton();
  }

  function clearDraft() {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch (_err) {
      // Ignore storage errors
    }
    syncDraftButton();
  }

  function listsMatch(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    return JSON.stringify(a) === JSON.stringify(b);
  }

  function syncDraftButton() {
    if (!resetDraftBtn) return;
    var draft = readDraft();
    var hasDirty = Boolean(draft && draft.dirty && (!remoteContributors || !listsMatch(contributors, remoteContributors)));
    resetDraftBtn.hidden = !hasDirty;
    resetDraftBtn.classList.toggle('is-hidden', !hasDirty);
  }

  function utf8ToBase64(str) {
    if (typeof TextEncoder !== 'undefined') {
      var bytes = new TextEncoder().encode(str);
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return window.btoa(bin);
    }
    return window.btoa(str);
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
    var payload = {
      updatedAt: new Date().toISOString().slice(0, 10),
      contributors: contributors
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
    syncDraftButton();
    if (!listEl) return;
    listEl.replaceChildren();
    if (!contributors.length) {
      listEl.appendChild(el('p', 'sponsors-wall-sub', 'Nenhum contribuidor cadastrado ainda.'));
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
        var tmp = contributors[idx - 1];
        contributors[idx - 1] = contributors[idx];
        contributors[idx] = tmp;
        saveDraft(true);
        renderContributorsList();
        showFeedback('Ordem salva localmente. Clique em "Publicar no GitHub" para enviar.');
      });

      var rmBtn = el('button', 'tool-btn admin-btn-danger', 'Remover');
      rmBtn.type = 'button';
      rmBtn.addEventListener('click', function () {
        contributors.splice(idx, 1);
        saveDraft(true);
        renderContributorsList();
        showFeedback('Contribuidor removido e salvo localmente. Clique em "Publicar no GitHub" para tornar público.');
      });

      actions.appendChild(editBtn);
      actions.appendChild(upBtn);
      actions.appendChild(rmBtn);
      row.appendChild(actions);
      frag.appendChild(row);
    });
    listEl.appendChild(frag);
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
    if (!allowed && gateMsgEl) {
      var user = window.tpAuth && typeof window.tpAuth.getUser === 'function' ? window.tpAuth.getUser() : null;
      if (user && user.handle) {
        gateMsgEl.textContent = 'Você entrou como @' + user.handle + '. Este painel é exclusivo para @' + OWNER_HANDLE + '.';
      } else {
        gateMsgEl.textContent = 'Faça login com a conta GitHub @' + OWNER_HANDLE + ' no botão do canto superior esquerdo para acessar o painel.';
      }
    }
  }

  if (simCountInput) simCountInput.addEventListener('input', updateSimLink);
  if (simBannerCheck) simBannerCheck.addEventListener('change', updateSimLink);
  updateSimLink();

  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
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
      if (existingIdx >= 0) contributors[existingIdx] = entry;
      else contributors.push(entry);
      saveDraft(true);
      form.reset();
      if (badgeSelect) badgeSelect.value = 'code';
      renderContributorsList();
      showFeedback('Salvo localmente com selo "' + BADGE_META[badgeKey].label + '"! Já aparece no seu mural — clique em "Publicar no GitHub" para enviar para todos.', true);
    });
  }

  if (publishBtn) {
    publishBtn.addEventListener('click', function () {
      if (!isOwner()) {
        showFeedback('Entre com @' + OWNER_HANDLE + ' para publicar no GitHub.');
        return;
      }
      if (!window.tpAuth || typeof window.tpAuth.requestRepoToken !== 'function') {
        showFeedback('Login GitHub não disponível. Use "Baixar JSON" para subir manualmente.');
        return;
      }
      publishBtn.disabled = true;
      var originalText = publishBtn.textContent;
      publishBtn.textContent = 'Publicando…';
      showFeedback('Autenticando no GitHub e enviando contributors.json…', true);

      var jsonStr = buildJsonString();
      var activeToken = '';

      window.tpAuth.requestRepoToken()
        .then(function (token) {
          activeToken = token;
          return window.fetch(GH_CONTENTS_API + '?ref=main&_=' + Date.now(), {
            headers: {
              Accept: 'application/vnd.github+json',
              Authorization: 'Bearer ' + activeToken
            }
          });
        })
        .then(function (resp) {
          if (resp.status === 401 || resp.status === 403) {
            if (window.tpAuth.clearRepoToken) window.tpAuth.clearRepoToken();
            throw new Error('Permissão insuficiente (public_repo). Tente clicar novamente ou use "Baixar JSON".');
          }
          if (!resp.ok && resp.status !== 404) {
            throw new Error('Falha ao consultar contributors.json no GitHub (HTTP ' + resp.status + ').');
          }
          return resp.status === 404 ? { sha: null } : resp.json();
        })
        .then(function (meta) {
          var body = {
            message: 'chore(admin): atualizar contributors.json',
            content: utf8ToBase64(jsonStr),
            branch: 'main'
          };
          if (meta && meta.sha) body.sha = meta.sha;
          return window.fetch(GH_CONTENTS_API, {
            method: 'PUT',
            headers: {
              Accept: 'application/vnd.github+json',
              Authorization: 'Bearer ' + activeToken,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
          });
        })
        .then(function (putResp) {
          if (!putResp.ok) {
            if (putResp.status === 401 || putResp.status === 403) {
              if (window.tpAuth.clearRepoToken) window.tpAuth.clearRepoToken();
            }
            return putResp.json().catch(function () { return null; }).then(function (errBody) {
              var detail = errBody && errBody.message ? errBody.message : ('HTTP ' + putResp.status);
              throw new Error('Não foi possível salvar no GitHub: ' + detail);
            });
          }
          saveDraft(true, { publishedAt: Date.now() });
          showFeedback('Publicado no GitHub! O Firebase Hosting atualizará o site público em ~1 minuto.', true);
        })
        .catch(function (err) {
          var msg = err && err.message ? err.message : 'Erro ao publicar no GitHub.';
          showFeedback(msg + ' (Suas alterações continuam salvas aqui no navegador.)', true);
        })
        .finally(function () {
          publishBtn.disabled = false;
          publishBtn.textContent = originalText;
        });
    });
  }

  if (resetDraftBtn) {
    resetDraftBtn.addEventListener('click', function () {
      clearDraft();
      contributors = Array.isArray(remoteContributors) ? remoteContributors.slice() : [];
      renderContributorsList();
      showFeedback('Rascunho local descartado; lista restaurada do site publicado.');
    });
  }

  if (copyJsonBtn) {
    copyJsonBtn.addEventListener('click', function () {
      var jsonStr = buildJsonString();
      if (!navigator.clipboard) {
        showFeedback('Não foi possível copiar automaticamente; use "Baixar JSON".');
        return;
      }
      navigator.clipboard.writeText(jsonStr).then(function () {
        showFeedback('JSON copiado para a área de transferência!');
      }).catch(function () {
        showFeedback('Não foi possível copiar; use "Baixar JSON".');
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
      showFeedback('Arquivo contributors.json baixado!');
    });
  }

  var initialDraft = readDraft();
  if (initialDraft) {
    contributors = initialDraft.contributors.slice();
    renderContributorsList();
  }

  fetch('./sponsors.json?_=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data) return;
      if (statSponsors) statSponsors.textContent = String(Array.isArray(data.sponsors) ? data.sponsors.length : 0);
      if (statTiers) statTiers.textContent = String(Array.isArray(data.tiers) ? data.tiers.length : 0);
    })
    .catch(function () {});

  fetch('./contributors.json?_=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      remoteContributors = data && Array.isArray(data.contributors) ? data.contributors.slice() : [];
      var draft = readDraft();
      if (draft && draft.dirty) {
        if (listsMatch(draft.contributors, remoteContributors)) {
          clearDraft();
          contributors = remoteContributors.slice();
        } else {
          contributors = draft.contributors.slice();
          showFeedback('Rascunho local carregado — suas edições estão salvas aqui. Clique em "Publicar no GitHub" para enviar para todos.', true);
        }
      } else {
        contributors = remoteContributors.slice();
      }
      renderContributorsList();
    })
    .catch(function () {
      if (!contributors.length) {
        contributors = [];
        renderContributorsList();
      }
    });

  document.addEventListener('tp:authchange', syncAccess);
  document.addEventListener('DOMContentLoaded', syncAccess);
  syncAccess();
})();
