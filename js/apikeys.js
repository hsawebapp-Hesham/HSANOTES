/* ============================================================
   HSA Notes — apikeys.js
   API key management: encrypted storage, grid/list views,
   live search + category filtering, favorites, archive/restore,
   reveal & copy with visual feedback.
   ============================================================ */
(function () {
  'use strict';

  const store = 'apiKeys';
  const SENS = ['keyValue'];

  const ApiKeys = {
    items: [],
    search: '',
    view: 'grid',
    category: '',
    archived: false,
    ready: false
  };

  async function load() {
    await HSA.Storage.open();
    ApiKeys.items = await HSA.Storage.apiKeys.getAll();
    ApiKeys.ready = true;
  }

  function visibleItems() {
    const q = ApiKeys.search.trim().toLowerCase();
    let list = ApiKeys.items.filter(function (it) {
      if (!!it.isArchived !== ApiKeys.archived) return false;
      if (ApiKeys.category && it.category !== ApiKeys.category) return false;
      if (q) {
        const hay = (it.title + ' ' + (it.category || '') + ' ' + (it.tags || []).join(' ')).toLowerCase();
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
    ApiKeys.items.forEach(function (it) { if (it.category) set[it.category] = true; });
    return Object.keys(set).sort();
  }

  function envBadge(env) {
    const map = {
      Production: 'badge-red',
      Development: 'badge-blue',
      Testing: 'badge-gold'
    };
    return '<span class="badge ' + (map[env] || 'badge') + '">' + HSA.UI.esc(env) + '</span>';
  }

  /* Build one card (grid) */
  function card(item) {
    const t = HSA.I18n.t;
    const title = HSA.UI.esc(item.title || '');
    const metaParts = [];
    if (item.category) metaParts.push(HSA.UI.esc(item.category));
    if (item.environment) metaParts.push(item.environment);
    metaParts.push(HSA.UI.formatDate(item.createdAt));

    const tags = (item.tags || []).map(function (tag) {
      return '<span class="badge">' + HSA.UI.esc(tag) + '</span>';
    }).join('');

    const starBtn = '<button class="icon-btn ' + (item.isFavorite ? 'fav-star' : '') + '" data-act="fav" data-id="' + item.id + '" title="' + t('common.favorite') + '">' + HSA.UI.I('star') + '</button>';

    const cardEl = HSA.UI.el('div', { class: 'key-card card card-hover', html:
      '<div class="card-top">' +
        '<div class="card-favicon">' + HSA.UI.I('key') + '</div>' +
        '<div style="flex:1;min-width:0">' +
          '<div class="card-title truncate">' + title + '</div>' +
          '<div class="card-meta">' + metaParts.map(HSA.UI.esc).join(' • ') + '</div>' +
        '</div>' +
        starBtn +
      '</div>' +
      (tags ? '<div class="card-tags">' + tags + '</div>' : '') +
      '<div class="card-secret">' +
        '<span class="value">' + HSA.UI.I('key', 'icon-sm') + ' ' + HSA.UI.esc(t('api.hiddenValue')) + '</span>' +
        '<button class="icon-btn" data-act="reveal" data-id="' + item.id + '" title="' + t('api.revealKey') + '">' + HSA.UI.I('eye') + '</button>' +
        '<button class="icon-btn" data-act="copy" data-id="' + item.id + '" title="' + t('common.copy') + '">' + HSA.UI.I('copy') + '</button>' +
      '</div>' +
      '<div class="card-actions">' +
        '<button class="icon-btn" data-act="edit" data-id="' + item.id + '" title="' + t('common.edit') + '">' + HSA.UI.I('pencil') + '</button>' +
        '<button class="icon-btn" data-act="archive" data-id="' + item.id + '" title="' + t('common.archive') + '">' + HSA.UI.I('archiveBox') + '</button>' +
        '<span class="spacer"></span>' +
        '<button class="icon-btn" data-act="del" data-id="' + item.id + '" title="' + t('common.delete') + '" style="color:var(--color-danger)">' + HSA.UI.I('trash') + '</button>' +
      '</div>'
    });
    return cardEl;
  }

  /* Build one row (list view) */
  function row(item) {
    const t = HSA.I18n.t;
    const rowEl = HSA.UI.el('div', { class: 'list-row card card-hover' });
    rowEl.appendChild(HSA.UI.el('div', { class: 'card-favicon', html: HSA.UI.I('key') }));
    rowEl.appendChild(HSA.UI.el('div', { class: 'row-main' }, [
      HSA.UI.el('div', { class: 'row-title truncate', html: (item.isFavorite ? '<span class="text-gold">★ </span>' : '') + HSA.UI.esc(item.title || '') }),
      HSA.UI.el('div', { class: 'row-meta', html:
        [item.category, item.environment, HSA.UI.formatDate(item.createdAt)].filter(Boolean).map(HSA.UI.esc).join(' • ')
      })
    ]));
    rowEl.appendChild(HSA.UI.el('div', { class: 'card-secret', html:
      '<span class="value">••••••••••</span>' +
      '<button class="icon-btn" data-act="reveal" data-id="' + item.id + '" title="' + t('api.revealKey') + '">' + HSA.UI.I('eye') + '</button>' +
      '<button class="icon-btn" data-act="copy" data-id="' + item.id + '" title="' + t('common.copy') + '">' + HSA.UI.I('copy') + '</button>'
    }));
    const actions = HSA.UI.el('div', { class: 'card-actions' });
    const edit = HSA.UI.el('button', { class: 'icon-btn', 'data-act': 'edit', 'data-id': item.id, title: t('common.edit'), html: HSA.UI.I('pencil') });
    const arch = HSA.UI.el('button', { class: 'icon-btn', 'data-act': 'archive', 'data-id': item.id, title: t('common.archive'), html: HSA.UI.I('archiveBox') });
    const fav = HSA.UI.el('button', { class: 'icon-btn' + (item.isFavorite ? ' fav-star' : ''), 'data-act': 'fav', 'data-id': item.id, title: t('common.favorite'), html: HSA.UI.I('star') });
    const del = HSA.UI.el('button', { class: 'icon-btn', 'data-act': 'del', 'data-id': item.id, title: t('common.delete'), style: 'color:var(--color-danger)', html: HSA.UI.I('trash') });
    actions.appendChild(edit); actions.appendChild(arch); actions.appendChild(fav); actions.appendChild(del);
    rowEl.appendChild(actions);
    return rowEl;
  }

  /* Main render */
  function render() {
    const section = document.getElementById('page-apikeys');
    if (!section) return;
    section.innerHTML = '';

    section.appendChild(HSA.UI.pageHeader('api.title', 'api.subtitle', [
      '<button class="btn btn-primary" data-act="add">' + HSA.UI.I('plus') + '<span></span></button>'
    ]));
    section.querySelector('[data-act="add"] span').textContent = HSA.I18n.t('api.add');

    /* Toolbar */
    const toolbar = HSA.UI.el('div', { class: 'toolbar' });
    const searchWrap = HSA.UI.el('div', { class: 'input-with-icon toolbar-search', html: HSA.UI.I('search') });
    const searchInput = HSA.UI.el('input', {
      class: 'input',
      type: 'search',
      placeholder: HSA.I18n.t('common.searchPlaceholder'),
      value: ApiKeys.search,
      oninput: function () { ApiKeys.search = searchInput.value; renderList(); }
    });
    searchWrap.appendChild(searchInput);
    toolbar.appendChild(searchWrap);

    const cats = categories();
    const catSel = HSA.UI.el('select', {
      class: 'select',
      onchange: function () { ApiKeys.category = catSel.value; renderList(); }
    });
    catSel.appendChild(HSA.UI.el('option', { value: '' }, HSA.I18n.t('api.allCategories')));
    cats.forEach(function (c) {
      catSel.appendChild(HSA.UI.el('option', { value: c, selected: c === ApiKeys.category ? 'selected' : null }, c));
    });
    toolbar.appendChild(catSel);

    const viewToggle = HSA.UI.el('div', { class: 'view-toggle' });
    const gridBtn = HSA.UI.el('button', { class: 'icon-btn' + (ApiKeys.view === 'grid' ? ' active' : ''), title: HSA.I18n.t('api.grid'), 'data-view': 'grid', html: HSA.UI.I('grid') });
    const listBtn = HSA.UI.el('button', { class: 'icon-btn' + (ApiKeys.view === 'list' ? ' active' : ''), title: HSA.I18n.t('api.list'), 'data-view': 'list', html: HSA.UI.I('list') });
    gridBtn.addEventListener('click', function () { ApiKeys.view = 'grid'; renderList(); });
    listBtn.addEventListener('click', function () { ApiKeys.view = 'list'; renderList(); });
    viewToggle.appendChild(gridBtn); viewToggle.appendChild(listBtn);
    toolbar.appendChild(viewToggle);

    const archChip = HSA.UI.el('button', { class: 'chip' + (ApiKeys.archived ? ' active' : ''), type: 'button' });
    archChip.innerHTML = HSA.UI.I('archiveBox', 'icon-sm') + '<span></span>';
    archChip.querySelector('span').textContent = HSA.I18n.t(ApiKeys.archived ? 'common.archive' : 'common.restore');
    archChip.addEventListener('click', function () {
      ApiKeys.archived = !ApiKeys.archived;
      archChip.classList.toggle('active');
      archChip.querySelector('span').textContent = HSA.I18n.t(ApiKeys.archived ? 'common.archive' : 'common.restore');
      renderList();
    });
    toolbar.appendChild(archChip);

    section.appendChild(toolbar);

    const listWrap = HSA.UI.el('div', { class: 'items-wrap' });
    section.appendChild(listWrap);

    renderList(listWrap);
  }

  function renderList(container) {
    const section = document.getElementById('page-apikeys');
    let wrap = container || section.querySelector('.items-wrap');
    if (!wrap) return;
    wrap.innerHTML = '';
    wrap.setAttribute('class', ApiKeys.archived ? 'items-wrap animate-fade' : 'items-wrap animate-fade');

    const items = visibleItems();

    if (ApiKeys.archived && !items.length) {
      wrap.appendChild(HSA.UI.emptyState('archiveBox', HSA.I18n.t('api.archiveEmpty'), HSA.I18n.t('api.archiveEmptyDesc')));
      return;
    }
    if (!items.length) {
      wrap.appendChild(HSA.UI.emptyState('key', HSA.I18n.t('api.emptyTitle'), HSA.I18n.t('api.emptyDesc'),
        '<button class="btn btn-primary" data-act="add">' + HSA.UI.I('plus') + ' ' + HSA.I18n.t('api.emptyAction') + '</button>'));
      return;
    }

    const grid = HSA.UI.el('div', { class: ApiKeys.view === 'grid' ? 'item-grid' : 'item-list' });
    items.forEach(function (it) {
      grid.appendChild(ApiKeys.view === 'grid' ? card(it) : row(it));
    });
    wrap.appendChild(grid);
  }

  /* Action delegation (uses closest so re-renders don't break) */
  function onClick(e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.getAttribute('data-act');
    const id = btn.getAttribute('data-id');
    if (act === 'add') { openModal(); return; }
    if (id) handleItemAction(act, id);
  }

  async function handleItemAction(act, id) {
    const item = ApiKeys.items.find(function (i) { return i.id === id; });
    if (!item) return;

    if (act === 'reveal') {
      await reveal(id);
    } else if (act === 'copy') {
      const plain = await decryptValue(id);
      if (plain) HSA.UI.copyText(plain, HSA.I18n.t('toast.copied'));
    } else if (act === 'edit') {
      openModal(item);
    } else if (act === 'fav') {
      item.isFavorite = !item.isFavorite;
      item.updatedAt = new Date().toISOString();
      await HSA.Storage.apiKeys.put(item);
      renderList();
    } else if (act === 'archive') {
      item.isArchived = true;
      item.updatedAt = new Date().toISOString();
      await HSA.Storage.apiKeys.put(item);
      HSA.UI.toast(HSA.I18n.t('common.archived'));
      renderList();
    } else if (act === 'restore') {
      item.isArchived = false;
      item.updatedAt = new Date().toISOString();
      await HSA.Storage.apiKeys.put(item);
      HSA.UI.toast(HSA.I18n.t('common.restored'));
      renderList();
    } else if (act === 'del') {
      const ok = await HSA.UI.confirm({
        danger: true,
        message: HSA.I18n.t('api.confirmDeleteBody'),
        confirmText: HSA.I18n.t('common.permanentDelete')
      });
      if (ok) {
        await HSA.Storage.apiKeys.remove(id);
        ApiKeys.items = ApiKeys.items.filter(function (i) { return i.id !== id; });
        HSA.UI.toast(HSA.I18n.t('common.deleted'));
        renderList();
      }
    }
  }

  async function decryptValue(id) {
    const item = ApiKeys.items.find(function (i) { return i.id === id; });
    if (!item || !item.keyValue) return '';
    const key = HSA.Auth.getKey();
    try { return await HSA.Crypto.decrypt(item.keyValue, key); } catch (e) { return ''; }
  }

  async function reveal(id) {
    const plain = await decryptValue(id);
    const item = ApiKeys.items.find(function (i) { return i.id === id; });
    if (!item) return;
    const wrap = document.querySelector('.card-secret [data-act="reveal"][data-id="' + id + '"]');
    if (!wrap) return;
    const secretBox = wrap.closest('.card-secret');
    const valEl = secretBox ? secretBox.querySelector('.value') : null;
    if (!valEl) return;
    if (valEl.getAttribute('data-open') === '1') {
      valEl.setAttribute('data-open', '0');
      valEl.innerHTML = HSA.UI.I('key', 'icon-sm') + ' ' + HSA.UI.esc(HSA.I18n.t('api.hiddenValue'));
    } else {
      valEl.setAttribute('data-open', '1');
      valEl.textContent = plain;
    }
  }

  /* ---------------- Add / Edit modal ---------------- */
  function openModal(item) {
    const isEdit = !!item;
    const t = HSA.I18n.t;
    const body = HSA.UI.el('div', { class: 'form-grid' });

    body.appendChild(field('title', t('api.fieldTitle'), 'input', { placeholder: t('api.fieldTitlePlaceholder'), value: item ? item.title : '', required: true }));
    body.appendChild(field('key', t('api.fieldKey'), 'password', { placeholder: t('api.fieldKeyPlaceholder'), value: isEdit ? '' : '', required: true, isEdit: isEdit }));
    body.appendChild(field('category', t('common.category'), 'input', { placeholder: t('api.fieldCategoryPlaceholder'), value: item ? (item.category || '') : '' }));
    const envSel = HSA.UI.el('select', { class: 'select', id: 'f-env' });
    ['Production', 'Development', 'Testing'].forEach(function (env) {
      envSel.appendChild(HSA.UI.el('option', { value: env, selected: item && item.environment === env ? 'selected' : null }, env));
    });
    body.appendChild(HSA.UI.el('div', { class: 'field' }, [
      HSA.UI.el('label', { class: 'field-label', for: 'f-env' }, t('api.fieldEnv')), envSel
    ]));
    body.appendChild(HSA.UI.el('div', { class: 'field span-2' }, [
      HSA.UI.el('label', { class: 'field-label', for: 'f-tags' }, t('common.tags') + ' <span class="opt">' + t('common.optional') + '</span>'),
      HSA.UI.el('input', { class: 'input', id: 'f-tags', placeholder: t('api.fieldTagsPlaceholder'), value: item ? (item.tags || []).join(', ') : '' })
    ]));
    body.appendChild(HSA.UI.el('div', { class: 'field span-2' }, [
      HSA.UI.el('label', { class: 'field-label', for: 'f-notes' }, t('common.notes') + ' <span class="opt">' + t('common.optional') + '</span>'),
      HSA.UI.el('textarea', { class: 'textarea', id: 'f-notes', value: item ? (item.notes || '') : '' })
    ]));

    const overlay = HSA.UI.modal({
      title: t(isEdit ? 'api.edit' : 'api.add'),
      body: body,
      size: 'lg',
      footer: [
        '<button class="btn btn-outline" data-role="cancel">' + t('common.cancel') + '</button>',
        '<button class="btn btn-primary" data-role="save">' + t('common.save') + '</button>'
      ]
    });

    overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () { overlay.close('cancel'); });
    overlay.querySelector('[data-role="save"]').addEventListener('click', function () { save(item, overlay); });
    body.querySelector('#f-title').focus();
  }

  function field(id, label, type, opts) {
    const wrap = HSA.UI.el('div', { class: 'field' });
    wrap.appendChild(HSA.UI.el('label', { class: 'field-label', for: 'f-' + id }, label + (opts.required ? '' : ' <span class="opt">' + HSA.I18n.t('common.optional') + '</span>')));
    if (type === 'password') {
      const pw = HSA.UI.el('div', { class: 'password-field' });
      const inp = HSA.UI.el('input', { class: 'input', id: 'f-' + id, type: 'password', placeholder: opts.placeholder, autocomplete: 'off' });
      if (opts.isEdit) inp.setAttribute('data-keep', '1');
      if (opts.value) inp.value = opts.value;
      const tog = HSA.UI.el('button', { class: 'password-toggle', type: 'button', html: HSA.UI.I('eye'), title: HSA.I18n.t('auth.showPassword') });
      tog.addEventListener('click', function () {
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        tog.innerHTML = HSA.UI.I(show ? 'eyeOff' : 'eye');
      });
      pw.appendChild(inp); pw.appendChild(tog);
      wrap.appendChild(pw);
    } else {
      const inp = HSA.UI.el('input', { class: 'input', id: 'f-' + id, type: 'text', placeholder: opts.placeholder, value: opts.value || '' });
      wrap.appendChild(inp);
    }
    return wrap;
  }

  async function save(existing, overlay) {
    const title = document.getElementById('f-title').value.trim();
    const keyVal = document.getElementById('f-key').value.trim();
    const category = document.getElementById('f-category').value.trim();
    const env = document.getElementById('f-env').value;
    const tagsRaw = document.getElementById('f-tags').value;
    const notes = document.getElementById('f-notes').value.trim();

    const titleEl = document.getElementById('f-title');
    const keyEl = document.getElementById('f-key');

    if (!title) { titleEl.classList.add('invalid'); titleEl.focus(); return; }
    titleEl.classList.remove('invalid');

    const dup = ApiKeys.items.some(function (it) {
      return it.id !== (existing && existing.id) && it.title.toLowerCase() === title.toLowerCase();
    });
    if (dup) { HSA.UI.toast(HSA.I18n.t('api.saveDuplicate'), 'error'); return; }

    const isEdit = !!existing;
    if (!isEdit && !keyVal) { keyEl.classList.add('invalid'); keyEl.focus(); return; }
    keyEl.classList.remove('invalid');

    const now = new Date().toISOString();
    const tags = tagsRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);

    const key = HSA.Auth.getKey();
    let newItem = Object.assign({}, existing || {}, {
      title: title,
      category: category,
      environment: env,
      notes: notes,
      tags: tags,
      updatedAt: now,
      isFavorite: existing ? existing.isFavorite : false,
      isArchived: existing ? existing.isArchived : false
    });
    if (isEdit) {
      if (keyVal) newItem.keyValue = await HSA.Crypto.encrypt(keyVal, key);
    } else {
      newItem.id = HSA.Crypto.uuid();
      newItem.createdAt = now;
      newItem.keyValue = await HSA.Crypto.encrypt(keyVal, key);
    }

    await HSA.Storage.apiKeys.put(newItem);
    await load();
    overlay.close('save');
    HSA.UI.toast(HSA.I18n.t('toast.saved'));
    renderList();
  }

  ApiKeys.render = render;
  ApiKeys.load = load;
  ApiKeys.visibleItems = visibleItems;

  /* attach the delegated listener exactly once */
  document.addEventListener('DOMContentLoaded', function () {
    const section = document.getElementById('page-apikeys');
    if (section) section.addEventListener('click', onClick);
  });

  window.HSA = window.HSA || {};
  window.HSA.ApiKeys = ApiKeys;
})();
