/* ============================================================
   HSA Notes — settings.js
   Settings page: language, theme, auto-lock, change master
   password (with full re-encryption), encrypted backup export /
   import, danger zone (delete all) and security notes.
   ============================================================ */
(function () {
  'use strict';

  const Settings = {};

  async function render() {
    const section = document.getElementById('page-settings');
    if (!section) return;
    await HSA.Storage.open();
    const settings = await HSA.Storage.getSettings();

    section.innerHTML = '';
    section.appendChild(HSA.UI.pageHeader('settings.title', ''));

    const wrap = HSA.UI.el('div', { class: 'dash-grid', style: 'grid-template-columns:1fr' });

    /* ---------- Language ---------- */
    const langSec = settingsCard('globe', 'settings.languageTitle', 'settings.languageDesc');
    const langSeg = HSA.UI.el('div', { class: 'segmented' });
    [['ar', 'العربية'], ['en', 'English']].forEach(function (opt) {
      const b = HSA.UI.el('button', { type: 'button', class: opt[0] === settings.language ? 'active' : '', dataset: { lang: opt[0] }, text: opt[1] });
      b.addEventListener('click', function () {
        HSA.I18n.setLang(opt[0]).then(function () {
          render();
          HSA.Router.rerender();
        });
      });
      langSeg.appendChild(b);
    });
    langSec.row.appendChild(langSeg);
    wrap.appendChild(langSec.section);

    /* ---------- Theme ---------- */
    const themeSec = settingsCard('sun', 'settings.themeTitle', 'settings.themeDesc');
    const themeSeg = HSA.UI.el('div', { class: 'segmented' });
    [['light', HSA.I18n.t('settings.themeLight')], ['dark', HSA.I18n.t('settings.themeDark')]].forEach(function (opt) {
      const b = HSA.UI.el('button', { type: 'button', class: (document.documentElement.getAttribute('data-theme') || 'light') === opt[0] ? 'active' : '', dataset: { themeVal: opt[0] }, text: opt[1] });
      b.addEventListener('click', function () { HSA.Router.applyTheme(opt[0]); });
      themeSeg.appendChild(b);
    });
    themeSec.row.appendChild(themeSeg);
    wrap.appendChild(themeSec.section);

    /* ---------- Auto-lock ---------- */
    const lockSec = settingsCard('lock', 'settings.autoLockTitle', 'settings.autoLockDesc');
    const lockSel = HSA.UI.el('select', { class: 'select', style: 'min-width:180px' });
    const opts = [[0, HSA.I18n.t('settings.autoLockOff')], [1, '1 ' + HSA.I18n.t('settings.minutes')], [5, '5 ' + HSA.I18n.t('settings.minutes')], [15, '15 ' + HSA.I18n.t('settings.minutes')], [30, '30 ' + HSA.I18n.t('settings.minutes')], [60, '60 ' + HSA.I18n.t('settings.minutes')]];
    opts.forEach(function (o) {
      lockSel.appendChild(HSA.UI.el('option', { value: o[0], selected: settings.autoLockMinutes == o[0] ? 'selected' : null }, o[1]));
    });
    lockSel.addEventListener('change', function () {
      HSA.Storage.saveSettings({ autoLockMinutes: parseInt(lockSel.value, 10) }).then(function () {
        return HSA.Auth.loadLockMinutes();
      }).then(function () { HSA.Auth.scheduleLock(); });
    });
    lockSec.row.appendChild(lockSel);
    wrap.appendChild(lockSec.section);

    /* ---------- Security ---------- */
    const secSec = settingsCard('shield', 'settings.securityTitle', 'settings.securityNote');
    const chBtn = HSA.UI.el('button', { class: 'btn btn-outline', id: 'change-pw-btn' });
    chBtn.innerHTML = HSA.UI.I('pencil', 'icon-sm') + '<span></span>';
    chBtn.querySelector('span').textContent = HSA.I18n.t('settings.changePassword');
    chBtn.addEventListener('click', changePasswordModal);
    secSec.row.appendChild(chBtn);
    wrap.appendChild(secSec.section);

    /* ---------- Backup ---------- */
    const bakSec = settingsCard('download', 'settings.backupTitle', 'settings.backupDesc');
    const bakActions = HSA.UI.el('div', { class: 'card-actions', style: 'border:none;padding:0;gap:8px;flex-wrap:wrap' });
    const exBtn = HSA.UI.el('button', { class: 'btn btn-outline', id: 'export-btn' });
    exBtn.innerHTML = HSA.UI.I('download', 'icon-sm') + '<span></span>';
    exBtn.querySelector('span').textContent = HSA.I18n.t('settings.export');
    const imBtn = HSA.UI.el('button', { class: 'btn btn-outline', id: 'import-btn' });
    imBtn.innerHTML = HSA.UI.I('upload', 'icon-sm') + '<span></span>';
    imBtn.querySelector('span').textContent = HSA.I18n.t('settings.import');
    const fileInp = HSA.UI.el('input', { type: 'file', accept: '.json,application/json', class: 'hidden', id: 'backup-file' });
    bakActions.appendChild(exBtn); bakActions.appendChild(imBtn); bakActions.appendChild(fileInp);
    bakSec.row.appendChild(bakActions);
    wrap.appendChild(bakSec.section);

    exBtn.addEventListener('click', function () { exportBackup(); });
    imBtn.addEventListener('click', function () { fileInp.value = ''; fileInp.click(); });
    fileInp.addEventListener('change', function () {
      const f = fileInp.files[0];
      if (f) importBackup(f);
    });

    /* ---------- Install app (PWA) ---------- */
    const installSec = HSA.UI.el('div', { class: 'settings-section card' });
    installSec.appendChild(HSA.UI.el('div', { class: 'settings-head' }, [
      HSA.UI.el('div', { class: 'settings-title', html: HSA.UI.I('download') + '<span></span>' }),
      HSA.UI.el('p', { class: 'settings-desc' }, HSA.I18n.current() === 'ar' ? 'ثبّت HSA Notes على جهازك للعمل بدون اتصال بالإنترنت.' : 'Install HSA Notes on your device to work fully offline.')
    ]));
    installSec.querySelector('.settings-title span').textContent = HSA.I18n.current() === 'ar' ? 'تثبيت التطبيق' : 'Install app';
    const installRow = HSA.UI.el('div', { class: 'settings-row' });
    const installBtn = HSA.UI.el('button', { class: 'btn btn-outline', id: 'install-pwa-btn' });
    installBtn.innerHTML = HSA.UI.I('download', 'icon-sm') + '<span></span>';
    installBtn.querySelector('span').textContent = HSA.I18n.current() === 'ar' ? 'تثبيت التطبيق' : 'Install app';
    const updateInstall = function () {
      installSec.classList.toggle('hidden', !HSA.UI.installReady());
    };
    updateInstall();
    document.addEventListener('hsa-install-ready', updateInstall);
    document.addEventListener('hsa-installed', updateInstall);
    installBtn.addEventListener('click', function () {
      HSA.UI.installApp().then(function (ok) {
        if (!ok) HSA.UI.toast(HSA.I18n.current() === 'ar' ? 'أضف التطبيق من قائمة المتصفح (مشاركة ← إضافة إلى الشاشة الرئيسية)' : 'Add the app from your browser menu (Share → Add to Home Screen)', 'info', 6000);
      });
    });
    installRow.appendChild(installBtn);
    installSec.appendChild(installRow);
    wrap.appendChild(installSec);

    /* ---------- Danger zone ---------- */
    const dangerSec = HSA.UI.el('div', { class: 'settings-section card danger-zone' });
    dangerSec.appendChild(HSA.UI.el('div', { class: 'settings-head' }, [
      HSA.UI.el('div', { class: 'settings-title', html: HSA.UI.I('trash') + '<span></span>' }),
      HSA.UI.el('p', { class: 'settings-desc', style: 'color:var(--color-danger)' }, HSA.I18n.t('settings.deleteAllDesc'))
    ]));
    dangerSec.querySelector('.settings-title span').textContent = HSA.I18n.t('settings.deleteAll');
    const delRow = HSA.UI.el('div', { class: 'delete-input-row' });
    const delInp = HSA.UI.el('input', { class: 'input', placeholder: HSA.I18n.t('settings.deleteConfirmPlaceholder'), autocomplete: 'off', style: 'max-width:200px' });
    const delBtn = HSA.UI.el('button', { class: 'btn btn-danger-outline' });
    delBtn.innerHTML = HSA.UI.I('trash', 'icon-sm') + '<span></span>';
    delBtn.querySelector('span').textContent = HSA.I18n.t('settings.deleteAll');
    delRow.appendChild(delInp); delRow.appendChild(delBtn);
    dangerSec.appendChild(delRow);
    dangerSec.appendChild(HSA.UI.el('p', { class: 'text-secondary', style: 'font-size:12.5px' }, HSA.I18n.t('settings.deleteConfirm')));

    delBtn.addEventListener('click', function () {
      if (delInp.value.trim() !== 'DELETE') {
        HSA.UI.toast(HSA.I18n.t('settings.deleteError'), 'error');
        delInp.focus();
        return;
      }
      HSA.UI.confirm({ danger: true, message: HSA.I18n.current() === 'ar' ? 'سيتم حذف كل البيانات نهائيًا. هل أنت متأكد؟' : 'All data will be permanently deleted. Are you sure?', confirmText: HSA.I18n.t('settings.deleteAll') }).then(function (ok) {
        if (!ok) return;
        HSA.Storage.wipe().then(function () {
          HSA.Auth.sessionKey = null;
          HSA.Auth.unlocked = false;
          HSA.UI.toast(HSA.I18n.t('settings.deleteDone'), 'info');
          setTimeout(function () { location.reload(); }, 900);
        });
      });
    });

    wrap.appendChild(dangerSec);

    section.appendChild(wrap);
  }

  function settingsCard(icon, titleKey, descKey) {
    const section = HSA.UI.el('div', { class: 'settings-section card' });
    section.appendChild(HSA.UI.el('div', { class: 'settings-head' }, [
      HSA.UI.el('div', { class: 'settings-title', html: HSA.UI.I(icon) + '<span></span>' }),
      HSA.UI.el('p', { class: 'settings-desc' }, HSA.I18n.t(descKey))
    ]));
    section.querySelector('.settings-title span').textContent = HSA.I18n.t(titleKey);
    const row = HSA.UI.el('div', { class: 'settings-row' });
    section.appendChild(row);
    return { section: section, row: row };
  }

  /* ---------- change password ---------- */
  function changePasswordModal() {
    const t = HSA.I18n.t;
    const body = HSA.UI.el('div', { class: 'form-grid' });
    body.appendChild(pwField('cur', t('settings.currentPassword'), 'auth.passwordPlaceholder'));
    body.appendChild(pwField('new', t('settings.newPassword'), 'auth.setupPasswordPlaceholder'));
    body.appendChild(pwField('confirm', t('settings.confirmNewPassword'), 'auth.setupConfirmPlaceholder'));
    const strengthBox = HSA.UI.el('div', { class: 'span-2' });
    body.appendChild(strengthBox);

    const overlay = HSA.UI.modal({
      title: t('settings.changePassword'),
      body: body,
      footer: [
        '<button class="btn btn-outline" data-role="cancel">' + t('common.cancel') + '</button>',
        '<button class="btn btn-primary" data-role="save">' + t('common.confirm') + '</button>'
      ]
    });
    const saveBtn = overlay.querySelector('[data-role="save"]');
    overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () { overlay.close('cancel'); });

    function updateStrength() {
      const val = document.getElementById('f-new-pw').value;
      strengthBox.innerHTML = HSA.UI.strengthHtml(val);
    }
    document.getElementById('f-new-pw').addEventListener('input', updateStrength);

    saveBtn.addEventListener('click', async function () {
      const cur = document.getElementById('f-cur-pw').value;
      const nw = document.getElementById('f-new-pw').value;
      const cf = document.getElementById('f-confirm-pw').value;
      if (nw !== cf) { HSA.UI.toast(HSA.I18n.t('auth.setupMismatch'), 'error'); return; }
      if (nw.length < HSA.Auth.MIN_PASSWORD_LENGTH) { HSA.UI.toast(HSA.I18n.t('auth.setupWeak'), 'error'); return; }
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<span class="spinner"></span> <span>' + HSA.I18n.t('common.saving') + '</span>';
      try {
        await HSA.Auth.changePassword(cur, nw);
        overlay.close('save');
        HSA.UI.toast(HSA.I18n.t('settings.passwordChanged'));
      } catch (e) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = t('common.confirm');
        if (e.message === 'bad-password') HSA.UI.toast(HSA.I18n.t('settings.wrongCurrentPassword'), 'error');
        else if (e.message === 'weak') HSA.UI.toast(HSA.I18n.t('auth.setupWeak'), 'error');
        else if (e.message === 'crypto') HSA.UI.toast(HSA.I18n.t('auth.cryptoError'), 'error');
      }
    });

    document.getElementById('f-cur-pw').focus();
  }

  function pwField(id, label, phKey) {
    const wrap = HSA.UI.el('div', { class: 'field' });
    wrap.appendChild(HSA.UI.el('label', { class: 'field-label', for: 'f-' + id + '-pw' }, label));
    const pwrap = HSA.UI.el('div', { class: 'password-field' });
    const inp = HSA.UI.el('input', { class: 'input', id: 'f-' + id + '-pw', type: 'password', autocomplete: 'new-password', placeholder: HSA.I18n.t(phKey) });
    const tog = HSA.UI.el('button', { class: 'password-toggle', type: 'button', html: HSA.UI.I('eye'), onclick: function () { inp.type = inp.type === 'password' ? 'text' : 'password'; } });
    pwrap.appendChild(inp); pwrap.appendChild(tog);
    wrap.appendChild(pwrap);
    return wrap;
  }

  /* ---------- backup ---------- */
  async function exportBackup() {
    const t = HSA.I18n.t;
    const body = HSA.UI.el('div', { class: 'form-grid' });
    body.appendChild(HSA.UI.el('div', { class: 'span-2' }));
    body.querySelector('.span-2').appendChild(HSA.UI.el('p', { class: 'text-secondary', style: 'font-size:13px;line-height:1.8' },
      HSA.I18n.current() === 'ar' ? 'أدخل كلمة المرور الرئيسية لتشفير النسخة الاحتياطية. ستحتاج لنفس كلمة المرور عند الاستيراد على أي جهاز.' : 'Enter your master password to encrypt the backup. You will need the same password to restore it on any device.'
    ));
    body.appendChild(pwField('export', t('auth.password'), 'auth.passwordPlaceholder'));

    const overlay = HSA.UI.modal({
      title: t('settings.export'),
      body: body,
      footer: [
        '<button class="btn btn-outline" data-role="cancel">' + t('common.cancel') + '</button>',
        '<button class="btn btn-primary" data-role="ok">' + t('settings.export') + '</button>'
      ]
    });
    const okBtn = overlay.querySelector('[data-role="ok"]');
    overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () { overlay.close('cancel'); });
    okBtn.addEventListener('click', async function () {
      const pw = document.getElementById('f-export-pw').value;
      if (!pw) return;
      okBtn.disabled = true;
      okBtn.innerHTML = '<span class="spinner"></span> <span>' + t('common.saving') + '</span>';
      try {
        const packed = await HSA.Auth.exportBackup(pw);
        const fname = 'hsa-notes-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        if (window.HSA_NATIVE && window.HSA_NATIVE.dialog && window.HSA_NATIVE.dialog.saveText) {
          const savedPath = await window.HSA_NATIVE.dialog.saveText(fname, packed);
          if (!savedPath) { okBtn.disabled = false; okBtn.innerHTML = t('settings.export'); return; }
        } else {
          const blob = new Blob([packed], { type: 'application/json' });
          const a = HSA.UI.el('a', { href: URL.createObjectURL(blob), download: fname });
          document.body.appendChild(a);
          a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        }
        overlay.close('save');
        HSA.UI.toast(t('settings.exported'));
      } catch (e) {
        HSA.UI.toast(t('settings.importFailed'), 'error');
        okBtn.disabled = false;
        okBtn.innerHTML = t('settings.export');
      }
    });
    document.getElementById('f-export-pw').focus();
  }

  async function importBackup(file) {
    const t = HSA.I18n.t;
    const text = await file.text();
    const body = HSA.UI.el('div', { class: 'form-grid' });
    body.appendChild(HSA.UI.el('div', { class: 'span-2' }));
    body.querySelector('.span-2').appendChild(HSA.UI.el('p', { class: 'text-secondary', style: 'font-size:13px;line-height:1.8' },
      HSA.I18n.current() === 'ar' ? 'أدخل كلمة المرور الرئيسية التي استُخدمت لتشفير هذه النسخة الاحتياطية.' : 'Enter the master password used to encrypt this backup.'
    ));
    body.appendChild(pwField('import', t('auth.password'), 'auth.passwordPlaceholder'));

    const overlay = HSA.UI.modal({
      title: t('settings.import'),
      body: body,
      footer: [
        '<button class="btn btn-outline" data-role="cancel">' + t('common.cancel') + '</button>',
        '<button class="btn btn-primary" data-role="ok">' + t('common.confirm') + '</button>'
      ]
    });
    const okBtn = overlay.querySelector('[data-role="ok"]');
    overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () { overlay.close('cancel'); });
    okBtn.addEventListener('click', async function () {
      const pw = document.getElementById('f-import-pw').value;
      if (!pw) return;
      okBtn.disabled = true;
      okBtn.innerHTML = '<span class="spinner"></span> <span>' + t('common.saving') + '</span>';
      try {
        await HSA.Auth.importBackup(text, pw);
        await HSA.ApiKeys.load();
        await HSA.Credentials.load();
        await HSA.Notes.load();
        overlay.close('save');
        HSA.UI.toast(t('settings.imported'));
        HSA.Router.rerender();
      } catch (e) {
        HSA.UI.toast(t('settings.importFailed'), 'error');
        okBtn.disabled = false;
        okBtn.innerHTML = t('common.confirm');
      }
    });
    document.getElementById('f-import-pw').focus();
  }

  Settings.render = render;

  window.HSA = window.HSA || {};
  window.HSA.Settings = Settings;
})();
