/* ============================================================
   HSA Notes — notes.js
   Encrypted rich-text notes: masonry cards, pin, folders, tags,
   live search, archive, and a custom contenteditable editor
   (bold/italic/underline/lists/quote/links/colors/headings).
   ============================================================ */
(function () {
  'use strict';

  const store = 'notes';
  const SENS = ['contentHtml'];

  const CARD_COLORS = [
    { id: '', color: '#C9A876', label: 'Gold' },
    { id: 'g', color: '#A9C5A0', label: 'Green' },
    { id: 'b', color: '#7E9BC0', label: 'Blue' },
    { id: 'r', color: '#C99BA0', label: 'Rose' },
    { id: 'p', color: '#B8A6C9', label: 'Purple' }
  ];

  const Notes = {
    items: [],
    search: '',
    folder: '',
    archived: false,
    ready: false
  };

  async function load() {
    await HSA.Storage.open();
    Notes.items = await HSA.Storage.notes.getAll();
    Notes.ready = true;
  }

  function folders() {
    const set = {};
    Notes.items.forEach(function (it) { if (it.folder) set[it.folder] = true; });
    return Object.keys(set).sort();
  }

  function visibleItems() {
    const q = Notes.search.trim().toLowerCase();
    let list = Notes.items.filter(function (it) {
      if (!!it.isArchived !== Notes.archived) return false;
      if (Notes.folder && it.folder !== Notes.folder) return false;
      if (q) {
        let content = '';
        if (it._contentHtml) {
          const div = document.createElement('div');
          div.innerHTML = HSA.UI.sanitizeRich(it._contentHtml);
          content = div.textContent || '';
        }
        const hay = ((it.title || '') + ' ' + (it.folder || '') + ' ' + (it.tags || []).join(' ') + ' ' + content).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    list.sort(function (a, b) {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    return list;
  }

  async function decryptContent(item) {
    if (!item.contentHtml) return '';
    const key = HSA.Auth.getKey();
    try { return await HSA.Crypto.decrypt(item.contentHtml, key); } catch (e) { return ''; }
  }

  function noteColorId(item) {
    return item.color || '';
  }

  function excerpt(html, max) {
    const div = document.createElement('div');
    div.innerHTML = HSA.UI.sanitizeRich(html || '');
    let text = div.textContent || '';
    text = text.replace(/\s+/g, ' ').trim();
    return text.length > max ? text.slice(0, max) + '…' : text;
  }

  function card(item) {
    const t = HSA.I18n.t;
    const col = CARD_COLORS.find(function (c) { return c.id === noteColorId(item); });
    const colorVal = col ? col.color : '#C9A876';
    const meta = [item.folder, HSA.UI.formatDate(item.updatedAt || item.createdAt)].filter(Boolean).map(HSA.UI.esc).join(' • ');
    const tags = (item.tags || []).map(function (tag) { return '<span class="badge">' + HSA.UI.esc(tag) + '</span>'; }).join('');

    const noteEl = HSA.UI.el('div', {
      class: 'note-card card card-hover' + (item.isPinned ? ' pinned' : ''),
      style: '--note-color:' + colorVal
    });
    noteEl.appendChild(HSA.UI.el('div', { class: 'note-title', html:
      (item.isPinned ? '<span class="text-gold">' + HSA.UI.I('pin', 'icon-sm') + ' </span>' : '') + HSA.UI.esc(item.title || t('notes.untitled'))
    }));
    const excerptEl = HSA.UI.el('div', { class: 'note-excerpt' });
    if (item._contentHtml) excerptEl.innerHTML = HSA.UI.sanitizeRich(item._contentHtml);
    else excerptEl.textContent = '';
    noteEl.appendChild(excerptEl);
    if (tags) noteEl.appendChild(HSA.UI.el('div', { class: 'card-tags', html: tags }));
    noteEl.appendChild(HSA.UI.el('div', { class: 'note-meta', html:
      '<span class="badge badge-blue">' + HSA.UI.esc(meta) + '</span>' +
      '<span class="spacer" style="flex:1"></span>' +
      '<button class="icon-btn pin-btn' + (item.isPinned ? ' pinned' : '') + '" data-act="pin" data-id="' + item.id + '" title="' + t('notes.pin') + '">' + HSA.UI.I('pin') + '</button>' +
      '<button class="icon-btn" data-act="edit" data-id="' + item.id + '" title="' + t('common.edit') + '">' + HSA.UI.I('pencil') + '</button>' +
      '<button class="icon-btn" data-act="archive" data-id="' + item.id + '" title="' + t('common.archive') + '">' + HSA.UI.I('archiveBox') + '</button>' +
      '<button class="icon-btn" data-act="del" data-id="' + item.id + '" title="' + t('common.delete') + '" style="color:var(--color-danger)">' + HSA.UI.I('trash') + '</button>'
    }));
    return noteEl;
  }

  function render() {
    const section = document.getElementById('page-notes');
    if (!section) return;
    section.innerHTML = '';

    section.appendChild(HSA.UI.pageHeader('notes.title', 'notes.subtitle', [
      '<button class="btn btn-primary" data-act="add">' + HSA.UI.I('plus') + '<span></span></button>'
    ]));
    section.querySelector('[data-act="add"] span').textContent = HSA.I18n.t('notes.add');

    const toolbar = HSA.UI.el('div', { class: 'toolbar' });
    const searchWrap = HSA.UI.el('div', { class: 'input-with-icon toolbar-search', html: HSA.UI.I('search') });
    const searchInput = HSA.UI.el('input', { class: 'input', type: 'search', placeholder: HSA.I18n.t('common.searchPlaceholder'), value: Notes.search, oninput: function () { Notes.search = searchInput.value; renderList(); } });
    searchWrap.appendChild(searchInput);
    toolbar.appendChild(searchWrap);

    const flds = folders();
    const folderSel = HSA.UI.el('select', { class: 'select', onchange: function () { Notes.folder = folderSel.value; renderList(); } });
    folderSel.appendChild(HSA.UI.el('option', { value: '' }, HSA.I18n.t('common.allFolders')));
    flds.forEach(function (f) { folderSel.appendChild(HSA.UI.el('option', { value: f, selected: f === Notes.folder ? 'selected' : null }, f)); });
    toolbar.appendChild(folderSel);

    const archChip = HSA.UI.el('button', { class: 'chip' + (Notes.archived ? ' active' : '') });
    archChip.innerHTML = HSA.UI.I('archiveBox', 'icon-sm') + '<span></span>';
    archChip.querySelector('span').textContent = HSA.I18n.t(Notes.archived ? 'common.archive' : 'common.restore');
    archChip.addEventListener('click', function () {
      Notes.archived = !Notes.archived;
      archChip.classList.toggle('active');
      archChip.querySelector('span').textContent = HSA.I18n.t(Notes.archived ? 'common.archive' : 'common.restore');
      renderList();
    });
    toolbar.appendChild(archChip);

    section.appendChild(toolbar);
    const listWrap = HSA.UI.el('div', { class: 'items-wrap' });
    section.appendChild(listWrap);

    renderList(listWrap);
  }

  function renderList(container) {
    const section = document.getElementById('page-notes');
    let wrap = container || section.querySelector('.items-wrap');
    if (!wrap) return;
    wrap.innerHTML = '';
    const items = visibleItems();

    if (Notes.archived && !items.length) {
      wrap.appendChild(HSA.UI.emptyState('archiveBox', HSA.I18n.t('notes.archiveEmpty'), HSA.I18n.t('notes.archiveEmptyDesc')));
      return;
    }
    if (!items.length) {
      wrap.appendChild(HSA.UI.emptyState('note', HSA.I18n.t('notes.emptyTitle'), HSA.I18n.t('notes.emptyDesc'),
        '<button class="btn btn-primary" data-act="add">' + HSA.UI.I('plus') + ' ' + HSA.I18n.t('notes.emptyAction') + '</button>'));
      return;
    }

    const masonry = HSA.UI.el('div', { class: 'notes-masonry' });
    items.forEach(function (it) { masonry.appendChild(card(it)); });
    wrap.appendChild(masonry);
  }

  async function handleItemAction(act, id) {
    const item = Notes.items.find(function (i) { return i.id === id; });
    if (!item) return;

    if (act === 'pin') {
      item.isPinned = !item.isPinned;
      item.updatedAt = new Date().toISOString();
      await HSA.Storage.notes.put(item);
      renderList();
    } else if (act === 'edit') {
      openModal(item);
    } else if (act === 'archive') {
      item.isArchived = true;
      item.updatedAt = new Date().toISOString();
      await HSA.Storage.notes.put(item);
      HSA.UI.toast(HSA.I18n.t('common.archived'));
      renderList();
    } else if (act === 'restore') {
      item.isArchived = false;
      item.updatedAt = new Date().toISOString();
      await HSA.Storage.notes.put(item);
      HSA.UI.toast(HSA.I18n.t('common.restored'));
      renderList();
    } else if (act === 'del') {
      const ok = await HSA.UI.confirm({ danger: true, message: HSA.I18n.t('notes.confirmDeleteBody'), confirmText: HSA.I18n.t('common.permanentDelete') });
      if (ok) {
        await HSA.Storage.notes.remove(id);
        Notes.items = Notes.items.filter(function (i) { return i.id !== id; });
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

  /* ---------------- Rich text editor ---------------- */
  function editorToolbar() {
    const t = HSA.I18n.t;
    const bar = HSA.UI.el('div', { class: 'editor-toolbar' });
    const btns = [
      { cmd: 'bold', label: t('notes.editorBold'), icon: 'bold', rich: 'B' },
      { cmd: 'italic', label: t('notes.editorItalic'), icon: 'italic', rich: 'I' },
      { cmd: 'underline', label: t('notes.editorUnderline'), icon: 'underline', rich: 'U' },
      { cmd: 'strikeThrough', label: t('notes.editorStrike'), icon: 'strike', rich: 'S' }
    ];
    btns.forEach(function (b) {
      const btn = HSA.UI.el('button', { type: 'button', class: 'editor-tool' + (b.rich ? ' rich' : ''), title: b.label, dataset: { cmd: b.cmd }, html: b.rich ? b.rich : HSA.UI.I(b.icon) });
      bar.appendChild(btn);
    });
    bar.appendChild(HSA.UI.el('span', { class: 'editor-sep' }));
    [['formatBlock', 'h1', t('notes.editorH1')], ['formatBlock', 'h2', t('notes.editorH2')], ['formatBlock', 'h3', t('notes.editorH3')]].forEach(function (b) {
      bar.appendChild(HSA.UI.el('button', { type: 'button', class: 'editor-tool rich', title: b[2], dataset: { cmd: b[0], value: b[1] }, html: b[1] }));
    });
    bar.appendChild(HSA.UI.el('span', { class: 'editor-sep' }));
    [['insertUnorderedList', '', t('notes.editorUL'), 'listUl'], ['insertOrderedList', '', t('notes.editorOL'), 'listOl']].forEach(function (b) {
      bar.appendChild(HSA.UI.el('button', { type: 'button', class: 'editor-tool', title: b[2], dataset: { cmd: b[0] }, html: HSA.UI.I(b[3]) }));
    });
    bar.appendChild(HSA.UI.el('span', { class: 'editor-sep' }));
    bar.appendChild(HSA.UI.el('button', { type: 'button', class: 'editor-tool', title: t('notes.editorQuote'), dataset: { cmd: 'formatBlock', value: 'blockquote' }, html: HSA.UI.I('quote') }));
    const linkBtn = HSA.UI.el('button', { type: 'button', class: 'editor-tool', title: t('notes.editorLink'), html: HSA.UI.I('link') });
    bar.appendChild(linkBtn);
    bar.appendChild(HSA.UI.el('button', { type: 'button', class: 'editor-tool', title: t('notes.editorTextColor'), html: HSA.UI.I('palette'), dataset: { cmd: 'foreColor', value: null } }));
    bar.appendChild(HSA.UI.el('span', { class: 'editor-sep' }));
    bar.appendChild(HSA.UI.el('button', { type: 'button', class: 'editor-tool', title: t('notes.editorClear'), dataset: { cmd: 'removeFormat' }, html: HSA.UI.I('eraser') }));

    bar.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-cmd]');
      if (!btn) return;
      e.preventDefault();
      const cmd = btn.getAttribute('data-cmd');
      const val = btn.getAttribute('data-value');
      const editor = document.getElementById('note-editor');
      if (!editor) return;
      editor.focus();
      if (cmd === 'foreColor') {
        showColorMenu(btn, editor);
        return;
      }
      if (cmd === 'formatBlock') {
        document.execCommand('formatBlock', false, val);
        return;
      }
      if (btn === linkBtn) {
        showLinkPrompt(editor);
        return;
      }
      document.execCommand(cmd, false, val);
    });

    return bar;
  }

  function showColorMenu(anchor, editor) {
    const colors = ['#C0605C', '#C98A3D', '#8FB08A', '#5C7285', '#7E5FA6', '#1E2A3A', '#C9A876'];
    const wrap = HSA.UI.el('div', { class: 'color-dots' });
    colors.forEach(function (c) {
      const dot = HSA.UI.el('button', { type: 'button', class: 'color-dot', style: 'background:' + c, title: c });
      dot.addEventListener('click', function () {
        editor.focus();
        document.execCommand('foreColor', false, c);
        overlay.close();
      });
      wrap.appendChild(dot);
    });
    const overlay = HSA.UI.modal({ title: HSA.I18n.t('notes.editorTextColor'), body: wrap, size: 'sm' });
    overlay.querySelector('.modal-foot').classList.add('hidden');
    overlay.querySelector('.modal-body').style.alignItems = 'flex-start';
  }

  function showLinkPrompt(editor) {
    const body = HSA.UI.el('div', { class: 'field' });
    const inp = HSA.UI.el('input', { class: 'input', id: 'link-input', type: 'url', placeholder: 'https://...', autocomplete: 'off' });
    body.appendChild(inp);
    const overlay = HSA.UI.modal({
      title: HSA.I18n.t('notes.editorLink'),
      body: body,
      size: 'sm',
      footer: [
        '<button class="btn btn-outline" data-role="cancel">' + HSA.I18n.t('common.cancel') + '</button>',
        '<button class="btn btn-primary" data-role="ok">' + HSA.I18n.t('common.confirm') + '</button>'
      ]
    });
    overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () { overlay.close(); });
    overlay.querySelector('[data-role="ok"]').addEventListener('click', function () {
      const url = inp.value.trim();
      if (url) {
        editor.focus();
        document.execCommand('createLink', false, url);
      }
      overlay.close();
    });
    inp.focus();
  }

  /* ---------------- Note modal ---------------- */
  async function openModal(existing) {
    const isEdit = !!existing;
    const t = HSA.I18n.t;
    let contentHtml = '';
    if (isEdit) contentHtml = await decryptContent(existing);

    const body = HSA.UI.el('div', { class: 'form-grid' });
    body.appendChild(HSA.UI.el('div', { class: 'field span-2' }, [
      HSA.UI.el('label', { class: 'field-label', for: 'f-title' }, t('notes.fieldTitle')),
      HSA.UI.el('input', { class: 'input', id: 'f-title', placeholder: t('notes.fieldTitlePlaceholder'), value: existing ? (existing.title || '') : '' })
    ]));

    /* Editor */
    const editorWrap = HSA.UI.el('div', { class: 'span-2' });
    editorWrap.appendChild(editorToolbar());
    const editorArea = HSA.UI.el('div', { class: 'editor-area', id: 'note-editor', contenteditable: 'true', 'data-placeholder': t('notes.fieldContentPlaceholder') });
    if (contentHtml) editorArea.innerHTML = HSA.UI.sanitizeRich(contentHtml);
    const count = HSA.UI.el('div', { class: 'editor-count' });
    const wc = HSA.UI.el('span', { id: 'note-wc' });
    const cc = HSA.UI.el('span', { id: 'note-cc' });
    count.appendChild(wc); count.appendChild(cc);
    editorWrap.appendChild(editorArea);
    editorWrap.appendChild(count);
    body.appendChild(editorWrap);

    body.appendChild(HSA.UI.el('div', { class: 'field' }, [
      HSA.UI.el('label', { class: 'field-label', for: 'f-folder' }, t('notes.fieldFolder') + ' <span class="opt">' + t('common.optional') + '</span>'),
      HSA.UI.el('input', { class: 'input', id: 'f-folder', placeholder: t('notes.fieldFolderPlaceholder'), value: existing ? (existing.folder || '') : '' })
    ]));
    body.appendChild(HSA.UI.el('div', { class: 'field' }, [
      HSA.UI.el('label', { class: 'field-label', for: 'f-tags' }, t('common.tags') + ' <span class="opt">' + t('common.optional') + '</span>'),
      HSA.UI.el('input', { class: 'input', id: 'f-tags', placeholder: t('notes.fieldTagsPlaceholder'), value: existing ? (existing.tags || []).join(', ') : '' })
    ]));

    /* Color */
    const colorField = HSA.UI.el('div', { class: 'field span-2' });
    colorField.appendChild(HSA.UI.el('label', { class: 'field-label' }, t('notes.fieldColor')));
    const dots = HSA.UI.el('div', { class: 'color-dots' });
    let selected = existing ? (existing.color || '') : '';
    CARD_COLORS.forEach(function (c) {
      const dot = HSA.UI.el('button', { type: 'button', class: 'color-dot' + (c.id === selected ? ' active' : ''), style: 'background:' + c.color, title: c.label, dataset: { color: c.id } });
      dot.addEventListener('click', function () {
        selected = c.id;
        dots.querySelectorAll('.color-dot').forEach(function (d) { d.classList.toggle('active', d.getAttribute('data-color') === c.id); });
      });
      dots.appendChild(dot);
    });
    colorField.appendChild(dots);
    body.appendChild(colorField);

    function updateCount() {
      const text = editorArea.textContent || '';
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      wc.textContent = HSA.I18n.t('notes.countWords', { n: words });
      cc.textContent = HSA.I18n.t('notes.countChars', { n: text.length });
    }
    editorArea.addEventListener('input', updateCount);
    updateCount();

    const overlay = HSA.UI.modal({
      title: t(isEdit ? 'notes.edit' : 'notes.add'),
      body: body,
      size: 'lg',
      footer: [
        '<button class="btn btn-outline" data-role="cancel">' + t('common.cancel') + '</button>',
        '<button class="btn btn-primary" data-role="save">' + t('common.save') + '</button>'
      ]
    });
    overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () { overlay.close('cancel'); });
    overlay.querySelector('[data-role="save"]').addEventListener('click', function () { save(existing, overlay, editorArea, selected); });
    document.getElementById('f-title').focus();
  }

  async function save(existing, overlay, editorArea, selectedColor) {
    const title = document.getElementById('f-title').value.trim();
    const folder = document.getElementById('f-folder').value.trim();
    const tagsRaw = document.getElementById('f-tags').value;
    const contentHtml = HSA.UI.sanitizeRich(editorArea.innerHTML.trim());

    const now = new Date().toISOString();
    const tags = tagsRaw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    const key = HSA.Auth.getKey();

    let item = Object.assign({}, existing || {}, {
      title: title,
      folder: folder,
      tags: tags,
      color: selectedColor,
      updatedAt: now,
      isPinned: existing ? existing.isPinned : false,
      isArchived: existing ? existing.isArchived : false
    });
    if (contentHtml) item.contentHtml = await HSA.Crypto.encrypt(contentHtml, key);
    else item.contentHtml = null;

    if (!existing) { item.id = HSA.Crypto.uuid(); item.createdAt = now; }

    await HSA.Storage.notes.put(item);
    await load();
    overlay.close('save');
    HSA.UI.toast(HSA.I18n.t('toast.saved'));
    renderList();
  }

  Notes.render = render;
  Notes.load = load;
  Notes.visibleItems = visibleItems;

  document.addEventListener('DOMContentLoaded', function () {
    const section = document.getElementById('page-notes');
    if (section) section.addEventListener('click', onClick);
  });

  window.HSA = window.HSA || {};
  window.HSA.Notes = Notes;
})();
