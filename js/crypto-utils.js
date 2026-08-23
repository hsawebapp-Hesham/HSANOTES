/* ============================================================
   HSA Notes — crypto-utils.js
   Web Crypto wrappers: PBKDF2 key derivation, AES-GCM
   encryption/decryption, hashing and encoding helpers.
   Uses only standard Web Crypto API (works offline, Electron,
   Capacitor). No secrets are ever persisted.
   ============================================================ */
(function () {
  'use strict';

  const PBKDF2_ITERATIONS = 310000;
  const KEY_USAGE = ['encrypt', 'decrypt'];

  const Crypto = {};

  function bytesToB64(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function strToBytes(str) {
    return new TextEncoder().encode(str);
  }

  function bytesToStr(bytes) {
    return new TextDecoder().decode(bytes);
  }

  function concatBytes(a, b) {
    const out = new Uint8Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return out;
  }

  Crypto.bytesToB64 = bytesToB64;
  Crypto.b64ToBytes = b64ToBytes;
  Crypto.bytesToStr = bytesToStr;
  Crypto.strToBytes = strToBytes;
  Crypto.iterations = PBKDF2_ITERATIONS;

  /* Random bytes via CSPRNG (crypto.getRandomValues) */
  Crypto.randomBytes = function (len) {
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    return arr;
  };

  Crypto.isSupported = function () {
    return !!(window.crypto && window.crypto.getRandomValues && window.crypto.subtle);
  };

  Crypto.randomB64 = function (len) {
    return bytesToB64(Crypto.randomBytes(len));
  };

  /* RFC 4122 v4 UUID */
  Crypto.uuid = function () {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = Crypto.randomBytes(16);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = bytesToB64(b);
    return (h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' +
      h.slice(16, 20) + '-' + h.slice(20, 32)).toLowerCase();
  };

  /* SHA-256 digest → base64 */
  Crypto.sha256 = async function (input) {
    const data = typeof input === 'string' ? strToBytes(input) : input;
    const digest = await crypto.subtle.digest('SHA-256', data);
    return bytesToB64(new Uint8Array(digest));
  };

  /* Derive an AES-GCM-256 key from a master password + salt (PBKDF2) */
  Crypto.deriveKey = async function (password, saltB64, iterations) {
    const salt = b64ToBytes(saltB64);
    const iters = iterations || PBKDF2_ITERATIONS;
    const baseKey = await crypto.subtle.importKey(
      'raw',
      strToBytes(password),
      { name: 'PBKDF2' },
      false,
      ['deriveKey', 'deriveBits']
    );
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: salt,
        iterations: iters,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      KEY_USAGE
    );
  };

  /* Derive raw bits (used only for password verification hashing, so the
     AES-GCM session key itself never needs to be extractable) */
  Crypto.deriveBits = async function (password, saltB64, iterations, bitLength) {
    const salt = b64ToBytes(saltB64);
    const iters = iterations || PBKDF2_ITERATIONS;
    const baseKey = await crypto.subtle.importKey(
      'raw',
      strToBytes(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    return new Uint8Array(await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: salt, iterations: iters, hash: 'SHA-256' },
      baseKey,
      bitLength || 256
    ));
  };

  /* Verification hash for a password: sha256 of its PBKDF2-derived bits */
  Crypto.verificationHash = async function (password, saltB64, iterations) {
    const bits = await Crypto.deriveBits(password, saltB64, iterations, 256);
    return Crypto.sha256(bits);
  };

  /* Verify that `password` matches the stored verification hash */
  Crypto.verifyPassword = async function (password, saltB64, iterations, storedHash) {
    const hash = await Crypto.verificationHash(password, saltB64, iterations);
    return hash === storedHash;
  };

  /* Encrypt plaintext → { v, iv, data } (base64 fields) */
  Crypto.encrypt = async function (plaintext, key) {
    const iv = Crypto.randomBytes(12);
    const encoded = strToBytes(String(plaintext));
    const cipher = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      encoded
    );
    return {
      v: 1,
      iv: bytesToB64(iv),
      data: bytesToB64(new Uint8Array(cipher))
    };
  };

  /* Decrypt a { v, iv, data } blob back to string */
  Crypto.decrypt = async function (blob, key) {
    if (!blob || typeof blob !== 'object') return '';
    const iv = b64ToBytes(blob.iv);
    const data = b64ToBytes(blob.data);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv },
      key,
      data
    );
    return bytesToStr(new Uint8Array(plain));
  };

  /* Encrypt JSON object → single base64 string (used for backups) */
  Crypto.encryptObject = async function (obj, key) {
    const plaintext = JSON.stringify(obj);
    const blob = await Crypto.encrypt(plaintext, key);
    return JSON.stringify({
      hsa: 'encrypted-backup',
      v: 2,
      iv: blob.iv,
      data: blob.data,
      created: new Date().toISOString()
    });
  };

  /* Decrypt backup base64 string → object */
  Crypto.decryptObject = async function (packed, key) {
    const parsed = JSON.parse(packed);
    if (parsed.hsa !== 'encrypted-backup') throw new Error('Not a backup');
    const plain = await Crypto.decrypt({ iv: parsed.iv, data: parsed.data }, key);
    return JSON.parse(plain);
  };

  /* Verify that `password` derives to a key matching storedHash */
  Crypto.verifyKeyHash = Crypto.verifyPassword;

  /* Compute the verification hash for a derived key (kept for API compat) */
  Crypto.computeKeyHash = Crypto.verificationHash;

  /* Base64 helpers exposed on the namespace */
  Crypto.isSecureContext = function () {
    return !!(window.isSecureContext || location.protocol === 'file:');
  };

  window.HSA = window.HSA || {};
  window.HSA.Crypto = Crypto;
})();
