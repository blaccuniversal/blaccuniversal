(function () {
  'use strict';
  var menu = document.getElementById('pq-menu');
  var openBtns = document.querySelectorAll('[data-pq-menu-open]');
  if (!menu || !openBtns.length) return;

  function open() {
    menu.hidden = false;
    document.body.classList.add('pq-menu-open');
  }
  function close() {
    menu.hidden = true;
    document.body.classList.remove('pq-menu-open');
  }

  openBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      b.setAttribute('aria-expanded', 'true');
      open();
    });
  });
  menu.querySelectorAll('[data-pq-menu-close]').forEach(function (b) {
    b.addEventListener('click', close);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !menu.hidden) close();
  });
})();
