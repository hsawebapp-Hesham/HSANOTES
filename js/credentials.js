/* ============================================================
   HSA Notes — credentials.js
   Website login manager: encrypted username/password, auto or
   manual favicon, open-site link, copy actions, saved-password
   strength indicator, password health (weak/duplicate) for the
   dashboard, and a prefill entry point from the generator.
   ============================================================ */
(function () {
  'use strict';

  const store = 'credentials';
  const SENS = ['username', 'password'];

  const Credentials = {
    items: [],
    search: '',
    view: 'grid',
    category: '',
    archived: false,
    ready: false
  };

  async function load() {
    await HSA.Storage.open();
    Credentials.items = await HSA.Storage.credentials.getAll();
    Credentials.ready = true;
  }

  function visibleItems() {
    const q = Credentials.search.trim().toLowerCase();
    let list = Credentials.items.filter(function (it) {
      if (!!it.isArchived !== Credentials.archived) return false;
      if (Credentials.category && it.category !== Credentials.category) return false;
      if (q) {
        const hay = (it.siteName + ' ' + (it.siteUrl || '') + ' ' + (it.username || '') + ' ' + (it.category || '') + ' ' + (it.tags || []).join(' ')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    return list;
  }

  function categories() {
    const set = {};
    Credentials.items.forEach(function (it) { if (it.category) set[it.category] = true; });
    return Object.keys(set).sort();
  }

  function faviconUrl(item) {
    if (item.faviconDataUrl) return item.faviconDataUrl;
    const url = HSA.UI.safeUrl(item.siteUrl);
    if (!url) return null;
    try {
      const host = new URL(url).hostname;
      return 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) + '&sz=64';
    } catch (e) { return null; }
  }

  function faviconHtml(item) {
    const fav = faviconUrl(item);
    if (fav) {
      return '<img src="' + HSA.UI.esc(fav) + '" class="favicon-img" alt="" loading="lazy">' + HSA.UI.I('lock');
    }
    return HSA.UI.I('lock');
  }

  function strengthBadge(level) {
    const keys = ['gen.strengthWeak', 'gen.strengthModerate', 'gen.strengthStrong', 'gen.strengthVeryStrong'];
    const colors = ['badge-red', 'badge-gold', 'badge-green', 'badge-blue'];
    return '<span class="badge ' + colors[level] + '">' + HSA.UI.esc(HSA.I18n.t(keys[level])) + '</span>';
  }

  async function decryptCred(item) {
    const key = HSA.Auth.getKey();
    let username = '', password = '';
    try { username = await HSA.Crypto.decrypt(item.username, key); } catch (e) { }
    try { password = await HSA.Crypto.decrypt(item.password, key); } catch (e) { }
    return { username: username, password: password };
  }

  async function strengthOf(item) {
    const dec = await decryptCred(item);
    return HSA.UI.strengthScore(dec.password);
  }

  function card(item) {
    const t = HSA.I18n.t;
    const meta = [item.category, HSA.UI.formatDate(item.createdAt)].filter(Boolean).map(HSA.UI.esc).join(' • ');
    const tags = (item.tags || []).map(function (tag) { return '<span class="badge">' + HSA.UI.esc(tag) + '</span>'; }).join('');
    const fav = faviconHtml(item);
    const hasUrl = !!HSA.UI.safeUrl(item.siteUrl);

    const el = HSA.UI.el('div', { class: 'cred-card card card-hover', html:
      '<div class="card-top">' +
        '<div class="card-favicon">' + fav + '</div>' +
        '<div style="flex:1;min-width:0">' +
          '<div class="card-title truncate">' + HSA.UI.esc(item.siteName || '') + '</div>' +
          '<div class="card-meta truncate">' + meta + '</div>' +
        '</div>' +
        '<button class="icon-btn ' + (item.isFavorite ? 'fav-star' : '') + '" data-act="fav" data-id="' + item.id + '" title="' + t('common.favorite') + '">' + HSA.UI.I('star') + '</button>' +
      '</div>' +
      (tags ? '<div class="card-tags">' + tags + '</div>' : '') +
      '<div class="card-actions">' +
        '<button class="icon-btn" data-act="copyuser" data-id="' + item.id + '" title="' + t('common.copyUsername') + '">' + HSA.UI.I('clipboard') + '</button>' +
        '<button class="icon-btn" data-act="copypass" data-id="' + item.id + '" title="' + t('common.copyPassword') + '">' + HSA.UI.I('copy') + '</button>' +
        (hasUrl ? '<button class="icon-btn" data-act="open" data-id="' + item.id + '" title="' + t('cred.openSite') + '">' + HSA.UI.I('external') + '</button>' : '') +
        '<button class="icon-btn" data-act="edit" data-id="' + item.id + '" title="' + t('common.edit') + '">' + HSA.UI.I('pencil') + '</button>' +
        '<button class="icon-btn" data-act="archive" data-id="' + item.id + '" title="' + t('common.archive') + '">' + HSA.UI.I('archiveBox') + '</button>' +
        '<span class="spacer"></span>' +
        '<button class="icon-btn" data-act="del" data-id="' + item.id + '" title="' + t('common.delete') + '" style="color:var(--color-danger)">' + HSA.UI.I('trash') + '</button>' +
      '</div>' +
      '<div class="strength-text" style="font-size:12px">' + t('cred.strengthTitle') + ': ' +
        '<span id="strength-' + item.id + '">' + strengthBadge(0) + '</span></div>'
    });

    /* Fill actual strength asynchronously */
    strengthOf(item).then(function (lvl) {
      const node = el.querySelector('#strength-' + item.id);
      if (node) node.innerHTML = strengthBadge(lvl);
    }).catch(function () { });

    return el;
  }

  function row(item) {
    const t = HSA.I18n.t;
    const r = HSA.UI.el('div', { class: 'list-row card card-hover' });
    r.appendChild(HSA.UI.el('div', { class: 'card-favicon', html: faviconHtml(item) }));
    r.appendChild(HSA.UI.el('div', { class: 'row-main' }, [
      HSA.UI.el('div', { class: 'row-title truncate', html: (item.isFavorite ? '<span class="text-gold">★ </span>' : '') + HSA.UI.esc(item.siteName || '') }),
      HSA.UI.el('div', { class: 'row-meta truncate', html: [item.category, HSA.UI.formatDate(item.createdAt)].filter(Boolean).map(HSA.UI.esc).join(' • ') })
    ]));
    const actions = HSA.UI.el('div', { class: 'card-actions' });
    const buttons = [
      ['copyuser', 'clipboard', t('common.copyUsername')],
      ['copypass', 'copy', t('common.copyPassword')]
    ];
    if (HSA.UI.safeUrl(item.siteUrl)) buttons.push(['open', 'external', t('cred.openSite')]);
    buttons.forEach(function (b) {
      actions.appendChild(HSA.UI.el('button', { class: 'icon-btn', 'data-act': b[0], 'data-id': item.id, title: b[2], html: HSA.UI.I(b[1]) }));
    });
    actions.appendChild(HSA.UI.el('button', { class: 'icon-btn', 'data-act': 'edit', 'data-id': item.id, title: t('common.edit'), html: HSA.UI.I('pencil') }));
    actions.appendChild(HSA.UI.el('button', { class: 'icon-btn', 'data-act': 'archive', 'data-id': item.id, title: t('common.archive'), html: HSA.UI.I('archiveBox') }));
    actions.appendChild(HSA.UI.el('button', { class: 'icon-btn', 'data-act': 'del', 'data-id': item.id, title: t('common.delete'), style: 'color:var(--color-danger)', html: HSA.UI.I('trash') }));
    r.appendChild(actions);
    return r;
  }

  function render() {
    const section = document.getElementById('page-credentials');
    if (!section) return;
    section.innerHTML = '';

    section.appendChild(HSA.UI.pageHeader('cred.title', 'cred.subtitle', [
      '<button class="btn btn-primary" data-act="add">' + HSA.UI.I('plus') + '<span></span></button>'
    ]));
    section.querySelector('[data-act="add"] span').textContent = HSA.I18n.t('cred.add');

    const toolbar = HSA.UI.el('div', { class: 'toolbar' });
    const searchWrap = HSA.UI.el('div', { class: 'input-with-icon toolbar-search', html: HSA.UI.I('search') });
    const searchInput = HSA.UI.el('input', { class: 'input', type: 'search', placeholder: HSA.I18n.t('common.searchPlaceholder'), value: Credentials.search, oninput: function () { Credentials.search = searchInput.value; renderList(); } });
    searchWrap.appendChild(searchInput);
    toolbar.appendChild(searchWrap);

    const cats = categories();
    const catSel = HSA.UI.el('select', { class: 'select', onchange: function () { Credentials.category = catSel.value; renderList(); } });
    catSel.appendChild(HSA.UI.el('option', { value: '' }, HSA.I18n.t('api.allCategories')));
    cats.forEach(function (c) { catSel.appendChild(HSA.UI.el('option', { value: c, selected: c === Credentials.category ? 'selected' : null }, c)); });
    toolbar.appendChild(catSel);

    const viewToggle = HSA.UI.el('div', { class: 'view-toggle' });
    const gridBtn = HSA.UI.el('button', { class: 'icon-btn' + (Credentials.view === 'grid' ? ' active' : ''), 'data-view': 'grid', html: HSA.UI.I('grid'), onclick: function () { Credentials.view = 'grid'; renderList(); } });
    const listBtn = HSA.UI.el('button', { class: 'icon-btn' + (Credentials.view === 'list' ? ' active' : ''), 'data-view': 'list', html: HSA.UI.I('list'), onclick: function () { Credentials.view = 'list'; renderList(); } });
    viewToggle.appendChild(gridBtn); viewToggle.appendChild(listBtn);
    toolbar.appendChild(viewToggle);

    const archChip = HSA.UI.el('button', { class: 'chip' + (Credentials.archived ? ' active' : '') });
    archChip.innerHTML = HSA.UI.I('archiveBox', 'icon-sm') + '<span></span>';
    archChip.querySelector('span').textContent = HSA.I18n.t(Credentials.archived ? 'common.archive' : 'common.restore');
    archChip.addEventListener('click', function () {
      Credentials.archived = !Credentials.archived;
      archChip.classList.toggle('active');
      archChip.querySelector('span').textContent = HSA.I18n.t(Credentials.archived ? 'common.archive' : 'common.restore');
      renderList();
    });
    toolbar.appendChild(archChip);

    section.appendChild(toolbar);
    const listWrap = HSA.UI.el('div', { class: 'items-wrap' });
    section.appendChild(listWrap);

    renderList(listWrap);
  }

  function renderList(container) {
    const section = document.getElementById('page-credentials');
    let wrap = container || section.querySelector('.items-wrap');
    if (!wrap) return;
    wrap.innerHTML = '';
    const items = visibleItems();

    if (Credentials.archived && !items.length) {
      wrap.appendChild(HSA.UI.emptyState('archiveBox', HSA.I18n.t('cred.archiveEmpty'), HSA.I18n.t('cred.archiveEmptyDesc')));
      return;
    }
    if (!items.length) {
      wrap.appendChild(HSA.UI.emptyState('lock', HSA.I18n.t('cred.emptyTitle'), HSA.I18n.t('cred.emptyDesc'),
        '<button class="btn btn-primary" data-act="add">' + HSA.UI.I('plus') + ' ' + HSA.I18n.t('cred.emptyAction') + '</button>'));
      return;
    }
    const grid = HSA.UI.el('div', { class: Credentials.view === 'grid' ? 'item-grid' : 'item-list' });
    items.forEach(function (it) { grid.appendChild(Credentials.view === 'grid' ? card(it) : row(it)); });
    wrap.appendChild(grid);
  }

  async function handleItemAction(act, id) {
    const item = Credentials.items.find(function (i) { return i.id === id; });
    if (!item) return;

    if (act === 'copyuser' || act === 'copypass') {
      const dec = await decryptCred(item);
      const val = act === 'copyuser' ? dec.username : dec.password;
      if (val) HSA.UI.copyText(val, HSA.I18n.t('toast.copied'));
    } else if (act === 'open') {
      const url = HSA.UI.safeUrl(item.siteUrl);
      if (url) window.open(url, '_blank', 'noopener');
    } else if (act === 'edit') {
      openModal(item);
    } else if (act === 'fav') {
      item.isFavorite = !item.isFavorite;
      item.updatedAt = new Date().toISOString();
      await HSA.Storage.credentials.put(item);
      renderList();
    } else if (act === 'archive') {
      item.isArchived = true;
      item.updatedAt = new Date().toISOString();
      await HSA.Storage.credentials.put(item);
      HSA.UI.toast(HSA.I18n.t('common.archived'));
      renderList();
    } else if (act === 'restore') {
      item.isArchived = false;
      item.updatedAt = new Date().toISOString();
      await HSA.Storage.credentials.put(item);
      HSA.UI.toast(HSA.I18n.t('common.restored'));
      renderList();
    } else if (act === 'del') {
      const ok = await HSA.UI.confirm({ danger: true, message: HSA.I18n.t('cred.confirmDeleteBody'), confirmText: HSA.I18n.t('common.permanentDelete') });
      if (ok) {
        await HSA.Storage.credentials.remove(id);
        Credentials.items = Credentials.items.filter(function (i) { return i.id !== id; });
        HSA.UI.toast(HSA.I18n.t('common.deleted'));
        renderList();
      }
    }
  }

  function onClick(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.getAttribute('data-act');
    const id = btn.getAttribute('data-id');
    if (act === 'add') { openModal(); return; }
    if (id) handleItemAction(act, id);
  }

  /* ---------------- Modal ---------------- */
  async function openModal(existing, prefillPassword) {
    const isEdit = !!existing;
    const t = HSA.I18n.t;

    /* On edit the stored username/password are encrypted — decrypt and prefill
       them so an unrelated change never blanks the saved secrets. */
    let decUsername = '';
    let decPassword = '';
    if (existing) {
      const key = HSA.Auth.getKey();
      try { decUsername = await HSA.Crypto.decrypt(existing.username, key); } catch (e) { /* ignore */ }
      try { decPassword = await HSA.Crypto.decrypt(existing.password, key); } catch (e) { /* ignore */ }
    }

    const body = HSA.UI.el('div', { class: 'form-grid' });
    body.appendChild(field('site', t('cred.fieldSite'), 'text', { placeholder: t('cred.fieldSitePlaceholder'), value: existing ? existing.siteName : '', required: true }));
    body.appendChild(field('url', t('cred.fieldUrl'), 'text', { placeholder: t('cred.fieldUrlPlaceholder'), value: existing ? (existing.siteUrl || '') : '' }));

    /* Favicon row */
    const favRow = HSA.UI.el('div', { class: 'field span-2' });
    favRow.appendChild(HSA.UI.el('label', { class: 'field-label' }, t('cred.fieldIcon') + ' <span class="opt">' + t('common.optional') + '</span>'));
    const favWrap = HSA.UI.el('div', { class: 'favicon-row' });
    const preview = HSA.UI.el('div', { class: 'favicon-preview', html: HSA.UI.I('image') });
    favRow.appendChild(favWrap);
    body.appendChild(favRow);

    const fileInput = HSA.UI.el('input', { type: 'file', accept: 'image/*', class: 'hidden', id: 'f-favicon-file' });
    const favButtons = HSA.UI.el('div', { class: 'card-actions', style: 'border:none;padding:0;gap:8px' });
    const autoBtn = HSA.UI.el('button', { class: 'btn btn-sm btn-outline', type: 'button' });
    autoBtn.innerHTML = HSA.UI.I('refresh', 'icon-sm') + '<span></span>';
    autoBtn.querySelector('span').textContent = t('cred.faviconAuto');
    const upBtn = HSA.UI.el('button', { class: 'btn btn-sm btn-outline', type: 'button' });
    upBtn.innerHTML = HSA.UI.I('upload', 'icon-sm') + '<span></span>';
    upBtn.querySelector('span').textContent = t('cred.faviconUpload');
    favButtons.appendChild(autoBtn); favButtons.appendChild(upBtn);
    favWrap.appendChild(preview); favWrap.appendChild(favButtons); favWrap.appendChild(fileInput);

    function refreshPreview() {
      const url = document.getElementById('f-url').value.trim();
      const host = url ? (HSA.UI.safeUrl(url) ? new URL(HSA.UI.safeUrl(url)).hostname : '') : '';
      if (host) {
        preview.innerHTML = '<img src="https://www.google.com/s2/favicons?domain=' + encodeURIComponent(host) + '&sz=128" class="favicon-img preview" alt="">';
      } else {
        preview.innerHTML = HSA.UI.I('image');
      }
    }

    autoBtn.addEventListener('click', function () {
      preview.setAttribute('data-manual', '0');
      refreshPreview();
    });
    upBtn.addEventListener('click', function () {
      fileInput.value = '';
      fileInput.click();
    });
    fileInput.addEventListener('change', function () {
      const f = fileInput.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        preview.setAttribute('data-manual', '1');
        preview.innerHTML = '<img src="' + HSA.UI.esc(reader.result) + '" class="favicon-img preview" alt="">';
      };
      reader.readAsDataURL(f);
    });
    if (existing && existing.faviconDataUrl) {
      preview.setAttribute('data-manual', '1');
      preview.innerHTML = '<img src="' + HSA.UI.esc(existing.faviconDataUrl) + '" class="favicon-img preview" alt="">';
    }

    body.appendChild(field('username', t('cred.fieldUsername'), 'text', { placeholder: t('cred.fieldUsernamePlaceholder'), value: existing ? decUsername : '' }));

    /* Password field with generator button + strength */
    const pwField = HSA.UI.el('div', { class: 'field span-2' });
    pwField.appendChild(HSA.UI.el('label', { class: 'field-label', for: 'f-password' }, t('cred.fieldPassword')));
    const pwWrap = HSA.UI.el('div', { class: 'password-field' });
    const pwInp = HSA.UI.el('input', { class: 'input', id: 'f-password', type: 'password', autocomplete: 'new-password', placeholder: '••••••••••' });
    if (prefillPassword) pwInp.value = prefillPassword;
    else if (isEdit) pwInp.value = decPassword;
    const pwTog = HSA.UI.el('button', { class: 'password-toggle', type: 'button', html: HSA.UI.I('eye'), title: t('auth.showPassword'), onclick: function () { pwInp.type = pwInp.type === 'password' ? 'text' : 'password'; } });
    const genBtn = HSA.UI.el('button', { class: 'icon-btn', type: 'button', html: HSA.UI.I('wand'), title: t('gen.generate'), onclick: function () { pwInp.value = HSA.Generator.generatePassword(); updateStrength(); } });
    pwWrap.appendChild(pwInp); pwWrap.appendChild(pwTog); pwWrap.appendChild(genBtn);
    pwField.appendChild(pwWrap);
    const strengthBox = HSA.UI.el('div', { id: 'pw-strength' });
    function updateStrength() { strengthBox.innerHTML = HSA.UI.strengthHtml(pwInp.value); }
    pwInp.addEventListener('input', updateStrength);
    pwField.appendChild(strengthBox);
    body.appendChild(pwField);

    body.appendChild(field('category', t('common.category'), 'text', { placeholder: t('api.fieldCategoryPlaceholder'), value: existing ? (existing.category || '') : '' }));
    body.appendChild(field('tags', t('common.tags'), 'text', { placeholder: t('api.fieldTagsPlaceholder'), value: existing ? (existing.tags || []).join(', ') : '' }));

    const overlay = HSA.UI.modal({
      title: t(isEdit ? 'cred.edit' : 'cred.add'),
      body: body,
      size: 'lg',
      footer: [
        '<button class="btn btn-outline" data-role="cancel">' + t('common.cancel') + '</button>',
        '<button class="btn btn-primary" data-role="save">' + t('common.save') + '</button>'
      ]
    });

    overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () { overlay.close('cancel'); });
    overlay.querySelector('[data-role="save"]').addEventListener('click', function () { save(existing, overlay); });
    document.getElementById('f-site').focus();
  }

  function field(id, label, type, opts) {
    const wrap = HSA.UI.el('div', { class: 'field' });
    wrap.appendChild(HSA.UI.el('label', { class: 'field-label', for: 'f-' + id }, label + (opts.required ? '' : ' <span class="opt">' + HSA.I18n.t('common.optional') + '</span>')));
    const inp = HSA.UI.el('input', { class: 'input', id: 'f-' + id, type: type, placeholder: opts.placeholder, value: opts.value || '', autocomplete: 'off' });
    wrap.appendChild(inp);
    return wrap;
  }

  async function save(existing, overlay) {
    const site = document.getElementById('f-site').value.trim();
    const url = document.getElementById('f-url').value.trim();
    const username = document.getElementById('f-username').value.trim();
    const password = document.getElementById('f-password').value;
    const category = document.getElementById('f-category').value.trim();
    const tagsRaw = document.getElementById('f-tags').value;
    const preview = overlay.querySelector('.favicon-preview');

    const siteEl = document.getElementById('f-site');
    if (!site) { siteEl.classList.add('invalid'); siteEl.focus(); return; }
    siteEl.classList.remove('invalid');

    if (url) {
      const ok = /^https?:\/\/.+/i.test(url);
      if (!ok) {
        const urlEl = document.getElementById('f-url');
        urlEl.classList.add('invalid');
        urlEl.focus();
        HSA.UI.toast(HSA.I18n.current() === 'ar' ? 'أدخل رابطًا صحيحًا يبدأ بـ http(s)://' : 'Enter a valid URL starting with http(s)://', 'error');
        return;
      }
    }

    const now = new Date().toISOString();
    const tags = tagsRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    const key = HSA.Auth.getKey();

    let item = Object.assign({}, existing || {}, {
      siteName: site,
      siteUrl: url,
      category: category,
      tags: tags,
      notes: '',
      updatedAt: now,
      isFavorite: existing ? existing.isFavorite : false,
      isArchived: existing ? existing.isArchived : false
    });

    if (username) item.username = await HSA.Crypto.encrypt(username, key);
    else if (existing && existing.username) item.username = existing.username;
    else item.username = null;
    if (password) item.password = await HSA.Crypto.encrypt(password, key);
    else if (existing && existing.password) item.password = existing.password;
    else item.password = null;

    if (preview && preview.getAttribute('data-manual') === '1') {
      const img = preview.querySelector('img');
      item.faviconDataUrl = img ? img.getAttribute('src') : null;
    } else {
      item.faviconDataUrl = null;
    }

    if (!existing) { item.id = HSA.Crypto.uuid(); item.createdAt = now; }

    await HSA.Storage.credentials.put(item);
    await load();
    overlay.close('save');
    HSA.UI.toast(HSA.I18n.t('toast.saved'));
    renderList();
  }

  /* Prefill entry point used by the password generator */
  Credentials.openModalWithPassword = function (password) {
    openModal(null, password);
  };

  /* Health check for dashboard */
  Credentials.health = async function () {
    const key = HSA.Auth.getKey();
    const weak = [];
    const seen = {};
    const duplicates = [];
    for (const item of Credentials.items) {
      if (item.isArchived || !item.password) continue;
      let pw = '';
      try { pw = await HSA.Crypto.decrypt(item.password, key); } catch (e) { }
      if (!pw) continue;
      const lvl = HSA.UI.strengthScore(pw);
      if (lvl === 0) weak.push({ id: item.id, name: item.siteName });
      const h = await HSA.Crypto.sha256(pw);
      if (seen[h]) { duplicates.push({ id: item.id, name: item.siteName, dupOf: seen[h] }); }
      else seen[h] = item.siteName;
    }
    return { weak: weak, duplicates: duplicates };
  };

  Credentials.render = render;
  Credentials.load = load;
  Credentials.visibleItems = visibleItems;

  document.addEventListener('DOMContentLoaded', function () {
    const section = document.getElementById('page-credentials');
    if (section) section.addEventListener('click', onClick);

    /* CSP-safe favicon fallback: inline onerror attributes are blocked by the
       Content-Security-Policy, so handle image load failures here instead. */
    document.addEventListener('error', function (e) {
      const t = e.target;
      if (!t || t.tagName !== 'IMG' || !t.classList || !t.classList.contains('favicon-img')) return;
      if (t.classList.contains('preview')) t.outerHTML = HSA.UI.I('image');
      else t.outerHTML = '';
    }, true);
  });

  window.HSA = window.HSA || {};
  window.HSA.Credentials = Credentials;
})();
