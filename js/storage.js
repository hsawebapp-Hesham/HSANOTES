/* ============================================================
   HSA Notes — storage.js
   Data-access abstraction layer. Backends, in order of priority:
     1. native — Electron fs-backed JSON files via window.HSA_NATIVE
     2. indexeddb — primary browser backend
     3. localstorage — fallback for browsers that restrict IndexedDB
   The rest of the app talks to the unified layer and never
   depends on the active backend.
   ============================================================ */
(function () {
  'use strict';

  const DB_NAME = 'hsa-notes-db';
  const DB_VERSION = 2;
  const SETTINGS_KEY = 'app_settings';
  const VAULT_KEY = 'master_vault';

  const STORES = ['apiKeys', 'credentials', 'notes', 'settings', 'authVault'];

  const DEFAULT_SETTINGS = {
    language: 'ar',
    theme: 'light',
    autoLockMinutes: 5,
    passwordGeneratorDefaults: {
      length: 16,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: false,
      customExclude: '',
      passphrase: false,
      passphraseWords: 4,
      passphraseSep: '-',
      passphraseCapitalize: true,
      passphraseNumber: true
    },
    driveSync: { enabled: false, lastSyncAt: null, fileId: null },
    driveClientId: '',
    driveCallbackUrl: '',
    driveClientSecret: ''
  };

  const Storage = {
    backend: 'indexeddb',
    ready: null
  };

  /* ---------------- IndexedDB backend ---------------- */
  let db = null;

  function idbOpen() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (e) {
        const d = e.target.result;
        const tx = e.target.transaction;

        /* Migration: early builds created the single-key stores settings /
           authVault with the wrong key path (e.g. 'id'), which makes put()
           throw "Evaluating the object store's key path did not yield a value".
           Rebuild those stores keyed by 'key', preserving any saved data. */
        if (e.oldVersion < 2) {
          ['settings', 'authVault'].forEach(function (name) {
            var store = null;
            try { store = tx.objectStore(name); } catch (err) { store = null; }
            if (store && String(store.keyPath || '') !== 'key') {
              var rows = [];
              var cur = store.openCursor();
              cur.onsuccess = function () {
                var c = cur.result;
                if (c) { rows.push(c.value); c.continue(); return; }
                try {
                  d.deleteObjectStore(name);
                  var ns = d.createObjectStore(name, { keyPath: 'key' });
                  rows.forEach(function (r) {
                    if (r && typeof r === 'object') {
                      var k = r.key !== undefined ? r.key : (r.id !== undefined ? r.id : 'key');
                      ns.put({ key: k, value: (r.value !== undefined) ? r.value : r });
                    } else {
                      ns.put({ key: 'key', value: r });
                    }
                  });
                } catch (err2) { /* schema rebuild failed; store creation below still runs */ }
              };
              cur.onerror = function () { /* ignore, migration is best-effort */ };
            } else if (!store) {
              d.createObjectStore(name, { keyPath: 'key' });
            }
          });
        }

        if (!d.objectStoreNames.contains('apiKeys')) {
          const s = d.createObjectStore('apiKeys', { keyPath: 'id' });
          s.createIndex('title', 'title', { unique: false });
          s.createIndex('category', 'category', { unique: false });
          s.createIndex('tags', 'tags', { multiEntry: true });
          s.createIndex('isArchived', 'isArchived', { unique: false });
          s.createIndex('isFavorite', 'isFavorite', { unique: false });
          s.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
        if (!d.objectStoreNames.contains('credentials')) {
          const s = d.createObjectStore('credentials', { keyPath: 'id' });
          s.createIndex('siteName', 'siteName', { unique: false });
          s.createIndex('category', 'category', { unique: false });
          s.createIndex('tags', 'tags', { multiEntry: true });
          s.createIndex('isArchived', 'isArchived', { unique: false });
          s.createIndex('isFavorite', 'isFavorite', { unique: false });
          s.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
        if (!d.objectStoreNames.contains('notes')) {
          const s = d.createObjectStore('notes', { keyPath: 'id' });
          s.createIndex('title', 'title', { unique: false });
          s.createIndex('folder', 'folder', { unique: false });
          s.createIndex('tags', 'tags', { multiEntry: true });
          s.createIndex('isArchived', 'isArchived', { unique: false });
          s.createIndex('isPinned', 'isPinned', { unique: false });
          s.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
        if (!d.objectStoreNames.contains('settings')) {
          d.createObjectStore('settings', { keyPath: 'key' });
        }
        if (!d.objectStoreNames.contains('authVault')) {
          d.createObjectStore('authVault', { keyPath: 'key' });
        }
      };
      req.onsuccess = function () {
        db = req.result;
        resolve();
      };
      req.onerror = function () { reject(req.error); };
      req.onblocked = function () { reject(new Error('IndexedDB blocked')); };
    });
  }

  function idbGetAll(store) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).getAll();
      req.onsuccess = function () { resolve(req.result || []); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function idbGet(store, key) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(store, 'readonly');
      const req = tx.objectStore(store).get(key);
      req.onsuccess = function () { resolve(req.result || null); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function idbPut(store, obj) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).put(obj);
      tx.oncomplete = function () { resolve(obj); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  function idbBulkPut(store, arr) {
    return new Promise(function (resolve, reject) {
      if (!arr.length) return resolve();
      const tx = db.transaction(store, 'readwrite');
      const os = tx.objectStore(store);
      arr.forEach(function (o) { os.put(o); });
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  function idbDelete(store, key) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).delete(key);
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  function idbClear(store) {
    return new Promise(function (resolve, reject) {
      const tx = db.transaction(store, 'readwrite');
      tx.objectStore(store).clear();
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
    });
  }

  /* ---------------- localStorage fallback backend ---------------- */
  function lsKey(store) { return 'hsa_' + store; }
  const KEY_FIELD = { apiKeys: 'id', credentials: 'id', notes: 'id', settings: 'key', authVault: 'key' };

  function keyOf(store, obj) { return obj[KEY_FIELD[store]]; }

  function lsRead(store) {
    try {
      const raw = localStorage.getItem(lsKey(store));
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function lsWrite(store, arr) {
    localStorage.setItem(lsKey(store), JSON.stringify(arr));
  }

  function lsGetAll(store) { return Promise.resolve(lsRead(store)); }

  function lsGet(store, key) {
    const arr = lsRead(store);
    return Promise.resolve(arr.find(function (o) { return keyOf(store, o) === key; }) || null);
  }

  function lsPut(store, obj) {
    const arr = lsRead(store);
    const idx = arr.findIndex(function (o) { return keyOf(store, o) === keyOf(store, obj); });
    if (idx >= 0) arr[idx] = obj; else arr.push(obj);
    lsWrite(store, arr);
    return Promise.resolve(obj);
  }

  function lsBulkPut(store, items) {
    const arr = lsRead(store);
    items.forEach(function (obj) {
      const idx = arr.findIndex(function (o) { return keyOf(store, o) === keyOf(store, obj); });
      if (idx >= 0) arr[idx] = obj; else arr.push(obj);
    });
    lsWrite(store, arr);
    return Promise.resolve();
  }

  function lsDelete(store, key) {
    let arr = lsRead(store);
    arr = arr.filter(function (o) { return keyOf(store, o) !== key; });
    lsWrite(store, arr);
    return Promise.resolve();
  }

  function lsClear(store) {
    localStorage.removeItem(lsKey(store));
    return Promise.resolve();
  }

  /* ---------------- native (Electron) backend ---------------- */
  function isNative() {
    return !!(window.HSA_NATIVE && window.HSA_NATIVE.storage && window.HSA_NATIVE.storage.put);
  }

  function nativeGetAll(store) { return window.HSA_NATIVE.storage.getAll(store); }
  function nativeGet(store, key) { return window.HSA_NATIVE.storage.get(store, key); }
  function nativePut(store, obj) { return window.HSA_NATIVE.storage.put(store, obj); }
  function nativeBulkPut(store, arr) { return window.HSA_NATIVE.storage.bulkPut(store, arr); }
  function nativeDelete(store, key) { return window.HSA_NATIVE.storage.remove(store, key); }
  function nativeClear(store) { return window.HSA_NATIVE.storage.clear(store); }

  /* ---------------- unified helpers ---------------- */
  const unified = {};

  STORES.forEach(function (store) {
    unified[store] = {
      getAll: function () {
        if (isNative()) return nativeGetAll(store);
        return Storage.backend === 'indexeddb' ? idbGetAll(store) : lsGetAll(store);
      },
      get: function (key) {
        if (isNative()) return nativeGet(store, key);
        return Storage.backend === 'indexeddb' ? idbGet(store, key) : lsGet(store, key);
      },
      put: function (obj) {
        if (isNative()) return nativePut(store, obj);
        return Storage.backend === 'indexeddb' ? idbPut(store, obj) : lsPut(store, obj);
      },
      bulkPut: function (arr) {
        if (isNative()) return nativeBulkPut(store, arr);
        return Storage.backend === 'indexeddb' ? idbBulkPut(store, arr) : lsBulkPut(store, arr);
      },
      remove: function (key) {
        if (isNative()) return nativeDelete(store, key);
        return Storage.backend === 'indexeddb' ? idbDelete(store, key) : lsDelete(store, key);
      },
      clear: function () {
        if (isNative()) return nativeClear(store);
        return Storage.backend === 'indexeddb' ? idbClear(store) : lsClear(store);
      }
    };
  });

  /* ---------------- settings ---------------- */
  function getSettings() {
    return unified.settings.get(SETTINGS_KEY).then(function (row) {
      const saved = row ? row.value : {};
      return Object.assign({}, DEFAULT_SETTINGS,
        JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
        saved,
        {
          passwordGeneratorDefaults: Object.assign({}, DEFAULT_SETTINGS.passwordGeneratorDefaults,
            saved.passwordGeneratorDefaults || {}),
          driveSync: Object.assign({}, DEFAULT_SETTINGS.driveSync, saved.driveSync || {})
        });
    });
  }

  function saveSettings(patch) {
    return getSettings().then(function (current) {
      const merged = Object.assign({}, current, patch, {
        passwordGeneratorDefaults: Object.assign({}, current.passwordGeneratorDefaults,
          (patch.passwordGeneratorDefaults || {})),
        driveSync: Object.assign({}, current.driveSync, (patch.driveSync || {}))
      });
      return unified.settings.put({ key: SETTINGS_KEY, value: merged }).then(function () { return merged; });
    });
  }

  /* ---------------- auth vault ---------------- */
  function getVault() {
    return unified.authVault.get(VAULT_KEY).then(function (row) {
      return row ? row.value : null;
    });
  }

  function saveVault(vault) {
    return unified.authVault.put({ key: VAULT_KEY, value: vault });
  }

  /* ---------------- public open / wipe ---------------- */
  Storage.open = function () {
    if (Storage.ready) return Storage.ready;
    if (isNative()) {
      Storage.backend = 'native';
      Storage.ready = Promise.resolve();
      return Storage.ready;
    }
    Storage.ready = idbOpen().catch(function () {
      Storage.backend = 'localstorage';
      return Promise.resolve();
    });
    return Storage.ready;
  };

  Storage.wipe = function () {
    return Promise.all([
      unified.apiKeys.clear(),
      unified.credentials.clear(),
      unified.notes.clear(),
      unified.settings.clear(),
      unified.authVault.clear()
    ]).then(function () {
      /* also drop browser-local leftovers: the Drive OAuth token, the
         localStorage fallback stores and language/theme caches */
      try {
        localStorage.removeItem('hsa_google_token');
        localStorage.removeItem('hsa_lang');
        localStorage.removeItem('hsa_theme');
        ['hsa_apiKeys', 'hsa_credentials', 'hsa_notes', 'hsa_settings', 'hsa_authVault'].forEach(function (k) {
          localStorage.removeItem(k);
        });
      } catch (e) { /* ignore */ }
    });
  };

  Storage.getSettings = getSettings;
  Storage.saveSettings = saveSettings;
  Storage.getVault = getVault;
  Storage.saveVault = saveVault;
  Storage.defaults = DEFAULT_SETTINGS;

  /* expose the object stores to the rest of the app */
  STORES.forEach(function (storeName) {
    Storage[storeName] = unified[storeName];
  });

  window.HSA = window.HSA || {};
  window.HSA.Storage = Storage;
})();
