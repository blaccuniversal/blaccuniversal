/* That Furniture Girl · a BLACC Universal construct */
(function () {
  'use strict';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var WA = '2349079849626';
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
    'light grey': '#b9b3a8', grey: '#8d8578', 'dark grey': '#55524c', 'light ash': '#cdbfae', ash: '#b7ab9a',
    white: '#f4efe5', 'off white': '#efe9df', cream: '#f1e8d6', chocolate: '#4a2f20', brown: '#5b3a28',
    navy: '#1f2b45', blue: '#2a4a7a', 'royal blue': '#28386e', black: '#1b1816', orange: '#c56a35',
    'burnt orange': '#b1512e', gold: '#c9a227', 'champagne gold': '#d4b25a', beige: '#d9c7ad', charcoal: '#332e2a',
    silver: '#c7c7c7', caramel: '#b1703a', tan: '#a9784f', 'natural wood': '#a9784f', swiss: '#e7ded0',
    cider: '#8a5a34', carton: '#c9ab82', umber: '#6b4a34', floral: '#9a6b73', marble: '#d8d2c4', wood: '#6d4b31'
  };
  function swatchFor(str) {
    var s = (str || '').toLowerCase(), hits = [];
    var keys = Object.keys(CMAP).sort(function (a, b) { return b.length - a.length; });
    keys.forEach(function (k) { if (s.indexOf(k) > -1 && hits.length < 2) hits.push(CMAP[k]); });
    if (!hits.length) hits = ['#8a6a4a'];
    if (hits.length === 1) hits.push(hits[0]);
    return hits;
  }
  var IMG = '/constructs/thatfurnituregirl/img/';
  function money(n) { return '\u20a6' + n.toLocaleString('en-NG'); }
  function priceText(p) {
    if (p.priceLabel) return p.priceLabel;
    if (p.price == null) return 'Price on request';
    var t = money(p.price);
    if (p.priceMax) t += ' \u2013 ' + money(p.priceMax);
    return t;
  }

  /* ---------- catalogue data (faithful to the live catalogue) ---------- */
  var CATS = [['sofas', 'Sofas'], ['sets', 'Sets'], ['tables', 'Tables'], ['storage', 'Storage'], ['beds', 'Beds'], ['dining', 'Dining']];
  var P = [
    { id: 'blush-grey', cat: 'sofas', name: 'Blush Sectional', color: 'Light grey + white', fabric: 'Boucl\u00e9', price: 500000, sb: 1, note: 'Also cream + chocolate, navy + white, chocolate + white, custom light ash + orange \u00b7 single chair \u20a6170,000', img: IMG + 'blush-1.webp', imgs: [IMG + 'blush-2.webp', IMG + 'blush-3.webp', IMG + 'blush-4.webp', IMG + 'blush-5.webp'], alts: ['Cream + chocolate', 'Navy + white', 'Chocolate + white', 'Light ash + orange (custom)'] },
    { cat: 'sofas', name: 'Jewel L-Shaped Sectional', color: 'Chocolate brown', fabric: 'Corduroy', price: 370000, sb: 1 , img: IMG + 'jewel-sectional.webp' },
    { cat: 'sofas', name: 'Plush 3-Seater', color: 'Chocolate brown + cream', fabric: '', price: 250000, note: 'Also cream + brown', alts: ['Cream + brown'] , img: IMG + 'plush-three-seater.webp' },
    { cat: 'sofas', name: 'Jewel Balloon Sectional', color: 'Black', fabric: 'Velvet', price: 350000, sb: 1, note: 'Throw pillows \u20a65,000 each' , img: IMG + 'jewel-balloon-black.webp' },
    { cat: 'sofas', name: 'Blush Sectional', color: 'Off white', fabric: 'Boucl\u00e9', price: 400000, sb: 1 , img: IMG + 'blush-off-white.webp' },
    { cat: 'sofas', name: 'Jewel L-Shaped Sectional', color: 'Off white', fabric: 'Corduroy', price: 350000, sb: 1 , img: IMG + 'jewel-sectional-off-white.webp' },
    { cat: 'sofas', name: 'The Yaks Buttoned Design', color: 'Grey', fabric: 'Velvet', price: 550000, sb: 1 , img: IMG + 'yaks-buttoned-grey.webp' },
    { cat: 'sofas', name: 'The Vine Design', color: 'Chocolate brown + carton', fabric: 'Leather & fabric mix, marble print', price: 400000, sb: 1 , img: IMG + 'vine-design.webp' },
    { cat: 'sofas', name: 'Yems L-Shaped Sectional', color: 'Brown + off white', fabric: 'Corduroy', price: 350000, sb: 1 , img: IMG + 'yems-l-sectional.webp' },
    { cat: 'sofas', name: 'Bubble Single + Mini Footstool', color: 'Chocolate brown', fabric: 'Boucl\u00e9', price: 200000, note: 'Single alone \u20a6170,000 \u00b7 also orange, cream, light ash, brown or custom', alts: ['Orange', 'Cream', 'Light ash', 'Brown (custom)'] , img: IMG + 'bubble-single-footstool.webp' },
    { cat: 'sofas', name: 'Jewel L-Shaped Sectional + Single Extension', color: 'Chocolate brown + off white', fabric: 'Corduroy', price: 450000, sb: 1 , img: IMG + 'jewel-sectional-extension.webp' },
    { cat: 'sofas', name: 'Blush Sectional', color: 'Burnt orange + white', fabric: 'Boucl\u00e9', price: 500000, sb: 1 , img: IMG + 'blush-burnt-orange.webp' },
    { cat: 'sofas', name: 'Plush Arc Sofa', color: 'Cream', fabric: 'Matte', price: 250000, sb: 1 , img: IMG + 'plush-arc-sofa.webp' },
    { cat: 'sofas', name: 'Blush Sectional', color: 'Cream + chocolate brown', fabric: 'Boucl\u00e9', price: 500000, sb: 1 , img: IMG + 'blush-cream-chocolate.webp' },
    { cat: 'sofas', name: 'Blush Sectional', color: 'Navy blue + white', fabric: 'Boucl\u00e9', price: 500000, sb: 1 , img: IMG + 'blush-navy-white.webp' },
    { cat: 'sofas', name: 'Blush Sectional', color: 'Chocolate brown + white', fabric: 'Boucl\u00e9', price: 500000, sb: 1 , img: IMG + 'blush-chocolate-white.webp' },
    { cat: 'sofas', name: '3 Seaters', color: 'Cream + brown', fabric: 'Boucl\u00e9', price: 250000, sb: 1 , img: IMG + 'three-seaters-cream-brown.webp' },
    { cat: 'sofas', name: 'Koral L-Sectionals', color: 'Cream + umber brown', fabric: 'Velvet', price: 350000 , img: IMG + 'koral-l-sectionals.webp' },
    { cat: 'sofas', name: 'Headroll L-Sectional Set', color: 'Brown + black stains', fabric: 'Leather cloth', price: 350000, sb: 1 , img: IMG + 'headroll-l-sectional.webp' },
    { cat: 'sofas', name: 'Casa-Linea L-Sectional Set', color: 'Orange', fabric: 'Boucl\u00e9', price: 500000, sb: 1 , img: IMG + 'casa-linea.webp' },
    { cat: 'sofas', name: 'Trinity 4-Seater Sofa', color: 'Dark grey', fabric: 'Boucl\u00e9', price: 300000, sb: 1 , img: IMG + 'trinity-sofa.webp' },
    { cat: 'sofas', name: 'Blush Sectional + Bubble Single', color: 'Light ash + orange', fabric: 'Boucl\u00e9 \u00b7 custom', price: 740000, sb: 1, note: 'Table \u20a6150,000' , img: IMG + 'blush-bubble-combo.webp' },

    { cat: 'sets', name: 'Blush Linea Sectional Set', color: 'Cream', fabric: 'Boucl\u00e9', price: 450000 , img: IMG + 'blush-linea-set.webp' },
    { cat: 'sets', name: 'The Twinkle Set', color: 'Dark grey + floral', fabric: '', price: 750000 , img: IMG + 'twinkle-set.webp' },
    { cat: 'sets', name: 'Royal Kinging Set', color: 'Chocolate brown + gold', fabric: 'Leather with floral fabric', price: 1500000, note: 'About 3 months to build' , img: IMG + 'royal-kinging-set.webp' },
    { cat: 'sets', name: 'The Sienne Wooden Set', color: 'Cream + brown (coffee-brown wood)', fabric: 'Matte fabric', price: 800000, sb: 1 , img: IMG + 'sienne-wooden-set.webp' },
    { cat: 'sets', name: 'Oloye Set', color: 'Cream, marble print', fabric: 'Thick leather cloth', price: 650000, sb: 1 , img: IMG + 'oloye-cream.webp' },
    { cat: 'sets', name: 'Royalty Set', color: 'Champagne gold + brown', fabric: 'Flowering fabric', price: 2000000, sb: 1 , img: IMG + 'royalty-set.webp' },
    { cat: 'sets', name: 'Jewel Drafted Set', color: 'Dark grey', fabric: 'Dry matte fabric', price: 430000, sb: 1 , img: IMG + 'jewel-drafted-grey.webp' },
    { cat: 'sets', name: 'The Jide Buttoned Design', color: 'Brown', fabric: 'Velvet', price: 450000, sb: 1 , img: IMG + 'jide-buttoned-brown.webp' },
    { cat: 'sets', name: 'Headroll Design', color: 'Ash', fabric: 'Leather cloth', price: 400000, sb: 1 , img: IMG + 'headroll-ash.webp' },
    { cat: 'sets', name: 'Carving Side', color: 'Ash + black', fabric: 'Leather cloth', price: 500000, sb: 1 , img: IMG + 'carving-ash-black.webp' },
    { cat: 'sets', name: 'Rovans Classy Set', color: 'Beige + brown', fabric: 'Matte fabric', price: 600000 , img: IMG + 'rovans-classy-set.webp' },
    { cat: 'sets', name: 'Verona Classy Set', color: 'Chocolate brown + carton brown', fabric: 'Velvet', price: 600000 , img: IMG + 'verona-classy-set.webp' },
    { cat: 'sets', name: 'Ogaranya Classy Set', color: 'Black + natural wood paint', fabric: 'Matte fabric', price: 650000 , img: IMG + 'ogaranya-classy-set.webp' },
    { cat: 'sets', name: 'Carving Side', color: 'Grey + black', fabric: 'Leather cloth', price: 500000, sb: 1 , img: IMG + 'carving-grey-black.webp' },

    { cat: 'tables', name: 'Centre Table', color: 'Swiss + cider', fabric: 'HDF', price: 100000 , img: IMG + 'centre-table.webp' },
    { cat: 'tables', name: 'Centre Table', color: 'White, oval, 5mm glass top', fabric: 'MDF or HDF', price: 150000, priceMax: 200000, sb: 1 , img: IMG + 'centre-table-oval-white.webp' },
    { cat: 'tables', name: 'Royal Centre Table', color: 'Black + gold, 5mm glass top', fabric: '', price: 150000 , img: IMG + 'royal-centre-table.webp' },
    { cat: 'tables', name: 'Centre Piece (Table + Stools)', color: 'Brown', fabric: '', price: 100000, sb: 1, note: 'Extra stools \u20a625,000 each' , img: IMG + 'centre-piece-stools.webp' },
    { cat: 'tables', name: 'Office / Reading Table', color: 'Cider', fabric: 'HDF or MDF', price: 90000, sb: 1, priceLabel: 'HDF \u20a6120,000 \u00b7 MDF \u20a690,000' , img: IMG + 'office-reading-table.webp' },

    { cat: 'storage', name: 'Wardrobe', color: 'Swiss + black', fabric: 'MDF', price: 140000, priceMax: 160000 , img: IMG + 'wardrobe.webp' },
    { cat: 'storage', name: 'TV Shelf', color: 'Black', fabric: 'MDF or HDF', price: 150000, priceMax: 200000, sb: 1 , img: IMG + 'tv-shelf-black.webp' },
    { cat: 'storage', name: 'TV Shelf', color: 'Cider, high-gloss top', fabric: 'MDF or HDF', price: 150000, priceMax: 200000, sb: 1 , img: IMG + 'tv-shelf-cider.webp' },
    { cat: 'storage', name: 'Royal Wardrobe', color: 'Cider', fabric: 'MDF', price: 200000 , img: IMG + 'royal-wardrobe.webp' },
    { cat: 'storage', name: 'Zentro TV Shelf', color: 'White Mansonia', fabric: 'HDF or MDF', price: 120000, sb: 1, priceLabel: 'HDF \u20a6150,000 \u00b7 MDF \u20a6120,000' , img: IMG + 'zentro-tv-shelf.webp' },

    { cat: 'beds', name: 'Upholstery Bed + 2 Bedsides', color: 'Navy blue', fabric: 'Velvet', price: 450000 , img: IMG + 'upholstery-bed-navy.webp' },
    { cat: 'beds', name: 'Bubble Bed', color: 'Off white', fabric: 'Velvet', price: 250000, sb: 1 , img: IMG + 'bubble-bed.webp' },
    { cat: 'beds', name: 'Upholstery Bed + 2 Bedsides + Ottoman', color: 'Off white', fabric: 'Thick velvet', price: 550000 , img: IMG + 'upholstery-bed-off-white-ottoman.webp' },
    { cat: 'beds', name: 'Upholstery Bed + 2 Bedside Drawers', color: 'Grey + silver', fabric: 'Leather', price: 400000 , img: IMG + 'upholstery-bed-grey-2bedside.webp' },
    { cat: 'beds', name: 'HDF Bed + 1 Bedside Drawer', color: 'White + black', fabric: 'Leather', price: 250000 , img: IMG + 'hdf-bed-bedside.webp' },
    { cat: 'beds', name: 'Upholstery Bed + 1 Bedside Drawer', color: 'Grey + off white', fabric: 'Velvet', price: 250000 , img: IMG + 'upholstery-bed-grey-1bedside.webp' },
    { cat: 'beds', name: 'Unik Board Bed Frame', color: 'Swiss + black', fabric: 'HDF', price: null, priceLabel: 'Price on request' , img: IMG + 'unik-board-bed-frame.webp' },
    { cat: 'beds', name: 'Chested Board Bed Frame', color: 'Cider', fabric: 'MDF or HDF', price: 180000, priceMax: 230000 , img: IMG + 'chested-board-bed.webp' },
    { cat: 'beds', name: 'HDF Board Bed', color: 'Cider + black', fabric: 'HDF board & textured leather', price: 450000 , img: IMG + 'hdf-board-bed.webp' },
    { cat: 'beds', name: 'Board Bed Frame + Bedside Drawer', color: 'Swiss + black', fabric: 'Leather', price: 150000, priceMax: 210000, sb: 1 , img: IMG + 'board-bed-bedside.webp' },
    { cat: 'beds', name: 'Bubble Bed + 2 Bedsides', color: 'Off white / grey', fabric: '', price: 300000, sb: 1 , img: IMG + 'bubble-bed-bedsides.webp' },
    { cat: 'beds', name: 'Noble Rest Bed + Bedside Drawer', color: 'White + black', fabric: 'Black leather', price: 250000 , img: IMG + 'noble-rest-bed.webp' },
    { cat: 'beds', name: 'Upholstery Bed', color: 'Cream + gold', fabric: 'Leather', price: 320000 , img: IMG + 'upholstery-bed-cream-gold.webp' },
    { cat: 'beds', name: 'Titan Frame + Bed Storage + Bedside', color: 'Black + cream', fabric: 'HDF', price: 250000 , img: IMG + 'titan-bed-storage.webp' },

    { cat: 'dining', name: 'Marble-Top Dining Set', color: 'Charcoal chairs + grey marble top', fabric: '', price: null, priceLabel: 'Price on request' , img: IMG + 'dining-marble-charcoal.webp' },
    { cat: 'dining', name: 'Quilted Velvet Dining Set', color: 'Royal blue + white', fabric: 'Velvet', price: null, priceLabel: 'Price on request' , img: IMG + 'dining-blue-quilted.webp' },
    { cat: 'dining', name: 'Classic Carved Dining Set', color: 'Gold + caramel', fabric: '', price: null, priceLabel: 'Price on request' , img: IMG + 'dining-gold-classic.webp' },
    { cat: 'dining', name: 'Natural Wood Dining Set', color: 'Natural wood + tan', fabric: '', price: null, priceLabel: 'Price on request' , img: IMG + 'dining-natural-wood.webp' },
    { cat: 'dining', name: 'Snail Dining Set (4 Chairs)', color: 'Ash + black', fabric: 'Curtain-fabric seats', price: 300000 , img: IMG + 'snail-dining-set.webp' },
    { cat: 'dining', name: 'Rovans 6-Chairs Dining Set', color: 'Light ash', fabric: 'Velvet', price: 500000 , img: IMG + 'rovans-dining-set.webp' },
    { cat: 'dining', name: 'Chesterfield 6-Chairs Dining Set', color: 'Light grey', fabric: 'Matte', price: 400000, sb: 1 , img: IMG + 'chesterfield-dining.webp' }
  ];
  P.forEach(function (p, i) { if (!p.id) p.id = 'p' + i; });

  function waMsg(p) {
    var t = p.price == null && !p.priceLabel ? 'Price on request' : priceText(p);
    return encodeURIComponent('Hi, I\u2019d like to order the ' + p.name + ' (' + p.color + (t ? ', ' + t : '') + ').');
  }
  function cardArt(p, swOverride) {
    if (!swOverride && p.img) return '<img class="pc__swatch" src="' + p.img + '" alt="' + p.name + ', ' + p.color + '" loading="lazy">';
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

  var PAGE_SIZE = 10;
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
    $('[data-cgrid]').innerHTML = pageList.map(function (p, i) {
      return '<div class="pc reveal is-in" role="button" tabindex="0" data-open="' + p.id + '" style="transition-delay:' + ((i % 3) * .06) + 's">' +
        '<div class="pc__art">' + cardArt(p) + (p.sb ? '<span class="pc__sb">Showroom</span>' : '') + '</div>' +
        '<div class="pc__b"><span class="pc__k">' + (p.fabric || 'Made to order') + '</span><h3 class="pc__t">' + p.name + '</h3><p class="pc__d" data-colortext>' + p.color + '</p>' + colorDots(p) +
        '<div class="pc__foot"><span class="pc__p">' + priceText(p) + '</span><span class="pc__go">Order<svg><use href="#i-arrow"/></svg></span></div></div></div>';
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
    $('.pc__art', card).innerHTML = cardArt(p, idx === 0 ? null : swatchFor(list[idx])) + (p.sb ? '<span class="pc__sb">Showroom</span>' : '');
    $('[data-colortext]', card).textContent = list[idx];
  });
  var chipsEl = $('[data-chips]');
  chipsEl.innerHTML = '<button class="chip-f is-on" type="button" data-f="all">All 67</button>' + CATS.map(function (c) {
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

  /* ---------- product sheet ---------- */
  var sheet = $('[data-sheet]'), lastFocus = null;
  function openProduct(id) {
    var p = byId(id); lastFocus = document.activeElement;
    var sw = swatchFor(p.color);
    $('[data-sart]').innerHTML = p.img ? '<img src="' + p.img + '" alt="' + p.name + ', ' + p.color + '" loading="lazy">' : '<div style="position:absolute;inset:0;background:linear-gradient(135deg,' + sw[0] + ',' + sw[1] + ')"></div>';
    $('[data-sthumbs]').innerHTML = (p.imgs && p.imgs.length) ? p.imgs.map(function (src) { return '<img src="' + src + '" alt="' + p.name + '" loading="lazy">'; }).join('') : '';
    $('[data-skind]').textContent = p.cat.charAt(0).toUpperCase() + p.cat.slice(1) + (p.sb ? ' \u00b7 Showroom, ready now' : ' \u00b7 Made to order');
    $('[data-st]').textContent = p.name;
    $('[data-sprice]').textContent = priceText(p);
    $('[data-sdesc]').textContent = p.color + (p.fabric ? ' \u2014 ' + p.fabric : '') + '.' + (p.note ? ' ' + p.note + '.' : '');
    var feats = [['i-ruler', 'Colour, size & design customisable'], ['i-truck', p.sb ? 'Ready for pickup, or shipped nationwide' : '5\u201314 working days, nationwide delivery'], ['i-wa', 'Ordered on WhatsApp only'], ['i-hammer', 'Built in the Ibadan workshop']];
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

  /* ---------- fabric & material guide (real content) ---------- */
  var FABRICS = [
    { n: 'Boucl\u00e9', c: '16 builds', d: 'Hides creases and small marks well. Keep claws away \u2014 loops can snag.' },
    { n: 'Velvet', c: '12 builds', d: 'Dense pile handles daily sitting. Light crushing lifts with steam; rotate cushions to keep the nap even.' },
    { n: 'Corduroy', c: '5 builds', d: 'Ridges soften and smooth over time. Colour stays consistent, and the pile re-fluffs easily.' },
    { n: 'Leather & leather cloth', c: '16 builds', d: 'The most durable face offered. Wipes clean, resists spills, and develops a patina rather than wearing out.' },
    { n: 'Dry matte fabric', c: '8 builds', d: 'An everyday cloth that keeps colours flat and true. Spot-cleans without shading.' },
    { n: 'Natural wood', c: '18 builds', d: 'Frames, bed rails and legs built to outlast the upholstery. A coat of polish refreshes them \u2014 avoid standing water.' },
    { n: 'HDF board', c: '12 builds', d: 'Dense and sturdy for wardrobe doors, consoles and shutters. Wipe spills promptly.' },
    { n: 'MDF board', c: '8 builds', d: 'Stable and smooth in living rooms. Seal cut edges in wet areas and keep off permanently damp floors.' }
  ];
  $('[data-fgrid]').innerHTML = FABRICS.map(function (f, i) {
    return '<div class="fcard reveal" style="transition-delay:' + ((i % 3) * .06) + 's"><div class="fcard__top"><h3>' + f.n + '</h3><span class="fcard__n">' + f.c + '</span></div><p>' + f.d + '</p></div>';
  }).join('');

  /* ---------- reviews (real, condensed) ---------- */
  var REVIEWS = [
    { t: 'I like them \u2014 this looks so nice.', who: 'Faith A.', src: 'WhatsApp video', piece: 'Boucl\u00e9 light-ash set' },
    { t: '\u201cAnother jealous client is here\u201d \u2014 shared a video of the finished living room.', who: 'Mr Daniel Adedayo', src: 'Instagram' },
    { t: 'This is so beautiful \u2014 orange balloon set with matching curtains.', who: 'Customer', src: 'Instagram' },
    { t: 'A chocolate sectional delivered the same evening \u2014 no caption needed, the video said it all.', who: 'Customer', src: 'Instagram' },
    { t: 'Both church and console came out lovely... job well done.', who: 'Customer', src: 'WhatsApp' },
    { t: 'Thank you for your swift service \u2014 TV shelf, wall shelves and centre table.', who: 'Customer', src: 'Instagram DM' },
    { t: 'Everything was seamless \u2014 a dining set bought as a surprise gift.', who: 'Customer', src: 'WhatsApp' },
    { t: 'Beautiful!!! Thank you so much.', who: 'Customer', src: 'WhatsApp' },
    { t: 'Will always be my favourite.', who: 'Customer', src: 'WhatsApp' },
    { t: 'Received ma. It\u2019s so lovely, thanks.', who: 'Customer', src: 'WhatsApp' },
    { t: 'I looooove it.', who: 'Customer', src: 'WhatsApp' }
  ];
  $('[data-reviews]').innerHTML = REVIEWS.map(function (r) {
    return '<div class="rv reveal is-in"><p>\u201c' + r.t + '\u201d</p><div class="rv__who"><b>' + r.who + (r.piece ? ' \u00b7 ' + r.piece : '') + '</b><span class="rv__src">' + ic('i-wa') + r.src + '</span></div></div>';
  }).join('');

  /* ---------- FAQ (real content) ---------- */
  var FAQS = [
    ['How do I order?', 'Orders are placed only on WhatsApp. Tap \u201cOrder on WhatsApp\u201d on any piece, and it opens a pre-filled message with its name and price.'],
    ['How long does a build take?', 'It depends on the piece. Some showroom pieces are ready for immediate pickup. Most builds take about 5 to 14 working days \u2014 ornate sets like the Royal Kinging take about three months.'],
    ['Can I change the colour, size or fabric?', 'Yes. Every piece is made to order, so you can specify colour, size and design, and we\u2019ll quote from your reference photo or description.'],
    ['Do you deliver outside Ibadan?', 'Yes \u2014 same-day delivery within Ibadan, and nationwide shipping. Delivery is free on orders over \u20a62,000,000, subject to T&amp;Cs.'],
    ['Can I visit before ordering?', 'Yes. The showroom is at Iyaganku, New GRA, Ibadan. Arrange a visit through WhatsApp or the map link below.']
  ];
  $('[data-faq]').innerHTML = FAQS.map(function (f, i) {
    return '<details class="faqi"' + (i === 0 ? ' open' : '') + '><summary>' + f[0] + ic('i-down') + '</summary><div class="faqi__b"><p>' + f[1] + '</p></div></details>';
  }).join('');

  /* ---------- order bar WhatsApp CTA ---------- */
  $$('[data-waorder]').forEach(function (b) {
    b.href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent('Hi, I\u2019d like to ask about a piece from your showroom.');
  });

  /* ---------- reveal on scroll ---------- */
  var els = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    els.forEach(function (el) { io.observe(el); });
  } else els.forEach(function (el) { el.classList.add('is-in'); });
})();
