/* ============================================================
   HSA Notes — ui.js
   Shared UI primitives: inline SVG icon set, toasts, custom
   modals (no native alert/confirm — Electron/Capacitor friendly),
   clipboard helper with fallback, password strength meter,
   DOM helpers and small formatters.
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- Icon set (inline SVG, offline, styleable) ---------------- */
  const P = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    key: '<path d="m21 2-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 8h.01M8 16h.01M16 16h.01M12 12h.01"/>',
    note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    sync: '<path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><path d="m1 1 22 22"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    pencil: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14"/>',
    archiveBox: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>',
    restore: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15.36-6.36L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.36 6.36L3 16M3 21v-5h5"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><path d="M7 7h.01"/>',
    pin: '<path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    bold: '<path d="M6 4h8a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 0 1 0 8H6z"/>',
    italic: '<path d="M19 4h-9M14 20H5M15 4 9 20"/>',
    underline: '<path d="M6 3v7a6 6 0 0 0 12 0V3M4 21h16"/>',
    strike: '<path d="M16 4H9a3 3 0 0 0-2.83 4M14 12a4 4 0 0 1 0 8H6M4 12h16"/>',
    listUl: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    listOl: '<path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>',
    quote: '<path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>',
    eraser: '<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4L9 9l7 7-4.3 4.3a1 1 0 0 1-1.4 0zM14 4l5 5 3-3-5-5z"/>',
    palette: '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
    clipboard: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
    keyRound: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    wand: '<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M15 9h.01M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5"/>',
    trash2: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z"/>',
    filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54z"/>'
  };

  function I(name, cls) {
    const inner = P[name] || P.info;
    return '<svg class="icon ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>';
  }

  /* ---------------- DOM helper ---------------- */
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        const v = attrs[k];
        if (v === null || v === undefined) return;
        if (k === 'class') node.className = v;
        else if (k === 'style') node.setAttribute('style', v);
        else if (k === 'html') node.innerHTML = v;
        else if (k === 'dataset') {
          Object.keys(v).forEach(function (dk) { node.dataset[dk] = v[dk]; });
        } else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2), v);
        } else if (k === 'checked' || k === 'disabled' || k === 'selected') {
          if (v) node.setAttribute(k, '');
        } else {
          node.setAttribute(k, v);
        }
      });
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(function (c) {
        if (c === null || c === undefined || c === false) return;
        if (c instanceof Node) node.appendChild(c);
        else node.appendChild(document.createTextNode(c));
      });
    }
    return node;
  }

  /* ---------------- Escape ---------------- */
  function esc(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  /* ---------------- Toast ---------------- */
  let toastContainer = null;

  function ensureToasts() {
    if (!toastContainer) {
      toastContainer = el('div', { class: 'toast-container' });
      document.body.appendChild(toastContainer);
    }
    return toastContainer;
  }

  function toast(msg, type) {
    const container = ensureToasts();
    const t = el('div', { class: 'toast ' + (type || 'success'), html: I(type === 'error' ? 'alert' : 'check', 'icon-sm') + '<span></span>' });
    t.querySelector('span').textContent = msg;
    container.appendChild(t);
    setTimeout(function () {
      t.classList.add('out');
      setTimeout(function () { t.remove(); }, 300);
    }, 2400);
  }

  /* ---------------- Clipboard with fallback ---------------- */
  async function copyText(text, okMsg) {
    try {
      if (window.HSA_NATIVE && window.HSA_NATIVE.clipboard && window.HSA_NATIVE.clipboard.writeText) {
        await window.HSA_NATIVE.clipboard.writeText(text);
      } else if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('no api');
      }
    } catch (e) {
      const ta = el('textarea', { style: 'position:fixed;top:-9999px;opacity:0' });
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e2) { /* ignore */ }
      ta.remove();
    }
    if (okMsg) toast(okMsg || HSA.I18n.t('toast.copied'), 'success');
  }

  /* ---------------- Password strength ---------------- */
  function scorePassword(pw) {
    if (!pw) return 0;
    let score = 0;
    const len = pw.length;
    if (len >= 8) score++;
    if (len >= 12) score++;
    if (len >= 16) score++;
    let classes = 0;
    if (/[a-z]/.test(pw)) classes++;
    if (/[A-Z]/.test(pw)) classes++;
    if (/\d/.test(pw)) classes++;
    if (/[^A-Za-z0-9]/.test(pw)) classes++;
    if (classes >= 3) score++;
    if (classes >= 4) score++;
    if (score >= 5) return 3;
    if (score >= 3) return 2;
    if (score === 2) return 1;
    return 0;
  }

  const STRENGTH_KEYS = ['gen.strengthWeak', 'gen.strengthModerate', 'gen.strengthStrong', 'gen.strengthVeryStrong'];
  const STRENGTH_COLORS = ['var(--color-danger)', 'var(--color-warning)', 'var(--color-accent-strong)', 'var(--color-gold-strong)'];

  function strengthHtml(pw) {
    const lvl = scorePassword(pw);
    const bars = [0, 1, 2, 3].map(function (i) {
      return '<span class="' + (i <= lvl ? 'on' : '') + '"></span>';
    }).join('');
    return '<div class="strength-meter">' +
      '<div class="strength-bars">' + bars + '</div>' +
      '<div class="strength-text">' + HSA.I18n.t('gen.strengthLabel') + ': <span class="level" style="--meter-color:' + STRENGTH_COLORS[lvl] + '">' + HSA.I18n.t(STRENGTH_KEYS[lvl]) + '</span></div>' +
      '</div>';
  }

  function strengthScore(pw) { return scorePassword(pw); }

  /* ---------------- Modal system ---------------- */
  const openModals = [];

  function modal(opts) {
    const overlay = el('div', { class: 'modal-overlay visible' });
    overlay.addEventListener('mousedown', function (e) {
      if (e.target === overlay) close();
    });

    const m = el('div', { class: 'modal ' + (opts.size === 'lg' ? 'modal-lg' : opts.size === 'sm' ? 'modal-sm' : '') });
    m.appendChild(el('div', { class: 'modal-head', html:
      '<h3 class="modal-title"></h3>' +
      '<button class="modal-close" type="button" title="' + HSA.I18n.t('common.close') + '">' + I('x') + '</button>'
    }));
    m.querySelector('.modal-title').textContent = opts.title || '';
    const closeBtn = m.querySelector('.modal-close');
    const body = el('div', { class: 'modal-body' });
    const footer = el('div', { class: 'modal-foot hidden' });

    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body instanceof Node) body.appendChild(opts.body);

    if (opts.footer) {
      footer.classList.remove('hidden');
      footer.innerHTML = '';
      (Array.isArray(opts.footer) ? opts.footer : [opts.footer]).forEach(function (node) {
        if (typeof node === 'string') footer.insertAdjacentHTML('beforeend', node);
        else if (node instanceof Node) footer.appendChild(node);
      });
    }

    m.appendChild(body);
    m.appendChild(footer);
    overlay.appendChild(m);

    function onKey(e) {
      if (e.key === 'Escape') close();
    }
    function close(result) {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      const idx = openModals.indexOf(overlay);
      if (idx >= 0) openModals.splice(idx, 1);
      if (opts.onClose) opts.onClose(result);
    }
    overlay.close = close;
    closeBtn.addEventListener('click', function () { close('close'); });

    document.addEventListener('keydown', onKey);
    openModals.push(overlay);
    document.body.appendChild(overlay);

    return overlay;
  }

  /* Confirm dialog — returns Promise<boolean> */
  function confirm(opts) {
    return new Promise(function (resolve) {
      let settled = false;
      const overlay = modal({
        title: opts.title || HSA.I18n.t('common.confirmDeleteTitle'),
        body: opts.message || HSA.I18n.t('common.confirmDeleteBody'),
        size: 'sm'
      });
      const footerEl = overlay.querySelector('.modal-foot');
      footerEl.classList.remove('hidden');
      footerEl.appendChild(el('button', {
        class: 'btn btn-outline',
        type: 'button',
        onclick: function () { overlay.close('cancel'); }
      }, HSA.I18n.t('common.cancel')));
      footerEl.appendChild(el('button', {
        class: 'btn ' + (opts.danger ? 'btn-danger' : 'btn-primary'),
        type: 'button',
        onclick: function () { overlay.close('ok'); }
      }, opts.confirmText || HSA.I18n.t('common.confirm')));
      const origClose = overlay.close;
      overlay.close = function (r) {
        origClose(r);
        if (!settled) { settled = true; resolve(r === 'ok'); }
      };
    });
  }

  /* ---------------- Empty state ---------------- */
  function emptyState(iconName, title, desc, actionHtml) {
    return el('div', { class: 'empty-state', html:
      I(iconName, 'icon-lg') +
      '<h3>' + esc(title) + '</h3>' +
      '<p>' + esc(desc) + '</p>' +
      (actionHtml ? '<div class="mt-1">' + actionHtml + '</div>' : '')
    });
  }

  /* ---------------- Date formatting ---------------- */
  function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const lang = HSA.I18n.current() === 'ar' ? 'ar-EG' : 'en-GB';
    try {
      return d.toLocaleDateString(lang, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return d.toLocaleString();
    }
  }

  /* ---------------- Toggle switch ---------------- */
  function switchInput(checked, onchange) {
    const label = el('label', { class: 'switch' });
    const inp = el('input', { type: 'checkbox', checked: checked, onchange: function () { onchange(inp.checked); } });
    label.appendChild(inp);
    label.appendChild(el('span', { class: 'track' }));
    return label;
  }

  /* ---------------- Spinner ---------------- */
  function spinner() { return el('span', { class: 'spinner' }); }

  /* ---------------- Escaping helper for URLs ---------------- */
  function safeUrl(url) {
    try {
      const u = new URL(url, location.href);
      return /^https?:$/.test(u.protocol) ? u.href : null;
    } catch (e) { return null; }
  }

  /* ---------------- Rich-text sanitizer ----------------
     Notes are edited in a contenteditable and stored as HTML. Pasting from
     untrusted pages can smuggle <img onerror>, <iframe>, <script> etc. into
     the saved markup; rendering that with innerHTML would execute it inside
     the vault (session key, storage, clipboard, http proxy). This allowlist
     walker keeps exactly what the editor produces and strips everything else
     (events, scripts, other styles) — applied on save AND on render so
     imported/restored backups are neutralised too. */
  const SANITIZE_TAGS = {
    B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1,
    H1: 1, H2: 1, H3: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1,
    P: 1, DIV: 1, BR: 1, SPAN: 1, A: 1, FONT: 1
  };

  function sanitizeRich(html) {
    if (!html) return '';
    const template = document.createElement('template');
    template.innerHTML = String(html);
    const out = document.createElement('div');

    function clean(node, parent) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          parent.appendChild(document.createTextNode(child.nodeValue));
          return;
        }
        if (child.nodeType !== 1) return;
        const tag = child.tagName.toUpperCase();
        if (!SANITIZE_TAGS[tag]) {
          clean(child, parent);
          return;
        }
        const el = document.createElement(tag);
        if (tag === 'A') {
          const href = child.getAttribute('href') || '';
          if (/^(https?:|mailto:)/i.test(href)) {
            el.setAttribute('href', href);
            el.setAttribute('rel', 'noopener noreferrer');
          }
        } else if (tag === 'SPAN') {
          const m = /color\s*:\s*([^;]+)/i.exec(child.getAttribute('style') || '');
          if (m) el.setAttribute('style', 'color:' + m[1].trim());
        } else if (tag === 'FONT') {
          const c = child.getAttribute('color') || '';
          if (/^#[0-9a-f]{3,8}$/i.test(c)) el.setAttribute('style', 'color:' + c);
        }
        clean(child, el);
        parent.appendChild(el);
      });
    }

    clean(template.content, out);
    return out.innerHTML;
  }

  /* ---------------- Page header ---------------- */
  function pageHeader(titleKey, subtitleKey, actions) {
    const actionsWrap = actions && actions.length
      ? el('div', { class: 'page-actions', html: actions.map(function (a) {
          if (typeof a === 'string') return a;
          return a;
        }).join('') })
      : null;
    const head = el('div', { class: 'page-header' });
    head.appendChild(el('div', {}, [
      el('h1', { class: 'page-title' }),
      el('p', { class: 'page-subtitle' })
    ]));
    head.firstChild.querySelector('.page-title').textContent = HSA.I18n.t(titleKey);
    head.firstChild.querySelector('.page-subtitle').textContent = HSA.I18n.t(subtitleKey);
    if (actionsWrap) head.appendChild(actionsWrap);
    return head;
  }

  /* ---------- PWA install prompt ---------- */
  var installPrompt = null;
  var installReadyFlag = false;
  if ('serviceWorker' in navigator && ['https:', 'http:'].indexOf(location.protocol) !== -1) {
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      installPrompt = e;
      installReadyFlag = true;
      document.dispatchEvent(new CustomEvent('hsa-install-ready'));
    });
    window.addEventListener('appinstalled', function () {
      installPrompt = null;
      installReadyFlag = false;
      document.dispatchEvent(new CustomEvent('hsa-installed'));
    });
  }

  function installReady() {
    return installReadyFlag;
  }

  function installApp() {
    if (!installPrompt) return Promise.resolve(false);
    var p = installPrompt;
    installPrompt = null;
    installReadyFlag = false;
    p.prompt();
    return p.userChoice.then(function (c) {
      return !!(c && c.outcome === 'accepted');
    }).catch(function () { return false; });
  }

  /* ---------------- Exports ---------------- */
  window.HSA = window.HSA || {};
  window.HSA.UI = {
    I: I,
    el: el,
    esc: esc,
    toast: toast,
    copyText: copyText,
    scorePassword: scorePassword,
    strengthHtml: strengthHtml,
    strengthScore: strengthScore,
    modal: modal,
    confirm: confirm,
    emptyState: emptyState,
    formatDate: formatDate,
    switchInput: switchInput,
    spinner: spinner,
    safeUrl: safeUrl,
    sanitizeRich: sanitizeRich,
    pageHeader: pageHeader,
    installReady: installReady,
    installApp: installApp,
    ICONS: P
  };
})();
