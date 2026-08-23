/* ============================================================
   HSA Notes — password-generator.js
   CSPRNG-based password & passphrase generator with full
   customization, live strength meter, copy and "use in new
   credential" actions, plus a session-only history (never saved).
   ============================================================ */
(function () {
  'use strict';

  const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
  const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const NUMBERS = '0123456789';
  const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.<>?';
  const AMBIGUOUS = 'l1IO0o';
  const MIN_LEN = 4;
  const MAX_LEN = 64;

  const WORDS = [
    'sun', 'moon', 'star', 'river', 'mountain', 'ocean', 'forest', 'cloud', 'stone', 'flame',
    'wind', 'rain', 'snow', 'storm', 'light', 'shadow', 'earth', 'sky', 'garden', 'bridge',
    'castle', 'tower', 'gate', 'road', 'trail', 'valley', 'canyon', 'island', 'beach', 'harbor',
    'silver', 'gold', 'copper', 'bronze', 'amber', 'jade', 'pearl', 'ruby', 'sapphire', 'emerald',
    'falcon', 'eagle', 'hawk', 'raven', 'wolf', 'lion', 'tiger', 'panther', 'otter', 'fox',
    'cedar', 'maple', 'willow', 'birch', 'pine', 'oak', 'rose', 'lily', 'iris', 'tulip',
    'arrow', 'anchor', 'compass', 'ladder', 'hammer', 'anvil', 'shield', 'blade', 'crown', 'drum',
    'baker', 'wanderer', 'runner', 'maker', 'weaver', 'keeper', 'hunter', 'sailor', 'pilot', 'poet',
    'calm', 'bold', 'bright', 'dark', 'gentle', 'swift', 'clear', 'quiet', 'warm', 'cool',
    'day', 'night', 'dawn', 'dusk', 'morning', 'evening', 'summer', 'winter', 'spring', 'autumn',
    'apple', 'berry', 'cherry', 'melon', 'olive', 'peach', 'lemon', 'grape', 'plum', 'fig',
    'mint', 'sage', 'thyme', 'clove', 'ginger', 'honey', 'cider', 'cocoa', 'cream', 'grain'
  ];

  const Generator = {
    options: null,
    value: '',
    history: []
  };

  async function ensureOptions() {
    if (Generator.options) return Generator.options;
    const s = await HSA.Storage.getSettings();
    Generator.options = Object.assign({}, s.passwordGeneratorDefaults);
    return Generator.options;
  }

  async function persist() {
    try {
      const s = await HSA.Storage.getSettings();
      await HSA.Storage.saveSettings({ passwordGeneratorDefaults: Generator.options });
    } catch (e) { /* ignore */ }
  }

  /* Uniform random int in [0, max) using CSPRNG */
  function randomInt(max) {
    if (max <= 0) return 0;
    const limit = Math.floor(0x100000000 / max) * max;
    const buf = new Uint32Array(1);
    let x;
    do {
      crypto.getRandomValues(buf);
      x = buf[0];
    } while (x >= limit);
    return x % max;
  }

  function pick(arr) {
    return arr[randomInt(arr.length)];
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function buildCharset() {
    const o = Generator.options;
    let cs = '';
    if (o.uppercase) cs += UPPERCASE;
    if (o.lowercase) cs += LOWERCASE;
    if (o.numbers) cs += NUMBERS;
    if (o.symbols) cs += SYMBOLS;
    if (o.excludeAmbiguous) cs = cs.split('').filter(function (c) { return AMBIGUOUS.indexOf(c) === -1; }).join('');
    if (o.customExclude) {
      const ex = new Set(o.customExclude.split(''));
      cs = cs.split('').filter(function (c) { return !ex.has(c); }).join('');
    }
    return cs;
  }

  function requiredClasses() {
    const o = Generator.options;
    const classes = [];
    if (o.uppercase) classes.push(UPPERCASE);
    if (o.lowercase) classes.push(LOWERCASE);
    if (o.numbers) classes.push(NUMBERS);
    if (o.symbols) classes.push(SYMBOLS);
    if (o.excludeAmbiguous) {
      classes.forEach(function (c, i) {
        classes[i] = c.split('').filter(function (ch) { return AMBIGUOUS.indexOf(ch) === -1; }).join('');
      });
    }
    if (o.customExclude) {
      const ex = new Set(o.customExclude.split(''));
      classes.forEach(function (c, i) {
        classes[i] = c.split('').filter(function (ch) { return !ex.has(ch); }).join('');
      });
    }
    return classes.filter(function (c) { return c.length > 0; });
  }

  function generateRandom(length) {
    const o = Generator.options;
    const charset = buildCharset();
    if (!charset.length) throw new Error('empty-charset');

    const classes = requiredClasses();
    const len = Math.max(MIN_LEN, Math.min(length || o.length, MAX_LEN));

    const chars = [];
    /* guarantee at least one char from each selected class */
    if (classes.length > 0 && len >= classes.length) {
      classes.forEach(function (c) { chars.push(pick(c)); });
    }
    while (chars.length < len) chars.push(pick(charset));
    shuffle(chars);
    return chars.join('');
  }

  function generatePassphrase() {
    const o = Generator.options;
    const count = Math.max(2, Math.min(10, parseInt(o.passphraseWords, 10) || 4));
    const words = [];
    for (let i = 0; i < count; i++) {
      let w = pick(WORDS);
      if (o.passphraseCapitalize) w = w.charAt(0).toUpperCase() + w.slice(1);
      words.push(w);
    }
    let phrase = words.join(o.passphraseSep || '-');
    if (o.passphraseNumber) phrase += (o.passphraseSep || '-') + randomInt(90) + 10;
    return phrase;
  }

  Generator.generatePassword = function () {
    const o = Generator.options;
    if (o.passphrase) return generatePassphrase();
    return generateRandom(o.length);
  };

  Generator.regenerate = function () {
    try {
      Generator.value = Generator.generatePassword();
    } catch (e) {
      Generator.value = '';
      throw e;
    }
    Generator.history.unshift(Generator.value);
    if (Generator.history.length > 5) Generator.history.length = 5;
    return Generator.value;
  };

  /* ---------------- Render ---------------- */
  async function render() {
    const section = document.getElementById('page-generator');
    if (!section) return;
    await ensureOptions();

    section.innerHTML = '';
    section.appendChild(HSA.UI.pageHeader('gen.title', 'gen.subtitle'));

    const layout = HSA.UI.el('div', { class: 'gen-layout' });
    section.appendChild(layout);

    /* Left panel: output + settings */
    const panel = HSA.UI.el('div', { class: 'gen-panel card' });
    layout.appendChild(panel);

    const out = HSA.UI.el('div', { class: 'gen-output' });
    const outVal = HSA.UI.el('span', { class: 'gen-value', dataset: { value: '' } });
    out.appendChild(outVal);
    const copyBtn = HSA.UI.el('button', { class: 'icon-btn', title: HSA.I18n.t('gen.copy'), html: HSA.UI.I('copy') });
    const genBtn = HSA.UI.el('button', { class: 'btn btn-gold', html: HSA.UI.I('refresh') + '<span></span>' });
    genBtn.querySelector('span').textContent = HSA.I18n.t('gen.generate');
    out.appendChild(copyBtn); out.appendChild(genBtn);
    panel.appendChild(out);

    const useNew = HSA.UI.el('button', { class: 'btn btn-outline btn-block' });
    useNew.innerHTML = HSA.UI.I('lock', 'icon-sm') + '<span></span>';
    useNew.querySelector('span').textContent = HSA.I18n.t('gen.useInNew');
    panel.appendChild(useNew);

    const strengthBox = HSA.UI.el('div', {});
    panel.appendChild(strengthBox);

    /* Settings */
    const settings = HSA.UI.el('div', { class: 'gen-settings' });
    panel.appendChild(settings);

    settings.appendChild(HSA.UI.el('div', { class: 'gen-section-title' }, HSA.I18n.t('gen.length')));
    const lenWrap = HSA.UI.el('div', { class: 'range-wrap' });
    const lenRange = HSA.UI.el('input', { type: 'range', min: MIN_LEN, max: MAX_LEN, value: Generator.options.length, id: 'gen-len' });
    const lenVal = HSA.UI.el('span', { class: 'range-value' });
    lenVal.textContent = Generator.options.length;
    lenRange.addEventListener('input', function () {
      Generator.options.length = parseInt(lenRange.value, 10);
      lenVal.textContent = lenRange.value;
      persist();
      refreshOutput();
    });
    lenWrap.appendChild(lenRange); lenWrap.appendChild(lenVal);
    settings.appendChild(lenWrap);

    settings.appendChild(HSA.UI.el('div', { class: 'gen-section-title' }, HSA.I18n.t('gen.options')));
    settings.appendChild(toggle('uppercase', HSA.I18n.t('gen.uppercase')));
    settings.appendChild(toggle('lowercase', HSA.I18n.t('gen.lowercase')));
    settings.appendChild(toggle('numbers', HSA.I18n.t('gen.numbers')));
    settings.appendChild(toggle('symbols', HSA.I18n.t('gen.symbols')));
    settings.appendChild(toggle('excludeAmbiguous', HSA.I18n.t('gen.ambiguous')));

    const customWrap = HSA.UI.el('div', { class: 'field' });
    customWrap.appendChild(HSA.UI.el('label', { class: 'field-label', for: 'gen-custom' }, HSA.I18n.t('gen.customExclude')));
    const customInp = HSA.UI.el('input', { class: 'input', id: 'gen-custom', value: Generator.options.customExclude || '', placeholder: HSA.I18n.t('gen.customExcludePlaceholder') });
    customInp.addEventListener('input', function () { Generator.options.customExclude = customInp.value; persist(); refreshOutput(); });
    customWrap.appendChild(customInp);
    settings.appendChild(customWrap);

    settings.appendChild(HSA.UI.el('div', { class: 'gen-section-title' }, HSA.I18n.t('gen.passphraseMode')));
    const phRow = HSA.UI.el('div', { class: 'checkbox', html:
      '<input type="checkbox" id="gen-passphrase" ' + (Generator.options.passphrase ? 'checked' : '') + '>' +
      '<span class="checkbox-box">' + HSA.UI.I('check', 'icon-sm') + '</span>' +
      '<span class="checkbox-label">' + HSA.UI.esc(HSA.I18n.t('gen.passphraseMode')) + '</span>' });
    phRow.addEventListener('change', function () {
      Generator.options.passphrase = phRow.querySelector('input').checked;
      togglePassphraseControls(phControls);
      persist();
      refreshOutput();
    });
    settings.appendChild(phRow);

    const phControls = HSA.UI.el('div', { class: 'gen-settings', style: 'padding-inline-start:36px' });
    settings.appendChild(phControls);

    const phWords = HSA.UI.el('div', { class: 'range-wrap' });
    const phRange = HSA.UI.el('input', { type: 'range', min: 2, max: 10, value: Generator.options.passphraseWords, id: 'gen-ph-words' });
    const phVal = HSA.UI.el('span', { class: 'range-value' });
    phVal.textContent = Generator.options.passphraseWords;
    phRange.addEventListener('input', function () { Generator.options.passphraseWords = parseInt(phRange.value, 10); phVal.textContent = phRange.value; persist(); refreshOutput(); });
    phWords.appendChild(HSA.UI.el('label', { class: 'checkbox-label', for: 'gen-ph-words', style: 'min-width:110px' }, HSA.I18n.t('gen.passphraseWords')));
    phWords.appendChild(phRange); phWords.appendChild(phVal);
    phControls.appendChild(phWords);

    const phSep = HSA.UI.el('div', { class: 'field', style: 'flex-direction:row;align-items:center;gap:12px' });
    phSep.appendChild(HSA.UI.el('label', { class: 'checkbox-label', for: 'gen-ph-sep', style: 'min-width:110px' }, HSA.I18n.t('gen.passphraseSep')));
    const sepInp = HSA.UI.el('input', { class: 'input', id: 'gen-ph-sep', maxlength: 2, value: Generator.options.passphraseSep || '-', style: 'max-width:80px' });
    sepInp.addEventListener('input', function () { Generator.options.passphraseSep = sepInp.value || '-'; persist(); refreshOutput(); });
    phSep.appendChild(sepInp);
    phControls.appendChild(phSep);

    phControls.appendChild(toggle('passphraseCapitalize', HSA.I18n.t('gen.passphraseCapitalize')));
    phControls.appendChild(toggle('passphraseNumber', HSA.I18n.t('gen.passphraseNumber')));

    /* Right panel: history */
    const hist = HSA.UI.el('div', { class: 'gen-history card' });
    hist.appendChild(HSA.UI.el('div', { class: 'gen-section-title' }, HSA.I18n.t('gen.history')));
    const histList = HSA.UI.el('div', { id: 'gen-history-list', style: 'display:flex;flex-direction:column;gap:8px' });
    hist.appendChild(histList);
    layout.appendChild(hist);

    function refreshHistory() {
      histList.innerHTML = '';
      if (!Generator.history.length) {
        histList.appendChild(HSA.UI.el('div', { class: 'text-secondary', style: 'font-size:13px' }, HSA.I18n.t('gen.historyEmpty')));
        return;
      }
      Generator.history.forEach(function (p, i) {
        const item = HSA.UI.el('div', { class: 'gen-history-item' });
        const v = HSA.UI.el('span', { class: 'val' }); v.textContent = p;
        item.appendChild(v);
        const cp = HSA.UI.el('button', { class: 'icon-btn icon-sm-btn', html: HSA.UI.I('copy', 'icon-sm'), title: HSA.I18n.t('gen.copy'), onclick: function () { HSA.UI.copyText(p, HSA.I18n.t('toast.copied')); } });
        item.appendChild(cp);
        histList.appendChild(item);
      });
    }

    function refreshOutput() {
      try {
        Generator.regenerate();
        outVal.textContent = Generator.value;
        strengthBox.innerHTML = HSA.UI.strengthHtml(Generator.value);
      } catch (e) {
        outVal.textContent = '';
        strengthBox.innerHTML = '<div class="text-danger" style="font-size:13px">' + HSA.UI.esc(HSA.I18n.t('gen.emptyCharset')) + '</div>';
      }
      refreshHistory();
    }

    copyBtn.addEventListener('click', function () {
      if (Generator.value) HSA.UI.copyText(Generator.value, HSA.I18n.t('toast.copied'));
    });
    genBtn.addEventListener('click', refreshOutput);
    useNew.addEventListener('click', function () {
      if (!Generator.value) return;
      HSA.Router.navigate('credentials');
      HSA.Credentials.openModalWithPassword(Generator.value);
    });

    function togglePassphraseControls(ctl) {
      ctl.style.display = Generator.options.passphrase ? 'flex' : 'none';
      ctl.style.flexDirection = 'column';
    }
    togglePassphraseControls(phControls);

    refreshOutputRef = refreshOutput;
    refreshOutput();
  }

  function toggle(key, label) {
    const cb = HSA.UI.el('label', { class: 'checkbox' });
    const inp = HSA.UI.el('input', { type: 'checkbox', checked: !!Generator.options[key] });
    const box = HSA.UI.el('span', { class: 'checkbox-box', html: HSA.UI.I('check', 'icon-sm') });
    const lbl = HSA.UI.el('span', { class: 'checkbox-label' });
    lbl.textContent = label;
    cb.appendChild(inp); cb.appendChild(box); cb.appendChild(lbl);
    cb.addEventListener('change', function () {
      Generator.options[key] = inp.checked;
      persist();
      if (refreshOutputRef) refreshOutputRef();
    });
    return cb;
  }

  let refreshOutputRef = null;
  Generator.render = render;

  window.HSA = window.HSA || {};
  window.HSA.Generator = Generator;
})();
