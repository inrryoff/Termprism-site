(function () {
  'use strict';

  var FIREBASE_VERSION = '10.14.1';
  var HANDLE_CACHE_PREFIX = 'tp_gh_handle_';
  var REPO_TOKEN_CACHE_KEY = 'tp_gh_repo_token_v1';
  var UI_CACHE_KEY = 'tp_auth_ui_v1';
  var UI_CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
  var OWNER_HANDLE = 'inrryoff';
  var OWNER_GITHUB_UID = '173068509';
  var ADMIN_EMAILS = ['inrrymacollemcastroreis@gmail.com', 'inrryoff@gmail.com'];
  var slot = document.getElementById('auth-slot');

  var DEFAULT_FIRESTORE_DB_ID = 'ai-studio-neonxcodecorrect-b140e9b5-ee1d-48e2-ad85-bb22347867d1';
  var cfg = Object.assign({}, window.TERMPRISM_FIREBASE_CONFIG || {});

  function hasValidConfig(c) {
    return (
      typeof c.apiKey === 'string' &&
      c.apiKey.trim().length > 10 &&
      typeof c.appId === 'string' &&
      c.appId.trim().length > 5 &&
      typeof c.authDomain === 'string' &&
      c.authDomain.trim().length > 0
    );
  }

  if (!cfg.firestoreDatabaseId) {
    cfg.firestoreDatabaseId = DEFAULT_FIRESTORE_DB_ID;
  }

  var isConfigured = hasValidConfig(cfg);
  var configPromise = null;
  var appInstance = null;
  var authInstance = null;
  var authModule = null;
  var firebaseReadyPromise = null;
  var currentUser = null;
  var lastPublicUser = null;
  var renderedMode = '';
  var renderedSig = '';
  var dropdownEl = null;
  var setupModalEl = null;
  var statusNote = '';

  function resolveConfig() {
    if (configPromise) return configPromise;
    configPromise = (typeof window.fetch === 'function'
      ? window.fetch('./firebase-applet-config.json', { cache: 'no-store' })
          .then(function (r) { return r && r.ok ? r.json() : null; })
          .catch(function () { return null; })
      : Promise.resolve(null)
    ).then(function (fetched) {
      if (fetched && typeof fetched === 'object') {
        ['projectId', 'appId', 'apiKey', 'authDomain', 'firestoreDatabaseId', 'storageBucket', 'messagingSenderId'].forEach(function (k) {
          if ((!cfg[k] || !String(cfg[k]).trim()) && typeof fetched[k] === 'string' && fetched[k].trim()) {
            cfg[k] = fetched[k].trim();
          }
        });
      }
      if (!cfg.firestoreDatabaseId) {
        cfg.firestoreDatabaseId = DEFAULT_FIRESTORE_DB_ID;
      }
      window.TERMPRISM_FIREBASE_CONFIG = Object.assign({}, cfg);
      isConfigured = hasValidConfig(cfg);
      return cfg;
    });
    return configPromise;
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

  function sanitizeText(val, maxLen) {
    if (typeof val !== 'string') return '';
    return val.trim().slice(0, maxLen || 120);
  }

  function readRepoToken() {
    try {
      return sanitizeText(window.sessionStorage.getItem(REPO_TOKEN_CACHE_KEY) || '', 300);
    } catch (_err) {
      return '';
    }
  }

  function saveRepoToken(token) {
    if (!token) return;
    try {
      window.sessionStorage.setItem(REPO_TOKEN_CACHE_KEY, sanitizeText(token, 300));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function clearRepoToken() {
    try {
      window.sessionStorage.removeItem(REPO_TOKEN_CACHE_KEY);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function requestRepoToken() {
    var cached = readRepoToken();
    if (cached) return Promise.resolve(cached);
    if (!isConfigured) {
      return Promise.reject(new Error('Firebase Auth não configurado.'));
    }
    return loadFirebase().then(function () {
      var provider = new authModule.GithubAuthProvider();
      provider.addScope('read:user');
      provider.addScope('public_repo');
      return authModule.signInWithPopup(authInstance, provider);
    }).then(function (result) {
      var cred = authModule.GithubAuthProvider && typeof authModule.GithubAuthProvider.credentialFromResult === 'function'
        ? authModule.GithubAuthProvider.credentialFromResult(result)
        : null;
      var token = cred && typeof cred.accessToken === 'string' ? cred.accessToken.trim() : '';
      if (!token) {
        throw new Error('Não foi possível obter o token OAuth do GitHub para publicação.');
      }
      saveRepoToken(token);
      if (result && result.user) applyAuthUser(result.user);
      return token;
    });
  }

  function publishAuthUser(info) {
    lastPublicUser = info || null;
    window.tpAuth = {
      getUser: function () {
        return lastPublicUser;
      },
      getConfig: function () {
        return Object.assign({}, cfg);
      },
      whenReady: function () {
        return resolveConfig().then(function (resolvedCfg) {
          if (!hasValidConfig(resolvedCfg)) {
            return { app: null, auth: null, authModule: null, config: resolvedCfg };
          }
          return loadFirebase().then(function () {
            return {
              app: appInstance,
              auth: authInstance,
              authModule: authModule,
              config: Object.assign({}, cfg)
            };
          });
        });
      },
      requestRepoToken: requestRepoToken,
      clearRepoToken: clearRepoToken
    };
    try {
      document.dispatchEvent(new CustomEvent('tp:authchange', { detail: lastPublicUser }));
    } catch (_err) {
      // Ignore CustomEvent issues in legacy browsers
    }
  }

  function readCachedHandle(uid) {
    if (!uid) return '';
    try {
      var val = window.sessionStorage.getItem(HANDLE_CACHE_PREFIX + uid);
      return sanitizeText(val, 64);
    } catch (_err) {
      return '';
    }
  }

  function saveCachedHandle(uid, handle) {
    if (!uid || !handle) return;
    try {
      window.sessionStorage.setItem(HANDLE_CACHE_PREFIX + uid, sanitizeText(handle, 64));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function clearCachedHandle(uid) {
    if (!uid) return;
    try {
      window.sessionStorage.removeItem(HANDLE_CACHE_PREFIX + uid);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  // Non-sensitive public UI display hint (never used as auth credential or token).
  // Prevents the "Entrar -> Avatar" flicker when navigating between pages.
  function readUiHint() {
    if (!isConfigured) return null;
    try {
      var raw = window.localStorage.getItem(UI_CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      if (typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt > UI_CACHE_MAX_AGE_MS) {
        window.localStorage.removeItem(UI_CACHE_KEY);
        return null;
      }
      var displayName = sanitizeText(parsed.displayName, 120);
      var handle = sanitizeText(parsed.handle, 64);
      var photoURL = safeHttpsUrl(parsed.photoURL, '');
      var isAdmin = parsed.isAdmin === true || (handle && handle.toLowerCase() === OWNER_HANDLE);
      if (!displayName && !handle && !photoURL) return null;
      return {
        displayName: displayName || handle || 'Conta GitHub',
        handle: handle,
        photoURL: photoURL,
        isAdmin: Boolean(isAdmin)
      };
    } catch (_err) {
      return null;
    }
  }

  function saveUiHint(info) {
    if (!info || !isConfigured) return;
    try {
      window.localStorage.setItem(UI_CACHE_KEY, JSON.stringify({
        displayName: sanitizeText(info.displayName, 120),
        handle: sanitizeText(info.handle, 64),
        photoURL: safeHttpsUrl(info.photoURL, ''),
        isAdmin: Boolean(info.isAdmin),
        savedAt: Date.now()
      }));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function clearUiHint() {
    try {
      window.localStorage.removeItem(UI_CACHE_KEY);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof text === 'string') node.textContent = text;
    return node;
  }

  function githubSvg() {
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('width', '16');
    svg.setAttribute('height', '16');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute(
      'd',
      'M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .97-.31 3.16 1.18a10.96 10.96 0 0 1 5.76 0c2.19-1.49 3.16-1.18 3.16-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.39-5.26 5.67.41.36.78 1.06.78 2.14v3.18c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z'
    );
    svg.appendChild(path);
    return svg;
  }

  function closeDropdown() {
    if (dropdownEl) dropdownEl.hidden = true;
    if (!slot) return;
    var trigger = slot.querySelector('.auth-avatar-btn');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }

  function openSetupModal() {
    if (!setupModalEl) {
      setupModalEl = el('div', 'tp-modal');
      setupModalEl.hidden = true;
      setupModalEl.setAttribute('role', 'dialog');
      setupModalEl.setAttribute('aria-modal', 'true');
      setupModalEl.setAttribute('aria-labelledby', 'tp-auth-setup-title');

      var card = el('div', 'tp-modal-card tp-modal-sm');
      var head = el('div', 'tp-modal-head');
      var h2 = el('h2', 'tp-consent-modal-title', 'Login com GitHub');
      h2.id = 'tp-auth-setup-title';
      head.appendChild(h2);

      var closeBtn = el('button', 'tp-modal-close', '×');
      closeBtn.type = 'button';
      closeBtn.setAttribute('aria-label', 'Fechar aviso de login');
      closeBtn.addEventListener('click', function () { setupModalEl.hidden = true; });
      head.appendChild(closeBtn);
      card.appendChild(head);

      var body = el('div', 'auth-setup-body');
      if (!isConfigured) {
        body.appendChild(el('p', 'tp-modal-meta', 'O login seguro via Firebase Auth (plano gratuito) ainda precisa ser ativado no projeto termprism.'));
        var list = el('ol', 'auth-setup-steps');
        list.appendChild(el('li', '', 'No Firebase Console (projeto termprism), ative Authentication → GitHub.'));
        list.appendChild(el('li', '', 'Crie um OAuth App em GitHub → Developer settings usando o callback https://termprism.firebaseapp.com/__/auth/handler.'));
        list.appendChild(el('li', '', 'Cole apiKey e appId públicos em Termprism_site/auth-config.js.'));
        body.appendChild(list);
      }

      var foot = el('div', 'auth-setup-foot');
      var ghLink = el('a', 'btn-secondary tp-consent-btn', 'Abrir GitHub Sponsors');
      ghLink.href = 'https://github.com/sponsors/inrryoff';
      ghLink.target = '_blank';
      ghLink.rel = 'noopener noreferrer';

      var okBtn = el('button', 'btn-primary tp-consent-btn', 'Entendi');
      okBtn.type = 'button';
      okBtn.addEventListener('click', function () { setupModalEl.hidden = true; });

      foot.appendChild(ghLink);
      foot.appendChild(okBtn);
      body.appendChild(foot);
      card.appendChild(body);
      setupModalEl.appendChild(card);
      setupModalEl.addEventListener('click', function (ev) {
        if (ev.target === setupModalEl) setupModalEl.hidden = true;
      });
      document.body.appendChild(setupModalEl);
    }

    var errEl = setupModalEl.querySelector('.auth-setup-error');
    if (statusNote) {
      if (!errEl) {
        errEl = el('p', 'auth-setup-error', statusNote);
        var b = setupModalEl.querySelector('.auth-setup-body');
        if (b) b.insertBefore(errEl, b.querySelector('.auth-setup-foot'));
      } else {
        errEl.textContent = statusNote;
      }
    } else if (errEl) {
      errEl.remove();
    }
    setupModalEl.hidden = false;
  }

  function extractHandle(user) {
    if (!user) return '';
    var cached = readCachedHandle(user.uid);
    if (cached) return cached;
    if (user.reloadUserInfo && typeof user.reloadUserInfo.screenName === 'string' && user.reloadUserInfo.screenName.trim()) {
      var sn = sanitizeText(user.reloadUserInfo.screenName, 64);
      saveCachedHandle(user.uid, sn);
      return sn;
    }
    if (Array.isArray(user.providerData)) {
      for (var i = 0; i < user.providerData.length; i++) {
        var pd = user.providerData[i];
        if (pd && pd.providerId === 'github.com' && pd.email) {
          var email = String(pd.email).trim();
          var atIdx = email.indexOf('@');
          if (atIdx > 0) {
            var localPart = email.slice(0, atIdx);
            if (/users\.noreply\.github\.com$/i.test(email.slice(atIdx + 1))) {
              localPart = localPart.replace(/^\d+\+/, '');
            }
            if (localPart) return sanitizeText(localPart, 64);
          }
        }
      }
    }
    return '';
  }

  function extractGithubNumericUid(user) {
    if (!user) return '';
    if (Array.isArray(user.providerData)) {
      for (var i = 0; i < user.providerData.length; i++) {
        var pd = user.providerData[i];
        if (pd && pd.providerId === 'github.com' && pd.uid && /^\d+$/.test(String(pd.uid).trim())) {
          return String(pd.uid).trim();
        }
      }
    }
    if (typeof user.photoURL === 'string') {
      var m = user.photoURL.match(/avatars\.githubusercontent\.com\/u\/(\d+)/i);
      if (m && m[1]) return m[1];
    }
    return '';
  }

  function resolveHandleFromGithubApi(user) {
    var ghUid = extractGithubNumericUid(user);
    if (!ghUid || typeof window.fetch !== 'function') return;
    window.fetch('https://api.github.com/user/' + encodeURIComponent(ghUid), {
      headers: { Accept: 'application/vnd.github+json' }
    })
      .then(function (resp) { return resp.ok ? resp.json() : null; })
      .then(function (data) {
        if (!data || typeof data.login !== 'string' || !data.login.trim()) return;
        if (!currentUser || currentUser.uid !== user.uid) return;
        var login = sanitizeText(data.login, 64);
        if (!login) return;
        saveCachedHandle(user.uid, login);
        var info = toPublicUser(currentUser);
        if (info && !info.handle) info.handle = login;
        if (info) info.isAdmin = isAdminAccount(info.handle, currentUser);
        if (info) {
          saveUiHint(info);
          renderLoggedIn(info);
          publishAuthUser(info);
        }
      })
      .catch(function () {});
  }

  function isAdminAccount(handle, rawUser) {
    if (typeof handle === 'string' && handle.trim().toLowerCase() === OWNER_HANDLE) return true;
    if (!rawUser) return false;
    var ghUid = extractGithubNumericUid(rawUser);
    if (ghUid && ghUid === OWNER_GITHUB_UID) return true;
    if (rawUser.emailVerified && typeof rawUser.email === 'string') {
      var em = rawUser.email.trim().toLowerCase();
      if (ADMIN_EMAILS.indexOf(em) >= 0) return true;
    }
    return false;
  }

  function shieldAdminSvg() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3Z');
    svg.appendChild(p);
    var check = document.createElementNS(ns, 'path');
    check.setAttribute('d', 'M9 12l2 2 4-4');
    svg.appendChild(check);
    return svg;
  }

  function syncMobileAdminLink(isAdmin) {
    var navInner = document.querySelector('#mobile-nav .mobile-nav-inner');
    if (!navInner) return;
    var existing = document.getElementById('mobile-nav-admin-link');
    if (!isAdmin) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    var link = document.createElement('a');
    link.id = 'mobile-nav-admin-link';
    link.href = 'admin.html';
    link.className = 'mobile-nav-admin';
    link.appendChild(shieldAdminSvg());
    link.appendChild(el('span', '', 'Painel Admin'));
    var badge = el('span', 'mobile-nav-admin-tag', 'ADM');
    link.appendChild(badge);
    if (navInner.firstChild) {
      navInner.insertBefore(link, navInner.firstChild);
    } else {
      navInner.appendChild(link);
    }
  }

  function toPublicUser(user) {
    if (!user) return null;
    var name = sanitizeText(user.displayName, 120);
    var handle = extractHandle(user);
    var photo = safeHttpsUrl(user.photoURL, '');
    return {
      displayName: name || (handle ? handle : 'Conta GitHub'),
      handle: handle,
      photoURL: photo,
      isAdmin: isAdminAccount(handle, user)
    };
  }

  function attachAvatarWithFallback(container, photo, altText, className, fallbackClass, fallbackChar, size, eager) {
    if (!photo) {
      container.appendChild(el('span', fallbackClass, fallbackChar));
      return;
    }
    var img = document.createElement('img');
    img.src = photo;
    img.alt = altText;
    img.width = size;
    img.height = size;
    img.className = className;
    img.referrerPolicy = 'no-referrer';
    img.decoding = eager ? 'sync' : 'async';
    img.loading = 'eager';
    if (eager && 'fetchPriority' in img) {
      img.fetchPriority = 'high';
    }
    img.addEventListener('error', function () {
      if (img.parentNode === container) {
        container.replaceChild(el('span', fallbackClass, fallbackChar), img);
      }
    });
    container.appendChild(img);
  }

  function userSignature(info) {
    if (!info) return 'logged-out';
    return (info.displayName || '') + '|' + (info.handle || '') + '|' + (info.photoURL || '') + '|' + (info.isAdmin ? '1' : '0');
  }

  function renderLoggedOut() {
    syncMobileAdminLink(false);
    if (!slot) return;
    if (renderedMode === 'out') return;
    renderedMode = 'out';
    renderedSig = 'logged-out';
    slot.replaceChildren();
    dropdownEl = null;
    var btn = el('button', 'auth-login-btn');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Entrar com GitHub');
    btn.title = 'Entrar com GitHub';
    btn.appendChild(githubSvg());
    btn.appendChild(el('span', 'auth-login-label', 'Entrar'));
    btn.addEventListener('click', handleSignIn);
    slot.appendChild(btn);
  }

  function renderLoggedIn(info) {
    syncMobileAdminLink(Boolean(info && info.isAdmin));
    if (!slot || !info) return;
    var sig = userSignature(info);
    // Skip DOM rebuild when the confirmed user matches the already-rendered UI hint.
    // Keeps the avatar <img> intact in the DOM so it never blinks or reloads.
    if (renderedMode === 'in' && renderedSig === sig) return;

    renderedMode = 'in';
    renderedSig = sig;
    slot.replaceChildren();

    var name = info.displayName || 'Conta GitHub';
    var handle = info.handle || '';
    var photo = info.photoURL || '';
    var profileUrl = handle ? 'https://github.com/' + encodeURIComponent(handle) : 'https://github.com';
    var fallbackChar = (handle || name).slice(0, 1).toUpperCase();

    var wrap = el('div', 'auth-menu-wrap');
    var avatarBtn = el('button', 'auth-avatar-btn');
    avatarBtn.type = 'button';
    avatarBtn.setAttribute('aria-label', 'Gerenciar conta de ' + name);
    avatarBtn.setAttribute('aria-haspopup', 'menu');
    avatarBtn.setAttribute('aria-expanded', 'false');

    attachAvatarWithFallback(avatarBtn, photo, name, 'auth-avatar-img', 'auth-avatar-fallback', fallbackChar, 36, true);

    dropdownEl = el('div', 'auth-dropdown');
    dropdownEl.hidden = true;
    dropdownEl.setAttribute('role', 'menu');

    var head = el('div', 'auth-dropdown-head');
    attachAvatarWithFallback(head, photo, '', 'auth-dropdown-avatar', 'auth-avatar-fallback auth-dropdown-avatar-fallback', fallbackChar, 40, false);

    var meta = el('div', 'auth-dropdown-meta');
    meta.appendChild(el('strong', 'auth-dropdown-name', name));
    meta.appendChild(el('span', 'auth-dropdown-handle', handle ? '@' + handle : 'GitHub conectado'));
    head.appendChild(meta);
    dropdownEl.appendChild(head);
    dropdownEl.appendChild(el('div', 'auth-dropdown-divider'));

    if (info.isAdmin) {
      var adminLink = el('a', 'auth-dropdown-item auth-dropdown-admin');
      adminLink.href = 'admin.html';
      adminLink.setAttribute('role', 'menuitem');
      adminLink.appendChild(shieldAdminSvg());
      adminLink.appendChild(el('span', 'auth-dropdown-admin-label', 'Painel Admin'));
      adminLink.appendChild(el('span', 'auth-dropdown-admin-tag', 'ADM'));
      dropdownEl.appendChild(adminLink);
    }

    var ghProfile = el('a', 'auth-dropdown-item', 'Perfil no GitHub');
    ghProfile.href = profileUrl;
    ghProfile.target = '_blank';
    ghProfile.rel = 'noopener noreferrer';
    ghProfile.setAttribute('role', 'menuitem');
    dropdownEl.appendChild(ghProfile);

    var sponsorLink = el('a', 'auth-dropdown-item', 'Página de patrocinadores');
    sponsorLink.href = 'patrocinadores.html';
    sponsorLink.setAttribute('role', 'menuitem');
    dropdownEl.appendChild(sponsorLink);

    var cookieBtn = el('button', 'auth-dropdown-item', 'Preferências de cookies');
    cookieBtn.type = 'button';
    cookieBtn.setAttribute('role', 'menuitem');
    cookieBtn.addEventListener('click', function () {
      closeDropdown();
      if (window.tpConsent && typeof window.tpConsent.openPreferences === 'function') {
        window.tpConsent.openPreferences();
      }
    });
    dropdownEl.appendChild(cookieBtn);

    var logoutBtn = el('button', 'auth-dropdown-item auth-dropdown-logout', 'Sair da conta');
    logoutBtn.type = 'button';
    logoutBtn.setAttribute('role', 'menuitem');
    logoutBtn.addEventListener('click', handleSignOut);
    dropdownEl.appendChild(logoutBtn);

    avatarBtn.addEventListener('click', function () {
      var nextOpen = dropdownEl.hidden;
      dropdownEl.hidden = !nextOpen;
      avatarBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    });

    wrap.appendChild(avatarBtn);
    wrap.appendChild(dropdownEl);
    slot.appendChild(wrap);
  }

  function applyAuthUser(user) {
    currentUser = user || null;
    if (currentUser) {
      var info = toPublicUser(currentUser);
      if (!info.handle) resolveHandleFromGithubApi(currentUser);
      var prevSig = userSignature(lastPublicUser);
      saveUiHint(info);
      renderLoggedIn(info);
      if (userSignature(info) !== prevSig) {
        publishAuthUser(info);
      }
    } else {
      var hadUser = lastPublicUser !== null;
      clearUiHint();
      renderLoggedOut();
      if (hadUser || renderedMode === 'out') {
        publishAuthUser(null);
      }
    }
  }

  function loadFirebase() {
    if (authInstance && authModule && appInstance) return Promise.resolve();
    if (firebaseReadyPromise) return firebaseReadyPromise;
    var appUrl = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-app.js';
    var authUrl = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-auth.js';
    firebaseReadyPromise = resolveConfig().then(function () {
      if (!isConfigured) {
        throw new Error('Firebase Auth não configurado.');
      }
      return Promise.all([import(appUrl), import(authUrl)]);
    }).then(function (mods) {
      var appMod = mods[0];
      authModule = mods[1];
      var existing = appMod.getApps && appMod.getApps();
      appInstance = existing && existing.length ? existing[0] : appMod.initializeApp(cfg);
      authInstance = authModule.getAuth(appInstance);
      authModule.onAuthStateChanged(authInstance, function (user) {
        applyAuthUser(user);
      });
    }).catch(function (err) {
      firebaseReadyPromise = null;
      throw err;
    });
    return firebaseReadyPromise;
  }

  function handleSignIn() {
    statusNote = '';
    if (!isConfigured) {
      openSetupModal();
      return;
    }
    loadFirebase()
      .then(function () {
        var provider = new authModule.GithubAuthProvider();
        provider.addScope('read:user');
        return authModule.signInWithPopup(authInstance, provider);
      })
      .then(function (result) {
        if (!result || !result.user) return;
        if (typeof authModule.getAdditionalUserInfo === 'function') {
          var extra = authModule.getAdditionalUserInfo(result);
          if (extra && typeof extra.username === 'string' && extra.username.trim()) {
            saveCachedHandle(result.user.uid, extra.username.trim());
          }
        }
        applyAuthUser(result.user);
      })
      .catch(function (err) {
        var code = err && err.code ? String(err.code) : '';
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
        statusNote = 'Não foi possível concluir o login agora (' + (code || 'erro') + ').';
        openSetupModal();
      });
  }

  function handleSignOut() {
    var uid = currentUser && currentUser.uid ? currentUser.uid : '';
    closeDropdown();
    if (uid) clearCachedHandle(uid);
    clearRepoToken();
    clearUiHint();
    if (!authInstance || !authModule) {
      renderLoggedOut();
      publishAuthUser(null);
      return;
    }
    authModule.signOut(authInstance).catch(function () {});
  }

  document.addEventListener('click', function (ev) {
    if (slot && dropdownEl && !dropdownEl.hidden && !slot.contains(ev.target)) closeDropdown();
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      closeDropdown();
      if (setupModalEl && !setupModalEl.hidden) setupModalEl.hidden = true;
    }
  });

  if (!slot) {
    publishAuthUser(null);
    return;
  }

  var initialHint = readUiHint();
  if (initialHint) {
    renderLoggedIn(initialHint);
    publishAuthUser(initialHint);
  } else {
    renderLoggedOut();
    publishAuthUser(null);
  }

  resolveConfig().then(function () {
    if (isConfigured) {
      loadFirebase().catch(function () {});
    }
  });
})();
