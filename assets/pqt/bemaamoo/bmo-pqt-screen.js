/* PQT · BEMAAMOO audience screen. Pure viewer: shows the shared board growing, whose turn it is,
   the live timer and perk badges as they trigger. */
(function () {
  'use strict';
  var root = document.querySelector('[data-screen]');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var S = null, endAt = 0, ROOM = '';

  function tagRow(e) {
    var tags = [];
    if (e.mav) tags.push('<span class="bmosc-tag bmosc-tag--mav">Maverick</span>');
    if (e.con) tags.push('<span class="bmosc-tag bmosc-tag--con">Concord</span>');
    if (e.acc) tags.push('<span class="bmosc-tag bmosc-tag--acc">Regen</span>');
    if (e.key) tags.push('<span class="bmosc-tag bmosc-tag--key">Keystone</span>');
    return tags.join('');
  }
  function render() {
    if (!S) { root.innerHTML = '<div class="sc-intro"><p class="sc-intro__r">Bemaamoo</p><h1 class="sc-intro__t">Connecting…</h1></div>'; return; }
    var teams = S.teams || [], cur = teams[S.turn] || {};
    endAt = S.done ? 0 : S.turnEndsAt;
    var rows = (S.board || []).slice(-9).reverse().map(function (e) {
      var t = teams[e.p] || {};
      return '<div class="bmosc-row"><i class="bmosc-dot" style="background:' + (t.color || '#fff') + '"></i><b class="bmosc-w">' + esc(e.w) + '</b><span class="bmosc-from">' + esc(t.name || '') + '</span><span class="bmosc-tags">' + tagRow(e) + '</span><span class="bmosc-pts">+' + e.total + '</span></div>';
    }).join('');
    var h = '<p class="bmosc-join">Teams join at <b>blaccuniversal.com/pqt/bemaamoo/join</b> · code <b>' + esc(ROOM) + '</b></p>' +
      '<div class="bmosc-top"><p class="bmosc-cat">' + esc(S.catName || '') + '</p>' +
      (S.done ? '<h1 class="bmosc-turn">Round complete</h1>' : '<h1 class="bmosc-turn"><i class="bmosc-dot" style="background:' + (cur.color || '#fff') + '"></i>' + esc(cur.name || '') + '’s turn</h1><div class="bmosc-clock" data-clock></div>') + '</div>' +
      '<div class="bmosc-board">' + (rows || '<p class="bmosc-wait">The board is empty. First word coming up…</p>') + '</div>' +
      '<div class="bmosc-scores">' + teams.map(function (t, i) { return '<div class="bmosc-score"><i class="bmosc-dot" style="background:' + (t.color || '#fff') + '"></i><span>' + esc(t.name) + '</span><b>' + ((S.scores || [])[i] || 0) + '</b></div>'; }).join('') + '</div>';
    root.innerHTML = h;
    tick();
  }
  function tick() { var c = root.querySelector('[data-clock]'); if (!c || !endAt) return; var ms = Math.max(0, endAt - Date.now()); c.textContent = ms ? Math.ceil(ms / 1000) : ''; c.classList.toggle('is-low', ms > 0 && ms < 8000); }
  setInterval(tick, 300);

  var qc = window.BMOLink.clean(new URLSearchParams(location.search).get('c') || '');
  if (qc.length === 4) { ROOM = qc; window.BMOLink.view(qc, function (s) { if (s.gone) return; S = s; render(); }); }
  else root.innerHTML = '<div class="sc-intro"><p class="sc-intro__r">Bemaamoo</p><h1 class="sc-intro__t">No room code</h1></div>';
})();
