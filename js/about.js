/* ============================================================
   HSA Notes — about.js
   About page: logo, version, developer contact (tel/mail),
   feature highlights and copyright line.
   ============================================================ */
(function () {
  'use strict';

  const About = {};

  const DEV = {
    name: 'Eng. Hesham Soliman Aid',
    phone: '01008361225',
    email: 'hsasinai@gmail.com'
  };

  function render() {
    const section = document.getElementById('page-about');
    if (!section) return;
    const t = HSA.I18n.t;

    section.innerHTML = '';

    const hero = HSA.UI.el('div', { class: 'card about-hero' });
    hero.appendChild(HSA.UI.el('img', { src: 'assets/logo/hsa-notes-logo.svg', alt: t('app.name') }));
    hero.appendChild(HSA.UI.el('div', { class: 'about-name' }, t('app.name')));
    hero.appendChild(HSA.UI.el('p', { class: 'about-tagline' }, t('about.tagline')));
    hero.appendChild(HSA.UI.el('span', { class: 'badge badge-gold' }, 'v' + t('app.version')));
    section.appendChild(hero);

    const layout = HSA.UI.el('div', { class: 'dash-grid' });

    /* Developer card */
    const devCard = HSA.UI.el('div', { class: 'card dev-card' });
    devCard.appendChild(HSA.UI.el('div', { class: 'about-section-title' }, t('about.developer')));
    devCard.appendChild(HSA.UI.el('div', { class: 'dev-row', html:
      '<span class="dev-row-label">' + HSA.UI.I('clipboard', 'icon-sm') + ' <span></span></span>' +
      '<span class="dev-row-value">' + HSA.UI.esc(DEV.name) + '</span>'
    }));
    devCard.querySelector('.dev-row-label span').textContent = t('about.developerName');

    const phoneRow = HSA.UI.el('div', { class: 'dev-row' });
    phoneRow.innerHTML =
      '<span class="dev-row-label">' + HSA.UI.I('phone', 'icon-sm') + ' <span></span></span>' +
      '<span class="dev-row-value">' + HSA.UI.esc(DEV.phone) + '</span>' +
      '<span class="dev-row-actions">' +
        '<a class="btn btn-sm btn-outline" href="tel:' + DEV.phone + '" title="' + t('about.call') + '">' + HSA.UI.I('phone', 'icon-sm') + ' ' + HSA.UI.esc(t('about.call')) + '</a>' +
      '</span>';
    phoneRow.querySelector('.dev-row-label span').textContent = t('about.phone');
    devCard.appendChild(phoneRow);

    const emailRow = HSA.UI.el('div', { class: 'dev-row' });
    emailRow.innerHTML =
      '<span class="dev-row-label">' + HSA.UI.I('mail', 'icon-sm') + ' <span></span></span>' +
      '<span class="dev-row-value">' + HSA.UI.esc(DEV.email) + '</span>' +
      '<span class="dev-row-actions">' +
        '<a class="btn btn-sm btn-outline" href="mailto:' + DEV.email + '" title="' + t('about.mail') + '">' + HSA.UI.I('mail', 'icon-sm') + ' ' + HSA.UI.esc(t('about.mail')) + '</a>' +
      '</span>';
    emailRow.querySelector('.dev-row-label span').textContent = t('about.email');
    devCard.appendChild(emailRow);
    layout.appendChild(devCard);

    /* Features card */
    const featCard = HSA.UI.el('div', { class: 'card dev-card' });
    featCard.appendChild(HSA.UI.el('div', { class: 'about-section-title' }, t('about.featuresTitle')));
    featCard.appendChild(HSA.UI.el('p', { class: 'text-secondary', style: 'font-size:14px;line-height:2' }, t('about.features')));
    featCard.appendChild(HSA.UI.el('div', { style: 'height:1px;background:var(--color-border);margin:10px 0' }));
    featCard.appendChild(HSA.UI.el('div', { class: 'dev-row', html:
      '<span class="dev-row-label">' + HSA.UI.I('shield', 'icon-sm') + ' <span></span></span>' +
      '<span class="dev-row-value">AES-256 · PBKDF2</span>'
    }));
    featCard.querySelector('.dev-row-label span').textContent = HSA.I18n.current() === 'ar' ? 'التشفير' : 'Encryption';
    layout.appendChild(featCard);

    section.appendChild(layout);

    section.appendChild(HSA.UI.el('div', { class: 'about-footer' }, t('about.copyright')));
  }

  About.render = render;
  About.DEV = DEV;

  window.HSA = window.HSA || {};
  window.HSA.About = About;
})();
