/* PQT · CATCHPHRASE pure game engine. No DOM. Mirrors the Word Race engine's shape:
   audit-logged state mutations, a clean API object, err(code,msg) for invalid actions.
   Rules: a team's Clue Giver describes the secret word to their Guesser(s) without saying it.
   Correct = +2, draws the next word immediately (the turn keeps going until the timer ends).
   Skip = the word becomes a BONUS: it is queued and later offered, one team at a time, to every
   OTHER team in turn order (never the team that skipped it, never the same team twice for that
   word). A bonus answered correctly is worth +1. If every eligible team passes, the word is
   revealed unsolved and nobody scores. Bonuses are processed between turns, never during one. */
(function (root) {
  'use strict';
  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function now() { return Date.now(); }

  function log(T, k, d) { T.audit.push({ id: ++T.seq, k: k, d: d || {}, at: now() }); }

  /* ---------- word bank access ---------- */
  function pool(T) {
    var BASE = root.CPWords || (typeof global !== 'undefined' && global.CPWords) || {};
    var BANK = {}; Object.keys(BASE).forEach(function (c) { BANK[c] = BASE[c]; });
    // host-added words (set via the Cards panel, kept on the game object, never touches the shared built-in file) layer on top, same shape as the built-in bank
    var extra = T.cfg.extra || {};
    Object.keys(extra).forEach(function (c) {
      var into = BANK[c] = { easy: (BANK[c] && BANK[c].easy || []).slice(), medium: (BANK[c] && BANK[c].medium || []).slice(), hard: (BANK[c] && BANK[c].hard || []).slice() };
      ['easy', 'medium', 'hard'].forEach(function (d) { (extra[c][d] || []).forEach(function (w) { if (into[d].indexOf(w) < 0) into[d].push(w); }); });
    });
    var cats = T.cfg.categories && T.cfg.categories.length ? T.cfg.categories : Object.keys(BANK);
    var diffs = T.cfg.difficulty === 'mixed' || !T.cfg.difficulty ? ['easy', 'medium', 'hard'] : [T.cfg.difficulty];
    var out = [];
    cats.forEach(function (c) {
      var cat = BANK[c]; if (!cat) return;
      diffs.forEach(function (d) { (cat[d] || []).forEach(function (w) { out.push({ id: c + ':' + d + ':' + w, word: w, cat: c, diff: d }); }); });
    });
    return out;
  }
  function allCats() { var BASE = root.CPWords || (typeof global !== 'undefined' && global.CPWords) || {}; return Object.keys(BASE); }
  function pickWord(T) {
    var all = pool(T), left = all.filter(function (w) { return T.used.indexOf(w.id) < 0; });
    if (!left.length) { T.used = []; left = all; } // every word has been used this game: reshuffle the whole bank back in
    if (!left.length) return null; // no words configured at all
    var w = left[rnd(left.length)];
    T.used.push(w.id);
    return w;
  }

  /* ---------- setup ---------- */
  function create(title, teams, cfg) {
    var T = {
      id: Math.random().toString(36).slice(2, 10), created: now(), title: title || 'Catchphrase',
      teams: [], order: [], turnIdx: 0, turnsPlayed: {},
      cfg: { categories: (cfg && cfg.categories) || [], difficulty: (cfg && cfg.difficulty) || 'mixed', turnSeconds: (cfg && cfg.turnSeconds) || 60, roundsPerTeam: (cfg && cfg.roundsPerTeam) || 3, bonusSeconds: (cfg && cfg.bonusSeconds) || 12 },
      phase: 'setup', timer: { total: 60000, remaining: 60000, running: false, endsAt: 0 },
      cur: null, bonusQueue: [], bonus: null, used: [], audit: [], seq: 0, result: null
    };
    (teams || []).forEach(function (n) { addTeam(T, n); });
    return T;
  }
  function addTeam(T, name) {
    if (T.phase !== 'setup') throw err('started', 'Teams can only be added before the game starts.');
    var id = Math.random().toString(36).slice(2, 8), pin = String(100 + rnd(900));
    T.teams.push({ id: id, name: name, score: 0, pin: pin });
    return id;
  }

  function start(T) {
    if (T.phase !== 'setup') throw err('started', 'Already started.');
    if (T.teams.length < 2) throw err('teams', 'Needs at least two teams.');
    if (!pool(T).length) throw err('words', 'No words available for the chosen categories/difficulty.');
    T.order = shuffle(T.teams.map(function (t) { return t.id; }));
    T.teams.forEach(function (t) { T.turnsPlayed[t.id] = 0; });
    T.turnIdx = 0;
    T.timer.total = T.timer.remaining = T.cfg.turnSeconds * 1000;
    log(T, 'start', { order: T.order.slice() });
    beginTurn(T);
  }

  function activeTeam(T) { return T.order[T.turnIdx]; }
  function teamById(T, id) { return T.teams.filter(function (t) { return t.id === id; })[0]; }
  function teamName(T, id) { var t = teamById(T, id); return t ? t.name : ''; }

  function beginTurn(T) {
    T.phase = 'active'; T.cur = pickWord(T);
    T.timer.total = T.timer.remaining = T.cfg.turnSeconds * 1000;
    T.timer.running = true; T.timer.endsAt = now() + T.timer.remaining;
    log(T, 'turn', { team: activeTeam(T) });
  }

  function requireActive(T, teamId) {
    if (T.phase !== 'active') throw err('phase', 'No active turn right now.');
    if (teamId !== activeTeam(T)) throw err('turn', 'It is not your turn.');
  }

  function correct(T, teamId) {
    requireActive(T, teamId);
    var t = teamById(T, teamId), w = T.cur;
    t.score += 2;
    log(T, 'correct', { team: teamId, word: w && w.word, cat: w && w.cat, pts: 2 });
    T.cur = pickWord(T);
    return w;
  }

  function skip(T, teamId) {
    requireActive(T, teamId);
    var w = T.cur;
    if (w) T.bonusQueue.push({ qid: Math.random().toString(36).slice(2, 8), word: w.word, cat: w.cat, diff: w.diff, from: teamId, tried: [teamId] });
    log(T, 'skip', { team: teamId, word: w && w.word, cat: w && w.cat });
    T.cur = pickWord(T);
    return w;
  }

  function pause(T) { if (T.phase !== 'active' && T.phase !== 'bonus_active') throw err('phase', 'Nothing to pause.'); T.paused = { from: T.phase }; T.timer.remaining = Math.max(0, T.timer.endsAt - now()); T.timer.running = false; log(T, 'pause', {}); }
  function resume(T) { if (!T.paused) throw err('phase', 'Not paused.'); T.timer.endsAt = now() + T.timer.remaining; T.timer.running = true; T.paused = null; log(T, 'resume', {}); }
  function extend(T, ms) { T.timer.remaining = Math.max(0, T.timer.remaining + ms); if (T.timer.running) T.timer.endsAt = now() + T.timer.remaining; if (T.timer.remaining > T.timer.total) T.timer.total = T.timer.remaining; log(T, 'extend', { ms: ms }); }

  /* ---------- turn end -> drain the bonus queue -> next turn or finish ---------- */
  function eligibleFor(T, item) {
    var order = T.order, n = order.length, fromIdx = order.indexOf(item.from);
    for (var k = 1; k <= n; k++) {
      var id = order[(fromIdx + k) % n];
      if (id === item.from) continue;
      if (item.tried.indexOf(id) > -1) continue;
      return id;
    }
    return null;
  }
  function endTurn(T) {
    T.timer.running = false; T.timer.remaining = 0;
    T.turnsPlayed[activeTeam(T)] = (T.turnsPlayed[activeTeam(T)] || 0) + 1;
    T.cur = null;
    log(T, 'turnEnd', { team: activeTeam(T) });
    drainBonus(T);
  }
  function drainBonus(T) {
    while (T.bonusQueue.length) {
      var item = T.bonusQueue[0], to = eligibleFor(T, item);
      if (!to) { // every other team has passed on this one: reveal unsolved
        T.bonusQueue.shift();
        log(T, 'reveal', { word: item.word, cat: item.cat });
        continue;
      }
      item.tried.push(to);
      T.bonus = { item: item, team: to };
      T.phase = 'bonus_active';
      T.timer.total = T.timer.remaining = T.cfg.bonusSeconds * 1000;
      T.timer.running = true; T.timer.endsAt = now() + T.timer.remaining;
      log(T, 'bonusOffer', { team: to, from: item.from });
      return;
    }
    T.bonus = null;
    advance(T);
  }
  function bonusCorrect(T, teamId) {
    if (T.phase !== 'bonus_active' || !T.bonus || T.bonus.team !== teamId) throw err('turn', 'No bonus is waiting for you.');
    var t = teamById(T, teamId), item = T.bonus.item;
    t.score += 1;
    log(T, 'bonusCorrect', { team: teamId, word: item.word, cat: item.cat, pts: 1 });
    T.bonusQueue.shift(); T.bonus = null;
    drainBonus(T);
  }
  function bonusPass(T, teamId) {
    if (T.phase !== 'bonus_active' || !T.bonus || T.bonus.team !== teamId) throw err('turn', 'No bonus is waiting for you.');
    log(T, 'bonusPass', { team: teamId, word: T.bonus.item.word });
    T.bonus = null; // tried[] already has this team from the offer; drainBonus() will look for the next
    T.timer.running = false;
    drainBonus(T);
  }
  function bonusTimeUp(T) { if (T.phase === 'bonus_active' && T.bonus) bonusPass(T, T.bonus.team); }
  function advance(T) {
    var done = T.teams.every(function (t) { return (T.turnsPlayed[t.id] || 0) >= T.cfg.roundsPerTeam; });
    if (done) { finish(T); return; }
    T.turnIdx = (T.turnIdx + 1) % T.order.length;
    beginTurn(T);
  }
  function timeUp(T) {
    if (T.phase === 'bonus_active') { bonusTimeUp(T); return; }
    if (T.phase === 'active') endTurn(T);
  }
  function finish(T) {
    T.phase = 'completed'; T.timer.running = false;
    T.result = { teams: T.teams.map(function (t) { return { id: t.id, name: t.name, pts: t.score }; }) };
    log(T, 'gameEnd', { result: T.result });
  }
  function endNow(T) { if (T.phase === 'completed') return; finish(T); }

  /* what a team device may ever learn before it's genuinely their turn (never send T.cur or a
     queued bonus's word to anyone but the one team it's currently offered to) */
  function publicState(T) {
    return {
      id: T.id, room: T.room, title: T.title, phase: T.phase, paused: !!T.paused,
      teams: T.teams.map(function (t) { return { id: t.id, name: t.name, score: t.score }; }),
      active: T.phase === 'active' || T.phase === 'bonus_active' ? activeTeam(T) : null,
      bonusTeam: T.bonus ? T.bonus.team : null, bonusFrom: T.bonus ? T.bonus.item.from : null,
      bonusLeft: T.bonusQueue.length,
      timer: { total: T.timer.total, remaining: T.timer.running ? Math.max(0, T.timer.endsAt - now()) : T.timer.remaining, running: T.timer.running },
      round: (T.turnsPlayed[activeTeam(T)] || 0) + 1, rounds: T.cfg.roundsPerTeam,
      result: T.result,
      evs: T.audit.slice(-10).map(function (e) { return { id: e.id, k: e.k, d: redact(e.k, e.d) }; })
    };
  }
  // events reach every viewer, including teams the word isn't meant for yet. 'skip' means the word
  // just became a live bonus, and 'bonusPass' means that bonus is about to move on to the NEXT
  // team in the chain — both must stay hidden, or a later team (or the room) would see the word
  // before it's genuinely their turn at it. 'correct', 'bonusCorrect' and 'reveal' only ever fire
  // once that word's attempt is fully over, so showing it there is the actual reveal moment.
  var HIDE_WORD = { skip: 1, bonusPass: 1 };
  function redact(k, d) {
    if (!HIDE_WORD[k]) return d;
    var o = {}; for (var key in d) if (key !== 'word') o[key] = d[key];
    return o;
  }
  /* the ONLY place a secret word is addressed to one team: call this for whichever team is
     'active' (their own word) or 'bonus.team' (the bonus on offer to them right now) and publish
     it solely on that team's private topic. */
  function privateFor(T, teamId) {
    if (T.phase === 'active' && teamId === activeTeam(T) && T.cur) return { kind: 'turn', word: T.cur.word, cat: T.cur.cat, diff: T.cur.diff };
    if (T.phase === 'bonus_active' && T.bonus && teamId === T.bonus.team) return { kind: 'bonus', word: T.bonus.item.word, cat: T.bonus.item.cat, diff: T.bonus.item.diff, from: teamName(T, T.bonus.item.from) };
    return null;
  }

  var API = {
    create: create, addTeam: addTeam, start: start,
    correct: correct, skip: skip, timeUp: timeUp,
    pause: pause, resume: resume, extend: extend,
    bonusCorrect: bonusCorrect, bonusPass: bonusPass, endNow: endNow,
    activeTeam: activeTeam, teamById: teamById, teamName: teamName,
    publicState: publicState, privateFor: privateFor, allCats: allCats
  };
  root.CPEngine = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(this);
