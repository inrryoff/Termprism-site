(function () {
  'use strict';

  var FIREBASE_VERSION = '10.14.1';
  var DEFAULT_FIRESTORE_DB_ID = 'ai-studio-neonxcodecorrect-b140e9b5-ee1d-48e2-ad85-bb22347867d1';
  var VALID_BADGES = ['owner', 'maintainer', 'code', 'reviewer', 'tester', 'docs', 'contributor'];
  var VALID_CARD_FX = ['none', 'hsr', 'sovereign', 'nova', 'void', 'prism', 'aurora', 'matrix', 'pulse', 'circuit', 'ember'];
  var VALID_SEAL_ANIMS = ['auto', 'float', 'spin', 'pulse', 'glow', 'static'];

  function normalizeCardFx(raw, badge) {
    if (typeof raw === 'string') {
      var clean = raw.trim().toLowerCase();
      if (VALID_CARD_FX.indexOf(clean) >= 0) return clean;
    }
    if (badge === 'owner') return 'hsr';
    if (badge === 'maintainer') return 'prism';
    if (badge === 'code') return 'circuit';
    if (badge === 'reviewer') return 'pulse';
    if (badge === 'tester') return 'matrix';
    if (badge === 'docs') return 'aurora';
    return 'none';
  }

  function normalizeSealAnim(raw) {
    if (typeof raw === 'string') {
      var clean = raw.trim().toLowerCase();
      if (VALID_SEAL_ANIMS.indexOf(clean) >= 0) return clean;
    }
    return 'auto';
  }

  var OperationType = {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write'
  };

  var dbReadyPromise = null;
  var activeAuth = null;

  function sanitizeStr(val, maxLen) {
    if (typeof val !== 'string') return '';
    return val.trim().slice(0, maxLen);
  }

  function safeHttps(val, maxLen) {
    var raw = sanitizeStr(val, maxLen);
    if (!raw) return '';
    try {
      var parsed = new URL(raw);
      return parsed.protocol === 'https:' ? parsed.href.slice(0, maxLen) : '';
    } catch (_err) {
      return '';
    }
  }

  function normalizeBadge(raw, login) {
    if (typeof raw === 'string' && VALID_BADGES.indexOf(raw) >= 0) return raw;
    if (raw === 'dev') return 'code';
    if (typeof login === 'string' && login.trim().toLowerCase() === 'inrryoff') return 'owner';
    return 'code';
  }

  function normalizeContributorPayload(entry, orderIndex) {
    var login = sanitizeStr(entry && entry.login ? String(entry.login).replace(/^@/, '') : '', 40);
    if (!login || !/^[A-Za-z0-9-]+$/.test(login)) {
      throw new Error('Informe um @login válido do GitHub (letras, números e hífen).');
    }
    var docId = login.toLowerCase();
    var badge = normalizeBadge(entry && entry.badge, docId);
    var name = sanitizeStr(entry && entry.name ? entry.name : login, 80) || login;
    var role = sanitizeStr(entry && entry.role ? entry.role : 'Contribuição no Termprism', 120) || 'Contribuição no Termprism';
    var avatarUrl = safeHttps(entry && entry.avatarUrl, 300) || ('https://github.com/' + encodeURIComponent(login) + '.png?size=96').slice(0, 300);
    var profileUrl = safeHttps(entry && entry.profileUrl, 200) || ('https://github.com/' + encodeURIComponent(login)).slice(0, 200);
    var highlightUrl = safeHttps(entry && entry.highlightUrl, 300);
    var orderNum = typeof orderIndex === 'number' && Number.isFinite(orderIndex)
      ? Math.max(0, Math.min(100000, Math.floor(orderIndex)))
      : 0;
    var dataPayload = {
      login: login,
      name: name,
      badge: badge,
      role: role,
      avatarUrl: avatarUrl,
      profileUrl: profileUrl,
      highlightUrl: highlightUrl,
      order: orderNum
    };
    dataPayload.cardFx = normalizeCardFx(entry && entry.cardFx, badge);
    dataPayload.sealAnim = normalizeSealAnim(entry && entry.sealAnim);

    return {
      docId: docId,
      data: dataPayload
    };
  }

  function handleFirestoreError(error, operationType, path) {
    var user = activeAuth && activeAuth.currentUser ? activeAuth.currentUser : null;
    var providerInfo = [];
    if (user && Array.isArray(user.providerData)) {
      providerInfo = user.providerData.map(function (p) {
        return {
          providerId: p && p.providerId ? p.providerId : null,
          email: p && p.email ? p.email : null
        };
      });
    }
    var errInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: user ? user.uid : null,
        email: user ? user.email : null,
        emailVerified: user ? user.emailVerified : null,
        isAnonymous: user ? user.isAnonymous : null,
        tenantId: user ? user.tenantId : null,
        providerInfo: providerInfo
      },
      operationType: operationType,
      path: path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  }

  function loadConfigFallback() {
    var globalCfg = Object.assign({}, window.TERMPRISM_FIREBASE_CONFIG || {});
    if (globalCfg.apiKey && globalCfg.appId && globalCfg.firestoreDatabaseId) {
      return Promise.resolve(globalCfg);
    }
    return window.fetch('./firebase-applet-config.json', { cache: 'no-store' })
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (fetched) {
        if (fetched && typeof fetched === 'object') {
          ['projectId', 'appId', 'apiKey', 'authDomain', 'firestoreDatabaseId'].forEach(function (k) {
            if ((!globalCfg[k] || !String(globalCfg[k]).trim()) && typeof fetched[k] === 'string' && fetched[k].trim()) {
              globalCfg[k] = fetched[k].trim();
            }
          });
        }
        if (!globalCfg.firestoreDatabaseId) {
          globalCfg.firestoreDatabaseId = DEFAULT_FIRESTORE_DB_ID;
        }
        return globalCfg;
      });
  }

  function initFirestore() {
    if (dbReadyPromise) return dbReadyPromise;
    var fsUrl = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-firestore.js';
    var appUrl = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-app.js';
    var authUrl = 'https://www.gstatic.com/firebasejs/' + FIREBASE_VERSION + '/firebase-auth.js';

    var authBoot = window.tpAuth && typeof window.tpAuth.whenReady === 'function'
      ? window.tpAuth.whenReady()
      : loadConfigFallback().then(function (cfg) {
          return Promise.all([import(appUrl), import(authUrl)]).then(function (mods) {
            var existing = mods[0].getApps && mods[0].getApps();
            var app = existing && existing.length ? existing[0] : mods[0].initializeApp(cfg);
            return { app: app, auth: mods[1].getAuth(app), config: cfg };
          });
        });

    dbReadyPromise = Promise.all([authBoot, import(fsUrl)]).then(function (res) {
      var boot = res[0];
      var fs = res[1];
      if (!boot || !boot.app || !boot.config) {
        throw new Error('Firebase não configurado.');
      }
      var dbId = boot.config.firestoreDatabaseId || DEFAULT_FIRESTORE_DB_ID;
      var db = fs.getFirestore(boot.app, dbId);
      activeAuth = boot.auth || null;

      return { db: db, auth: activeAuth, fs: fs };
    }).catch(function (err) {
      dbReadyPromise = null;
      throw err;
    });

    return dbReadyPromise;
  }

  function mapDocs(snap) {
    var list = [];
    snap.forEach(function (d) {
      var data = d.data();
      if (!data || typeof data !== 'object') return;
      list.push({
        login: data.login || d.id,
        name: data.name || data.login || d.id,
        badge: normalizeBadge(data.badge, data.login || d.id),
        role: data.role || '',
        avatarUrl: data.avatarUrl || '',
        profileUrl: data.profileUrl || '',
        highlightUrl: data.highlightUrl || '',
        cardFx: normalizeCardFx(data.cardFx, normalizeBadge(data.badge, data.login || d.id)),
        sealAnim: normalizeSealAnim(data.sealAnim),
        order: typeof data.order === 'number' ? data.order : list.length
      });
    });
    list.sort(function (a, b) {
      return (a.order || 0) - (b.order || 0);
    });
    return list;
  }

  function listContributors() {
    return initFirestore().then(function (ctx) {
      var q = ctx.fs.query(
        ctx.fs.collection(ctx.db, 'contributors'),
        ctx.fs.orderBy('order', 'asc'),
        ctx.fs.limit(100)
      );
      return ctx.fs.getDocs(q).then(mapDocs).catch(function (err) {
        handleFirestoreError(err, OperationType.LIST, 'contributors');
      });
    });
  }

  function subscribeContributors(onData, onError) {
    var cancelled = false;
    var unsub = null;

    initFirestore().then(function (ctx) {
      if (cancelled) return;
      var q = ctx.fs.query(
        ctx.fs.collection(ctx.db, 'contributors'),
        ctx.fs.orderBy('order', 'asc'),
        ctx.fs.limit(100)
      );
      unsub = ctx.fs.onSnapshot(
        q,
        function (snap) {
          if (typeof onData === 'function') onData(mapDocs(snap));
        },
        function (err) {
          try {
            handleFirestoreError(err, OperationType.LIST, 'contributors');
          } catch (wrapped) {
            if (typeof onError === 'function') onError(wrapped);
          }
        }
      );
    }).catch(function (err) {
      if (typeof onError === 'function') onError(err);
    });

    return function () {
      cancelled = true;
      if (typeof unsub === 'function') {
        unsub();
        unsub = null;
      }
    };
  }

  function saveContributor(entry, orderIndex) {
    return initFirestore().then(function (ctx) {
      var user = ctx.auth && ctx.auth.currentUser ? ctx.auth.currentUser : null;
      if (!user) {
        throw new Error('Faça login com GitHub (@inrryoff) antes de salvar.');
      }
      var norm = normalizeContributorPayload(entry, orderIndex);
      var ref = ctx.fs.doc(ctx.db, 'contributors', norm.docId);
      var path = 'contributors/' + norm.docId;

      return ctx.fs.getDoc(ref)
        .catch(function (err) {
          handleFirestoreError(err, OperationType.GET, path);
        })
        .then(function (snap) {
          if (snap && snap.exists()) {
            var updatePayload = Object.assign({}, norm.data, {
              updatedAt: ctx.fs.serverTimestamp()
            });
            return ctx.fs.updateDoc(ref, updatePayload).catch(function (err) {
              handleFirestoreError(err, OperationType.UPDATE, path);
            });
          }
          var createPayload = Object.assign({}, norm.data, {
            ownerUid: user.uid,
            createdAt: ctx.fs.serverTimestamp(),
            updatedAt: ctx.fs.serverTimestamp()
          });
          return ctx.fs.setDoc(ref, createPayload).catch(function (err) {
            handleFirestoreError(err, OperationType.CREATE, path);
          });
        })
        .then(function () {
          return norm;
        });
    });
  }

  function removeContributor(login) {
    return initFirestore().then(function (ctx) {
      var user = ctx.auth && ctx.auth.currentUser ? ctx.auth.currentUser : null;
      if (!user) {
        throw new Error('Faça login com GitHub (@inrryoff) antes de remover.');
      }
      var docId = sanitizeStr(String(login || '').replace(/^@/, ''), 40).toLowerCase();
      if (!docId || !/^[a-z0-9-]+$/.test(docId)) {
        throw new Error('Login inválido.');
      }
      var path = 'contributors/' + docId;
      return ctx.fs.deleteDoc(ctx.fs.doc(ctx.db, 'contributors', docId)).catch(function (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      });
    });
  }

  function reorderContributors(orderedList) {
    if (!Array.isArray(orderedList) || !orderedList.length) return Promise.resolve();
    return initFirestore().then(function (ctx) {
      var user = ctx.auth && ctx.auth.currentUser ? ctx.auth.currentUser : null;
      if (!user) {
        throw new Error('Faça login com GitHub (@inrryoff) antes de reordenar.');
      }
      var batch = ctx.fs.writeBatch(ctx.db);
      orderedList.forEach(function (item, idx) {
        if (!item || !item.login) return;
        var docId = sanitizeStr(String(item.login).replace(/^@/, ''), 40).toLowerCase();
        if (!docId || !/^[a-z0-9-]+$/.test(docId)) return;
        var ref = ctx.fs.doc(ctx.db, 'contributors', docId);
        batch.update(ref, {
          order: idx,
          updatedAt: ctx.fs.serverTimestamp()
        });
      });
      return batch.commit().catch(function (err) {
        handleFirestoreError(err, OperationType.WRITE, 'contributors');
      });
    });
  }

  function importContributors(items) {
    if (!Array.isArray(items) || !items.length) return Promise.resolve(0);
    return initFirestore().then(function (ctx) {
      var user = ctx.auth && ctx.auth.currentUser ? ctx.auth.currentUser : null;
      if (!user) {
        throw new Error('Faça login com GitHub (@inrryoff) antes de importar.');
      }
      return listContributors().then(function (existingList) {
        var existingSet = {};
        existingList.forEach(function (c) {
          existingSet[String(c.login || '').toLowerCase()] = true;
        });
        var batch = ctx.fs.writeBatch(ctx.db);
        var count = 0;
        items.forEach(function (rawItem, idx) {
          var norm = normalizeContributorPayload(rawItem, idx);
          var ref = ctx.fs.doc(ctx.db, 'contributors', norm.docId);
          if (existingSet[norm.docId]) {
            batch.update(ref, Object.assign({}, norm.data, {
              updatedAt: ctx.fs.serverTimestamp()
            }));
          } else {
            batch.set(ref, Object.assign({}, norm.data, {
              ownerUid: user.uid,
              createdAt: ctx.fs.serverTimestamp(),
              updatedAt: ctx.fs.serverTimestamp()
            }));
          }
          count += 1;
        });
        if (!count) return 0;
        return batch.commit()
          .then(function () { return count; })
          .catch(function (err) {
            handleFirestoreError(err, OperationType.WRITE, 'contributors');
          });
      });
    });
  }

  window.tpContributorsStore = {
    init: initFirestore,
    listContributors: listContributors,
    subscribeContributors: subscribeContributors,
    saveContributor: saveContributor,
    removeContributor: removeContributor,
    reorderContributors: reorderContributors,
    importContributors: importContributors,
    OperationType: OperationType,
    handleFirestoreError: handleFirestoreError
  };
})();
