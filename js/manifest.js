/* ============================================================
   HSA Notes — manifest.js
   The web app manifest is only supported over http(s); Chrome
   fails to fetch it from file:// (net::ERR_FAILED). Inject it
   only when hosted. Kept in its own external file so the strict
   Content-Security-Policy (script-src 'self') does not need an
   inline-script exemption.
   ============================================================ */
(function () {
  'use strict';
  if (location.protocol === 'http:' || location.protocol === 'https:') {
    var l = document.createElement('link');
    l.rel = 'manifest';
    l.href = 'manifest.json';
    document.head.appendChild(l);
  }
})();