/* ============================================================
   HSA Notes — auth.js
   Master-password authentication with real client-side crypto:
   PBKDF2 key derivation, AES-GCM encryption of all sensitive
   data, in-memory session key only (never persisted), failed
   attempt lockout, auto-lock, password change (re-encrypt) and
   portable encrypted backup export/import.
   ============================================================ */
(function () {
  'use strict';

  const MAX_ATTEMPTS = 5;
  const LOCKOUT_SECONDS = 30;
  const MIN_PASSWORD_LENGTH = 8;

  /* Per-store sensitive fields that must always be encrypted */
  const SENSITIVE_FIELDS = {
    apiKeys: ['keyValue'],
    credentials: ['username', 'password'],
    notes: ['contentHtml']
  };

  const Auth = {
    sessionKey: null,
    unlocked: false,
    lockTimer: null,
    lockInterval: null
  };

  /* ---------------- vault presence ---------------- */
  Auth.hasVault = async function () {
    await HSA.Storage.open();
    const vault = await HSA.Storage.getVault();
    return !!(vault && vault.salt && vault.verificationHash);
  };

  /* Throw a specific, user-facing error code when the environment cannot
     do cryptography (e.g. opened over plain http in a non-secure context). */
  function ensureCrypto() {
    if (!HSA.Crypto.isSupported()) throw new Error('crypto');
  }

  /* ---------------- setup (first run) ---------------- */
  Auth.setup = async function (password) {
    ensureCrypto();
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error('weak');
    }
    await HSA.Storage.open();
    const salt = HSA.Crypto.randomB64(16);
    const iterations = HSA.Crypto.iterations;
    const key = await HSA.Crypto.deriveKey(password, salt, iterations);
    const verificationHash = await HSA.Crypto.verificationHash(password, salt, iterations);
    await HSA.Storage.saveVault({ salt: salt, iterations: iterations, verificationHash: verificationHash });
    Auth.sessionKey = key;
    Auth.unlocked = true;
    return key;
  };

  /* Create a vault from a previously backed-up password + salt + iterations
     (used when restoring from a Google Drive backup on a fresh device).
     Uses the SAME salt/iterations as the backup so the derived master key
     matches the original device and future syncs stay compatible. */
  Auth.restoreVault = async function (password, salt, iterations) {
    ensureCrypto();
    if (password.length < MIN_PASSWORD_LENGTH) throw new Error('weak');
    await HSA.Storage.open();
    const key = await HSA.Crypto.deriveKey(password, salt, iterations);
    const verificationHash = await HSA.Crypto.verificationHash(password, salt, iterations);
    await HSA.Storage.saveVault({ salt: salt, iterations: iterations, verificationHash: verificationHash });
    Auth.sessionKey = key;
    Auth.unlocked = true;
    return key;
  };

  /* ---------------- unlock ---------------- */
  Auth.unlock = async function (password) {
    ensureCrypto();
    const vault = await HSA.Storage.getVault();
    if (!vault) throw new Error('no-vault');
    const ok = await HSA.Crypto.verifyPassword(password, vault.salt, vault.iterations, vault.verificationHash);
    if (!ok) throw new Error('bad-password');
    const key = await HSA.Crypto.deriveKey(password, vault.salt, vault.iterations);
    Auth.sessionKey = key;
    Auth.unlocked = true;
    Auth.failedAttempts = 0;
    return key;
  };

  /* ---------------- lock / logout ---------------- */
  Auth.lock = function (reason) {
    Auth.sessionKey = null;
    Auth.unlocked = false;
    Auth.stopAutoLock();
    if (window.HSA.Main && HSA.Main.onLock) HSA.Main.onLock(reason || 'lock');
  };

  Auth.logout = function () {
    Auth.lock('logout');
  };

  Auth.getKey = function () {
    if (!Auth.unlocked) throw new Error('locked');
    return Auth.sessionKey;
  };

  /* ---------------- failed attempts + lockout ---------------- */
  Auth.failedAttempts = 0;
  Auth.lockoutUntil = 0;

  Auth.attemptFailed = function () {
    Auth.failedAttempts++;
    if (Auth.failedAttempts >= MAX_ATTEMPTS) {
      Auth.lockoutUntil = Date.now() + LOCKOUT_SECONDS * 1000;
      Auth.failedAttempts = 0;
      return { locked: true, seconds: LOCKOUT_SECONDS };
    }
    return { locked: false, remaining: MAX_ATTEMPTS - Auth.failedAttempts };
  };

  Auth.isLockedOut = function () {
    if (Auth.lockoutUntil && Date.now() < Auth.lockoutUntil) {
      return Math.ceil((Auth.lockoutUntil - Date.now()) / 1000);
    }
    Auth.lockoutUntil = 0;
    return 0;
  };

  /* ---------------- auto lock ---------------- */
  Auth.lockMinutes = 5;

  Auth.loadLockMinutes = async function () {
    try {
      const s = await HSA.Storage.getSettings();
      Auth.lockMinutes = parseInt(s.autoLockMinutes, 10) || 0;
    } catch (e) { Auth.lockMinutes = 5; }
    return Auth.lockMinutes;
  };

  Auth.startAutoLock = function () {
    Auth.stopAutoLock();
    Auth.loadLockMinutes().then(function () { Auth.scheduleLock(); });
  };

  Auth.scheduleLock = function () {
    if (Auth.lockTimer) clearTimeout(Auth.lockTimer);
    if (Auth.lockMinutes <= 0) return;
    Auth.lockTimer = setTimeout(function () {
      if (Auth.unlocked) Auth.lock('autolock');
    }, Auth.lockMinutes * 60 * 1000);
  };

  /* Called on any user activity while unlocked */
  Auth.onActivity = function () {
    if (!Auth.unlocked) return;
    if (Auth.lockTimer) Auth.scheduleLock();
    else Auth.startAutoLock();
  };

  Auth.stopAutoLock = function () {
    if (Auth.lockTimer) { clearTimeout(Auth.lockTimer); Auth.lockTimer = null; }
    if (Auth.lockInterval) { clearInterval(Auth.lockInterval); Auth.lockInterval = null; }
  };

  /* ---------------- change master password (re-encrypt all) ---------------- */
  async function reencryptItem(item, oldKey, newKey, fields) {
    const out = Object.assign({}, item);
    for (const f of fields) {
      if (item[f]) {
        const plain = await HSA.Crypto.decrypt(item[f], oldKey);
        out[f] = await HSA.Crypto.encrypt(plain, newKey);
      }
    }
    return out;
  }

  Auth.changePassword = async function (oldPw, newPw) {
    ensureCrypto();
    if (newPw.length < MIN_PASSWORD_LENGTH) throw new Error('weak');
    await HSA.Storage.open();
    const vault = await HSA.Storage.getVault();
    const ok = await HSA.Crypto.verifyPassword(oldPw, vault.salt, vault.iterations, vault.verificationHash);
    if (!ok) throw new Error('bad-password');

    const oldKey = await HSA.Crypto.deriveKey(oldPw, vault.salt, vault.iterations);
    const newSalt = HSA.Crypto.randomB64(16);
    const newIterations = HSA.Crypto.iterations;
    const newKey = await HSA.Crypto.deriveKey(newPw, newSalt, newIterations);
    const verificationHash = await HSA.Crypto.verificationHash(newPw, newSalt, newIterations);

    for (const store of Object.keys(SENSITIVE_FIELDS)) {
      const items = await HSA.Storage[store].getAll();
      const reencrypted = [];
      for (const item of items) {
        reencrypted.push(await reencryptItem(item, oldKey, newKey, SENSITIVE_FIELDS[store]));
      }
      if (reencrypted.length) await HSA.Storage[store].bulkPut(reencrypted);
    }

    await HSA.Storage.saveVault({ salt: newSalt, iterations: newIterations, verificationHash: verificationHash });
    Auth.sessionKey = newKey;
    Auth.unlocked = true;

    /* Re-encrypt the Drive backup with the new key so it isn't orphaned: the
       previous remote backup was encrypted with the old password and could
       never be restored after a password change. Best-effort only — a Drive
       failure must never block the password change. */
    try {
      const ds = HSA.DriveSync;
      if (ds && ds.isConnected && ds.isConnected() && ds.rekeyBackup) {
        const enabled = ds.settings && ds.settings.driveSync ? ds.settings.driveSync.enabled : true;
        if (enabled) ds.rekeyBackup().catch(function () {});
      }
    } catch (e) { /* ignore — password change must succeed regardless of Drive */ }

    return newKey;
  };

  /* ---------------- portable encrypted backup ---------------- */
  Auth.exportBackup = async function (password) {
    ensureCrypto();
    await HSA.Storage.open();
    const salt = HSA.Crypto.randomB64(16);
    const backupKey = await HSA.Crypto.deriveKey(password, salt, HSA.Crypto.iterations);

    const [apiKeys, credentials, notes] = await Promise.all([
      HSA.Storage.apiKeys.getAll(),
      HSA.Storage.credentials.getAll(),
      HSA.Storage.notes.getAll()
    ]);

    const bundle = { app: 'HSA Notes', version: 1, exportedAt: new Date().toISOString(), apiKeys: apiKeys, credentials: credentials, notes: notes };
    const packed = await HSA.Crypto.encryptObject(bundle, backupKey);
    const parsed = JSON.parse(packed);
    parsed.salt = salt;
    parsed.iterations = HSA.Crypto.iterations;
    return JSON.stringify(parsed);
  };

  Auth.importBackup = async function (packedString, password) {
    ensureCrypto();
    await HSA.Storage.open();
    let parsed;
    try { parsed = JSON.parse(packedString); } catch (e) { throw new Error('invalid'); }
    if (!parsed.salt || !parsed.iterations) throw new Error('invalid');
    const backupKey = await HSA.Crypto.deriveKey(password, parsed.salt, parsed.iterations);
    let bundle;
    try {
      bundle = await HSA.Crypto.decryptObject(JSON.stringify({ hsa: parsed.hsa, v: parsed.v, iv: parsed.iv, data: parsed.data }), backupKey);
    } catch (e) { throw new Error('invalid'); }

    if (!bundle || !Array.isArray(bundle.apiKeys) || !Array.isArray(bundle.credentials) || !Array.isArray(bundle.notes)) {
      throw new Error('invalid');
    }

    await Promise.all([
      HSA.Storage.apiKeys.clear(),
      HSA.Storage.credentials.clear(),
      HSA.Storage.notes.clear()
    ]);
    if (bundle.apiKeys.length) await HSA.Storage.apiKeys.bulkPut(bundle.apiKeys);
    if (bundle.credentials.length) await HSA.Storage.credentials.bulkPut(bundle.credentials);
    if (bundle.notes.length) await HSA.Storage.notes.bulkPut(bundle.notes);
    return bundle;
  };

  /* ---------------- encryption helpers for item fields ---------------- */
  Auth.encryptFields = async function (item, fields) {
    const key = Auth.getKey();
    const out = Object.assign({}, item);
    for (const f of fields) {
      if (item[f] !== undefined && item[f] !== null && item[f] !== '') {
        out[f] = await HSA.Crypto.encrypt(String(item[f]), key);
      } else {
        out[f] = null;
      }
    }
    return out;
  };

  Auth.decryptFields = async function (item, fields) {
    const key = Auth.getKey();
    const out = Object.assign({}, item);
    for (const f of fields) {
      if (item[f] && typeof item[f] === 'object') {
        try {
          out['_' + f] = await HSA.Crypto.decrypt(item[f], key);
        } catch (e) {
          out['_' + f] = '';
        }
      } else {
        out['_' + f] = item[f] || '';
      }
    }
    return out;
  };

  Auth.sensitiveFields = SENSITIVE_FIELDS;
  Auth.MIN_PASSWORD_LENGTH = MIN_PASSWORD_LENGTH;

  window.HSA = window.HSA || {};
  window.HSA.Auth = Auth;
})();
