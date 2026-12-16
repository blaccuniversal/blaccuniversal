/* PQT · BEMAAMOO team phone. Join with the room code, pick your team, type a word on your turn.
   The host console checks it and keeps the real score. */
(function () {
  'use strict';
  var root = document.querySelector('[data-join]');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ss(k, v) { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k) || 'null'); sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  var dev = ss('bmo_dev') || Math.random().toString(36).slice(2, 10); ss('bmo_dev', dev);
  function nonce() { return dev + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  var head = '<p class="eyebrow">PQT · Bemaamoo</p>';
  var S = null, link = null, me = null, step = 'code', endAt = 0, draft = '', myN = null;

  function codeStep(err) {
    step = 'code';
    root.innerHTML = '<form class="card" data-code>' + head + '<h1>Join your team</h1><p class="bmoj-wait">Type the room code from the host.</p><input class="hc-input bmoj-mt" data-c maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="CODE" style="text-align:center;font-weight:900;font-size:30px;letter-spacing:.3em;min-height:64px;text-transform:uppercase">' +
      (err ? '<p class="bmoj-fb is-no">' + esc(err) + '</p>' : '') + '<button class="pbtn pbtn--white pbtn--lg pbtn--block bmoj-mt" type="submit">Continue</button></form>';
  }
  function connect(c) {
    if (link) link.end();
    link = window.BMOLink.view(c, function (s) { if (s.gone) return; S = s; onState(); });
    step = 'wait'; root.innerHTML = '<div class="card">' + head + '<h1>Connecting…</h1><p class="bmoj-wait">Looking for room ' + esc(c) + '.</p></div>';
    setTimeout(function () { if (!S) codeStep('No game found with that code yet.'); }, 12000);
  }
  function onState() {
    if (step === 'wait' || step === 'code') {
      var saved = ss('bmo_me');
      if (saved && saved.code === link.code && saved.team != null && (S.teams || [])[saved.team]) { me = saved.team; step = 'play'; }
      else { step = 'team'; teamStep(); return; }
    }
    if (step === 'team') return;
    play();
  }
  function teamStep() {
    root.innerHTML = '<div class="card">' + head + '<h1>Which team?</h1><div class="bmoj-teams">' + (S.teams || []).map(function (t, i) { return '<button class="pbtn" data-team="' + i + '" type="button"><i class="bmoj-dot" style="background:' + (t.color || '#fff') + '"></i>' + esc(t.name) + '</button>'; }).join('') + '</div></div>';
  }
  function play() {
    var t = (S.teams || [])[me] || {}, mine = S.turn === me && !S.done;
    endAt = mine ? S.turnEndsAt : 0;
    var h = '<div class="card bmoj-me">' + head + '<div class="hc-row" style="margin-top:8px"><i class="bmoj-dot" style="background:' + (t.color || '#fff') + '"></i><b style="font-size:18px">' + esc(t.name || '') + '</b></div></div>';
    if (S.done) h += '<div class="card"><h1>Round over</h1><p class="bmoj-wait">Check the big screen for the final board.</p></div>';
    else if (mine) {
      var f = S.fb && +S.fb.team === me, fbh = '';
      if (f && myN && S.fb.n === myN) { var r = S.fb.res; fbh = '<p class="bmoj-fb ' + (r.ok ? 'is-ok' : 'is-no') + '">' + (r.ok ? '✓ ' + esc(r.w) + ' · +' + r.total : '✗ ' + reason(r.why)) + '</p>'; }
      h += '<form class="card bmoj-pad" data-ans><p class="eyebrow">' + esc(S.catName || '') + '</p><div class="bmoj-clock" data-clock></div><input class="hc-input" data-w maxlength="40" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Your word"><button class="pbtn pbtn--white pbtn--lg pbtn--block bmoj-mt" type="submit">Send</button>' + fbh + '</form>';
    } else {
      var cur = (S.teams || [])[S.turn] || {};
      h += '<div class="card"><p class="bmoj-wait">Waiting for <b>' + esc(cur.name || '') + '</b>’s turn. Your phone wakes up when it’s yours.</p></div>';
    }
    var focused = document.activeElement && document.activeElement.hasAttribute && document.activeElement.hasAttribute('data-w');
    root.innerHTML = h;
    var w = root.querySelector('[data-w]'); if (w) { w.value = draft; if (focused) w.focus(); }
    tick();
  }
  function reason(w) { return { empty: 'Type a word first', done: 'The round is over', short: 'Too short', long: 'Too long', repeat: 'Already used on the board', order: 'Out of order', letter: 'Wrong starting letter', unknown: 'Not in the dictionary', turn: 'Not your turn anymore' }[w] || 'Not accepted'; }
  function tick() { var c = root.querySelector('[data-clock]'); if (!c || !endAt) return; var ms = Math.max(0, endAt - Date.now()); c.textContent = ms ? Math.ceil(ms / 1000) : 'Time'; c.classList.toggle('is-low', ms > 0 && ms < 8000); }
  setInterval(tick, 200);

  root.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.hasAttribute('data-code')) { var c = window.BMOLink.clean(f.querySelector('[data-c]').value); if (c.length !== 4) return codeStep('The code has 4 characters.'); history.replaceState(null, '', '?c=' + c); connect(c); }
    if (f.hasAttribute('data-ans')) { var w = f.querySelector('[data-w]').value.trim(); if (!w) return; myN = nonce(); link.send({ t: 'word', team: me, word: w, n: myN }); draft = ''; f.querySelector('[data-w]').value = ''; var bt = f.querySelector('button'); bt.textContent = 'Sent'; bt.disabled = true; setTimeout(function () { if (bt.isConnected) { bt.textContent = 'Send'; bt.disabled = false; } }, 900); }
  });
  root.addEventListener('click', function (e) { var b = e.target.closest('[data-team]'); if (!b) return; me = +b.getAttribute('data-team'); ss('bmo_me', { code: link.code, team: me }); step = 'play'; play(); });
  root.addEventListener('input', function (e) { if (e.target.hasAttribute('data-w')) draft = e.target.value; });

  var qc = window.BMOLink.clean(new URLSearchParams(location.search).get('c') || ''); if (qc.length === 4) connect(qc); else codeStep();
})();
