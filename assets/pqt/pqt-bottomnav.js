/* PQT host console · mobile bottom nav helper.
   The nav buttons reuse the app's own data-tab/data-m attributes, so pqt.js already
   switches panes and handles the Screen shortcut on its own. All this does is bring
   the now-visible pane into view, so a tap jumps straight to the content instead of
   leaving the host to scroll past the setup cards above it. */
(function () {
  'use strict';
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.hc-bn[data-tab]');
    if (!b) return;
    var pane = document.querySelector('[data-pane="' + b.getAttribute('data-tab') + '"]');
    if (!pane) return;
    setTimeout(function () { pane.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 0);
  });
})();
