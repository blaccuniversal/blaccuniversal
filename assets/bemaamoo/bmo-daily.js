/* Bemaamoo Daily Challenge: one word a day, spell as many words from its letters as you can. One try. */
(function () {
  'use strict';
  var W = window.BMO_DAILY_WORDS || [];
  var START = Date.UTC(2026, 10, 23) / 86400000;            // day #1 = 23 Nov 2026
  var KEY = 'bmo_daily_v1', KEYN = 'bmo_daily_name', MIN = 4, WORD_WINDOW = 5, WORD_MULT = 5;
  var B = window.BMO, env = null, el = {}, today = 0, base = '', st = null, dict = null, busy = false;

  function $(s, r) { return (r || document).querySelector(s); }
  function pct(n, all) { return all ? (n / all * 100).toFixed(1) : '0.0'; }
  // Last line of defense for every number shown on screen, in the share image and on the leaderboard:
  // whatever produced it, a non-finite value (NaN/undefined/Infinity, e.g. from a corrupted old save)
  // renders as 0, never as "NaN" or a garbled string.
  function fmt(n) { n = Number(n); return (isFinite(n) ? n : 0).toLocaleString('en'); }
  function dayNo() { return Math.floor((Date.now() + 3600000) / 86400000); }   // Lagos (UTC+1) midnight
  function num() { return today - START + 1; }
  function wordFor(n) { return W.length ? W[((n - 1) % W.length + W.length) % W.length] : 'TARNATION'; }
    function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(all) {
    var ks = Object.keys(all).sort(); while (ks.length > 90) delete all[ks.shift()];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {}
  }
  function mine() {
    var a = load(), s = a[num()] || { g: null, done: false };
    if (!s.g) {
      s.g = B.create({ category: 'words_en' });
      (s.found || []).forEach(function (w) { B.add(s.g, w, {}); });   // older saves: replay the words in order
      delete s.found;
    }
    if (!s.done && !s.t0 && B.round(s.g).entries.length) { s.t0 = Date.now(); put(s); }   // game begun before the timer existed
    // Sanitize every entry on load: a save made before a scoring field existed (acc/Regen, key/Keystone)
    // has that property missing entirely, and `undefined` added to a running total turns it into NaN —
    // the "scored NaN out of a possible NaN" bug. Default every numeric field to 0 and recompute the
    // total from the (now safe) parts, for every entry, every time — not just the known x2-era ones.
    var numChanged = false;
    B.round(s.g).entries.forEach(function (e) {
      e.base = e.base || 0; e.mav = e.mav || 0; e.con = e.con || 0; e.acc = e.acc || 0; e.key = e.key || 0;
      if (e.x && e.base === B.tri(e.w.length) * 2) { e.base = B.tri(e.w.length) * 3; }   // older saves used x2
      var t = e.base + e.mav + e.con + e.acc + e.key;
      if (t !== e.total) { e.total = t; numChanged = true; }
    });
    if (numChanged) put(s);   // persist the repaired entries so this only has to run once per save
    return s;
  }
  // second copy of "already started today", kept outside the main save (cookie + separate key),
  // so wiping or losing the save alone doesn't hand out a fresh try
  function mark(d) {
    try { document.cookie = 'bmo_dp=' + d + '; max-age=172800; path=/; SameSite=Lax'; } catch (e) {}
    try { localStorage.setItem('bmo_daily_mark', String(d)); } catch (e) {}
  }
  function marked(d) {
    var c = ''; try { c = (document.cookie.match(/(?:^|; )bmo_dp=(\d+)/) || [])[1] || ''; } catch (e) {}
    var l = ''; try { l = localStorage.getItem('bmo_daily_mark') || ''; } catch (e) {}
    return c === String(d) || l === String(d);
  }
  function put(s) { var a = load(); a[num()] = s; save(a); }
  function entries(s) { return B.round(s.g).entries; }
  function words(s) { return entries(s).map(function (e) { return e.w; }); }
  function total(s) { return B.tally(s.g)[0].total; }
  function counts(w) { var c = {}; for (var i = 0; i < w.length; i++) c[w[i]] = (c[w[i]] || 0) + 1; return c; }
  function canMake(w, c) { var u = {}; for (var i = 0; i < w.length; i++) { u[w[i]] = (u[w[i]] || 0) + 1; if (u[w[i]] > (c[w[i]] || 0)) return false; } return true; }
  function streak() {
    var a = load(), n = 0, d = num();
    if (!(a[d] && a[d].done)) d--;
    while (a[d] && a[d].done) { n++; d--; }
    return n;
  }
  function shuffled(w, seed) {
    var a = w.split(''), s = seed * 9301 + 49297;
    for (var i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; var j = Math.floor(s / 233280 * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pl(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  function dictP() {
    // Same dictionary as the main game's Words (English) category, plus common English names —
    // kept identical to main Bemaamoo so a word good enough there is good enough here too.
    if (!dict) dict = Promise.all([env.getList('words_en'), env.getList('names_english')]).then(function (a) {
      var full = new Set(a[0].full); a[1].full.forEach(function (w) { full.add(w); });
      return { full: full, mav: a[0].mav };
    });
    dict.catch(function () { dict = null; });
    return dict;
  }
  // The "possible words" ceiling for today's word: how many dictionary words its letters can spell,
  // excluding the full word itself. Computed once per day (it only depends on the dictionary and
  // today's word, not on what's been found so far) and cached on st so the live progress bar and the
  // result screen never redo the ~170k-word walk more than once.
  function ensureAll() {
    if (st.all != null) return Promise.resolve(st);
    return dictP().then(function (D) {
      var c = counts(base), all = 0, maxp = WORD_MULT * B.tri(base.length);
      D.full.forEach(function (w) { if (w.length >= MIN && w.length < base.length && canMake(w, c)) { all++; maxp += B.tri(w.length); } });
      st.max = maxp; st.all = all; put(st);
      return st;
    }, function () { return st; });
  }

  /* ---------- paint ---------- */
  function msg(t, bad) { el.msg.textContent = t || ''; el.msg.classList.toggle('is-bad', !!bad); }
  function paintTiles() {
    var c = counts(base), v = el.inp.value.toUpperCase().replace(/[^A-Z]/g, ''), u = {};
    for (var i = 0; i < v.length; i++) u[v[i]] = (u[v[i]] || 0) + 1;
    var seen = {};
    [].forEach.call(el.tiles.children, function (t) {
      var L = t.getAttribute('data-l'); seen[L] = (seen[L] || 0) + 1;
      t.classList.toggle('is-used', seen[L] <= (u[L] || 0));
    });
  }
  function board(box, hide) {
    var r = B.round(st.g), longest = 20, tags = 0;
    r.entries.forEach(function (e) { if (e.w.length > longest) longest = e.w.length; var t = (e.x ? 1 : 0) + (e.mavs.length ? 1 : 0) + (e.con ? 1 : 0) + (e.acc ? 1 : 0) + (e.key ? 1 : 0); if (t > tags) tags = t; });
    var cs0 = getComputedStyle(box), padx = (parseFloat(cs0.paddingLeft) || 0) + (parseFloat(cs0.paddingRight) || 0);
    var gap = 3, avail = box.clientWidth - padx - 30 - (46 + tags * 24) - 6, c = Math.max(box === el.board || box.classList.contains('dboard--res') ? 20 : 20, Math.min(40, Math.floor((avail - gap * longest) / longest)));
    box.style.setProperty('--c', c + 'px'); box.style.setProperty('--gap', gap + 'px'); box.style.setProperty('--dfs', Math.round(c * .54) + 'px');
    if (!r.entries.length && box === el.board) { box.innerHTML = '<div class="board__empty"><b>Daily ' + '#' + num() + '</b><span>Add your first word.<br>Long words score more.</span></div>'; return; }
    var mav = {};
    r.entries.forEach(function (e) { e.mavs.forEach(function (m) { for (var k = m.from; k <= m.to; k++) mav[k + ':' + m.col] = 1; }); });
    var conAt = {}; B.concords(r).forEach(function (q) { for (var k = q.from; k <= q.to; k++) conAt[k] = (k === q.from ? ' is-con-s' : '') + (k === q.to ? ' is-con-e' : ''); });
    var h = '<div class="rows">';
    r.entries.forEach(function (e, i) {
      var tapAttrs = (box === el.board && !hide) ? ' data-d="word" data-wi="' + i + '"' : '';
      h += '<div class="row' + (e.x ? ' is-x' : '') + (conAt[i] != null ? ' is-con' + conAt[i] : '') + (e.acc ? ' is-acc' : '') + '"' + tapAttrs + '><span class="row__n">' + (i + 1) + '</span>';
      for (var k = 0; k < e.w.length; k++) h += '<span class="cell' + (mav[i + ':' + (k + 1)] ? ' is-mav' : '') + '">' + (hide && e.x ? '' : e.w[k]) + '</span>';
      h += '<span class="row__pts">+' + e.total + (e.x ? (e.xBonus ? '<span class="tag tag--x" title="The full word, found in the first ' + WORD_WINDOW + ': ' + WORD_MULT + '× points">' + WORD_MULT + '×</span>' : '<span class="tag tag--x" title="The full word — found after the first ' + WORD_WINDOW + ', so no bonus">Found</span>') : '') + (e.mavs.length ? '<span class="tag tag--mav" title="Maverick">M</span>' : '') + (e.con ? '<span class="tag tag--con" title="Concord">C</span>' : '') + (e.acc ? '<span class="tag tag--acc" title="Regen">R</span>' : '') + (e.key ? '<span class="tag tag--key" title="Keystone">K</span>' : '') + '</span></div>';
    });
    box.innerHTML = h + '</div>';
  }
  function strip() {
    var T = B.tally(st.g)[0];
    el.strip.innerHTML = '<div class="pchip is-on"><span>Score</span><b>' + fmt(T.total) + '</b></div>' +
      '<button type="button" class="pchip pchip--part" data-d="perks"><span class="c-mav">Maverick</span><b>' + fmt(T.mav) + '</b></button>' +
      '<button type="button" class="pchip pchip--part" data-d="perks"><span class="c-con">Concord</span><b>' + fmt(T.con) + '</b></button>' +
      '<button type="button" class="pchip pchip--part" data-d="perks"><span class="c-acc">Regen</span><b>' + fmt(T.acc) + '</b></button>' +
      '<button type="button" class="pchip pchip--part" data-d="perks"><span class="c-key">Keystone</span><b>' + fmt(T.key) + '</b></button>';
  }
  function paintProgress() {
    if (!el.prog) return;
    if (st.all == null) { el.prog.hidden = true; return; }
    var n = entries(st).filter(function (e) { return !e.x; }).length;
    var p = st.all ? Math.min(100, n / st.all * 100) : 0;
    el.prog.hidden = false;
    el.progFill.style.width = p + '%';
    el.progPct.textContent = Math.round(p) + '%';
  }
  function paintFound() {
    strip(); board(el.board); paintProgress();
    el.undo.hidden = !entries(st).length;
    requestAnimationFrame(function () { el.board.scrollTop = el.board.scrollHeight; });
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function openWord(i) {
    var e = entries(st)[i]; if (!e) return;
    var f = [];
    if (e.x) f.push('<li><span class="tag tag--x">' + (e.xBonus ? WORD_MULT + '×' : 'Found') + '</span><span>The word</span><em>+' + e.base + '</em></li>');
    e.mavs.forEach(function (m, mi) {
      f.push('<li class="has-def"><div class="frow"><span class="tag tag--mav">M</span><span>' + esc(m.w) + '</span><em>+' + m.pts + '</em></div><div class="wdef wdef--nested" data-mav-def="' + mi + '"></div></li>');
    });
    if (e.con) f.push('<li><span class="tag tag--con">C</span><span>Concord</span><em>+' + e.con + '</em></li>');
    if (e.acc) f.push('<li><span class="tag tag--acc">R</span><span>Regen</span><em>+' + e.acc + '</em></li>');
    if (e.key) f.push('<li><span class="tag tag--key">K</span><span>Keystone</span><em>+' + e.key + '</em></li>');
    if (!e.x) f.push('<li><span class="tag tag--w">+</span><span>Word score</span><em>+' + e.base + '</em></li>');
    $('[data-wd-w]').textContent = e.w;
    $('[data-wd-perks]').innerHTML = f.length ? f.reverse().join('') : '<li class="feed__none">None</li>';
    $('[data-sheet="word"]').hidden = false;
    var defEl = $('[data-wd-def]');
    var supported = window.BmoDict && BmoDict.supports('words_en');
    defEl.innerHTML = supported ? BmoDict.renderDef('loading') : '';
    if (supported) {
      BmoDict.lookup(e.w, 'words_en').then(function (res) {
        if ($('[data-sheet="word"]').hidden || $('[data-wd-w]').textContent !== e.w) return;
        defEl.innerHTML = BmoDict.renderDef(res, e.w);
      });
      e.mavs.forEach(function (m, mi) {
        var host = $('[data-wd-perks] [data-mav-def="' + mi + '"]');
        if (!host) return;
        host.innerHTML = BmoDict.renderDef('loading');
        BmoDict.lookup(m.w, 'words_en').then(function (res) {
          var h2 = $('[data-wd-perks] [data-mav-def="' + mi + '"]');
          if (!h2 || $('[data-sheet="word"]').hidden || $('[data-wd-w]').textContent !== e.w) return;
          h2.innerHTML = BmoDict.renderDef(res, m.w);
        });
      });
    }
  }
  function perks() {
    var f = [];
    entries(st).forEach(function (e) {
      if (e.x) f.push('<li><span class="tag tag--x">' + (e.xBonus ? WORD_MULT + '×' : 'Found') + '</span><span>The word · ' + e.w + '</span><em>+' + e.base + '</em></li>');
      e.mavs.forEach(function (m) { f.push('<li><span class="tag tag--mav">M</span><span>' + m.w + '</span><em>+' + m.pts + '</em></li>'); });
      if (e.con) f.push('<li><span class="tag tag--con">C</span><span>' + e.streak + ' × ' + e.w.length + ' letters</span><em>+' + e.con + '</em></li>');
      if (e.acc) f.push('<li><span class="tag tag--acc">R</span><span>Regen · ' + e.w + '</span><em>+' + e.acc + '</em></li>');
      if (e.key) f.push('<li><span class="tag tag--key">K</span><span>Keystone · ' + e.w + '</span><em>+' + e.key + '</em></li>');
    });
    el.feed.innerHTML = f.length ? f.reverse().join('') : '<li class="feed__none">None yet. Find a long word, a column word or an anagram.</li>';
    $('[data-sheet="dperks"]').hidden = false;
  }
  function paintHomeBtn() {
    var b = $('[data-daily-btn]'); if (!b) return;
    today = dayNo(); var s = mine();
    var sub = $('[data-daily-sub]');
    if (s.done) sub.textContent = 'Done today · ' + fmt(total(s)) + ' pts';
    else if (s.t0) sub.textContent = 'In progress';
    else sub.textContent = 'New word today';
  }
  function paint() {
    today = dayNo(); base = wordFor(num()); st = mine();
    [].forEach.call(document.querySelectorAll('[data-d-num],[data-d-num2]'), function (n) { n.textContent = '#' + num(); });
    clearInterval(ptm);
    el.fin.hidden = true;
    var playing = !!(st.t0 && !st.done), sec = $('[data-scr="daily"]');
    sec.classList.toggle('scr--game', playing); document.body.classList.toggle('in-game', playing);
    el.pre.hidden = playing; el.game.hidden = !playing;
    el.start.hidden = !!(st.done || st.t0); el.res.hidden = !st.done;
    if (playing && env.fit) env.fit();
    if (st.done) return paintResult();
    var used = !st.t0 && marked(today);
    var f = $('[data-d-startform]'), h = $('.dstart__t'), pp = $('.dstart__p');
    if (f) f.hidden = used;
    if (h) h.textContent = used ? 'Today’s try is used' : 'Today’s word is waiting';
    if (pp) pp.innerHTML = used ? 'You already played today’s word on this device. Come back at midnight for a new one.<br><span data-d-next2></span>' : 'One try, no timer. Play as many words as you can, then tap <b>I’m done</b> to lock in your score. Play fair: no cheating, no looking words up.';
    if (used) { tick2(); return; }
    if (!st.t0) {
      try { el.name.value = localStorage.getItem(KEYN) || ''; } catch (e) {}
      dictP().catch(function () {});   // warm the dictionary while they read
      return;
    }
    playUI();
  }
  var ptm = 0;
  function playUI() {
    el.tiles.innerHTML = shuffled(base, num()).map(function (l) { return '<button type="button" class="dtile" data-l="' + l + '">' + l + '</button>'; }).join('');
    el.inp.value = ''; msg('');
    paintTiles(); paintFound();
    dictP().catch(function () { msg('Couldn’t load the dictionary. Check your connection.', true); });
    ensureAll().then(paintProgress);   // reveals/fills the live progress bar once the word-count ceiling is known
  }
  function begin() {
    var n = (el.name.value || '').trim().replace(/\s+/g, ' ').slice(0, 18);
    try { localStorage.setItem(KEYN, n); } catch (e) {}
    st.name = n || 'Player'; st.t0 = Date.now(); mark(today); put(st); paint();
    try { if (window.goatcounter && goatcounter.count) goatcounter.count({ path: 'bemaamoo-daily-started', title: 'Bemaamoo: Daily Challenge started', event: true }); } catch (e) {}
  }

  /* ---------- play ---------- */
  // Cheat code: "#RIG" + today's word fills the word of the day plus every other word its letters
  // can spell, shortest first, ordered to chase as many Maverick/Concord/Regen/Keystone perks as it can.
  var CHEAT_RE = /^\s*#rig\s*(.*)\s*$/i;
  function cheatFill() {
    if (busy) return; busy = true;
    dictP().then(function (D) {
      busy = false;
      var c = counts(base), have = words(st), haveBase = entries(st).some(function (e) { return e.x; });
      var pool = [];
      D.full.forEach(function (w) {
        if (w.length < MIN || w.length > base.length) return;
        if (w === base && haveBase) return;
        if (w !== base && have.indexOf(w) >= 0) return;
        if (!canMake(w, c)) return;
        pool.push(w);
      });
      if (!haveBase && pool.indexOf(base) < 0) pool.push(base);
      if (!pool.length) { msg('Nothing left to fill.'); return; }
      var byLen = {};
      pool.forEach(function (w) { (byLen[w.length] = byLen[w.length] || []).push(w); });
      var lens = Object.keys(byLen).map(Number).sort(function (a, b) { return a - b; });
      lens.forEach(function (len) {
        var bucket = byLen[len];
        while (bucket.length) {
          // greedily pick whichever remaining word in this length scores the most perk
          // points right now (Maverick + Concord + Regen + Keystone), given the board so far
          var bestI = 0, bestScore = -1;
          bucket.forEach(function (w, i) {
            var clone = JSON.parse(JSON.stringify(st.g));
            var e = B.add(clone, w, { mav: D.mav });
            var sc = e.mav + e.con + e.acc + e.key;
            if (sc > bestScore) { bestScore = sc; bestI = i; }
          });
          var w = bucket.splice(bestI, 1)[0];
          var inWindow = entries(st).length < WORD_WINDOW;
          var e = B.add(st.g, w, { mav: D.mav });
          if (w === base) {
            e.x = 1; e.xBonus = inWindow;
            e.base = B.tri(w.length) * (inWindow ? WORD_MULT : 1);
            e.total = e.base + e.mav + e.con + e.acc + e.key;
          }
        }
      });
      put(st); el.inp.value = ''; paintTiles(); paintFound();
      msg('Cheat code: filled ' + pool.length + ' words.');
    }, function () { busy = false; msg('Couldn’t load the dictionary. Try again.', true); });
  }
  function add(raw) {
    var cheat = CHEAT_RE.exec(String(raw || ''));
    if (cheat && B.norm(cheat[1]) === base) return cheatFill();
    var w = B.norm(raw);
    if (!w) return;
    if (w.length < MIN) return msg('At least ' + MIN + ' letters.', true);
    if (!canMake(w, counts(base))) return msg(w + ' uses letters that aren’t there.', true);
    if (words(st).indexOf(w) >= 0) return msg('Already have ' + w + '.', true);
    if (busy) return; busy = true;
    dictP().then(function (D) {
      busy = false;
      if (w !== base && !D.full.has(w)) return msg(w + ' isn’t in the dictionary.', true);
      var inWindow = entries(st).length < WORD_WINDOW;
      var e = B.add(st.g, w, { mav: D.mav });
      if (w === base) {
        e.x = 1; e.xBonus = inWindow;
        e.base = B.tri(w.length) * (inWindow ? WORD_MULT : 1);
        e.total = e.base + e.mav + e.con + e.acc + e.key;
      }
      put(st); el.inp.value = ''; paintTiles(); paintFound();
      var x = [e.mavs.length ? 'Maverick' : '', e.con ? 'Concord' : '', e.acc ? 'Regen' : '', e.key ? 'Keystone' : ''].filter(Boolean);
      msg(w === base ? (e.xBonus ? 'You found the word! ' + WORD_MULT + '× points, +' + e.total : 'You found the word! +' + e.total) : '+' + e.total + ' for ' + w + (x.length ? ' · ' + x.join(' + ') : ''));
      
    }, function () { busy = false; msg('Couldn’t check that word. Try again.', true); });
  }
  var uTmr = 0;
  function armUndo() {
    var b = $('[data-d-undo]'), E = entries(st);
    if (!E.length) return;
    if (b.classList.contains('is-armed')) { clearTimeout(uTmr); b.classList.remove('is-armed'); b.textContent = 'Undo last word'; return undo(); }
    b.classList.add('is-armed'); b.textContent = 'Tap again to remove ' + E[E.length - 1].w;
    clearTimeout(uTmr); uTmr = setTimeout(function () { b.classList.remove('is-armed'); b.textContent = 'Undo last word'; }, 3000);
  }
  function undo() {
    if (!entries(st).length) return;
    B.undo(st.g); put(st); paintFound(); msg('Removed the last word.');
  }

  /* ---------- result ---------- */
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" }[c]; }); }
  function stats() {
    // E: every entry, including the daily word itself if found (e.x). sub: the dictionary sub-words
    // only — this is the "unique words found" count, kept in the same universe as the "possible
    // words" denominator (which also excludes the daily word, since that's tracked separately below).
    var E = entries(st), sub = E.filter(function (e) { return !e.x; }), T = B.tally(st.g)[0], rg = E.filter(function (e) { return e.acc; }).length;
    return { E: E, sub: sub, T: T, rg: rg, perks: T.mavs + T.cons + rg + T.keys, perkPts: T.mav + T.con + T.acc + T.key, found: E.some(function (e) { return e.x; }), foundBonus: E.some(function (e) { return e.x && e.xBonus; }) };
  }
  /* ---------- shared leaderboard (Supabase REST; hidden until bmo-config.js has a URL + key) ---------- */
  function lbOn() { var c = window.BMO_CFG || {}; return !!(c.url && c.key); }
  function lbHead() { var c = window.BMO_CFG; return { apikey: c.key, Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json' }; }
  function lbUrl(q) { return String(window.BMO_CFG.url).replace(/\/+$/, '') + '/rest/v1/daily_scores' + (q || ''); }
  function devId() {
    var d = ''; try { d = localStorage.getItem('bmo_daily_dev') || ''; } catch (e) {}
    if (!d) { d = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); try { localStorage.setItem('bmo_daily_dev', d); } catch (e) {} }
    return d;
  }
  function lbPost(S) {
    if (!lbOn() || st.posted) return Promise.resolve();
    var body = { day: num(), device: devId(), name: String(st.name || 'Player').slice(0, 18), score: isFinite(S.T.total) ? S.T.total : 0, words: S.E.length, perks: S.perks, found: !!S.found, found_bonus: !!S.foundBonus };
    var h = lbHead(); h.Prefer = 'return=minimal';
    return fetch(lbUrl(), { method: 'POST', headers: h, body: JSON.stringify(body) }).then(function (r) {
      if (r.ok || r.status === 409) { st.posted = true; put(st); }
    }).catch(function () {});
  }
  function lbPaint(rows) {
    var box = $('[data-d-lb]'); if (!box) return;
    var T = B.tally(st.g)[0];
    if (!rows || !rows.length) { box.innerHTML = '<p class="sum__d">Today’s leaderboard</p><p class="dlb__e">No scores yet. You’re first.</p>'; box.hidden = false; return; }
    box.innerHTML = '<p class="sum__d">Today’s leaderboard</p><ol class="dlb">' + rows.map(function (r, i) {
      var tag = r.found ? (r.found_bonus ? '<em title="Found the word in the first ' + WORD_WINDOW + ' entries">' + WORD_MULT + '×</em>' : '<em title="Found the word">Found</em>') : '';
      return '<li class="' + (r.name === (st.name || 'Player') && r.score === T.total ? 'is-me' : '') + '"><i>' + (i + 1) + '</i><span>' + esc(r.name) + (tag ? ' ' + tag : '') + '</span><b>' + fmt(Number(r.score)) + '</b></li>';
    }).join('') + '</ol>';
    box.hidden = false;
  }
  function lbLoad(S) {
    var box = $('[data-d-lb]'); if (!box) return;
    if (!lbOn()) { box.hidden = true; return; }
    lbPost(S).then(function () {
      return fetch(lbUrl('?day=eq.' + num() + '&select=name,score,found,found_bonus&order=score.desc,created_at.asc&limit=50'), { headers: lbHead() });
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) { if (rows) lbPaint(rows); else box.hidden = true; }, function () { box.hidden = true; });
  }

  function paintResult() {
    var a = load(); st = mine();
    var S = stats(), T = S.T, n = S.sub.length, sk = streak();
    $('[data-d-score]').textContent = fmt(T.total);
    $('[data-d-who]').textContent = 'Daily #' + num() + ' · Result';
    $('[data-d-meta]').textContent = sk > 1 ? sk + '-day streak' : '';
    function rows(all) {
      var parts = [['W', T.base, ''], ['M', T.mav, 'c-mav'], ['C', T.con, 'c-con'], ['R', T.acc, 'c-acc'], ['K', T.key, 'c-key']];
      var row = '<div class="dpl"><div class="dpl__top"><b>' + esc(st.name || 'Player') + '</b><span>' + fmt(T.total) + '</span></div><div class="dpl__parts">' + parts.map(function (x) { return '<span class="' + x[2] + '"><small>' + x[0] + '</small>' + fmt(x[1]) + '</span>'; }).join('') + '</div></div>';
      // Base word points + bonus points from perks always equals the final score (T.total): both
      // come straight from the same B.tally() call that produced every other figure on this screen,
      // so nothing here is computed separately from the real scoring transactions.
      var r = [['Unique words found', all ? n + ' of ' + all + ' · ' + pct(n, all) + '%' : String(n)], ['Total possible words', all ? String(all) : '…'], ['Base word points', fmt(T.base)],
        ['Perks activated', String(S.perks)], ['Bonus points from perks', fmt(S.perkPts)],
        ['Daily word', S.found ? (S.foundBonus ? 'Found · ' + WORD_MULT + '× multiplier' : 'Found') : 'Not found']];
      $('[data-d-sum]').innerHTML = row + '<p class="sum__d">Today’s challenge</p><div class="sum sum--rounds">' + r.map(function (x, i) { return '<div class="sum__rr' + (i === 5 && S.found ? ' is-x' : '') + '"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>';
    }
    rows(st.all);
    lbLoad(S);
    // st.max is a ceiling (max points obtainable from words alone, daily word included at its best
    // multiplier) used only for the "out of a possible X" share text below — it's never added to or
    // reconciled against the actual score, so it can't cause the final-score figures to disagree.
    ensureAll().then(function () { rows(st.all); });
    tick();
  }
  var tmr2 = 0;
  function tick2() {
    clearInterval(tmr2);
    function f() {
      var n = $('[data-d-next2]'); if (!n) return clearInterval(tmr2);
      var ms = (START + num()) * 86400000 - 3600000 - Date.now();
      if (ms <= 0) { clearInterval(tmr2); if (env.cur() === 'daily') paint(); return; }
      var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), s = Math.floor(ms % 60000 / 1000);
      n.textContent = 'Next word in ' + h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
    f(); tmr2 = setInterval(f, 1000);
  }
  var tmr = 0;
  function tick() {
    clearInterval(tmr);
    function f() {
      var ms = (START + num()) * 86400000 - 3600000 - Date.now(); // next Lagos midnight
      if (ms <= 0) { clearInterval(tmr); if (env.cur() === 'daily') paint(); return; }
      var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), s = Math.floor(ms % 60000 / 1000);
      $('[data-d-next]').textContent = 'Next word in ' + h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    }
    f(); tmr = setInterval(f, 1000);
  }
  function css(n, d) { var v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || d; }
  function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
  function sheetImage() {
    // drawn at the same proportions as the on-screen result card (1284px wide)
    var S = stats(), T = S.T, W = 1284, FONT = '-apple-system,"Segoe UI",Inter,Roboto,Helvetica,Arial,sans-serif';
    var EM = '#6ee7b7', gold = css('--mav', '#ffd23f'), blue = css('--con', '#4aa8ff'), purple = css('--acc', '#b48cff'), key = css('--key', '#ff6a4d');
    var n = S.sub.length;
    var rows = [['Unique words found', st.all ? n + ' of ' + st.all + ' · ' + pct(n, st.all) + '%' : String(n)], ['Total possible words', st.all ? String(st.all) : '-'], ['Base word points', fmt(T.base)],
      ['Perks activated', String(S.perks)], ['Bonus points from perks', fmt(S.perkPts)], ['Daily word', S.found ? (S.foundBonus ? 'Found · ' + WORD_MULT + '× multiplier' : 'Found') : 'Not found']];
    var cx = 65, cw = 1153, L = 119, R = 1166, top = 62, pitch = 129;
    var firstDiv = 763, lastDiv = firstDiv + rows.length * pitch, capY = lastDiv + 82, urlY = capY + 66, cardB = urlY + 70, H = cardB + 62;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c = cv.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#0b0b0b'; c.fillRect(cx, top, cw, cardB - top); c.strokeStyle = '#242424'; c.lineWidth = 2; c.strokeRect(cx + 1, top + 1, cw - 2, cardB - top - 2);
    c.textBaseline = 'middle';
    function line(y) { c.strokeStyle = '#1f1f1f'; c.lineWidth = 2; c.beginPath(); c.moveTo(L, y); c.lineTo(R, y); c.stroke(); }
    c.textAlign = 'center'; c.fillStyle = '#9a9a9a'; c.font = '600 35px ' + FONT; try { c.letterSpacing = '8px'; } catch (e) {}
    c.fillText(('Daily #' + num() + ' · Result').toUpperCase(), W / 2 + 4, 157); try { c.letterSpacing = '0px'; } catch (e) {}
    c.fillStyle = '#fff'; c.font = '800 84px ' + FONT; c.fillText(fmt(T.total) + ' points', W / 2, 240);
    line(365);
    c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = '700 58px ' + FONT; c.fillText(st.name || 'Player', L, 463);
    c.textAlign = 'right'; c.font = '800 76px ' + FONT; c.fillText(fmt(T.total), R, 463);
    var parts = [['W', T.base, '#fff'], ['M', T.mav, gold], ['C', T.con, blue], ['R', T.acc, purple], ['K', T.key, key]]; c.textAlign = 'left';
    var ws = parts.map(function (t) { c.font = '700 31px ' + FONT; var a1 = c.measureText(t[0]).width + 14; c.font = '700 50px ' + FONT; return a1 + c.measureText(fmt(t[1])).width; });
    var gap = ((R - L) - ws.reduce(function (a2, b2) { return a2 + b2; }, 0)) / (parts.length - 1), x = L;
    parts.forEach(function (t, i) {
      c.fillStyle = '#7a7a7a'; c.font = '700 31px ' + FONT; c.fillText(t[0], x, 582); var lw = c.measureText(t[0]).width + 14;
      c.fillStyle = t[2]; c.font = '700 50px ' + FONT; c.fillText(fmt(t[1]), x + lw, 580); x += ws[i] + gap;
    });
    line(652);
    c.fillStyle = '#6f6f6f'; c.font = '500 36px ' + FONT; c.fillText('Today’s challenge', L, 722);
    rows.forEach(function (r, i) {
      var y = firstDiv + i * pitch; if (i) line(y);
      c.textAlign = 'left'; c.fillStyle = '#b5b5b5'; c.font = '500 46px ' + FONT; c.fillText(r[0], L, y + pitch / 2 + 2);
      c.textAlign = 'right'; c.fillStyle = (i === 5 && S.found) ? EM : '#fff'; c.font = '700 46px ' + FONT; c.fillText(r[1], R, y + pitch / 2 + 2);
    });
    line(lastDiv);
    c.textAlign = 'center'; c.fillStyle = '#9a9a9a'; c.font = '500 40px ' + FONT; c.fillText('Can you beat my score, and win the day?', W / 2, capY);
    c.fillStyle = '#fff'; c.font = '700 42px ' + FONT; c.fillText('blaccuniversal.com/bemaamoo', W / 2, urlY);
    return cv;
  }
  function shareText() {
    var T = B.tally(st.g)[0];
    // st.max is a words-only ceiling (see the comment above sheetImage) — it doesn't count Maverick,
    // Concord, Regen or Keystone points, so a perk-heavy score can genuinely beat it. Only quote it
    // when the real score still fits under it, so the caption never claims more than "a possible".
    var cap = (st.max && T.total <= st.max) ? (' out of a possible ' + fmt(st.max)) : '';
    return 'Bemaamoo Daily Challenge #' + num() + '\n\nI scored ' + fmt(T.total) + cap + '.\n\nCan you beat my score, and win the day?\nPlay here: blaccuniversal.com/bemaamoo';
  }
  function share() {
    var b = $('[data-d-share] span');
    function say(t) { b.textContent = t; setTimeout(function () { b.textContent = 'Share my result'; }, 1800); }
    var cv; try { cv = sheetImage(); } catch (e) { return say('Couldn’t make the image'); }
    cv.toBlob(function (blob) {
      if (!blob) return say('Couldn’t make the image');
      var name = 'bemaamoo-daily-' + num() + '.png', file, txt = shareText();
      try { file = new File([blob], name, { type: 'image/png' }); } catch (e) { file = null; }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], text: txt, title: 'Bemaamoo Daily Challenge #' + num() }).catch(function (e) { if (e && e.name !== 'AbortError') save(); });
      } else save();
      function save() {
        try { navigator.clipboard.writeText(txt).catch(function () {}); } catch (e) {}
        var u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 4000); say('Image saved, text copied');
      }
    }, 'image/png');
  }

  /* ---------- wire ---------- */
  function init(e) {
    env = e;
    el = { pre: $('[data-d-pre]'), game: $('[data-d-game]'), strip: $('[data-d-strip]'), feed: $('[data-d-feed]'), start: $('[data-d-start]'), name: $('[data-d-name]'), timer: $('[data-d-timer]'), board: $('[data-d-board]'), undo: $('[data-d-undo]'), play: $('[data-d-play]'), res: $('[data-d-res]'), tiles: $('[data-d-tiles]'), inp: $('[data-d-in]'), msg: $('[data-d-msg]'), list: $('[data-d-list]'), pts: $('[data-d-pts]'), cnt: $('[data-d-cnt]'), empty: $('[data-d-empty]'), fin: $('[data-d-fin]'), prog: $('[data-d-prog]'), progFill: $('[data-d-progfill]'), progPct: $('[data-d-progpct]') };
    $('[data-scr="daily"]').addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-d]'); if (!t) { var q = ev.target.closest('.dtile'); if (q) { el.inp.value += q.getAttribute('data-l'); paintTiles(); } return; }
      var a = t.getAttribute('data-d');
      if (a === 'back') { clearInterval(tmr); clearInterval(ptm); document.body.classList.remove('in-game'); $('[data-scr="daily"]').classList.remove('scr--game'); env.show('home'); }
      else if (a === 'del') { el.inp.value = el.inp.value.slice(0, -1); paintTiles(); }
      else if (a === 'shuffle') { var o = shuffled(base, Date.now() % 9973); el.tiles.innerHTML = o.map(function (l) { return '<button type="button" class="dtile" data-l="' + l + '">' + l + '</button>'; }).join(''); paintTiles(); }
      else if (a === 'undo') armUndo();
      else if (a === 'perks') perks();
      else if (a === 'word') openWord(+t.getAttribute('data-wi'));
      else if (a === 'begin') begin();
      else if (a === 'finish') { el.fin.hidden = false; }
      else if (a === 'no') { el.fin.hidden = true; }
      else if (a === 'yes') { st.done = true; put(st); paint(); }
      else if (a === 'share') share();
    });
    $('[data-d-startform]').addEventListener('submit', function (ev) { ev.preventDefault(); begin(); });
    $('[data-d-form]').addEventListener('submit', function (ev) { ev.preventDefault(); add(el.inp.value); keep(); });
    function keep() { try { el.inp.focus({ preventScroll: true }); } catch (e) {} }
    // tapping Add / delete / tiles must not pull focus off the box, or the keyboard closes
    $('[data-d-form]').addEventListener('pointerdown', function (ev) { if (ev.target.closest('button')) ev.preventDefault(); });
    el.game.addEventListener('pointerdown', function (ev) { var b = ev.target.closest('button'); if (b && b.closest('.dock, .entry, [data-d-tiles]')) ev.preventDefault(); });
    el.inp.addEventListener('input', paintTiles);
    function toEnd() { if (el.board && !el.game.hidden) el.board.scrollTop = el.board.scrollHeight; }
    if (window.visualViewport) visualViewport.addEventListener('resize', function () { setTimeout(toEnd, 60); });
    el.inp.addEventListener('focus', function () { setTimeout(toEnd, 250); });
    paintHomeBtn();
  }
  window.BmoDaily = { init: init, paint: paint, paintHomeBtn: paintHomeBtn };
})();
