/* PQT · CATCHPHRASE team phone. Join with the room code, pick your team and its PIN, then this is
   the only screen that ever shows your team's secret word — it arrives on a topic only your own
   team subscribes to (see cp-link.js), never on the shared state everyone else reads. */
(function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var root = document.querySelector('[data-join]');
  var S = null, priv = null, link = null, me = null, step = 'code';
  function ss(k, v) { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k) || 'null'); sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  var dev = ss('cp_dev') || Math.random().toString(36).slice(2, 10); ss('cp_dev', dev);
  function nonce() { return dev + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  var head = '<p class="eyebrow">PQT · Catchphrase</p>';
  var pendJoin = null;

  function codeStep(err) {
    step = 'code';
    root.innerHTML = '<form class="card" data-code>' + head + '<h1>Join your team</h1><p class="cpj-wait">Type the room code from the host.</p><input class="hc-input cp-mt" data-c maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="CODE" style="text-align:center;font-weight:700;font-size:30px;letter-spacing:.3em;min-height:64px;text-transform:uppercase">' +
      (err ? '<p class="cpj-fb is-no">' + esc(err) + '</p>' : '') + '<button class="pbtn pbtn--white pbtn--lg pbtn--block cp-mt" type="submit">Continue</button></form>';
  }
  function connect(c, teamId) {
    if (link) link.end();
    link = CPLink.view(c, teamId, function (s) { if (s.gone) return; S = s; onState(); }, function (p) { priv = p; if (step === 'play') paint(); });
    // Once we already know our team (a fresh join ack, or a saved session being resumed), stay on
    // 'play' so the next onState() paints the game instead of re-entering the no-session branch,
    // which would call connect() again on every state update and loop forever.
    if (teamId) { step = 'play'; root.innerHTML = '<div class="card">' + head + '<h1>Connecting…</h1><p class="cpj-wait">Loading your game…</p></div>'; }
    else { step = 'wait'; root.innerHTML = '<div class="card">' + head + '<h1>Connecting…</h1><p class="cpj-wait">Looking for room ' + esc(c) + '. Make sure the host has started a Catchphrase game.</p></div>'; }
    setTimeout(function () { if (!S) codeStep('No game found with that code yet. Check it and try again.'); }, 12000);
  }
  function onState() {
    if (pendJoin) {
      var f = S.fb && S.fb['j_' + dev];
      if (f && f.n === pendJoin.n) {
        if (f.ok) { me = pendJoin.team; ss('cp_me', { code: S.room, team: me, pin: pendJoin.pin }); pendJoin = null; step = 'play'; connect(S.room, me); return; }
        pendJoin = null; step = 'team'; teamStep('That PIN didn’t match. Ask the host.'); return;
      }
    }
    if (step === 'wait' || step === 'code') {
      var saved = ss('cp_me');
      if (saved && saved.code === S.room && S.teams.some(function (t) { return t.id === saved.team; })) { me = saved.team; step = 'play'; connect(S.room, me); return; }
      step = 'team'; teamStep(); return;
    }
    if (step === 'team') return;
    if (step === 'play') paint();
  }
  function teamStep(err) {
    root.innerHTML = '<div class="card">' + head + '<h1>Which team?</h1><div class="cpj-teams">' + S.teams.map(function (t) { return '<button class="pbtn" data-team="' + t.id + '" type="button">' + esc(t.name) + '</button>'; }).join('') + '</div></div>' +
      '<form class="card" data-pinf hidden><p class="eyebrow" data-pt></p><h1>Team PIN</h1><input class="hc-input cp-mt" data-pin inputmode="numeric" maxlength="6" autocomplete="off" placeholder="PIN" style="text-align:center;font-size:26px;letter-spacing:.3em;min-height:60px">' + (err ? '<p class="cpj-fb is-no">' + esc(err) + '</p>' : '') + '<button class="pbtn pbtn--white pbtn--lg pbtn--block cp-mt" type="submit">Join</button></form>';
  }
  function team(id) { return (S.teams || []).filter(function (t) { return t.id === id; })[0]; }
  var endAt = 0;
  function paint() {
    var t = team(me);
    var h = '<div class="card cpj-me">' + head + '<div class="hc-row" style="margin-top:8px"><b style="font-size:18px">' + esc(t ? t.name : '') + '</b><span style="margin-left:auto;color:#888">' + (t ? t.score : 0) + ' pts</span></div></div>';
    if (S.phase === 'completed') {
      var rows = (S.result ? S.result.teams : []).slice().sort(function (a, b) { return b.pts - a.pts; });
      h += '<div class="card"><h1>Game over</h1><div class="cpj-teams" style="display:block">' + rows.map(function (r) { return '<p class="hc-note" style="margin:4px 0">' + esc(r.name) + ' — ' + r.pts + '</p>'; }).join('') + '</div></div>';
      root.innerHTML = h; return;
    }
    var mine = S.active === me, bonusMine = S.bonusTeam === me;
    endAt = (mine || bonusMine) ? Date.now() + S.timer.remaining : 0;
    if (mine && priv && priv.kind === 'turn') {
      h += '<form class="card cpj-pad" data-ans><p class="eyebrow">' + esc(priv.cat) + '</p><div class="cp-wordcard"><div class="wcard__word">' + esc(priv.word) + '</div></div><div class="cp-clock" data-clock></div>' +
        '<div class="hc-row" style="margin-top:10px"><button class="pbtn pbtn--white pbtn--lg" type="button" data-go="correct">Got it!</button><button class="pbtn pbtn--lg" type="button" data-go="skip">Skip</button></div></form>';
    } else if (bonusMine && priv && priv.kind === 'bonus') {
      h += '<form class="card cpj-pad" data-ans><p class="eyebrow">Bonus — skipped by ' + esc(priv.from) + '</p><div class="cp-wordcard"><div class="wcard__word">' + esc(priv.word) + '</div></div><div class="cp-clock" data-clock></div>' +
        '<div class="hc-row" style="margin-top:10px"><button class="pbtn pbtn--white pbtn--lg" type="button" data-go="bonusCorrect">Got it!</button><button class="pbtn pbtn--lg" type="button" data-go="bonusPass">Pass</button></div></form>';
    } else {
      var msg;
      if (S.phase === 'setup') msg = 'Waiting for the host to start the game.';
      else if (S.bonusTeam) msg = (team(S.bonusTeam) || {}).name + ' has a bonus word right now.';
      else msg = (team(S.active) || {}).name + ' is up. Your phone wakes up when it’s your turn.';
      h += '<div class="card"><p class="cpj-wait">' + esc(msg) + '</p></div>';
    }
    root.innerHTML = h; tick();
  }
  function tick() { var c = root.querySelector('[data-clock]'); if (!c || !endAt) return; var ms = Math.max(0, endAt - Date.now()); c.textContent = ms ? Math.ceil(ms / 1000) : 'Time'; c.classList.toggle('is-low', ms > 0 && ms < 6000); c.classList.toggle('is-up', !ms); }
  setInterval(tick, 200);

  root.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.hasAttribute('data-code')) { var c = CPLink.clean(f.querySelector('[data-c]').value); if (c.length !== 4) return codeStep('The code has 4 characters.'); history.replaceState(null, '', '?c=' + c); connect(c, null); }
    if (f.hasAttribute('data-pinf')) { var pin = f.querySelector('[data-pin]').value.trim(); if (!pin) return; pendJoin = { team: f.dataset.team, pin: pin, n: nonce() }; link.send({ t: 'join', team: pendJoin.team, pin: pin, dev: dev, n: pendJoin.n }); f.querySelector('button').textContent = 'Checking…'; setTimeout(function () { if (pendJoin) { pendJoin = null; teamStep('No reply from the host. Try again.'); } }, 8000); }
  });
  root.addEventListener('click', function (e) {
    var tb = e.target.closest('[data-team]');
    if (tb) { var f = root.querySelector('[data-pinf]'); f.hidden = false; f.dataset.team = tb.dataset.team; f.querySelector('[data-pt]').textContent = team(tb.dataset.team).name; [].forEach.call(root.querySelectorAll('[data-team]'), function (x) { x.classList.toggle('is-on', x === tb); }); f.querySelector('[data-pin]').focus(); return; }
    var gb = e.target.closest('[data-go]'); if (!gb) return;
    var k = gb.dataset.go, msg = { t: k, team: me, dev: dev, n: nonce() };
    link.send(msg);
    gb.closest('form').querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    setTimeout(function () { gb.closest('form') && gb.closest('form').querySelectorAll('button').forEach(function (b) { b.disabled = false; }); }, 1200);
  });

  var qc = CPLink.clean(new URLSearchParams(location.search).get('c') || ''); if (qc.length === 4) connect(qc, null); else codeStep();
})();
