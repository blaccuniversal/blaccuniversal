/* Fobath Woodwork & Interior · a BLACC Universal construct */
(function () {
  'use strict';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var WA = '2349032030340';
  function ic(id) { return '<svg><use href="#' + id + '"/></svg>'; }
  var yr = $('[data-year]'); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- nav scroll state + mobile drawer ---------- */
  var nav = $('[data-nav]');
  window.addEventListener('scroll', function () { nav.classList.toggle('is-scrolled', window.scrollY > 30); }, { passive: true });
  var burger = $('[data-burger]'), drawer = $('[data-drawer]');
  burger.addEventListener('click', function () {
    var open = drawer.hidden;
    drawer.hidden = !open; burger.setAttribute('aria-expanded', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });
  $$('a', drawer).forEach(function (a) { a.addEventListener('click', function () { drawer.hidden = true; burger.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; }); });

  /* ---------- colour-word -> swatch hex ---------- */
  var CMAP = {
    'matte black': '#17130f', black: '#1b1611', walnut: '#6b4328', mahogany: '#5a3420', 'natural walnut': '#6b4328',
    brown: '#5b3a28', espresso: '#3b2416', charcoal: '#332d26', 'white gloss': '#efe8d8', white: '#f1ece2',
    cream: '#f1e8d6', taupe: '#8d8070', grey: '#8d8578', 'warm grey': '#8d8578', brass: '#c6974f', gold: '#c9a227',
    marble: '#d9d3c6', glass: '#d7dde0', bouncle: '#b9ad99', 'bouncle beige': '#b9ad99'
  };
  function swatchFor(str) {
    var s = (str || '').toLowerCase(), hits = [];
    var keys = Object.keys(CMAP).sort(function (a, b) { return b.length - a.length; });
    keys.forEach(function (k) { if (s.indexOf(k) > -1 && hits.length < 2) hits.push(CMAP[k]); });
    if (!hits.length) hits = ['#6b4328'];
    if (hits.length === 1) hits.push(hits[0]);
    return hits;
  }
  var IMG = '/constructs/fobath/img/';
  function money(n) { return '\u20a6' + n.toLocaleString('en-NG'); }
  function priceText(p) {
    if (p.priceLabel) return p.priceLabel;
    if (p.price == null) return 'Price on request';
    var t = money(p.price);
    if (p.priceMax) t += ' \u2013 ' + money(p.priceMax);
    return t;
  }

  /* ---------- catalogue data (reference builds; wood, finish, hardware & size made to order) ---------- */
  var CATS = [['sofas', 'Sofas'], ['beds', 'Beds'], ['wardrobes', 'Wardrobes'], ['mirrors', 'Mirrors'], ['consoles', 'Consoles'], ['tables', 'Tables'], ['storage', 'Storage'], ['shelving', 'Shelving']];
  var P = [
    { cat: 'sofas', name: 'Channel-Tufted Daybed', color: 'Chocolate bouncle', fabric: 'Bouncle', sb: 1, img: IMG + 'channel-tufted-daybed.webp' },
    { cat: 'sofas', name: 'Corner Sectional', color: 'Deep brown velvet', fabric: 'Velvet', sb: 1, img: IMG + 'sectional-marble-floor.webp' },
    { cat: 'sofas', name: 'Three-Seater Sofa', color: 'Warm taupe', fabric: 'Matte fabric', note: 'Also in grey, cream or a custom colour', alts: ['Grey', 'Cream'] },

    { cat: 'beds', name: 'Upholstered Platform Bed', color: 'Charcoal grey', fabric: 'Matte fabric', sb: 1, img: IMG + 'upholstered-bed-ambient.webp' },
    { cat: 'beds', name: 'Panel Bed Frame', color: 'Walnut', fabric: 'Walnut veneer' },
    { cat: 'beds', name: 'Storage Bed Frame', color: 'Espresso', fabric: 'Walnut veneer', note: 'Lift-up base with concealed storage' },

    { cat: 'wardrobes', name: 'Executive Wardrobe', color: 'Matte black + brass', fabric: 'Matte lacquer', sb: 1, img: IMG + 'wardrobe-black-brass.webp' },
    { cat: 'wardrobes', name: 'Open-Shelf Wardrobe', color: 'Matte black', fabric: 'Matte lacquer', sb: 1, img: IMG + 'wardrobe-black-shelving.webp' },
    { cat: 'wardrobes', name: 'Classic Wardrobe', color: 'Walnut', fabric: 'Walnut veneer' },

    { cat: 'mirrors', name: 'Arch Wall Mirror', color: 'Backlit, brass trim', fabric: 'Ambient LED', sb: 1, img: IMG + 'mirror-arch-backlit.webp' },
    { cat: 'mirrors', name: 'Dresser Mirror', color: 'White gloss frame', fabric: 'White gloss' },
    { cat: 'mirrors', name: 'Full-Length Mirror', color: 'Walnut frame', fabric: 'Walnut veneer' },

    { cat: 'consoles', name: 'Marble &amp; Slat TV Console', color: 'Walnut + marble', fabric: 'Walnut veneer, marble', sb: 1, img: IMG + 'tv-console-marble-wood.webp' },
    { cat: 'consoles', name: 'Backlit TV Console', color: 'White gloss', fabric: 'White gloss, ambient LED', sb: 1, img: IMG + 'tv-console-led-white.webp' },
    { cat: 'consoles', name: 'Floating TV Unit', color: 'Charcoal', fabric: 'Matte lacquer' },

    { cat: 'tables', name: 'Nesting Coffee Tables', color: 'Marble top', fabric: 'Marble, black steel', sb: 1, img: IMG + 'coffee-table-marble-nesting.webp' },
    { cat: 'tables', name: 'Dining Table', color: 'Walnut', fabric: 'Walnut veneer' },
    { cat: 'tables', name: 'Side Table', color: 'Brass + glass', fabric: 'Brass, glass' },

    { cat: 'storage', name: 'Bedside Drawer Chest', color: 'Matte black', fabric: 'Matte lacquer', sb: 1, img: IMG + 'nightstand-black-2drawer.webp' },
    { cat: 'storage', name: 'Dresser', color: 'White high-gloss', fabric: 'White gloss', sb: 1, img: IMG + 'dresser-white-gloss.webp' },
    { cat: 'storage', name: 'Ottoman Storage Bench', color: 'Taupe bouncle', fabric: 'Bouncle', sb: 1, img: IMG + 'ottoman-storage-bench.webp' },

    { cat: 'shelving', name: 'Walnut Bookshelf', color: 'Natural walnut', fabric: 'Walnut veneer', sb: 1, img: IMG + 'bookshelf-walnut.webp' },
    { cat: 'shelving', name: 'Display Shelving Unit', color: 'Matte black', fabric: 'Matte lacquer' },
    { cat: 'shelving', name: 'Study Desk &amp; Shelf', color: 'White gloss', fabric: 'White gloss' }
  ];
  P.forEach(function (p, i) { if (!p.id) p.id = 'p' + i; });
  var factCount = $('[data-fact-count]'); if (factCount) factCount.textContent = P.length + ' pieces';

  function waMsg(p) {
    var t = p.price == null && !p.priceLabel ? 'Price on request' : priceText(p);
    return encodeURIComponent('Hi, I\u2019d like to ask about the ' + p.name.replace(/&amp;/g, '&') + ' (' + p.color + (t ? ', ' + t : '') + ').');
  }
  function cardArt(p, swOverride) {
    if (!swOverride && p.img) return '<img class="pc__swatch" src="' + p.img + '" alt="' + p.name.replace(/&amp;/g, '&') + ', ' + p.color + '" loading="lazy">';
    var sw = swOverride || swatchFor(p.color);
    return '<div class="pc__swatch" style="background:linear-gradient(135deg,' + sw[0] + ',' + sw[1] + ')"></div>';
  }
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return P[0]; }
  function colorDots(p) {
    if (!p.alts || !p.alts.length) return '';
    var list = [p.color].concat(p.alts);
    return '<div class="pc__dots" role="group" aria-label="Preview colours">' + list.map(function (c, i) {
      var sw = swatchFor(c);
      return '<button class="pc__dot' + (i === 0 ? ' is-on' : '') + '" type="button" data-dot="' + i + '" style="background:' + sw[0] + '" title="' + c + '" aria-label="Preview ' + c + '"></button>';
    }).join('') + '</div>';
  }

  var PAGE_SIZE = 9;
  var catState = { filter: 'all', page: 1 };
  function catList() { return catState.filter === 'all' ? P : P.filter(function (p) { return p.cat === catState.filter; }); }
  function renderCat(filter) {
    catState.filter = filter;
    catState.page = 1;
    renderCatGrid();
  }
  function renderCatGrid() {
    var list = catList();
    var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (catState.page > totalPages) catState.page = totalPages;
    var start = (catState.page - 1) * PAGE_SIZE;
    var pageList = list.slice(start, start + PAGE_SIZE);
    $('[data-cgrid]').innerHTML = pageList.map(function (p) {
      return '<div class="pc" role="button" tabindex="0" data-open="' + p.id + '">' +
        '<div class="pc__art">' + cardArt(p) + (p.sb ? '<span class="pc__sb">Reference build</span>' : '') + '</div>' +
        '<div class="pc__b"><span class="pc__k">' + (p.fabric || 'Made to order') + '</span><h3 class="pc__t">' + p.name + '</h3><p class="pc__d" data-colortext>' + p.color + '</p>' + colorDots(p) +
        '<div class="pc__foot"><span class="pc__p">' + priceText(p) + '</span><span class="pc__go">Enquire<svg><use href="#i-arrow"/></svg></span></div></div></div>';
    }).join('');
    renderPager(totalPages);
  }
  function renderPager(totalPages) {
    var pagerEl = $('[data-pager]');
    if (!pagerEl) return;
    if (totalPages <= 1) { pagerEl.innerHTML = ''; return; }
    var html = '<button class="pager__btn" type="button" data-pg="prev"' + (catState.page === 1 ? ' disabled' : '') + '>Prev</button>';
    for (var i = 1; i <= totalPages; i++) {
      html += '<button class="pager__n' + (i === catState.page ? ' is-on' : '') + '" type="button" data-pg="' + i + '">' + i + '</button>';
    }
    html += '<button class="pager__btn" type="button" data-pg="next"' + (catState.page === totalPages ? ' disabled' : '') + '>Next</button>';
    pagerEl.innerHTML = html;
  }
  var pagerElRef = $('[data-pager]');
  if (pagerElRef) pagerElRef.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pg]'); if (!b) return;
    var pg = b.getAttribute('data-pg');
    if (pg === 'prev') catState.page--;
    else if (pg === 'next') catState.page++;
    else catState.page = +pg;
    renderCatGrid();
    var cat = document.getElementById('catalogue');
    if (cat) cat.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('[data-cgrid]').addEventListener('click', function (e) {
    var dot = e.target.closest('[data-dot]'); if (!dot) return;
    e.preventDefault(); e.stopPropagation();
    var card = dot.closest('.pc'), p = byId(card.getAttribute('data-open'));
    var idx = +dot.getAttribute('data-dot'), list = [p.color].concat(p.alts);
    $$('.pc__dot', card).forEach(function (d) { d.classList.remove('is-on'); });
    dot.classList.add('is-on');
    $('.pc__art', card).innerHTML = cardArt(p, idx === 0 ? null : swatchFor(list[idx])) + (p.sb ? '<span class="pc__sb">Reference build</span>' : '');
    $('[data-colortext]', card).textContent = list[idx];
  });
  var chipsEl = $('[data-chips]');
  chipsEl.innerHTML = '<button class="chip-f is-on" type="button" data-f="all">All ' + P.length + '</button>' + CATS.map(function (c) {
    var n = P.filter(function (p) { return p.cat === c[0]; }).length;
    return '<button class="chip-f" type="button" data-f="' + c[0] + '">' + c[1] + ' ' + n + '</button>';
  }).join('');
  chipsEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]'); if (!b) return;
    $$('.chip-f', chipsEl).forEach(function (x) { x.classList.remove('is-on'); });
    b.classList.add('is-on');
    renderCat(b.getAttribute('data-f'));
  });
  renderCat('all');

  /* ---------- collection tiles / footer links: filter the showroom by category ---------- */
  $$('[data-tile]').forEach(function (t) {
    t.addEventListener('click', function (e) {
      e.preventDefault();
      var cat = t.getAttribute('data-tile');
      var chipBtn = $('.chip-f[data-f="' + cat + '"]');
      if (chipBtn) chipBtn.click();
      var catSec = document.getElementById('catalogue');
      if (catSec) catSec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* ---------- featured pieces carousel ---------- */
  (function () {
    var track = $('[data-ftrack]'); if (!track) return;
    var featured = P.filter(function (p) { return p.sb; });
    track.innerHTML = featured.map(function (p) {
      return '<button class="fcard2" type="button" data-open="' + p.id + '">' +
        '<div class="fcard2__art"><img src="' + p.img + '" alt="' + p.name.replace(/&amp;/g, '&') + '" loading="lazy">' +
        '<span class="fcard2__sb">Reference build</span></div>' +
        '<h3>' + p.name + '</h3><p>' + p.color + (p.fabric ? ' &middot; ' + p.fabric : '') + '</p>' +
        '<span class="go">Enquire</span></button>';
    }).join('');
    var prev = $('[data-fprev]'), next = $('[data-fnext]'), prog = $('[data-fprog]');
    function step() { var c = $('.fcard2', track); return c ? c.getBoundingClientRect().width + 20 : 270; }
    function updateProg() {
      var max = track.scrollWidth - track.clientWidth;
      var pct = max > 0 ? (track.scrollLeft / max) * 80 + 20 : 100;
      if (prog) prog.style.width = Math.min(100, pct) + '%';
      if (prev) prev.disabled = track.scrollLeft < 4;
      if (next) next.disabled = track.scrollLeft > max - 4;
    }
    if (prev) prev.addEventListener('click', function () { track.scrollBy({ left: -step(), behavior: 'smooth' }); });
    if (next) next.addEventListener('click', function () { track.scrollBy({ left: step(), behavior: 'smooth' }); });
    track.addEventListener('scroll', updateProg, { passive: true });
    updateProg();
  })();

  /* ---------- enquiry band: free-text brief straight to WhatsApp ---------- */
  var enquiryForm = $('[data-enquiry]');
  if (enquiryForm) enquiryForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = (this.brief.value || '').trim();
    if (!v) return;
    var msg = encodeURIComponent('Hi, I\u2019d like to build: ' + v);
    window.open('https://wa.me/' + WA + '?text=' + msg, '_blank', 'noopener');
    this.reset();
  });

  /* ---------- product sheet ---------- */
  var sheet = $('[data-sheet]'), lastFocus = null;
  function openProduct(id) {
    var p = byId(id); lastFocus = document.activeElement;
    var sw = swatchFor(p.color);
    $('[data-sart]').innerHTML = p.img ? '<img src="' + p.img + '" alt="' + p.name.replace(/&amp;/g, '&') + ', ' + p.color + '" loading="lazy">' : '<div style="position:absolute;inset:0;background:linear-gradient(135deg,' + sw[0] + ',' + sw[1] + ')"></div>';
    $('[data-skind]').textContent = p.cat.charAt(0).toUpperCase() + p.cat.slice(1) + (p.sb ? ' \u00b7 Reference build' : ' \u00b7 Made to order');
    $('[data-st]').innerHTML = p.name;
    $('[data-sprice]').textContent = priceText(p);
    $('[data-sdesc]').textContent = p.color + (p.fabric ? ' \u2014 ' + p.fabric : '') + '.' + (p.note ? ' ' + p.note + '.' : '');
    var feats = [['i-ruler', 'Wood, finish, hardware & size customisable'], ['i-truck', 'Nationwide delivery from Lagos'], ['i-wa', 'Ordered on WhatsApp only'], ['i-hammer', 'Built in the Lagos workshop']];
    $('[data-sfeats]').innerHTML = feats.map(function (f) { return '<li>' + ic(f[0]) + f[1] + '</li>'; }).join('');
    $('[data-sbook]').href = 'https://wa.me/' + WA + '?text=' + waMsg(p);
    sheet.hidden = false; document.body.style.overflow = 'hidden';
    setTimeout(function () { $('[data-close]').focus(); }, 50);
  }
  function closeSheet() { sheet.hidden = true; document.body.style.overflow = ''; if (lastFocus) try { lastFocus.focus(); } catch (e) {} }
  document.addEventListener('click', function (e) {
    var open = e.target.closest('[data-open]'); if (open) { openProduct(open.getAttribute('data-open')); return; }
    if (e.target.closest('[data-close]') || e.target === sheet) closeSheet();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
  $('[data-cgrid]').addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-open]')) { e.preventDefault(); openProduct(e.target.getAttribute('data-open')); }
  });

  /* ---------- finishes guide ---------- */
  var FINISHES = [
    { n: 'Walnut &amp; mahogany veneer', d: 'Frame, door and bed-rail finish. Grain-rich and warms with age; wipe with a dry cloth and keep off standing water.' },
    { n: 'Matte black lacquer', d: 'Hides fingerprints and daily wear on wardrobes and consoles. Wipe clean \u2014 avoid abrasive cleaners.' },
    { n: 'Brass hardware', d: 'Handles, trims and inlays in solid brass. Polishes back up, and develops a soft patina over time.' },
    { n: 'White high-gloss lacquer', d: 'A crisp, reflective finish for bedrooms and consoles. Microfibre cloth only \u2014 no abrasives.' },
    { n: 'Marble &amp; stone tops', d: 'Cold to the touch and resists heat. Seal spills quickly, especially wine and citrus, to avoid staining.' },
    { n: 'Ambient LED integration', d: 'Built into consoles, mirrors and bed frames for a soft glow. Low-voltage, and the strip is swappable.' }
  ];
  $('[data-fgrid]').innerHTML = FINISHES.map(function (f) {
    return '<div class="fcard"><h3>' + f.n + '</h3><p>' + f.d + '</p></div>';
  }).join('');

  /* ---------- FAQ ---------- */
  var FAQS = [
    ['How do I order?', 'Orders and quotes are handled on WhatsApp. Share a reference photo or the piece you\u2019re interested in, along with your room\u2019s dimensions if you have them.'],
    ['How long does a build take?', 'Most pieces take about 10 to 21 working days, depending on size, wood and finish. Larger interior fit-outs take longer \u2014 we\u2019ll quote a timeline upfront.'],
    ['Can I change the wood, finish or hardware?', 'Yes. Every piece is made to order, so you can specify wood species, lacquer colour, hardware and dimensions.'],
    ['Do you deliver outside Lagos?', 'Yes \u2014 delivery is nationwide, arranged by dispatch once a build is complete.'],
    ['Do you do full interiors, not just single pieces?', 'Yes. Space planning and full room fit-outs are available \u2014 share your space and we\u2019ll help you plan what fits.']
  ];
  $('[data-faq]').innerHTML = FAQS.map(function (f, i) {
    return '<details class="faqi"' + (i === 0 ? ' open' : '') + '><summary>' + f[0] + ic('i-down') + '</summary><div class="faqi__b"><p>' + f[1] + '</p></div></details>';
  }).join('');

  /* ---------- order bar WhatsApp CTA ---------- */
  $$('[data-waorder]').forEach(function (b) {
    b.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent('Hi, I\u2019d like to ask about a piece from your showroom.');
  });
})();
