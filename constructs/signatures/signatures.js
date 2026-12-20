/* Signatures by Eds Luxe Hotel · a BLACC Universal construct */
(function () {
  'use strict';
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var WA = '2349110368888';
  function ic(id) { return '<svg><use href="#' + id + '"/></svg>'; }
  $('[data-year]').textContent = new Date().getFullYear();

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

  /* ---------- rooms ---------- */
  var IMG = '/constructs/signatures/img/';
  var ROOMS = [
    { id: 'classic', kind: 'Classic', name: 'Classic Room', price: 155000, cap: '2 guests', bed: '1 king bed',
      desc: 'Warm tones and refined details, for a solo trip, a work stay or a quiet couple\u2019s night.',
      img: IMG + 'room-classic.jpg', imgs: [],
      feats: [['i-bed', '1 king bed'], ['i-wifi', 'High-speed Wi-Fi'], ['i-tv', 'Smart TV'], ['i-fridge', 'Refrigerator'], ['i-ac', 'Air conditioning'], ['i-bell', '24/7 room service']] },
    { id: 'superior', kind: 'Superior', name: 'Superior Room', price: 152000, was: 180000, cap: '2 guests', bed: '1 king bed',
      desc: 'Extra space and comfort over the Classic, for solo travellers, couples and business guests.',
      img: IMG + 'room-superior.jpg', imgs: [],
      feats: [['i-bed', '1 king bed'], ['i-wifi', 'High-speed Wi-Fi'], ['i-tv', 'Smart TV'], ['i-fridge', 'Refrigerator'], ['i-ac', 'Air conditioning'], ['i-bell', '24/7 room service']] },
    { id: 'deluxe', kind: 'Deluxe', name: 'Deluxe Room', price: 225000, cap: '2 adults + 1 child', bed: '1 king bed',
      desc: 'A grander escape with a bathtub for a cool soak, suited to families, executives and couples.',
      img: IMG + 'room-deluxe-1.jpg', imgs: [IMG + 'room-deluxe-2.jpg', IMG + 'room-deluxe-3.jpg'],
      feats: [['i-bed', '1 king bed'], ['i-bath', 'Bathtub'], ['i-wifi', 'High-speed Wi-Fi'], ['i-tv', 'Smart TV'], ['i-ac', 'Air conditioning'], ['i-bell', '24/7 room service']] },
    { id: '2bed', kind: 'Apartment', name: '2-Bedroom Apartment', price: 395000, cap: 'Sleeps 6', bed: 'King-sized beds',
      desc: 'En-suite rooms off an expansive living room &mdash; a kitchenette, dining table and balcony view. Extends to 3 bedrooms on request.',
      img: IMG + 'room-2bd-1.jpg', imgs: [IMG + 'room-2bd-2.jpg', IMG + 'room-2bd-3.jpg', IMG + 'room-2bd-4.jpg'],
      feats: [['i-bed', 'King-sized beds'], ['i-tv', 'Smart TV &amp; room control'], ['i-fridge', 'Kitchenette'], ['i-wifi', 'High-speed Wi-Fi'], ['i-ac', 'Air conditioning'], ['i-bell', '24/7 room service']] },
    { id: '3bed', kind: 'Apartment', name: '3-Bedroom Apartment', price: 550000, cap: 'Sleeps 6', bed: 'King-sized beds',
      desc: 'Three en-suite bedrooms around a shared living room, for celebrants, families and small groups.',
      img: IMG + 'room-3bd-1.jpg', imgs: [IMG + 'room-3bd-2.jpg', IMG + 'room-3bd-3.jpg'],
      feats: [['i-bed', 'King-sized beds'], ['i-tv', 'Smart TV &amp; room control'], ['i-fridge', 'Kitchenette'], ['i-wifi', 'High-speed Wi-Fi'], ['i-ac', 'Air conditioning'], ['i-bell', '24/7 room service']] }
  ];
  function money(n) { return '\u20a6' + n.toLocaleString('en-NG'); }
  function art(r) { return r.img ? '<img src="' + r.img + '" alt="' + r.name + '" loading="lazy">' : '<div class="art" aria-hidden="true"></div>'; }
  function byId(id) { for (var i = 0; i < ROOMS.length; i++) if (ROOMS[i].id === id) return ROOMS[i]; return ROOMS[0]; }

  $('[data-rooms]').innerHTML = ROOMS.map(function (r, i) {
    return '<button class="room reveal" type="button" id="room-' + r.id + '" data-open="' + r.id + '" style="transition-delay:' + ((i % 3) * .08) + 's">' +
      '<div class="room__art">' + art(r) + '</div>' +
      '<div class="room__b"><span class="room__k">' + r.kind + '</span><h3 class="room__t">' + r.name + '</h3><p class="room__d">' + r.desc + '</p>' +
      '<ul class="room__f"><li>' + ic('i-bed') + r.bed + '</li><li>' + ic('i-bell') + r.cap + '</li></ul>' +
      '<div class="room__foot"><span class="room__p">' + money(r.price) + (r.was ? ' <small style="text-decoration:line-through">' + money(r.was) + '</small>' : '') + '<small> / night</small></span><span class="room__go">Details' + ic('i-arrow') + '</span></div></div></button>';
  }).join('');

  var sheet = $('[data-sheet]'), lastFocus = null;
  function openRoom(id) {
    var r = byId(id); lastFocus = document.activeElement;
    $('[data-sart]').innerHTML = art(r);
    $('[data-sthumbs]').innerHTML = (r.imgs && r.imgs.length) ? r.imgs.map(function (src) { return '<img src="' + src + '" alt="' + r.name + '" loading="lazy">'; }).join('') : '';
    $('[data-skind]').textContent = r.kind;
    $('[data-st]').textContent = r.name;
    $('[data-sprice]').innerHTML = money(r.price) + (r.was ? ' <small style="text-decoration:line-through">' + money(r.was) + '</small>' : '') + ' <small>/ night</small>';
    $('[data-sdesc]').innerHTML = r.desc;
    $('[data-sfeats]').innerHTML = r.feats.map(function (f) { return '<li>' + ic(f[0]) + f[1] + '</li>'; }).join('');
    var msg = encodeURIComponent('Hi, I\u2019d like to ask about the ' + r.name + ' (' + money(r.price) + ' / night).');
    $('[data-sbook]').href = 'https://wa.me/' + WA + '?text=' + msg;
    sheet.hidden = false; document.body.style.overflow = 'hidden';
    setTimeout(function () { $('[data-close]').focus(); }, 50);
  }
  function closeSheet() { sheet.hidden = true; document.body.style.overflow = ''; if (lastFocus) try { lastFocus.focus(); } catch (e) {} }
  document.addEventListener('click', function (e) {
    var open = e.target.closest('[data-open]'); if (open) { openRoom(open.getAttribute('data-open')); return; }
    if (e.target.closest('[data-close]') || e.target === sheet) closeSheet();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });

  /* ---------- real-time booking modal ---------- */
  var BOOK_URL = 'https://signatures-by-eds-luxe.public.staycore.io/p/main/embed/book';
  var bkModal = $('[data-bkmodal]'), bkFrame = $('[data-bkframe]'), bkLastFocus = null;
  function openBooking(e) {
    if (e) e.preventDefault();
    bkLastFocus = document.activeElement;
    if (!bkFrame.src) bkFrame.src = BOOK_URL;
    bkModal.hidden = false; document.body.style.overflow = 'hidden';
    setTimeout(function () { $('[data-bkclose]').focus(); }, 50);
  }
  function closeBooking() { bkModal.hidden = true; document.body.style.overflow = ''; if (bkLastFocus) try { bkLastFocus.focus(); } catch (e) {} }
  $$('[data-bkopen]').forEach(function (b) { b.addEventListener('click', openBooking); });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-bkclose]') || e.target === bkModal) closeBooking();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !bkModal.hidden) closeBooking(); });

  /* ---------- offers ---------- */
  var OFFERS = [
    { k: 'Family', t: 'Family Fun Package', d: '15% off family suites, with free kids\u2019 meals.' },
    { k: 'Couples', t: 'Romantic Getaway', d: 'A two-night Deluxe stay with extras for two.' },
    { k: 'Wellness', t: 'Spa Retreat', d: 'Two nights in a premium room, 25% off for stays of 7 nights or more.' },
    { k: 'Business', t: 'Traveler Special', d: '10% off executive rooms, plus a free airport shuttle.' }
  ];
  $('[data-offers]').innerHTML = OFFERS.map(function (o, i) {
    var msg = encodeURIComponent('Hi, I\u2019d like to ask about the ' + o.t + '.');
    return '<article class="offer reveal" style="transition-delay:' + (i * .07) + 's"><span class="offer__k">' + o.k + '</span><h3>' + o.t + '</h3><p>' + o.d + '</p><a class="pill pill--ghost" href="https://wa.me/' + WA + '?text=' + msg + '" target="_blank" rel="noopener">Ask about this</a></article>';
  }).join('');

  /* ---------- booking bar -> WhatsApp ---------- */
  var fIn = $('[data-in]'), fOut = $('[data-out]'), fRoom = $('[data-room]'), guests = 2, gEl = $('[data-guests]');
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var today = new Date(), tmrw = new Date(today.getTime() + 86400000);
  fIn.min = iso(today); fIn.value = iso(today);
  fOut.min = iso(tmrw); fOut.value = iso(tmrw);
  fIn.addEventListener('change', function () { var d = new Date(fIn.value + 'T00:00:00'); var next = new Date(d.getTime() + 86400000); fOut.min = iso(next); if (fOut.value <= fIn.value) fOut.value = iso(next); });
  $$('[data-g]').forEach(function (b) { b.addEventListener('click', function () { guests = Math.max(1, Math.min(10, guests + (+b.getAttribute('data-g')))); gEl.textContent = guests; }); });
  function nice(v) { var p = v.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }
  $('[data-bk]').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = 'Hi, I\u2019d like to check availability for a ' + fRoom.value + ', ' + guests + ' guest' + (guests > 1 ? 's' : '') + ', ' + nice(fIn.value) + ' to ' + nice(fOut.value) + '.';
    window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  });

  /* ---------- reveal on scroll ---------- */
  var els = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    els.forEach(function (el) { io.observe(el); });
  } else els.forEach(function (el) { el.classList.add('is-in'); });
})();
