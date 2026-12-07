/* PQT · CATCHPHRASE big screen. Read-only — shows only what the host's public state publishes,
   which never includes a secret word while it's still live (see cp-engine.js publicState/redact).
   Embedded by the main PQT screen the same way Word Race's screen is. */
(function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var root = document.querySelector('[data-screen]');
  function q(k) { return new URLSearchParams(location.search).get(k); }
  var S = null, link = null, seenEv = 0, evInit = false;

  function enter() {
    root.innerHTML = '<div class="cps-enter"><form class="card" data-f><p class="eyebrow">PQT · Catchphrase</p><input class="hc-input" data-c maxlength="4" autocomplete="off" autocapitalize="characters" placeholder="CODE" aria-label="Room code"><button class="pbtn pbtn--white pbtn--lg pbtn--block" type="submit">Show the game</button><p class="hc-note">The code is on the host console.</p></form></div>';
    var f = root.querySelector('[data-f]'); f.querySelector('input').focus();
    f.addEventListener('submit', function (e) { e.preventDefault(); var c = CPLink.clean(f.querySelector('input').value); if (c.length === 4) { history.replaceState(null, '', '?c=' + c); connect(c); } });
  }
  function connect(c) {
    root.innerHTML = '<div class="sc cps"><div class="sc-top"><span class="cps-brand">Catchphrase</span><span class="sc-tag">Connecting to ' + esc(c) + '…</span></div><div class="sc-main"></div></div>';
    link = CPLink.view(c, null, function (s) { if (s.gone) return; S = s; S.rx = Date.now(); paint(); }, null, null);
  }
  function team(id) { return (S.teams || []).filter(function (t) { return t.id === id; })[0]; }
  function ring(ms, total) {
    var C = 2 * Math.PI * 46, f = total ? Math.max(0, Math.min(1, ms / total)) : 0;
    return '<div class="cps-ring' + (ms <= 0 ? ' is-up' : ms < 6000 ? ' is-low' : '') + '" data-ring><svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="46"/><circle class="fg" cx="50" cy="50" r="46" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - f)).toFixed(1) + '"/></svg><b>' + (ms <= 0 ? '0' : Math.ceil(ms / 1000)) + '</b></div>';
  }
  function scoreboard() {
    return '<div class="cps-board">' + (S.teams || []).map(function (t) { var on = t.id === S.active || t.id === S.bonusTeam; return '<div class="cps-t' + (on ? ' is-on' : '') + '"><b>' + esc(t.name) + '</b><span>' + t.score + '</span></div>'; }).join('') + '</div>';
  }
  function paint() {
    if (!S) return;
    var top = '<div class="sc-top"><span class="cps-brand">Catchphrase</span><span class="sc-tag">PQT · ' + esc(S.room) + '</span></div>';
    var main;
    if (S.phase === 'completed') { champion(); return; }
    if (S.phase === 'setup') main = lobby();
    else main = play();
    root.innerHTML = '<div class="sc cps">' + top + '<div class="sc-main">' + main + '</div></div>' + (S.paused ? '<div class="cps-pause">Paused</div>' : '');
    playEvents();
  }
  function lobby() {
    return '<div class="cps-lobby"><span class="cps-lobby__tag">Describe it. Don’t say it.</span><h1 class="cps-lobby__t">CATCHPHRASE</h1>' +
      '<div class="cps-lobby__teams">' + (S.teams || []).map(function (t) { return '<span>' + esc(t.name) + '</span>'; }).join('') + '</div>' +
      '<p class="cps-join">Teams join at <b>blaccuniversal.com/pqt/catchphrase/join</b> · code <b>' + esc(S.room) + '</b></p></div>';
  }
  function play() {
    var running = (S.phase === 'active' || S.phase === 'bonus_active') && !S.paused;
    var ms = S.timer.remaining, tot = S.timer.total;
    if (S.phase === 'bonus_active') {
      return '<div class="cps-stage"><p class="cps-label">Bonus · skipped by ' + esc((team(S.bonusFrom) || {}).name) + '</p>' + scoreboard() + '<div class="cps-mid"><span class="cps-who">' + esc((team(S.bonusTeam) || {}).name) + '</span>' + (running ? ring(ms, tot) : '') + '<p class="cps-idle">Watching for a knock on the door…</p></div></div>';
    }
    return '<div class="cps-stage"><p class="cps-label">Turn ' + S.round + ' of ' + S.rounds + '</p>' + scoreboard() + '<div class="cps-mid"><span class="cps-who">' + esc((team(S.active) || {}).name) + '</span>' + (running ? ring(ms, tot) : '') + '</div></div>';
  }
  function champion() {
    var rows = (S.result ? S.result.teams : []).slice().sort(function (a, b) { return b.pts - a.pts; });
    var win = rows[0];
    var sp = ''; for (var i = 0; i < 40; i++) sp += '<i class="cps-spark" style="left:' + (Math.random() * 100).toFixed(1) + '%;background:' + ['#ff6a2b', '#fff', '#f2b23a'][i % 3] + ';animation-duration:' + (3 + Math.random() * 4).toFixed(1) + 's;animation-delay:-' + (Math.random() * 6).toFixed(1) + 's"></i>';
    root.innerHTML = '<div class="cps-champ">' + sp + '<span class="cps-champ__k">Catchphrase Winner</span><div class="cps-champ__n">' + esc(win ? win.name : '') + '</div><span class="cps-ov__sub">' + rows.map(function (r) { return esc(r.name) + ' ' + r.pts; }).join(' · ') + '</span></div>';
  }

  /* one-shot moments driven by the host's event feed — only kinds the public events ever reveal */
  function playEvents() {
    var list = S.evs || [];
    if (!evInit) { evInit = true; seenEv = list.length ? list[list.length - 1].id : 0; return; }
    list.forEach(function (e) {
      if (e.id <= seenEv) return; seenEv = e.id;
      var d = e.d || {};
      if (e.k === 'correct') toast('+' + d.pts, esc((team(d.team) || {}).name) + ' got ' + esc((d.word || 'it').toUpperCase()));
      else if (e.k === 'bonusCorrect') toast('+1 bonus', esc((team(d.team) || {}).name) + ' took the bonus · ' + esc((d.word || '').toUpperCase()));
      else if (e.k === 'reveal') toast('Unsolved', esc((d.word || '').toUpperCase()));
    });
  }
  var ovT = null;
  function toast(k, sub) {
    clearTimeout(ovT); var el = document.createElement('div'); el.className = 'cps-ov cps-ov--ok'; el.innerHTML = '<div class="cps-ov__big">' + k + '</div><span class="cps-ov__sub">' + sub + '</span>'; document.body.appendChild(el);
    ovT = setTimeout(function () { el.classList.add('is-out'); setTimeout(function () { el.remove(); }, 400); }, 2200);
  }
  setInterval(function () {
    if (!S || S.phase === 'setup' || S.phase === 'completed') return;
    var r = root.querySelector('[data-ring]'); if (!r) return;
    var ms = S.timer.running ? Math.max(0, S.timer.remaining - (Date.now() - (S.rx || Date.now()))) : S.timer.remaining, C = 2 * Math.PI * 46, f = S.timer.total ? Math.min(1, ms / S.timer.total) : 0;
    r.querySelector('.fg').setAttribute('stroke-dashoffset', (C * (1 - f)).toFixed(1)); r.querySelector('b').textContent = Math.ceil(ms / 1000);
    r.classList.toggle('is-low', ms > 0 && ms < 6000); r.classList.toggle('is-up', ms <= 0);
  }, 200);
  document.addEventListener('dblclick', function () { if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {}); });

  if (q('embed') !== '1') { location.replace('/pqt/screen/'); return; }
  var c = CPLink.clean(q('c') || ''); if (c.length === 4) connect(c); else enter();
})();
