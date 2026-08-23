/* ============================================================
   HSA Notes — main.js
   Application entry point: boot sequence, auth screen wiring,
   dashboard renderer, auto-lock activity listeners and the
   lock/logout handler that wipes in-memory key material.
   ============================================================ */
(function () {
  'use strict';

  const Main = {};

  /* ---------------- Boot ---------------- */
  async function boot() {
    await HSA.Storage.open();

    /* i18n */
    let lang = 'ar';
    try {
      const s = await HSA.Storage.getSettings();
      lang = s.language || 'ar';
    } catch (e) {
      try { lang = localStorage.getItem('hsa_lang') || 'ar'; } catch (e2) { /* ignore */ }
    }
    HSA.I18n.init(lang);

    /* theme */
    let theme = 'light';
    try {
      const s = await HSA.Storage.getSettings();
      theme = s.theme || 'light';
    } catch (e) {
      try { theme = localStorage.getItem('hsa_theme') || 'light'; } catch (e2) { /* ignore */ }
    }
    document.documentElement.setAttribute('data-theme', theme);
    const themeIcon = document.getElementById('theme-icon');
    if (themeIcon) themeIcon.innerHTML = HSA.UI.I(theme === 'dark' ? 'sun' : 'moon');

    /* register pages */
    HSA.Router.register('dashboard', { render: dashboard });
    HSA.Router.register('apikeys', HSA.ApiKeys);
    HSA.Router.register('credentials', HSA.Credentials);
    HSA.Router.register('generator', HSA.Generator);
    HSA.Router.register('notes', HSA.Notes);
    HSA.Router.register('sync', HSA.DriveSync);
    HSA.Router.register('settings', HSA.Settings);
    HSA.Router.register('about', HSA.About);

    HSA.Router.init();

    /* Service worker (PWA install + offline) — browser only, never on file://, Electron or Capacitor */
    if ('serviceWorker' in navigator && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* ignore */ });
    }

    /* activity-based auto-lock */
    ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, function () { HSA.Auth.onActivity(); }, { passive: true });
    });

    /* If master password was changed, re-schedule auto-lock */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && HSA.Auth.unlocked) HSA.Auth.scheduleLock();
    });

    const hasVault = await HSA.Auth.hasVault();
    if (hasVault) showLogin();
    else showSetup();

    hideSplash();

    if (!HSA.Crypto.isSupported()) {
      HSA.UI.toast(HSA.I18n.t('auth.cryptoError'), 'error', 9000);
    }
  }

  function hideSplash() {
    const splash = document.getElementById('splash');
    if (splash) splash.classList.add('hide');
    setTimeout(function () { if (splash) splash.remove(); }, 500);
  }

  /* ---------------- Auth screens ---------------- */
  function showSetup() {
    document.getElementById('auth-login').classList.add('hidden');
    document.getElementById('auth-setup').classList.remove('hidden');
    document.getElementById('auth-screen').classList.add('visible');
    document.getElementById('set-pw1').focus();
  }

  function showLogin() {
    document.getElementById('auth-setup').classList.add('hidden');
    document.getElementById('auth-login').classList.remove('hidden');
    document.getElementById('auth-screen').classList.add('visible');
    const pw = document.getElementById('login-pw');
    pw.value = '';
    document.getElementById('login-error').classList.remove('visible');
    const submit = document.getElementById('login-form').querySelector('[type="submit"]');
    if (submit) submit.disabled = false;
    pw.focus();
  }

  function enterApp() {
    document.getElementById('auth-screen').classList.remove('visible');
    document.getElementById('app-shell').classList.add('visible');
    HSA.Auth.startAutoLock();
    HSA.Router.navigate('dashboard');
    autoSyncAfterUnlock();
  }

  /* Background auto-sync once the vault opens and a Google account is linked
     (silent: no conflict prompts; the user is only told when data was restored
     from the cloud). */
  function autoSyncAfterUnlock() {
    try {
      if (window.HSA && HSA.DriveSync && HSA.DriveSync.isConnected()) {
        HSA.Storage.getSettings().then(function (s) {
          HSA.DriveSync.settings = s;
        }).then(function () {
          return HSA.DriveSync.syncNow(true);
        }).then(function (result) {
          if (result === 'downloaded') HSA.UI.toast(HSA.I18n.t('sync.restored'));
        }).catch(function () { /* silent */ });
      }
    } catch (e) { /* silent */ }
  }

  function wireAuth() {
    /* --- auth screen language toggle --- */
    const authLangBtn = document.getElementById('auth-lang-btn');
    if (authLangBtn) {
      authLangBtn.addEventListener('click', function () {
        const next = HSA.I18n.current() === 'ar' ? 'en' : 'ar';
        HSA.I18n.setLang(next);
      });
    }

    /* --- setup form --- */
    const setupForm = document.getElementById('setup-form');
    const setPw1 = document.getElementById('set-pw1');
    const setPw2 = document.getElementById('set-pw2');
    const setupError = document.getElementById('setup-error');
    const setupStrength = document.getElementById('setup-strength');

    setPw1.addEventListener('input', function () {
      setupStrength.innerHTML = HSA.UI.strengthHtml(setPw1.value);
    });

    document.querySelectorAll('[data-toggle-pw]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const target = document.getElementById(btn.getAttribute('data-toggle-pw'));
        if (!target) return;
        const show = target.type === 'password';
        target.type = show ? 'text' : 'password';
        btn.innerHTML = HSA.UI.I(show ? 'eyeOff' : 'eye');
      });
    });

    setupForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      setupError.classList.remove('visible');
      const pw1 = setPw1.value;
      const pw2 = setPw2.value;
      if (pw1.length < HSA.Auth.MIN_PASSWORD_LENGTH) {
        setupError.textContent = HSA.I18n.t('auth.setupWeak');
        setupError.classList.add('visible');
        return;
      }
      if (pw1 !== pw2) {
        setupError.textContent = HSA.I18n.t('auth.setupMismatch');
        setupError.classList.add('visible');
        return;
      }
      const submit = setupForm.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        await HSA.Auth.setup(pw1);
        enterApp();
      } catch (err) {
        submit.disabled = false;
        const code = err && err.message;
        if (code === 'weak') {
          setupError.textContent = HSA.I18n.t('auth.setupWeak');
        } else if (code === 'crypto') {
          setupError.textContent = HSA.I18n.t('auth.cryptoError');
        } else if (code === 'storage') {
          setupError.textContent = HSA.I18n.t('auth.storageError');
        } else {
          setupError.textContent = HSA.I18n.t('auth.setupError');
          if (window.console && console.error) console.error('HSA setup failed:', err);
        }
        setupError.classList.add('visible');
      }
    });

    /* --- restore from Google Drive (first run) --- */
    const restoreBtn = document.getElementById('auth-restore-btn');
    if (restoreBtn) {
      restoreBtn.addEventListener('click', function () { openRestoreModal(); });
    }

    async function openRestoreModal() {
      const t = HSA.I18n.t;
      const body = HSA.UI.el('div', { class: 'form-grid' });
      body.appendChild(HSA.UI.el('p', { class: 'span-2 text-secondary', style: 'font-size:13px;line-height:1.9' }, t('auth.restoreDesc')));

      const wrap = HSA.UI.el('div', { class: 'span-2' });
      const pwInput = HSA.UI.el('input', { class: 'input', id: 'auth-restore-pw', type: 'password', dir: 'ltr', autocomplete: 'off', placeholder: t('auth.passwordPlaceholder') });
      wrap.appendChild(HSA.UI.el('label', { class: 'field-label', for: 'auth-restore-pw' }, t('auth.restorePassword')));
      wrap.appendChild(pwInput);
      body.appendChild(wrap);

      body.appendChild(HSA.UI.el('div', { class: 'span-2 auth-error', id: 'auth-restore-error' }));

      const overlay = HSA.UI.modal({
        title: t('auth.restoreTitle'),
        body: body,
        footer: [
          '<button class="btn btn-outline" data-role="cancel">' + t('common.cancel') + '</button>',
          '<button class="btn btn-primary" data-role="go">' + t('auth.restoreGo') + '</button>'
        ]
      });
      overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () { overlay.close('cancel'); });
      const go = overlay.querySelector('[data-role="go"]');
      go.addEventListener('click', async function () {
        const pw = pwInput.value;
        if (!pw) { pwInput.focus(); return; }
        go.disabled = true;
        go.innerHTML = '<span class="spinner"></span> <span>' + t('auth.restoring') + '</span>';
        try {
          await HSA.DriveSync.restoreFromBackup(pw);
          overlay.close('restored');
          await HSA.ApiKeys.load();
          await HSA.Credentials.load();
          await HSA.Notes.load();
          HSA.UI.toast(t('auth.restoreDone'));
          enterApp();
        } catch (e) {
          const code = e && e.message;
          const known = ['invalid-file', 'weak', 'no-backup', 'popup-closed', 'popup-blocked', 'oauth-timeout', 'cancelled', 'client-secret-missing', 'drive-error', 'download-cors', 'download-error'];
          if (known.indexOf(code) < 0 && code.indexOf('download-error:') !== 0 && window.console && console.error) console.error('HSA restore failed:', e);
          go.disabled = false;
          go.innerHTML = t('auth.restoreGo');
          if (code === 'invalid-file' || code === 'weak') HSA.UI.toast(t('auth.restoreWrongPassword'), 'error');
          else if (code === 'no-backup') HSA.UI.toast(t('auth.restoreNoBackup'), 'error');
          else if (code === 'client-secret-missing') HSA.UI.toast(t('sync.clientSecretMissing'), 'error');
          else if (code === 'download-cors') HSA.UI.toast(t('sync.downloadCors'), 'error');
          else if (code === 'upload-empty') HSA.UI.toast(t('sync.uploadEmpty'), 'error');
          else if (code === 'download-error' || (code && code.indexOf('download-error:') === 0)) {
            const detail = code.indexOf('download-error:') === 0 ? code.slice('download-error:'.length).trim() : '';
            HSA.UI.toast(t('sync.downloadError') + (detail ? ' (' + detail + ')' : ''), 'error');
          }
          else if (code === 'popup-closed' || code === 'popup-blocked' || code === 'oauth-timeout' || code === 'cancelled') { /* silent */ }
          else HSA.UI.toast(t('sync.noInternet') + ' (' + String(code) + ')', 'error');
        }
      });
      pwInput.focus();
    }

    /* --- login form --- */
    const loginForm = document.getElementById('login-form');
    const loginPw = document.getElementById('login-pw');
    const loginError = document.getElementById('login-error');
    const lockTimer = document.getElementById('login-locktimer');
    let timerInterval = null;

    loginForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      loginError.classList.remove('visible');

      const lockSeconds = HSA.Auth.isLockedOut();
      if (lockSeconds > 0) {
        startLockCountdown(lockSeconds);
        return;
      }

      const submit = loginForm.querySelector('[type="submit"]');
      submit.disabled = true;
      try {
        await HSA.Auth.unlock(loginPw.value);
        enterApp();
      } catch (err) {
        submit.disabled = false;
        if (err && err.message === 'crypto') {
          loginError.textContent = HSA.I18n.t('auth.cryptoError');
          loginError.classList.add('visible');
          return;
        }
        const res = HSA.Auth.attemptFailed();
        if (res.locked) {
          loginError.textContent = HSA.I18n.t('auth.locked');
          loginError.classList.add('visible');
          startLockCountdown(res.seconds);
        } else {
          loginError.textContent = HSA.I18n.t('auth.loginError') + (res.remaining ? ' — ' + HSA.I18n.t('auth.attemptsRemaining', { n: res.remaining }) : '');
          loginError.classList.add('visible');
        }
        loginPw.select();
      }
    });

    function startLockCountdown(seconds) {
      let remaining = seconds;
      if (timerInterval) clearInterval(timerInterval);
      lockTimer.classList.remove('hidden');
      lockTimer.textContent = HSA.I18n.t('auth.lockSeconds', { n: remaining });
      const submit = loginForm.querySelector('[type="submit"]');
      submit.disabled = true;
      timerInterval = setInterval(function () {
        remaining--;
        if (remaining <= 0) {
          clearInterval(timerInterval);
          timerInterval = null;
          lockTimer.classList.add('hidden');
          submit.disabled = false;
        } else {
          lockTimer.textContent = HSA.I18n.t('auth.lockSeconds', { n: remaining });
        }
      }, 1000);
    }

    /* stop login lock countdown if lockout passed while on screen */
    setInterval(function () {
      if (!timerInterval) {
        const lockSeconds = HSA.Auth.isLockedOut();
        if (lockSeconds > 0) startLockCountdown(lockSeconds);
      }
    }, 2000);
  }

  /* ---------------- Lock / logout ---------------- */
  Main.onLock = function (reason) {
    HSA.Auth.stopAutoLock();
    /* drop in-memory item caches so no decrypted content lingers */
    HSA.ApiKeys.items = [];
    HSA.Credentials.items = [];
    HSA.Notes.items = [];
    HSA.Generator.history = [];
    document.getElementById('app-shell').classList.remove('visible');
    showLogin();
    if (reason === 'logout') HSA.UI.toast(HSA.I18n.t('toast.loggedOut'), 'info');
    else if (reason === 'manual') HSA.UI.toast(HSA.I18n.t('toast.locked'), 'info');
    else HSA.UI.toast(HSA.I18n.t('toast.locked'), 'info');
  };

  /* ---------------- Dashboard ---------------- */
  async function dashboard() {
    const section = document.getElementById('page-dashboard');
    if (!section) return;
    section.innerHTML = '';
    section.appendChild(HSA.UI.pageHeader('dash.title', 'dash.subtitle'));

    await Promise.all([HSA.ApiKeys.load(), HSA.Credentials.load(), HSA.Notes.load()]);
    const settings = await HSA.Storage.getSettings();

    const t = HSA.I18n.t;

    /* Stats */
    const stats = HSA.UI.el('div', { class: 'stats-grid' });
    stats.appendChild(statCard('key', 'blue', HSA.ApiKeys.items.length, t('dash.statApiKeys')));
    stats.appendChild(statCard('lock', 'green', HSA.Credentials.items.length, t('dash.statCredentials')));
    stats.appendChild(statCard('note', 'gold', HSA.Notes.items.length, t('dash.statNotes')));
    const lastSync = settings.driveSync && settings.driveSync.lastSyncAt
      ? HSA.UI.formatDate(settings.driveSync.lastSyncAt)
      : t('dash.never');
    stats.appendChild(statCard('sync', 'red', '', t('dash.statLastSync'), lastSync));
    section.appendChild(stats);

    /* Quick actions */
    const grid = HSA.UI.el('div', { class: 'dash-grid' });
    const quick = HSA.UI.el('div', { class: 'card dash-card' });
    quick.appendChild(HSA.UI.el('div', { class: 'card-head', html: HSA.UI.I('plus', 'icon-sm') + '<span></span>' }));
    quick.querySelector('.card-head span').textContent = t('dash.quickActions');
    const qActions = HSA.UI.el('div', { class: 'dash-actions' });
    const b1 = HSA.UI.el('button', { class: 'btn btn-outline', html: HSA.UI.I('key', 'icon-sm') + '<span></span>' });
    b1.querySelector('span').textContent = t('dash.quickAddKey');
    b1.addEventListener('click', function () { HSA.Router.navigate('apikeys'); setTimeout(function () { HSA.ApiKeys.render(); const ev = new Event('click'); const add = document.querySelector('#page-apikeys [data-act="add"]'); if (add) add.click(); }, 60); });

    const b2 = HSA.UI.el('button', { class: 'btn btn-outline', html: HSA.UI.I('dice', 'icon-sm') + '<span></span>' });
    b2.querySelector('span').textContent = t('dash.quickGenerate');
    b2.addEventListener('click', function () { HSA.Router.navigate('generator'); });

    const b3 = HSA.UI.el('button', { class: 'btn btn-outline', html: HSA.UI.I('note', 'icon-sm') + '<span></span>' });
    b3.querySelector('span').textContent = t('dash.quickNewNote');
    b3.addEventListener('click', function () { HSA.Router.navigate('notes'); setTimeout(function () { const add = document.querySelector('#page-notes [data-act="add"]'); if (add) add.click(); }, 60); });

    qActions.appendChild(b1); qActions.appendChild(b2); qActions.appendChild(b3);
    quick.appendChild(qActions);
    grid.appendChild(quick);

    /* Security health */
    const health = HSA.UI.el('div', { class: 'card dash-card' });
    health.appendChild(HSA.UI.el('div', { class: 'card-head', html: HSA.UI.I('shield', 'icon-sm') + '<span></span>' }));
    health.querySelector('.card-head span').textContent = t('dash.securityTitle');
    const healthBody = HSA.UI.el('div', { id: 'dash-health', class: 'text-secondary', style: 'font-size:14px' });
    health.appendChild(healthBody);
    grid.appendChild(health);

    section.appendChild(grid);

    /* Async health check */
    HSA.Credentials.health().then(function (res) {
      if (!res.weak.length && !res.duplicates.length) {
        healthBody.textContent = t('dash.securityOk');
        healthBody.classList.remove('text-secondary');
        healthBody.style.color = 'var(--color-accent-strong)';
        return;
      }
      healthBody.classList.remove('text-secondary');
      healthBody.innerHTML = '';
      if (res.weak.length) {
        healthBody.appendChild(HSA.UI.el('div', { class: 'health-item', style: 'color:var(--color-danger)', html:
          HSA.UI.I('alert', 'icon-sm') + ' <strong>' + HSA.UI.esc(t('dash.securityWeak')) + ' (' + res.weak.length + ')</strong>' }));
        res.weak.forEach(function (w) {
          healthBody.appendChild(HSA.UI.el('div', { class: 'health-item', html:
            '<span style="padding-inline-start:24px;color:var(--color-text-secondary)">' + HSA.UI.esc(w.name) + '</span>' }));
        });
      }
      if (res.duplicates.length) {
        healthBody.appendChild(HSA.UI.el('div', { class: 'health-item', style: 'color:var(--color-warning)', html:
          HSA.UI.I('alert', 'icon-sm') + ' <strong>' + HSA.UI.esc(t('dash.securityDuplicate')) + ' (' + res.duplicates.length + ')</strong>' }));
        res.duplicates.forEach(function (d) {
          healthBody.appendChild(HSA.UI.el('div', { class: 'health-item', html:
            '<span style="padding-inline-start:24px;color:var(--color-text-secondary)">' + HSA.UI.esc(d.name) + ' = ' + HSA.UI.esc(d.dupOf) + '</span>' }));
        });
      }
    }).catch(function () { /* not unlocked yet */ });
  }

  function statCard(icon, tone, value, label, sub) {
    const c = HSA.UI.el('div', { class: 'stat-card card card-hover' });
    c.appendChild(HSA.UI.el('div', { class: 'stat-icon ' + tone, html: HSA.UI.I(icon) }));
    const info = HSA.UI.el('div', {});
    info.appendChild(HSA.UI.el('div', { class: 'stat-value' }, String(value)));
    info.appendChild(HSA.UI.el('div', { class: 'stat-label' }, label));
    if (sub) info.appendChild(HSA.UI.el('div', { class: 'text-secondary', style: 'font-size:12px;margin-top:2px' }, sub));
    c.appendChild(info);
    return c;
  }

  Main.boot = boot;
  Main.dashboard = dashboard;
  Main.wireAuth = wireAuth;

  window.HSA = window.HSA || {};
  window.HSA.Main = Main;

  document.addEventListener('DOMContentLoaded', function () {
    wireAuth();
    boot();
  });
})();
