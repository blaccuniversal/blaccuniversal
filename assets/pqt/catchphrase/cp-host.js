/* PQT · CATCHPHRASE host console. Embedded by the main PQT host inside an iframe, exactly the
   way Word Race and Number Race are — this page redirects away if it isn't loaded with ?embed=1,
   because Catchphrase is a PQT round, not a standalone game. The host device is the authority:
   every correct/skip/bonus action a team device sends is validated here against the engine's own
   rules (CPEngine throws if it isn't actually that team's turn), the timer lives and is driven
   here, and team devices only ever display what this console has already decided and published. */
(function () {
  'use strict';
  var E = window.CPEngine;
  function q(k) { return new URLSearchParams(location.search).get(k); }
  var EMBED = q('embed') === '1';
  if (!EMBED) { location.replace('/pqt/host/'); return; }
  document.body.classList.add('cp-embed');

  function ls(k, v) { var key = window.PQT_KEY ? window.PQT_KEY(k) : k; try { if (v === undefined) return JSON.parse(localStorage.getItem(key) || 'null'); localStorage.setItem(key, JSON.stringify(v)); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var root = document.querySelector('[data-app]');
  var TID = q('t');
  var T = TID && ls('cp_t_' + TID);
  var tries = 0;
  var CATS = E.allCats();   // must exist before boot() can run, and boot() can fire on the very first synchronous check below
  // These must all be initialized before waitForGame() below, because that IIFE can call boot() -> startLink()
  // synchronously on its very first check (when the game is already in localStorage), and startLink() assigns
  // `link`. If the `var link = null, ...` initializer ran AFTER that point in file order, it would stomp the
  // just-assigned `link` back to null the moment this script's top-level execution reached it.
  var toastT = null;
  var link = null, fb = {}, burstA = null, burstB = null;
  (function waitForGame() {
    T = TID && ls('cp_t_' + TID);
    if (T) { boot(); return; }
    if (++tries > 40) { root.innerHTML = '<p class="hc-note">This Catchphrase game could not be found. Restart the round from the PQT host.</p>'; return; }
    setTimeout(waitForGame, 150);
  })();

  function save() { ls('cp_t_' + T.id, T); }
  function toast(msg) { var el = document.querySelector('[data-toast]'); if (!el) return; el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 2200); }

  function publishNow() {
    if (!link) return;
    var pub = E.publicState(T); pub.fb = fb; pub.at = Date.now();
    link.publish(pub);
    T.teams.forEach(function (t) { link.publishTeam(t.id, E.privateFor(T, t.id)); });
  }
  function burst() { publishNow(); clearTimeout(burstA); clearTimeout(burstB); burstA = setTimeout(publishNow, 250); burstB = setTimeout(publishNow, 900); }
  setInterval(function () { if (T.phase !== 'setup') publishNow(); }, 2000); // keeps late joiners and clocks in step

  function startLink() { link = CPLink.host(T.room, onIn, function () { render(); }); burst(); }
  function onIn(m) {
    if (!m || !m.t) return;
    if (m.t === 'join') { handleJoin(m); return; }
    try {
      if (m.t === 'correct') E.correct(T, m.team);
      else if (m.t === 'skip') E.skip(T, m.team);
      else if (m.t === 'bonusCorrect') E.bonusCorrect(T, m.team);
      else if (m.t === 'bonusPass') E.bonusPass(T, m.team);
      else return;
    } catch (e) { return; } // a stale/duplicate/out-of-turn press from a device is simply ignored, not treated as an error
    save(); render(); burst(); notifyDone();
  }
  function handleJoin(m) {
    var t = E.teamById(T, m.team), ok = !!(t && String(m.pin || '') === t.pin);
    fb['j_' + m.dev] = { n: m.n, ok: ok };
    if (ok) toast(t.name + ' joined');
    burst();
  }

  function act(fn) { try { fn(); } catch (e) { toast(e.message || String(e)); return; } save(); render(); burst(); notifyDone(); }

  var notified = false;
  function notifyDone() {
    if (T.phase !== 'completed' || notified) return;
    notified = true; T.notified = true; save();
    parent.postMessage({ cp: 1, t: 'done', id: T.id, teams: T.result.teams }, location.origin);
  }
  if (T) notified = !!T.notified;

  /* ---------- timer tick: the host is the only clock in this game ---------- */
  setInterval(function () {
    if (!T || T.phase === 'setup' || T.phase === 'completed') return;
    if (T.paused || !T.timer.running) return;
    if (Date.now() >= T.timer.endsAt) { try { E.timeUp(T); } catch (e) {} save(); render(); burst(); notifyDone(); }
  }, 250);
  setInterval(function () { if (T && T.timer && T.timer.running) renderTimer(); }, 200);

  /* ---------- UI ---------- */
  function boot() {
    T.cfg.categories = T.cfg.categories || CATS.slice();
    T.cfg.extra = T.cfg.extra || {};
    startLink(); render();
    new (window.ResizeObserver || function () { return { observe: function () {} }; })(function () {
      parent.postMessage({ cp: 1, t: 'h', h: document.body.scrollHeight }, location.origin);
    }).observe(root);
  }

  function render() {
    if (!T) return;
    if (T.phase === 'setup') root.innerHTML = setupView();
    else if (T.phase === 'completed') root.innerHTML = doneView();
    else root.innerHTML = playView();
    renderTimer();
  }
  function renderTimer() {
    if (!T || T.phase === 'setup') return;
    var el = document.querySelector('[data-cptimer]'); if (!el) return;
    var left = T.timer.running ? Math.max(0, T.timer.endsAt - Date.now()) : T.timer.remaining;
    el.textContent = Math.ceil(left / 1000);
    el.classList.toggle('is-low', left > 0 && left < 10000);
  }

  function setupView() {
    var catBoxes = CATS.map(function (c) { var on = T.cfg.categories.indexOf(c) > -1; return '<label class="cp-chk"><input type="checkbox" data-cat="' + esc(c) + '"' + (on ? ' checked' : '') + '>' + esc(c) + '</label>'; }).join('');
    var teams = T.teams.map(function (t) { return '<div class="cp-teampin"><i style="background:' + colorOf(t) + '"></i><b>' + esc(t.name) + '</b><span>PIN ' + t.pin + '</span></div>'; }).join('');
    return '<div class="card hc-sec">' +
      '<p class="hc-sub">Room code</p><p class="cp-room">' + esc(T.room) + '</p>' +
      '<p class="hc-note">Teams join at <b>blaccuniversal.com/pqt/catchphrase/join</b> with this code, then their team and PIN.</p>' +
      '<div class="cp-pins">' + teams + '</div>' +
      '<p class="hc-sub" style="margin-top:18px">Categories</p><div class="cp-catgrid">' + catBoxes + '</div>' +
      '<p class="hc-sub" style="margin-top:18px">Difficulty</p><div class="hc-row">' + ['easy', 'medium', 'hard', 'mixed'].map(function (d) { return '<button type="button" class="pbtn' + (T.cfg.difficulty === d ? ' pbtn--white' : '') + '" data-diff="' + d + '">' + d + '</button>'; }).join('') + '</div>' +
      '<p class="hc-sub" style="margin-top:18px">Turn length</p><div class="hc-row">' + [30, 45, 60, 90].map(function (s) { return '<button type="button" class="pbtn' + (T.cfg.turnSeconds === s ? ' pbtn--white' : '') + '" data-turnlen="' + s + '">' + s + 's</button>'; }).join('') + '</div>' +
      '<p class="hc-sub" style="margin-top:18px">Turns per team</p><div class="hc-row">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" class="pbtn' + (T.cfg.roundsPerTeam === n ? ' pbtn--white' : '') + '" data-rounds="' + n + '">' + n + '</button>'; }).join('') + '</div>' +
      '<p class="hc-sub" style="margin-top:18px">Add your own words (optional)</p><div class="cp-bankadd">' +
      '<select data-bankcat>' + CATS.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('') + '</select>' +
      '<select data-bankdiff><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>' +
      '<input data-bankword placeholder="Word or phrase" maxlength="40"><button type="button" class="pbtn" data-bankadd>Add</button></div>' +
      (bankAddedList()) +
      '<button class="pbtn pbtn--white pbtn--lg pbtn--block" style="margin-top:20px" data-start type="button">Start the game</button>' +
      '</div>';
  }
  function bankAddedList() {
    var extra = T.cfg.extra, rows = [];
    Object.keys(extra).forEach(function (c) { ['easy', 'medium', 'hard'].forEach(function (d) { (extra[c][d] || []).forEach(function (w) { rows.push(esc(c) + ' · ' + d + ' · ' + esc(w)); }); }); });
    return rows.length ? '<p class="hc-note" style="margin-top:8px">Added this session: ' + rows.join(', ') + '</p>' : '';
  }
  function colorOf(t) { var i = T.teams.indexOf(t); var P = ['#ff6a2b', '#2b8aff', '#2bd97e', '#d92bd9', '#e6c02b', '#2bd9d9']; return P[i % P.length]; }

  function playView() {
    var active = E.activeTeam(T), bonus = T.bonus;
    var scoreboard = T.teams.map(function (t) { return '<div class="cp-score' + (t.id === active || (bonus && bonus.team === t.id) ? ' is-on' : '') + '"><i style="background:' + colorOf(t) + '"></i><b>' + esc(t.name) + '</b><span>' + t.score + '</span></div>'; }).join('');
    var head;
    if (T.phase === 'bonus_active') head = '<p class="hc-sub">Bonus · offered to</p><h2 class="cp-turnname">' + esc(E.teamName(T, bonus.team)) + '</h2><p class="hc-note">Skipped by ' + esc(E.teamName(T, bonus.item.from)) + ' · worth 1 point</p>';
    else head = '<p class="hc-sub">Turn ' + ((T.turnsPlayed[active] || 0) + 1) + ' of ' + T.cfg.roundsPerTeam + '</p><h2 class="cp-turnname">' + esc(E.teamName(T, active)) + '</h2>';
    var timer = '<div class="cp-ring"><b data-cptimer>' + Math.ceil(T.timer.remaining / 1000) + '</b></div>';
    var wordBox = '';
    var priv = T.phase === 'active' ? T.cur : (T.phase === 'bonus_active' ? { word: bonus.item.word, cat: bonus.item.cat } : null);
    if (priv) wordBox = '<div class="card card--white cp-wordcard"><p class="eyebrow" style="color:#666">' + esc(priv.cat) + '</p><div class="wcard__word">' + esc(priv.word) + '</div></div>';
    var controls = '';
    if (T.phase === 'active') controls = '<div class="hc-row"><button class="pbtn pbtn--white pbtn--lg" type="button" data-act="correct">Correct · +2</button><button class="pbtn pbtn--lg" type="button" data-act="skip">Skip → bonus</button></div>';
    else if (T.phase === 'bonus_active') controls = '<div class="hc-row"><button class="pbtn pbtn--white pbtn--lg" type="button" data-act="bonusCorrect">Correct · +1</button><button class="pbtn pbtn--lg" type="button" data-act="bonusPass">Pass</button></div>';
    var timerBtns = '<div class="hc-row" style="margin-top:12px"><button class="pbtn" type="button" data-timer="' + (T.paused ? 'resume' : 'pause') + '">' + (T.paused ? 'Resume' : 'Pause') + '</button><button class="pbtn" type="button" data-timer="extend">+10s</button><button class="pbtn" type="button" data-timer="end">End turn now</button></div>';
    var queued = T.bonusQueue.length ? '<p class="hc-note">' + T.bonusQueue.length + ' bonus word' + (T.bonusQueue.length === 1 ? '' : 's') + ' queued, from skipped words this turn.</p>' : '';
    var log = '<ol class="cp-log">' + T.audit.slice(-8).reverse().map(function (e) { return '<li>' + logLine(e) + '</li>'; }).join('') + '</ol>';
    return '<div class="card hc-sec"><p class="hc-sub">Room ' + esc(T.room) + '</p><div class="cp-scoreboard">' + scoreboard + '</div></div>' +
      '<div class="card hc-sec cp-turn">' + head + timer + wordBox + controls + timerBtns + queued + '</div>' +
      '<div class="card hc-sec"><p class="hc-sub">History</p>' + log + '</div>';
  }
  function logLine(e) {
    if (e.k === 'correct') return esc(E.teamName(T, e.d.team)) + ' got it · +' + e.d.pts;
    if (e.k === 'skip') return esc(E.teamName(T, e.d.team)) + ' skipped · bonus queued';
    if (e.k === 'bonusCorrect') return esc(E.teamName(T, e.d.team)) + ' took the bonus · +1';
    if (e.k === 'bonusPass') return esc(E.teamName(T, e.d.team)) + ' passed the bonus';
    if (e.k === 'reveal') return 'Nobody got the bonus · revealed';
    if (e.k === 'turn') return esc(E.teamName(T, e.d.team)) + '’s turn';
    if (e.k === 'gameEnd') return 'Game finished';
    return e.k;
  }
  function doneView() {
    var rows = T.result.teams.slice().sort(function (a, b) { return b.pts - a.pts; }).map(function (t) { return '<div class="cp-score"><b>' + esc(t.name) + '</b><span>' + t.pts + '</span></div>'; }).join('');
    return '<div class="card hc-sec"><p class="hc-sub">Final scores</p><div class="cp-scoreboard">' + rows + '</div><p class="hc-note" style="margin-top:12px">Points are added to the game scores from the main PQT host.</p></div>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-start')) { act(function () { E.start(T); }); return; }
    if (b.dataset.diff) { T.cfg.difficulty = b.dataset.diff; save(); render(); return; }
    if (b.dataset.turnlen) { T.cfg.turnSeconds = +b.dataset.turnlen; save(); render(); return; }
    if (b.dataset.rounds) { T.cfg.roundsPerTeam = +b.dataset.rounds; save(); render(); return; }
    if (b.hasAttribute('data-bankadd')) {
      var cat = root.querySelector('[data-bankcat]').value, diff = root.querySelector('[data-bankdiff]').value, w = root.querySelector('[data-bankword]').value.trim();
      if (!w) return;
      T.cfg.extra[cat] = T.cfg.extra[cat] || { easy: [], medium: [], hard: [] };
      if (T.cfg.extra[cat][diff].indexOf(w) < 0) T.cfg.extra[cat][diff].push(w);
      save(); render(); return;
    }
    if (b.dataset.act === 'correct') act(function () { E.correct(T, E.activeTeam(T)); });
    else if (b.dataset.act === 'skip') act(function () { E.skip(T, E.activeTeam(T)); });
    else if (b.dataset.act === 'bonusCorrect') act(function () { E.bonusCorrect(T, T.bonus.team); });
    else if (b.dataset.act === 'bonusPass') act(function () { E.bonusPass(T, T.bonus.team); });
    else if (b.dataset.timer === 'pause') act(function () { E.pause(T); });
    else if (b.dataset.timer === 'resume') act(function () { E.resume(T); });
    else if (b.dataset.timer === 'extend') act(function () { E.extend(T, 10000); });
    else if (b.dataset.timer === 'end') act(function () { E.timeUp(T); });
  });
  document.addEventListener('change', function (e) {
    if (e.target.hasAttribute('data-cat')) {
      var c = e.target.getAttribute('data-cat'), on = e.target.checked, list = T.cfg.categories;
      if (on && list.indexOf(c) < 0) list.push(c); else if (!on) T.cfg.categories = list.filter(function (x) { return x !== c; });
      save();
    }
  });
})();
