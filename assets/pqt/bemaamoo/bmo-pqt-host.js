/* PQT · BEMAAMOO host console. This device holds the shared board: one word per turn, teams take
   turns, real Bemaamoo scoring (base + Maverick + Concord + Regen + Keystone) via BMO.add(). */
(function () {
  'use strict';
  var B = window.BMO;
  var app = document.querySelector('[data-app]'), toastEl = document.querySelector('[data-toast]'), netEl = document.querySelector('[data-net]');
  var WORDS_V = 8, TURN_MS = 25000;
  var QS = new URLSearchParams(location.search), EMBED = QS.get('embed') === '1', EMBED_T = QS.get('t') || '';
  if (EMBED) document.body.classList.add('bmo-embed');
  else { location.replace('/pqt/host/'); return; } // Bemaamoo is a PQT round, not a standalone game
  function toParent(msg) { if (EMBED && window.parent !== window) try { window.parent.postMessage(Object.assign({ bmo: 1 }, msg), location.origin); } catch (e) {} }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ls(k, v) { if (window.PQT_KEY) k = window.PQT_KEY(k); try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  var T = ls('bmo_t_' + EMBED_T);
  if (!T || !T.game) { app.innerHTML = '<p class="hc-note">This round did not start. Go back and restart it.</p>'; return; }
  var G = T.game, dict = null, link = null, turnEndsAt = 0, lastTurnKey = '';

  function save() { T.game = G; ls('bmo_t_' + T.id, T); }

  /* ---------- dictionary ---------- */
  function fetchSet(file) {
    return fetch('/assets/bemaamoo/words/' + file + '?v=' + WORDS_V).then(function (r) { if (!r.ok) throw 0; return r.text(); })
      .then(function (t) { return new Set(t.split('\n')); });
  }
  fetchSet(B.listFile(T.cat)).then(function (full) {
    if (!B.hasMavList(T.cat)) return { full: full, mav: full };
    return fetchSet(B.listFile(T.cat, true)).then(function (mav) { return { full: full, mav: mav }; }, function () { return { full: full, mav: full }; });
  }).then(function (d) { dict = d; render(); }).catch(function () { toast('Word list did not load. Reload the page.', true); });

  /* ---------- toast ---------- */
  var tt; function toast(msg, bad) { toastEl.textContent = msg; toastEl.hidden = false; toastEl.classList.toggle('is-bad', !!bad); clearTimeout(tt); tt = setTimeout(function () { toastEl.hidden = true; }, 2600); }

  /* ---------- turn timer ---------- */
  function armTurn() {
    var key = G.turn + ':' + (B.round(G).entries.length);
    if (key === lastTurnKey) return;
    lastTurnKey = key;
    turnEndsAt = B.round(G).done ? 0 : Date.now() + TURN_MS;
  }
  setInterval(function () {
    if (!turnEndsAt || B.round(G).done) return;
    if (Date.now() >= turnEndsAt) { B.skip(G); save(); armTurn(); publish(); render(); toast('Time’s up — skipped'); }
  }, 500);

  /* ---------- link to screen and phones ---------- */
  function pubState() {
    var R = B.round(G), rank = B.tally(G);
    return {
      at: Date.now(), cat: T.cat, catName: B.catName(T.cat), teams: T.teamMeta,
      turn: G.turn, turnEndsAt: turnEndsAt, done: !!(R && R.done),
      board: R ? R.entries.map(function (e) { return { w: e.w, p: e.p, base: e.base, mav: e.mav, con: e.con, acc: e.acc, key: e.key, total: e.total }; }) : [],
      gaps: R ? (R.gaps || []).map(function (g) { return { a: g.a, p: g.p }; }) : [],
      scores: rank.map(function (s) { return s.total; })
    };
  }
  function publish() { if (link) link.publish(pubState()); }
  function startLink() {
    if (!T.room) { T.room = window.BMOLink.code(); save(); }
    link = window.BMOLink.host(T.room, onIn, function (on) { netEl.textContent = on ? 'Live · ' + T.room : 'Connecting…'; netEl.classList.toggle('is-on', on); });
    publish();
  }
  function onIn(msg) {
    if (!msg || msg.t !== 'word' || !dict) return;
    var R = B.round(G);
    if (R.done) { ackTo(msg, { ok: false, why: 'done' }); return; }
    if (+msg.team !== G.turn) { ackTo(msg, { ok: false, why: 'turn' }); return; }
    var chk = B.check(G, msg.word, dict.full);
    if (!chk.ok) { ackTo(msg, { ok: false, why: chk.why }); return; }
    var e = B.add(G, msg.word, { mav: dict.mav });
    save(); armTurn(); publish(); render();
    toParent({ t: 'score', id: T.id, team: e.p, delta: e.total });
    ackTo(msg, { ok: true, w: e.w, total: e.total });
    fx(e);
  }
  function ackTo(msg, res) { if (link) link.publish(Object.assign(pubState(), { fb: { team: msg.team, n: msg.n, res: res } })); }
  function fx(e) { if (e.mavs.length || e.con || e.acc) toast((e.key ? 'Keystone! ' : '') + e.w + ' · +' + e.total); }

  /* ---------- render ---------- */
  function reason(w) { return { empty: 'Nothing sent', done: 'Round is over', short: 'Too short', long: 'Too long', repeat: 'Already used', order: 'Out of order', letter: 'Wrong letter', unknown: 'Not in the dictionary', turn: 'Not your turn' }[w] || 'Not accepted'; }
  function boardRow(e, teams) {
    var t = teams[e.p] || {}, tags = [];
    if (e.mavs && e.mavs.length) tags.push('<span class="bmo-tag bmo-tag--mav">Maverick +' + e.mavs.reduce(function (s, m) { return s + m.pts; }, 0) + '</span>');
    if (e.con) tags.push('<span class="bmo-tag bmo-tag--con">Concord +' + e.con + '</span>');
    if (e.acc) tags.push('<span class="bmo-tag bmo-tag--acc">Regen +' + e.acc + '</span>');
    if (e.key) tags.push('<span class="bmo-tag bmo-tag--key">Keystone +' + e.key + '</span>');
    return '<div class="bmo-row"><i class="bmo-dot" style="background:' + (t.color || '#fff') + '"></i><b>' + esc(e.w) + '</b><span class="bmo-row__t">' + esc(t.name || '') + '</span><span class="bmo-row__tags">' + tags.join('') + '</span><span class="bmo-row__pts">+' + e.total + '</span></div>';
  }
  function render() {
    armTurn();
    var R = B.round(G), teams = T.teamMeta, cur = teams[G.turn] || {};
    if (!dict) { app.innerHTML = '<p class="hc-note">Loading the ' + esc(B.catName(T.cat)) + ' word list…</p>'; return; }
    var h = '<div class="hc-turn"><span>' + esc(B.catName(T.cat)) + '</span><b>' + (R.done ? 'Round complete' : esc(cur.name) + '’s turn') + '</b></div>';
    if (!R.done) h += '<div class="bmo-clock" data-clock></div><button class="pbtn pbtn--o pbtn--block" data-skip type="button">Skip ' + esc(cur.name) + '’s turn</button>';
    h += '<div class="bmo-board">' + (R.entries.length ? R.entries.map(function (e) { return boardRow(e, teams); }).join('') : '<p class="hc-note">No words yet.</p>') + '</div>';
    if (!R.done) h += '<button class="pbtn pbtn--ghost pbtn--sm" data-end type="button" style="margin-top:10px">End this round now</button>';
    else h += '<p class="hc-note">Points were added to the scoreboard live as each word was played. Use the main PQT menu to move on.</p>';
    app.innerHTML = h;
    tick();
  }
  function tick() { var c = app.querySelector('[data-clock]'); if (!c || !turnEndsAt) return; var ms = Math.max(0, turnEndsAt - Date.now()); c.textContent = ms ? Math.ceil(ms / 1000) + 's' : 'Time'; c.classList.toggle('is-low', ms > 0 && ms < 8000); }
  setInterval(tick, 300);

  app.addEventListener('click', function (e) {
    if (e.target.closest('[data-skip]')) { if (!B.round(G).done) { B.skip(G); save(); armTurn(); publish(); render(); toast('Skipped'); } }
    if (e.target.closest('[data-end]')) { B.endRound(G); save(); publish(); render(); toParent({ t: 'done', id: T.id }); toast('Round ended'); }
  });

  /* ---------- iframe height to parent ---------- */
  var lastH = 0;
  setInterval(function () { var h = document.body.scrollHeight; if (h !== lastH) { lastH = h; toParent({ t: 'h', h: h }); } }, 400);

  startLink(); render();
})();
