/* Vicinity Lounge & Bar · concept by BLACC Universal */
(function () {
  'use strict';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  // footer year
  var yr = $('[data-year]'); if (yr) yr.textContent = new Date().getFullYear();

  // header goes solid on scroll
  var hd = $('[data-hd]');
  function onScroll() { hd.classList.toggle('is-solid', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // mobile menu
  var bg = $('[data-burger]'), dr = $('[data-drawer]');
  bg.addEventListener('click', function () {
    var open = dr.hidden; dr.hidden = !open; bg.setAttribute('aria-expanded', open);
    hd.classList.toggle('is-solid', open || window.scrollY > 40);
  });
  dr.addEventListener('click', function (e) { if (e.target.closest('a')) { dr.hidden = true; bg.setAttribute('aria-expanded', 'false'); onScroll(); } });

  // reveal on scroll
  var els = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    els.forEach(function (el) { io.observe(el); });
  } else els.forEach(function (el) { el.classList.add('is-in'); });
})();

/* menu accordion (ÀṢÀ pattern) */
(function () {
  'use strict';
  var mq = window.matchMedia('(max-width:699px)');
  function setup() {
    document.querySelectorAll('[data-panel]').forEach(function (p) {
      var g = p.querySelectorAll('.mgrp');
      g.forEach(function (x, i) { x.classList.toggle('is-open', !mq.matches || i === 0); var b = x.querySelector('[data-acc]'); if (b) b.setAttribute('aria-expanded', x.classList.contains('is-open')); });
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-acc]'); if (!b || !mq.matches) return;
    var g = b.closest('.mgrp'), open = !g.classList.contains('is-open');
    g.classList.toggle('is-open', open); b.setAttribute('aria-expanded', open);
  });
  if (mq.addEventListener) mq.addEventListener('change', setup);
  setup();
})();
