/* ============================================================
   HSA Notes — router.js
   Lightweight SPA router: sidebar navigation, page switching and
   topbar management. Pages register a render() callback and are
   re-rendered on language change (state kept inside each module).
   ============================================================ */
(function () {
  'use strict';

  const NAV_ITEMS = [
    { id: 'dashboard', icon: 'dashboard', i18n: 'nav.dashboard' },
    { id: 'apikeys', icon: 'key', i18n: 'nav.apiKeys' },
    { id: 'credentials', icon: 'lock', i18n: 'nav.credentials' },
    { id: 'generator', icon: 'dice', i18n: 'nav.generator' },
    { id: 'notes', icon: 'note', i18n: 'nav.notes' },
    { id: 'sync', icon: 'sync', i18n: 'nav.sync' },
    { id: 'settings', icon: 'gear', i18n: 'nav.settings' },
    { id: 'about', icon: 'info', i18n: 'nav.about' }
  ];

  const modules = {};
  let currentPage = 'dashboard';
  let sidebarRendered = false;

  const Router = {};

  Router.NAV_ITEMS = NAV_ITEMS;

  Router.register = function (page, mod) {
    modules[page] = mod;
  };

  Router.current = function () { return currentPage; };

  function iconBtn(icon, cls) {
    return HSA.UI.I(icon, cls || '');
  }

  /* Build sidebar navigation list */
  function renderSidebar() {
    const nav = document.getElementById('sidebar-nav');
    if (!nav) return;
    nav.innerHTML = '';
    const label = HSA.UI.el('div', { class: 'nav-group-label' });
    label.textContent = HSA.I18n.current() === 'ar' ? 'الأقسام' : 'Sections';
    nav.appendChild(label);

    NAV_ITEMS.forEach(function (item) {
      const btn = HSA.UI.el('button', {
        class: 'nav-item' + (item.id === currentPage ? ' active' : ''),
        type: 'button',
        'data-page': item.id,
        onclick: function () { Router.navigate(item.id); }
      });
      btn.innerHTML = iconBtn(item.icon);
      const span = HSA.UI.el('span', {});
      span.textContent = HSA.I18n.t(item.i18n);
      btn.appendChild(span);
      nav.appendChild(btn);
    });
    sidebarRendered = true;
  }

  /* Re-render sidebar labels on language change without losing active state */
  function refreshSidebarLabels() {
    if (!sidebarRendered) return;
    const nav = document.getElementById('sidebar-nav');
    if (!nav) return;
    nav.querySelectorAll('.nav-item').forEach(function (btn) {
      const item = NAV_ITEMS.find(function (n) { return n.id === btn.getAttribute('data-page'); });
      if (!item) return;
      const span = btn.querySelector('span');
      if (span) span.textContent = HSA.I18n.t(item.i18n);
    });
    const label = nav.querySelector('.nav-group-label');
    if (label) label.textContent = HSA.I18n.current() === 'ar' ? 'الأقسام' : 'Sections';
  }

  Router.navigate = function (page, opts) {
    if (!modules[page]) page = 'dashboard';
    currentPage = page;

    if (sidebarRendered) {
      document.querySelectorAll('.nav-item').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-page') === page);
      });
    }

    document.querySelectorAll('.page').forEach(function (s) {
      s.classList.remove('active');
    });
    const section = document.getElementById('page-' + page);
    if (section) section.classList.add('active');

    /* Topbar title */
    const meta = NAV_ITEMS.find(function (n) { return n.id === page; });
    const titleEl = document.getElementById('topbar-title');
    if (titleEl && meta) titleEl.textContent = HSA.I18n.t(meta.i18n);

    try {
      if (modules[page] && modules[page].render) modules[page].render(opts);
    } catch (e) {
      console.error('Page render error (' + page + '):', e);
    }

    document.getElementById('sidebar') && document.getElementById('sidebar').classList.remove('open');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (backdrop) backdrop.classList.remove('visible');

    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  /* Re-render current page (called on language change) */
  Router.rerender = function () {
    if (modules[currentPage] && modules[currentPage].render) {
      try { modules[currentPage].render(); } catch (e) { console.error(e); }
    }
  };

  /* Global wiring: sidebar, topbar controls */
  Router.init = function () {
    renderSidebar();

    const menuBtn = document.getElementById('menu-btn');
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (menuBtn && sidebar && backdrop) {
      menuBtn.addEventListener('click', function () { sidebar.classList.add('open'); backdrop.classList.add('visible'); });
      backdrop.addEventListener('click', function () { sidebar.classList.remove('open'); backdrop.classList.remove('visible'); });
    }

    const lockBtn = document.getElementById('nav-lock-btn');
    if (lockBtn) lockBtn.addEventListener('click', function () { HSA.Auth.lock('manual'); });

    const logoutBtn = document.getElementById('nav-logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', function () {
      HSA.UI.confirm({
        title: HSA.I18n.t('nav.logout'),
        message: HSA.I18n.current() === 'ar' ? 'سيتم مسح مفتاح التشفير من الذاكرة والعودة لشاشة الدخول.' : 'The encryption key will be cleared from memory and you will return to the login screen.',
        danger: true,
        confirmText: HSA.I18n.t('nav.logout')
      }).then(function (ok) { if (ok) HSA.Auth.logout(); });
    });

    const langBtn = document.getElementById('lang-btn');
    if (langBtn) {
      langBtn.addEventListener('click', function () {
        const next = HSA.I18n.current() === 'ar' ? 'en' : 'ar';
        HSA.I18n.setLang(next);
      });
    }

    const themeBtn = document.getElementById('theme-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        const root = document.documentElement;
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(next);
      });
    }

    HSA.I18n.onChange(function () {
      refreshSidebarLabels();
      Router.rerender();
    });
  };

  async function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('hsa_theme', theme); } catch (e) { /* ignore */ }
    try {
      const s = await HSA.Storage.getSettings();
      if (s.theme !== theme) await HSA.Storage.saveSettings({ theme: theme });
    } catch (e) { /* ignore */ }
    const icon = document.getElementById('theme-icon');
    if (icon) icon.innerHTML = HSA.UI.I(theme === 'dark' ? 'sun' : 'moon');
    const segBtns = document.querySelectorAll('.segmented button[data-theme-val]');
    segBtns.forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-theme-val') === theme);
    });
  }

  Router.applyTheme = applyTheme;

  Router.getCurrentTheme = function () {
    return document.documentElement.getAttribute('data-theme') || 'light';
  };

  window.HSA = window.HSA || {};
  window.HSA.Router = Router;
})();
