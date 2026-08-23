/* ============================================================
   HSA Notes — drive-sync.js
   Google Drive sync via OAuth 2.0 with PKCE (works without a
   backend, refresh-token capable) and the minimal drive.file
   scope. The backup stored on Drive is a single JSON file
   encrypted with the master-password key — Google only sees
   ciphertext. Includes connect, sync now, conflict resolution,
   last-sync info and unlink.
   ============================================================ */
(function () {
  'use strict';

  const SCOPE = 'openid email profile https://www.googleapis.com/auth/drive.file';
  const TOKEN_KEY = 'hsa_google_token';
  const TOKEN_URL = 'https://oauth2.googleapis.com/token';
  const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
  const ABOUT_URL = 'https://www.googleapis.com/drive/v3/about?fields=user';
  const FOLDER_NAME = 'HSA Notes';
  const FILE_NAME = 'hsa-notes-backup.json';
  const DRIVE_FILES = 'https://www.googleapis.com/drive/v3/files';
  /* The canonical media-upload host. Sending uploadType=media to the plain
     files endpoint returns 200 but is treated as a metadata-only PATCH, so
     the content is never stored and the file stays 0 bytes forever. */
  const DRIVE_UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
  /* Baked-in default relay (the bundled cloudflare-worker.js deployed on
     Cloudflare Pages) so the browser version can download the Drive backup
     out of the box. Override in advanced settings — set the field to "off"
     to disable the relay entirely. */
  const DEFAULT_RELAY_URL = 'https://hsanotes.great-site.net/hsa-callback.html';

  /* ============================================================
     Embed your Google OAuth Client ID here. Linking then works by
     clicking "Connect Google account" and picking the email in
     Google's account chooser — no manual entry in the UI.
     ============================================================ */
  const DEFAULT_CLIENT_ID = '660801794023-sqmu4b96gj1g1u6rvmm25vt3tljif05l.apps.googleusercontent.com';

  /* ============================================================
     URL of the hosted hsa-callback page (https). This file is
     included with the app; host it on any static site (e.g. GitHub
     Pages) and register this exact URL as a Redirect URI in your
     Google OAuth client. Used when the app is opened directly from
     file:// (Google rejects file:// as a redirect target).
     ============================================================ */
  const DEFAULT_CALLBACK_URL = 'https://hsanotes.great-site.net/hsa-callback.html';

  const DriveSync = {
    settings: null,
    token: null
  };

  let profileFetchInFlight = false;

  /* the embedded value wins only when the user has not overridden it */
  function getClientId() {
    const s = DriveSync.settings || {};
    return (s.driveClientId && s.driveClientId.trim()) || DEFAULT_CLIENT_ID;
  }

  function getCallbackUrl() {
    const s = DriveSync.settings || {};
    return (s.driveCallbackUrl && s.driveCallbackUrl.trim()) || DEFAULT_CALLBACK_URL;
  }

  /* Google requires client_secret for "Web application" clients at the token
     endpoint — even with PKCE. For a client-side app this is (per Google's own
     docs) "obviously not treated as a secret". This is the user's own client
     secret, baked in so the app works with ZERO setup: the user just picks a
     Gmail account. A saved override wins (set via storage for a different
     Google Cloud project). */
  const DEFAULT_CLIENT_SECRET = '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';

  function getClientSecret() {
    const s = DriveSync.settings || {};
    return (s.driveClientSecret && s.driveClientSecret.trim()) || DEFAULT_CLIENT_SECRET;
  }

  /* optional Cloudflare Worker relay that makes Drive media downloads work in
     browsers (Google redirects media downloads to a host without CORS headers,
     so plain browser fetch is blocked; a server-side worker has no such limit) */
  function getRelayUrl() {
    const s = DriveSync.settings || {};
    const custom = s.driveRelayUrl && s.driveRelayUrl.trim();
    if (custom === 'off') return '';
    return custom || DEFAULT_RELAY_URL;
  }

  /* ---------------- token handling ---------------- */
  function loadToken() {
    try {
      const raw = localStorage.getItem(TOKEN_KEY);
      DriveSync.token = raw ? JSON.parse(raw) : null;
    } catch (e) { DriveSync.token = null; }
    return DriveSync.token;
  }

  function saveToken(tok) {
    DriveSync.token = tok;
    try { localStorage.setItem(TOKEN_KEY, JSON.stringify(tok)); } catch (e) { /* ignore */ }
  }

  function clearToken() {
    DriveSync.token = null;
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
  }

  function b64url(str) {
    return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function randomVerifier() {
    const bytes = HSA.Crypto.randomBytes(64);
    return b64url(String.fromCharCode.apply(null, bytes));
  }

  async function makeChallenge(verifier) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    return b64url(String.fromCharCode.apply(null, new Uint8Array(bytes)));
  }

  function randomState() {
    return b64url(String.fromCharCode.apply(null, HSA.Crypto.randomBytes(16)));
  }

  function originOf(url) {
    try { return new URL(url).origin; } catch (e) { return ''; }
  }

  /* decode the profile claims from Google's id_token JWT (base64url payload).
     The token comes straight from Google over TLS; we only use it to display
     the account name/email — no userinfo fetch, so no CORS preflight and no
     "missing Access-Control-Allow-Origin header" errors from file:// apps. */
  function decodeIdToken(idToken) {
    try {
      if (!idToken || typeof idToken !== 'string') return null;
      const part = idToken.split('.')[1];
      if (!part) return null;
      let b64 = part.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const utf8 = decodeURIComponent(Array.prototype.map.call(
        atob(b64),
        function (c) { return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2); }
      ).join(''));
      return JSON.parse(utf8);
    } catch (e) { return null; }
  }

  /* fetch wrapper: on the desktop build every Google call goes through the
     main-process proxy (no CORS at all); in a browser we use plain fetch.
     Both return a fetch-like object ({ ok, status, json(), text() }). */
  function apiFetch(url, opts) {
    const options = opts || {};
    if (window.HSA_NATIVE && window.HSA_NATIVE.http && window.HSA_NATIVE.http.json) {
      return window.HSA_NATIVE.http.json(String(url), {
        method: options.method || 'GET',
        headers: options.headers || {},
        body: options.body
      }).then(function (res) {
        return {
          ok: !!res.ok,
          status: res.status,
          json: function () {
            try { return Promise.resolve(JSON.parse(res.text)); }
            catch (err) { return Promise.reject(err); }
          },
          text: function () { return Promise.resolve(res.text); }
        };
      });
    }
    return fetch(url, options);
  }

  /* fetch the connected Google account's email/name. The primary source is the
     id_token from the token response (no network). The fallback uses Drive's
     /about endpoint — which supports CORS — instead of the oauth userinfo
     endpoint, whose responses have NO Access-Control-Allow-Origin header and
     are therefore blocked in browsers ("missing header" console error). */
  async function attachProfile(tok) {
    if (!tok || !tok.access_token) return tok;
    try {
      const res = await apiFetch(ABOUT_URL, {
        headers: { Authorization: 'Bearer ' + tok.access_token }
      });
      if (res.ok) {
        const info = await res.json();
        const u = info && info.user;
        tok.email = (u && u.emailAddress) || tok.email || null;
        tok.name = (u && u.displayName) || null;
        saveToken(tok);
      }
    } catch (e) { /* best effort */ }
    return tok;
  }

  async function exchangeCode(code, verifier, redirectUri, clientId) {
    const params = {
      client_id: clientId,
      code: code,
      code_verifier: verifier,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri
    };
    const secret = getClientSecret();
    if (secret) params.client_secret = secret;
    const json = await postToken(params);
    const tok = {
      access_token: json.access_token,
      refresh_token: json.refresh_token || null,
      expires_at: Date.now() + (json.expires_in - 60) * 1000
    };
    const info = decodeIdToken(json.id_token);
    if (info) {
      tok.email = info.email || null;
      tok.name = info.name || null;
    }
    saveToken(tok);
    /* fallback for custom clients that lack the openid scope */
    if (!info) await attachProfile(tok);
    return tok;
  }

  async function postToken(params) {
    const body = new URLSearchParams(params).toString();
    const res = await apiFetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    });
    const json = await res.json();
    if (!res.ok || json.error) {
      const msg = json.error_description || json.error || 'oauth-error';
      if (/client[_ ]?secret/i.test(msg)) throw new Error('client-secret-missing');
      throw new Error(msg);
    }
    return json;
  }

  async function refreshToken(tok) {
    const tryRefresh = async function (withScope) {
      const params = {
        client_id: getClientId(),
        grant_type: 'refresh_token',
        refresh_token: tok.refresh_token
      };
      const secret = getClientSecret();
      if (secret) params.client_secret = secret;
      /* request the full current scope so the refreshed token never loses it */
      if (withScope) params.scope = SCOPE;
      const json = await postToken(params);
      const next = Object.assign({}, tok, {
        access_token: json.access_token,
        expires_at: Date.now() + (json.expires_in - 60) * 1000
      });
      const info = decodeIdToken(json.id_token);
      if (info) {
        next.email = info.email || next.email || null;
        next.name = info.name || null;
      }
      saveToken(next);
      return next.access_token;
    };
    try {
      return await tryRefresh(true);
    } catch (e) {
      /* older grants may not include every requested scope — retry without */
      if (isInsufficientScope(e) || /scope/i.test(String(e && e.message || ''))) {
        return await tryRefresh(false);
      }
      throw e;
    }
  }

  async function getAccessToken(forcePopup) {
    loadToken();
    if (DriveSync.token && DriveSync.token.access_token) {
      if (!DriveSync.token.expires_at || Date.now() < DriveSync.token.expires_at) {
        return DriveSync.token.access_token;
      }
      if (DriveSync.token.refresh_token) {
        try { return await refreshToken(DriveSync.token); } catch (e) { /* fall through */ }
      }
    }
    if (forcePopup) return (await runOAuthPopup()).access_token;
    return null;
  }

  /* ---------------- PKCE OAuth popup ---------------- */
  function runOAuthPopup() {
    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
      return runOAuthCapacitor();
    }
    if (window.HSA_NATIVE && window.HSA_NATIVE.oauth) {
      return runOAuthNative();
    }
    if (location.protocol === 'file:') {
      return runOAuthFileProto();
    }
    return runOAuthHttp();
  }

  /* Android (Capacitor): open Google's consent page in the system browser
     (Chrome Custom Tab) and receive the authorization code back through the
     app's custom URL scheme (hsanotes-oauth://). The hosted https callback
     page performs the redirect to the scheme, so no new redirect URI needs
     to be registered in Google Cloud for this platform.

     The web app is plain-script (no bundler), so the @capacitor/* JS packages
     never run their registerPlugin() calls. Native plugins are registered
     explicitly here before use. */
  function capPlugin(name) {
    try {
      const cap = window.Capacitor;
      if (cap && cap.registerPlugin) cap.registerPlugin(name);
    } catch (e) { /* already registered or no-op */ }
    return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) || null;
  }

  function runOAuthCapacitor() {
    return new Promise(function (resolve, reject) {
      const callbackUrl = getCallbackUrl();
      if (!callbackUrl) { reject(new Error('no-callback-url')); return; }
      const clientId = getClientId();
      if (!clientId) { reject(new Error('no-client-id')); return; }

      const verifier = randomVerifier();
      const state = randomState();
      makeChallenge(verifier).then(function (challenge) {
        const params = new URLSearchParams({
          client_id: clientId,
          redirect_uri: callbackUrl,
          response_type: 'code',
          scope: SCOPE,
          code_challenge: challenge,
          code_challenge_method: 'S256',
          access_type: 'offline',
          prompt: 'consent',
          include_granted_scopes: 'true',
          state: state
        });
        const authUrl = AUTH_URL + '?' + params.toString();

        const SCHEME = 'hsanotes-oauth';
        let settled = false;
        let appListener = null;
        function finish() {
          if (settled) return;
          settled = true;
          if (appListener && appListener.remove) { try { appListener.remove(); } catch (e) { /* ignore */ } }
          window.removeEventListener('appUrlOpen', onOpen);
          clearTimeout(timeout);
        }
        function fail(err) { finish(); reject(err); }

        function onOpen(data) {
          const raw = (data && (data.url || (data.detail && data.detail.url))) || '';
          if (raw.indexOf(SCHEME + '://') !== 0) return;
          finish();
          let u;
          try { u = new URL(raw); } catch (err2) { reject(new Error('no-code')); return; }
          const code = u.searchParams.get('code');
          const st = u.searchParams.get('state');
          const err = u.searchParams.get('error');
          if (err) { reject(new Error(err)); return; }
          if (!code) { reject(new Error('no-code')); return; }
          if (st && st !== state) { reject(new Error('state-mismatch')); return; }
          exchangeCode(code, verifier, callbackUrl, clientId).then(resolve).catch(reject);
        }

        const timeout = setTimeout(function () { fail(new Error('oauth-timeout')); }, 3 * 60 * 1000);

        /* appUrlOpen arrives through the App plugin's addListener callback,
           not as a DOM window event. Register the plugin first. */
        const App = capPlugin('App');
        if (App && App.addListener) {
          appListener = App.addListener('appUrlOpen', onOpen);
        } else {
          window.addEventListener('appUrlOpen', onOpen);
        }

        const browser = capPlugin('Browser');
        if (!browser) { fail(new Error('popup-blocked')); return; }
        browser.open({ url: authUrl }).catch(function () {
          if (!settled) fail(new Error('popup-blocked'));
        });
      });
    });
  }

  /* web app served over http(s): redirect back to this same page */
  function runOAuthHttp() {
    return new Promise(function (resolve, reject) {
      const redirectUri = location.href.split('#')[0];
      const verifier = randomVerifier();
      const state = randomState();
      makeChallenge(verifier).then(function (challenge) {
        const params = new URLSearchParams({
          client_id: getClientId(),
          redirect_uri: redirectUri,
          response_type: 'code',
          scope: SCOPE,
          code_challenge: challenge,
          code_challenge_method: 'S256',
          access_type: 'offline',
          prompt: 'consent',
          include_granted_scopes: 'true',
          state: state
        });
        const authUrl = AUTH_URL + '?' + params.toString();
        const popup = window.open(authUrl, 'hsa-oauth', 'width=520,height=640');

        if (!popup) { reject(new Error('popup-blocked')); return; }

        let settled = false;
        function settle(fn) {
          if (settled) return;
          settled = true;
          clearInterval(timer);
          clearTimeout(timeout);
          fn();
        }

        const timer = setInterval(function () {
          try {
            const loc = popup.location.href;
            if (loc.indexOf(redirectUri) === 0) {
              const hash = new URL(loc).hash || new URL(loc).search;
              const code = new URLSearchParams(hash.slice(1)).get('code');
              if (!code) { settle(function () { reject(new Error('no-code')); }); return; }
              exchangeCode(code, verifier, redirectUri, getClientId()).then(function (tok) {
                settle(function () { resolve(tok); });
              }).catch(function (e) {
                settle(function () { reject(e); });
              });
            }
          } catch (e) { /* cross-origin while loading auth page — ignore */ }
        }, 400);
        const timeout = setTimeout(function () {
          settle(function () { reject(new Error('oauth-timeout')); });
        }, 3 * 60 * 1000);
      });
    });
  }

  /* opened directly from file://: Google cannot redirect back to a file
     URI, so we use a small hosted hsa-callback.html page that posts the
     authorization code back to this window via postMessage. */
  function runOAuthFileProto() {
    return new Promise(function (resolve, reject) {
      const callbackUrl = getCallbackUrl();
      if (!callbackUrl) { reject(new Error('no-callback-url')); return; }
      const clientId = getClientId();
      if (!clientId) { reject(new Error('no-client-id')); return; }

      const verifier = randomVerifier();
      const state = randomState();
      makeChallenge(verifier).then(function (challenge) {
        const params = new URLSearchParams({
          client_id: clientId,
          redirect_uri: callbackUrl,
          response_type: 'code',
          scope: SCOPE,
          code_challenge: challenge,
          code_challenge_method: 'S256',
          access_type: 'offline',
          prompt: 'consent',
          include_granted_scopes: 'true',
          state: state
        });
        const authUrl = AUTH_URL + '?' + params.toString();

        /* NOTE: we deliberately never touch popup.closed / popup.close() /
           popup.location. Google's consent page sends a Cross-Origin-Opener-
           Policy header, so those synchronous accesses are blocked and Chrome
           logs "COOP policy would block ..." noise. The flow completes via the
           callback page's postMessage (message passing is NOT affected by
           COOP) and the callback page closes itself. */
        let popup;
        try { popup = window.open(authUrl, 'hsa-oauth', 'width=520,height=640'); }
        catch (e) { /* ignore, handled below */ }
        if (!popup) { reject(new Error('popup-blocked')); return; }

        const expectedOrigin = originOf(callbackUrl);
        let settled = false;

        function finish() {
          if (settled) return;
          settled = true;
          window.removeEventListener('message', onMessage);
          clearTimeout(timeout);
        }

        function onMessage(e) {
          const data = e.data;
          if (!data || data.type !== 'hsa-oauth') return;
          if (expectedOrigin && e.origin !== expectedOrigin) return;
          finish();
          if (data.error) { reject(new Error(data.error)); return; }
          if (data.state !== state) { reject(new Error('state-mismatch')); return; }
          if (!data.code) { reject(new Error('no-code')); return; }
          exchangeCode(data.code, verifier, callbackUrl, clientId).then(resolve).catch(reject);
        }

        const timeout = setTimeout(function () {
          finish();
          reject(new Error('oauth-timeout'));
        }, 3 * 60 * 1000);
        window.addEventListener('message', onMessage);
      });
    });
  }

  /* Electron: open Google's consent page in an in-app BrowserWindow and let
     the main process capture the redirect to the app's hosted https callback
     URL (the SAME one the web app uses). No localhost redirect URI needs to
     be registered in Google Cloud. */
  function runOAuthNative() {
    return new Promise(function (resolve, reject) {
      const oauth = window.HSA_NATIVE.oauth;
      const callbackUrl = getCallbackUrl();
      if (!callbackUrl) { reject(new Error('no-callback-url')); return; }
      const clientId = getClientId();
      if (!clientId) { reject(new Error('no-client-id')); return; }

      const verifier = randomVerifier();
      const state = randomState();
      makeChallenge(verifier).then(function (challenge) {
        const params = new URLSearchParams({
          client_id: clientId,
          redirect_uri: callbackUrl,
          response_type: 'code',
          scope: SCOPE,
          code_challenge: challenge,
          code_challenge_method: 'S256',
          access_type: 'offline',
          prompt: 'consent',
          include_granted_scopes: 'true',
          state: state
        });
        const authUrl = AUTH_URL + '?' + params.toString();
        return oauth.begin(authUrl, callbackUrl).then(function (res) {
          if (!res || !res.code) { reject(new Error('no-code')); return; }
          if (res.state && res.state !== state) { reject(new Error('state-mismatch')); return; }
          return exchangeCode(res.code, verifier, callbackUrl, clientId).then(function (tok) { resolve(tok); });
        });
      }).catch(function (e) {
        if (e && e.message === 'cancelled') reject(new Error('popup-closed'));
        else if (e && e.message === 'oauth-port-busy') reject(new Error('popup-blocked'));
        else reject(e);
      });
    });
  }

  /* ---------------- Drive API ---------------- */
  async function driveGet(path, token) {
    const res = await apiFetch(DRIVE_FILES + path, {
      headers: { Authorization: 'Bearer ' + token }
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error && json.error.message || 'drive-error');
    return json;
  }

  async function driveUpload(fileId, content, token) {
    const res = await apiFetch(DRIVE_UPLOAD + '/' + fileId + '?uploadType=media', {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: content
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error && json.error.message || 'upload-error');
    /* Google's media-upload response includes the file resource: if the
       server accepted the PATCH but stored nothing, the file stays 0 bytes
       and every future restore fails with invalid-file:parse:len0. */
    if (json && json.size !== undefined && Number(json.size) === 0) throw new Error('upload-empty');
    return json;
  }

  async function driveCreateFile(meta, token) {
    const res = await apiFetch(DRIVE_FILES, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(meta)
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error && json.error.message || 'create-error');
    return json;
  }

  /* Download the backup file content. Desktop: through the main-process proxy
     (no CORS at all). Browser: Google redirects the media download to a host
     with no CORS headers, so plain fetch is blocked — unless the optional
     relay is configured, in which case the {fileId, token} pair is POSTed to
     it and the worker (server-side) fetches the content with CORS enabled.
     The plain fetch is still attempted as a last resort and only classified
     as a download-CORS failure when it actually throws a fetch/CORS error. */
  function isFetchError(e) {
    return /failed to fetch|typeerror|networkerror|cors/i.test(String(e && e.message || ''));
  }

  async function driveDownload(fileId, token) {
    const native = !!(window.HSA_NATIVE && window.HSA_NATIVE.http && window.HSA_NATIVE.http.json);
    if (native) {
      const res = await apiFetch(DRIVE_FILES + '/' + fileId + '?alt=media', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!res.ok) throw new Error('download-error');
      return res.text();
    }
    const relay = getRelayUrl();
    if (relay) {
      try {
        const r = await fetch(relay, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileId: fileId, token: token })
        });
        if (!r.ok) {
          let detail = '';
          try { detail = (await r.text()).slice(0, 140); } catch (e) { /* ignore */ }
          throw new Error('download-error:' + r.status + (detail ? ' ' + detail : ''));
        }
        return r.text();
      } catch (e) {
        if (isFetchError(e)) throw new Error('download-cors');
        throw e;
      }
    }
    try {
      const res = await fetch(DRIVE_FILES + '/' + fileId + '?alt=media', {
        headers: { Authorization: 'Bearer ' + token }
      });
      if (!res.ok) throw new Error('download-error');
      return res.text();
    } catch (e) {
      if (isFetchError(e)) throw new Error('download-cors');
      throw e;
    }
  }

  async function ensureFolder(token) {
    const q = encodeURIComponent("name='" + FOLDER_NAME + "' and mimeType='application/vnd.google-apps.folder' and trashed=false");
    const list = await driveGet('/?q=' + q + '&fields=files(id,name)&spaces=drive', token);
    if (list.files && list.files.length) return list.files[0].id;
    const folder = await driveCreateFile({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }, token);
    return folder.id;
  }

  /* Find the backup file. Searches globally — the drive.file scope only
     returns files this app created — and prefers a NON-EMPTY, newest file:
     Drive allows duplicate names and a failed early attempt can leave an
     empty hsa-notes-backup.json behind; blindly picking files[0] then
     downloads 0 bytes ("invalid-file:parse:len0"). */
  async function findFile(token) {
    const q = encodeURIComponent("name='" + FILE_NAME + "' and trashed=false");
    const list = await driveGet('/?q=' + q + '&fields=files(id,name,size,modifiedTime)', token);
    const files = (list.files || [])
      .filter(function (f) { return f && Number(f.size) > 0; })
      .sort(function (a, b) { return String(b.modifiedTime || '').localeCompare(String(a.modifiedTime || '')); });
    return files.length ? files[0] : null;
  }

  /* ---------------- bundle build / restore ---------------- */
  async function buildBundle() {
    const [apiKeys, credentials, notes] = await Promise.all([
      HSA.Storage.apiKeys.getAll(),
      HSA.Storage.credentials.getAll(),
      HSA.Storage.notes.getAll()
    ]);
    const now = new Date().toISOString();
    const bundle = {
      app: 'HSA Notes',
      v: 1,
      savedAt: now,
      apiKeys: apiKeys,
      credentials: credentials,
      notes: notes
    };
    const key = HSA.Auth.getKey();
    const packed = await HSA.Crypto.encryptObject(bundle, key);
    return { bundle: bundle, packed: await addBackupMeta(packed) };
  }

  /* The Drive backup embeds the vault salt + iterations in the (plaintext)
     wrapper so the exact same master key can be re-derived from only the
     password on ANY device. That is what makes "restore my data anywhere"
     possible after a fresh install or a new computer. */
  async function addBackupMeta(packed) {
    let parsed;
    try { parsed = JSON.parse(packed); } catch (e) { return packed; }
    if (!parsed || parsed.hsa === undefined || parsed.iv === undefined || parsed.data === undefined) return packed;
    const vault = await HSA.Storage.getVault();
    if (vault && vault.salt) {
      parsed.salt = vault.salt;
      parsed.iterations = vault.iterations || HSA.Crypto.iterations;
      return JSON.stringify(parsed);
    }
    return packed;
  }

  /* decrypt a Drive backup with a given key (session key on this device,
     or a password-derived key during a fresh-install restore).
     Sub-codes tell us WHY it failed: parse (not a backup / relay returned
     something else) vs decrypt (wrong master key — e.g. password changed
     since the last upload). */
  async function unpackRemote(packed, key) {
    const decryptKey = key || HSA.Auth.getKey();
    const size = packed == null ? 0 : String(packed).length;
    let parsed;
    try { parsed = JSON.parse(packed); } catch (e) {
      throw new Error('invalid-file:parse:len' + size);
    }
    if (!parsed || parsed.hsa === undefined || parsed.iv === undefined || parsed.data === undefined) {
      throw new Error('invalid-file:parse:keys len' + size);
    }
    try {
      return await HSA.Crypto.decryptObject(
        JSON.stringify({ hsa: parsed.hsa, v: parsed.v, iv: parsed.iv, data: parsed.data }),
        decryptKey
      );
    } catch (e) {
      let vaultSalt = '';
      try { const v = await HSA.Storage.getVault(); vaultSalt = v && v.salt ? String(v.salt).slice(0, 8) : ''; } catch (err) { /* ignore */ }
      throw new Error('invalid-file:decrypt salt=' + String(parsed.salt || '').slice(0, 8) + ' vault=' + vaultSalt);
    }
  }

  /* ---------------- restore ---------------- */
  /* Full "restore on a fresh install" flow: connect to the Google account
     that owns the backup, download it, re-derive the master key from the
     password + embedded salt, create the vault, decrypt and store the data.
     Called from the first-run setup screen. */
  async function restoreFromBackup(password) {
    await HSA.Storage.open();
    DriveSync.settings = await HSA.Storage.getSettings();
    const token = await getAccessToken(true);
    const folderId = await ensureFolder(token);
    const file = await findFile(token);
    if (!file) throw new Error('no-backup');

    const remoteContent = await driveDownload(file.id, token);
    let parsed;
    try { parsed = JSON.parse(remoteContent); } catch (e) { throw new Error('invalid-file'); }
    if (!parsed || !parsed.salt || !parsed.iterations) throw new Error('invalid-file');

    const key = await HSA.Crypto.deriveKey(password, parsed.salt, parsed.iterations);
    let bundle;
    try {
      bundle = await HSA.Crypto.decryptObject(
        JSON.stringify({ hsa: parsed.hsa, v: parsed.v, iv: parsed.iv, data: parsed.data }),
        key
      );
    } catch (e) { throw new Error('invalid-file'); }

    if (!bundle || !Array.isArray(bundle.apiKeys) || !Array.isArray(bundle.credentials) || !Array.isArray(bundle.notes)) {
      throw new Error('invalid-file');
    }

    /* vault created with the SAME salt/iterations as the backup so the
       master key stays identical and future syncs work on this device too */
    await HSA.Auth.restoreVault(password, parsed.salt, parsed.iterations);

    await Promise.all([
      HSA.Storage.apiKeys.clear(),
      HSA.Storage.credentials.clear(),
      HSA.Storage.notes.clear()
    ]);
    if (bundle.apiKeys.length) await HSA.Storage.apiKeys.bulkPut(bundle.apiKeys);
    if (bundle.credentials.length) await HSA.Storage.credentials.bulkPut(bundle.credentials);
    if (bundle.notes.length) await HSA.Storage.notes.bulkPut(bundle.notes);

    await HSA.ApiKeys.load();
    await HSA.Credentials.load();
    await HSA.Notes.load();

    /* mark the restored backup as the last sync so the status line is correct */
    const s = await HSA.Storage.getSettings();
    await HSA.Storage.saveSettings({ driveSync: { enabled: true, lastSyncAt: bundle.savedAt || null, fileId: file.id } });
    DriveSync.settings = await HSA.Storage.getSettings();
    return bundle;
  }

  /* Restore on THIS device (already unlocked): overwrite local data with the
     copy that is currently on Drive. */
  async function restoreFromDrive() {
    return withScopeHeal(async function () {
      const token = await getAccessToken(true);
      const folderId = await ensureFolder(token);
      const file = await findFile(token);
      if (!file) throw new Error('no-backup');
      const remoteContent = await driveDownload(file.id, token);
      const remoteBundle = await unpackRemote(remoteContent);
      await replaceLocal(remoteBundle, file.id);
      return 'restored';
    });
  }

  /* Re-encrypt and re-upload the Drive backup with the CURRENT session key.
     Called right after a master-password change so the remote backup is never
     left encrypted with the old (now-unknown) key — which would make it
     un-restorable. Overwrites the existing backup file directly; it does NOT
     download/decrypt the old one. Any failure is the caller's job to swallow
     (the password change itself must always succeed). */
  async function rekeyBackup() {
    const token = await getAccessToken(true);
    const folderId = await ensureFolder(token);
    const file = await findFile(token);
    const { bundle, packed } = await buildBundle();
    let fileId;
    if (file) {
      await driveUpload(file.id, packed, token);
      fileId = file.id;
    } else {
      const created = await driveCreateFile({ name: FILE_NAME, parents: [folderId], mimeType: 'application/json' }, token);
      await driveUpload(created.id, packed, token);
      fileId = created.id;
    }
    await updateSyncMeta(bundle.savedAt, fileId);
  }

  /* ---------------- sync ---------------- */
  /* silent = background/auto sync: never block on a conflict prompt,
     ambiguous cases simply do nothing and report 'cancelled' */
  async function syncOnce(silent) {
    const token = await getAccessToken(true);
    const folderId = await ensureFolder(token);
    const file = await findFile(token);
    const { bundle, packed } = await buildBundle();

    if (!file) {
      /* first sync: upload */
      const created = await driveCreateFile({ name: FILE_NAME, parents: [folderId], mimeType: 'application/json' }, token);
      await driveUpload(created.id, packed, token);
      await HSA.Storage.saveSettings({ driveSync: { enabled: true, lastSyncAt: bundle.savedAt, fileId: created.id } });
      DriveSync.settings = await HSA.Storage.getSettings();
      return 'uploaded';
    }

    const remoteContent = await driveDownload(file.id, token);
    let remoteBundle;
    try {
      remoteBundle = await unpackRemote(remoteContent);
    } catch (e) {
      if (e.message.indexOf('invalid-file') === 0) {
        /* local master key can't decrypt remote → ask user whether to overwrite */
        if (silent) return 'cancelled';
        const useLocal = await conflictPrompt('invalid');
        if (useLocal) {
          await driveUpload(file.id, packed, token);
          await updateSyncMeta(bundle.savedAt, file.id);
          return 'uploaded';
        }
        return 'cancelled';
      }
      throw e;
    }

    const remoteTime = new Date(remoteBundle.savedAt || 0).getTime();
    const localTime = new Date(bundle.savedAt).getTime();

    if (remoteTime > localTime) {
      /* remote is newer — download */
      await replaceLocal(remoteBundle, file.id);
      return 'downloaded';
    } else if (localTime > remoteTime) {
      /* local is newer — upload */
      await driveUpload(file.id, packed, token);
      await updateSyncMeta(bundle.savedAt, file.id);
      return 'uploaded';
    } else {
      /* same time — ambiguous; in silent/auto mode do nothing */
      if (silent) return 'cancelled';
      const useLocal = await conflictPrompt('equal');
      if (useLocal) {
        await driveUpload(file.id, packed, token);
        await updateSyncMeta(bundle.savedAt, file.id);
        return 'uploaded';
      } else {
        await replaceLocal(remoteBundle, file.id);
        return 'downloaded';
      }
    }
  }

  function isInsufficientScope(e) {
    const msg = String(e && e.message || '');
    /* relay-wrapped download errors carry Google's text inside a
       "download-error:<status>" prefix — never trigger re-consent on those */
    if (msg.indexOf('download-error') === 0) return false;
    return /insufficient/i.test(msg);
  }

  /* when Google says the access token lacks the required scope (e.g. a token
     issued before the current scope set), automatically re-request consent —
     Google then grants the full current scope — and retry once. */
  async function withScopeHeal(fn) {
    try {
      return await fn();
    } catch (e) {
      if (!isInsufficientScope(e)) throw e;
      const tok = await runOAuthPopup();
      if (!tok) return 'cancelled';
      try {
        return await fn();
      } catch (e2) {
        if (isInsufficientScope(e2)) throw new Error('insufficient-scope');
        throw e2;
      }
    }
  }

  async function syncNow(silent) {
    return withScopeHeal(function () { return syncOnce(silent); });
  }

  async function updateSyncMeta(savedAt, fileId) {
    const s = await HSA.Storage.getSettings();
    await HSA.Storage.saveSettings({ driveSync: { enabled: true, lastSyncAt: savedAt, fileId: fileId || s.driveSync.fileId } });
    DriveSync.settings = await HSA.Storage.getSettings();
  }

  async function replaceLocal(remoteBundle, fileId) {
    const now = new Date().toISOString();
    if (Array.isArray(remoteBundle.apiKeys)) {
      await HSA.Storage.apiKeys.clear();
      if (remoteBundle.apiKeys.length) await HSA.Storage.apiKeys.bulkPut(remoteBundle.apiKeys);
    }
    if (Array.isArray(remoteBundle.credentials)) {
      await HSA.Storage.credentials.clear();
      if (remoteBundle.credentials.length) await HSA.Storage.credentials.bulkPut(remoteBundle.credentials);
    }
    if (Array.isArray(remoteBundle.notes)) {
      await HSA.Storage.notes.clear();
      if (remoteBundle.notes.length) await HSA.Storage.notes.bulkPut(remoteBundle.notes);
    }
    await updateSyncMeta(remoteBundle.savedAt || now, fileId);
    /* refresh page caches */
    await HSA.ApiKeys.load();
    await HSA.Credentials.load();
    await HSA.Notes.load();
  }

  function conflictPrompt(kind) {
    return new Promise(function (resolve) {
      const t = HSA.I18n.t;
      const body = HSA.UI.el('div', {});
      body.appendChild(HSA.UI.el('p', { style: 'color:var(--color-text-secondary)' }, t('sync.conflictDesc')));
      if (kind === 'invalid') {
        body.appendChild(HSA.UI.el('p', { class: 'text-danger mt-1', style: 'font-size:13px' }, t('sync.invalidFile')));
      }
      const overlay = HSA.UI.modal({
        title: t('sync.conflictTitle'),
        body: body,
        size: 'sm',
        footer: [
          '<button class="btn btn-outline" data-role="cancel">' + t('common.cancel') + '</button>',
          '<button class="btn btn-outline" data-role="local">' + t('sync.conflictLocal') + '</button>',
          '<button class="btn btn-primary" data-role="remote">' + t('sync.conflictRemote') + '</button>'
        ]
      });
      overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () { overlay.close('cancel'); });
      overlay.querySelector('[data-role="local"]').addEventListener('click', function () { overlay.close('local'); });
      overlay.querySelector('[data-role="remote"]').addEventListener('click', function () { overlay.close('remote'); });
      const orig = overlay.close;
      overlay.close = function (r) { orig(r); resolve(r === 'local'); };
    });
  }

  /* ---------------- connect / unlink ---------------- */
  async function connect() {
    try {
      await runOAuthPopup();
      return true;
    } catch (e) {
      if (e.message === 'popup-blocked') return 'popup-blocked';
      if (e.message === 'popup-closed' || e.message === 'oauth-timeout' || e.message === 'cancelled') return 'cancelled';
      if (e.message === 'no-client-id') return 'no-client-id';
      if (e.message === 'no-callback-url') return 'no-callback-url';
      if (e.message === 'client-secret-missing') return 'client-secret-missing';
      return false;
    }
  }

  async function unlink() {
    clearToken();
    const s = await HSA.Storage.getSettings();
    await HSA.Storage.saveSettings({ driveSync: { enabled: false, lastSyncAt: s.driveSync.lastSyncAt, fileId: null } });
    DriveSync.settings = await HSA.Storage.getSettings();
  }

  function isConnected() {
    loadToken();
    return !!(DriveSync.token && DriveSync.token.access_token);
  }

  /* ---------------- render ---------------- */
  async function render() {
    const section = document.getElementById('page-sync');
    if (!section) return;
    await HSA.Storage.open();
    DriveSync.settings = await HSA.Storage.getSettings();

    section.innerHTML = '';
    section.appendChild(HSA.UI.pageHeader('sync.title', 'sync.subtitle'));

    const t = HSA.I18n.t;
    const isNative = !!(window.HSA_NATIVE && window.HSA_NATIVE.oauth);
    const fileProto = location.protocol === 'file:' && !isNative;
    if (fileProto && !getCallbackUrl()) {
      section.appendChild(HSA.UI.el('div', { class: 'archive-banner', html:
        HSA.UI.I('alert', 'icon-sm') + ' ' + HSA.UI.esc(t('sync.redirectNote'))
      }));
    }

    const layout = HSA.UI.el('div', { class: 'gen-layout' });

    /* left: controls */
    const panel = HSA.UI.el('div', { class: 'gen-panel card' });
    layout.appendChild(panel);

    /* Status */
    const connected = isConnected();
    const status = HSA.UI.el('div', { class: 'sync-status' });
    status.appendChild(HSA.UI.el('span', { class: 'sync-dot ' + (connected ? 'connected' : 'disconnected') }));
    const stText = HSA.UI.el('div', {});
    const stLine = HSA.UI.el('div', { style: 'font-weight:700;font-size:15px' });
    const tok = DriveSync.token;
    if (connected && tok && (tok.email || tok.name)) {
      stLine.textContent = tok.name ? tok.name + ' — ' + (tok.email || '') : tok.email;
    } else {
      stLine.textContent = connected ? t('sync.connected') : t('sync.notConnected');
    }
    stText.appendChild(stLine);
    const stSub = HSA.UI.el('div', { class: 'text-secondary', style: 'font-size:13px' });
    stSub.textContent = t('sync.lastSync') + ': ' + (DriveSync.settings.driveSync.lastSyncAt ? HSA.UI.formatDate(DriveSync.settings.driveSync.lastSyncAt) : t('sync.never'));
    stText.appendChild(stSub);
    status.appendChild(stText);
    panel.appendChild(status);

    /* Actions */
    const actions = HSA.UI.el('div', { class: 'sync-actions mt-2' });
    const syncBtn = HSA.UI.el('button', { class: 'btn btn-primary' });
    syncBtn.innerHTML = HSA.UI.I('refresh', 'icon-sm') + '<span></span>';
    syncBtn.querySelector('span').textContent = t('sync.syncNow');
    actions.appendChild(syncBtn);

    const restoreBtn = HSA.UI.el('button', { class: 'btn btn-outline' });
    restoreBtn.innerHTML = HSA.UI.I('download', 'icon-sm') + '<span></span>';
    restoreBtn.querySelector('span').textContent = t('sync.restore');
    actions.appendChild(restoreBtn);

    const connectBtn = HSA.UI.el('button', { class: 'btn btn-outline' });
    connectBtn.innerHTML = HSA.UI.I(connected ? 'x' : 'globe', 'icon-sm') + '<span></span>';
    connectBtn.querySelector('span').textContent = connected ? t('sync.unlink') : t('sync.connect');
    actions.appendChild(connectBtn);

    panel.appendChild(actions);

    syncBtn.addEventListener('click', function () { doSync(syncBtn); });
    restoreBtn.addEventListener('click', function () {
      HSA.UI.confirm({ danger: true, message: t('sync.restoreConfirm'), confirmText: t('sync.restore') }).then(function (ok) {
        if (!ok) return;
        restoreBtn.disabled = true;
        restoreFromDrive().then(function (r) {
          if (r === 'cancelled') { restoreBtn.disabled = false; render(); return; }
          HSA.UI.toast(t('sync.restored'));
          render();
        }).catch(function (e) {
          const code = e.message;
          if (code === 'no-backup') HSA.UI.toast(t('sync.restoreNoBackup'), 'error');
          else if (code === 'download-cors') HSA.UI.toast(t('sync.downloadCors'), 'error');
          else if (code === 'upload-empty') HSA.UI.toast(t('sync.uploadEmpty'), 'error');
          else if (code === 'download-error' || (code && code.indexOf('download-error:') === 0)) {
            const detail = code.indexOf('download-error:') === 0 ? code.slice('download-error:'.length).trim() : '';
            HSA.UI.toast(t('sync.downloadError') + (detail ? ' (' + detail + ')' : ''), 'error');
          }
          else if (code && code.indexOf('invalid-file') === 0) {
            const detail = code.indexOf(':') >= 0 ? code.slice(code.indexOf(':') + 1) : '';
            HSA.UI.toast(t('sync.invalidFile') + (detail ? ' (' + detail + ')' : ''), 'error');
          }
          else if (code === 'popup-closed' || code === 'popup-blocked') { /* silent */ }
          else HSA.UI.toast(t('sync.noInternet') + ' (' + String(code) + ')', 'error');
          restoreBtn.disabled = false;
          render();
        });
      });
    });
    connectBtn.addEventListener('click', function () {
      if (connected) {
        HSA.UI.confirm({ danger: true, message: t('sync.unlinkConfirm'), confirmText: t('sync.unlink') }).then(function (ok) {
          if (ok) { unlink().then(function () { HSA.UI.toast(t('common.deleted')); render(); }); }
        });
      } else {
        connect().then(function (res) {
          if (res === true) {
            HSA.UI.toast(t('sync.connected'));
            render();
            /* like other apps: sync automatically right after the Google
               account is linked — no extra click needed */
            doSync();
          }
          else if (res === 'no-client-id') HSA.UI.toast(t('sync.noClientId'), 'error');
          else if (res === 'no-callback-url') HSA.UI.toast(t('sync.noCallbackUrl'), 'error');
          else if (res === 'client-secret-missing') HSA.UI.toast(t('sync.clientSecretMissing'), 'error');
          else if (res === 'popup-blocked' || res === 'popup-closed' || res === 'oauth-timeout') HSA.UI.toast(t('sync.oauthFailed'), 'error');
          else if (res === 'cancelled') { /* silent */ }
          else HSA.UI.toast(t('sync.noInternet'), 'error');
        });
      }
    });

    if (connected && tok && !tok.email && !profileFetchInFlight) {
      profileFetchInFlight = true;
      attachProfile(tok).then(function () {
        profileFetchInFlight = false;
        render();
      }).catch(function () { profileFetchInFlight = false; });
    }

    /* right: info */
    const info = HSA.UI.el('div', { class: 'gen-panel card' });
    layout.appendChild(info);
    info.appendChild(HSA.UI.el('div', { class: 'gen-section-title' }, t('sync.noteTitle')));
    info.appendChild(HSA.UI.el('p', { class: 'text-secondary', style: 'font-size:13.5px;line-height:1.9' }, t('sync.note')));

    section.appendChild(layout);
  }

  async function doSync(btn) {
    const original = btn ? btn.innerHTML : null;
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner"></span> <span>' + HSA.I18n.t('sync.syncing') + '</span>';
    }
    try {
      const result = await syncNow(false);
      if (result === 'downloaded') HSA.UI.toast(HSA.I18n.t('sync.restored'));
      else if (result === 'uploaded') HSA.UI.toast(HSA.I18n.t('sync.uploaded'));
      else if (result === 'cancelled') { /* user chose to cancel */ }
      else HSA.UI.toast(HSA.I18n.t('sync.success'));
    } catch (e) {
      const code = e && e.message;
      const known = ['invalid-file', 'client-secret-missing', 'popup-closed', 'popup-blocked', 'oauth-timeout', 'drive-error', 'no-backup', 'insufficient-scope', 'download-cors', 'download-error', 'upload-empty'];
      const knownPrefixed = code && (code.indexOf('invalid-file') === 0 || code.indexOf('download-error:') === 0);
      if (known.indexOf(code) < 0 && !knownPrefixed && window.console && console.error) console.error(e);
      if (code && code.indexOf('invalid-file') === 0) {
        const detail = code.indexOf(':') >= 0 ? code.slice(code.indexOf(':') + 1) : '';
        HSA.UI.toast(HSA.I18n.t('sync.invalidFile') + (detail ? ' (' + detail + ')' : ''), 'error');
      } else if (code === 'client-secret-missing') {
        HSA.UI.toast(HSA.I18n.t('sync.clientSecretMissing'), 'error');
      } else if (code === 'insufficient-scope') {
        HSA.UI.toast(HSA.I18n.t('sync.insufficientScope'), 'error');
      } else if (code === 'download-cors') {
        HSA.UI.toast(HSA.I18n.t('sync.downloadCors'), 'error');
      } else if (code === 'upload-empty') {
        HSA.UI.toast(HSA.I18n.t('sync.uploadEmpty'), 'error');
      } else if (code === 'download-error' || (code && code.indexOf('download-error:') === 0)) {
        const detail = code.indexOf('download-error:') === 0 ? code.slice('download-error:'.length).trim() : '';
        HSA.UI.toast(HSA.I18n.t('sync.downloadError') + (detail ? ' (' + detail + ')' : ''), 'error');
      } else if (code === 'popup-closed' || code === 'popup-blocked' || code === 'oauth-timeout') {
        HSA.UI.toast(HSA.I18n.t('sync.oauthFailed'), 'error');
      } else {
        HSA.UI.toast(HSA.I18n.t('sync.noInternet') + ' (' + String(code) + ')', 'error');
      }
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = original; }
      render();
    }
  }

  DriveSync.render = render;
  DriveSync.connect = connect;
  DriveSync.unlink = unlink;
  DriveSync.isConnected = isConnected;
  DriveSync.getAccessToken = getAccessToken;
  DriveSync.syncNow = syncNow;
  DriveSync.restoreFromBackup = restoreFromBackup;
  DriveSync.restoreFromDrive = restoreFromDrive;
  DriveSync.rekeyBackup = rekeyBackup;

  window.HSA = window.HSA || {};
  window.HSA.DriveSync = DriveSync;
})();
