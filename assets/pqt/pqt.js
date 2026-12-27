/* PQT — host console and audience screen.
   The host phone/laptop holds the game; the screen only shows what the host sends.
   Link: PeerJS (WebRTC, works across devices) + BroadcastChannel (same device, two tabs). */
function pqtMain() {
  'use strict';
  var PREFIX = 'blaccpqt-';
  var ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var COLORS = ['#ff6a2b', '#f3f3f3', '#5aa8ff', '#5ad18f', '#f2b23a', '#c58cff', '#ff6fa3', '#4fd6d6', '#b6e06a', '#ff9f80', '#8fb3ff', '#e0c3a0'];
  var MAXT = 12; // most teams in one game
  var mode = document.body.getAttribute('data-mode');
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function fitQ(root) {
    var qs = (root || document).querySelectorAll('.sc-qa__q'); if (!qs.length) return;
    var maxH = window.innerHeight * 0.5;
    Array.prototype.forEach.call(qs, function (q) {
      q.style.fontSize = '';
      var fs = parseFloat(getComputedStyle(q).fontSize), min = window.innerHeight * 0.045, n = 0;
      while (q.getBoundingClientRect().height > maxH && fs > min && n++ < 30) { fs *= 0.94; q.style.fontSize = fs + 'px'; }
    });
  }
  window.addEventListener('resize', function () { fitQ(); });
  function tie(t) { t = String(t == null ? '' : t).replace(/\s+$/, ''); var i = t.lastIndexOf(' '); return i > 0 && t.length - i < 16 ? t.slice(0, i) + '\u00a0' + t.slice(i + 1) : t; }
  function pl(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  // Adult 18+ games are played by named individuals, not teams — Regular/Kids keep "Team".
  function teamWord(cap) { var w = H.mode === 'adult' ? 'player' : 'team'; return cap ? w.charAt(0).toUpperCase() + w.slice(1) : w; }
  function teamWordPl(cap) { var w = H.mode === 'adult' ? 'players' : 'teams'; return cap ? w.charAt(0).toUpperCase() + w.slice(1) : w; }
  function teamDefault(i) { return H.mode === 'adult' ? 'Player ' + (i + 1) : 'Team ' + String.fromCharCode(65 + i); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  /* Bemaamoo board markup — shared by host and screen, built straight from a round's entries/gaps
     (plain data, already carrying each word's mavs/con/acc/key/total), with real Bemaamoo tile classes
     so it looks like the real game on every surface. colorOf(playerIndex) supplies the team color. */
  function bmoBoardHTML(R, colorOf, nameOf) {
    if (!R) return '<div class="rows"></div>';
    var mav = {};
    (R.entries || []).forEach(function (e) { (e.mavs || []).forEach(function (m) { for (var r = m.from; r <= m.to; r++) mav[r + ':' + m.col] = 1; }); });
    var gaps = (R.gaps || []).slice(), gi = 0, seq = 0, h = '<div class="rows">';
    function gapRow(g) { seq++; return '<div class="row row--skip"><span class="row__n"><i style="background:' + esc(colorOf(g.p)) + '"></i>' + seq + '</span><span class="row__pts row__pts--skip">' + esc(nameOf(g.p)) + ' skipped</span></div>'; }
    var entries = R.entries || [];
    for (var i = 0; i <= entries.length; i++) {
      while (gi < gaps.length && gaps[gi].a <= i) { h += gapRow(gaps[gi]); gi++; }
      if (i === entries.length) break;
      var e = entries[i]; seq++;
      var cls = 'row' + (e.con ? ' is-con' : '') + (e.acc ? ' is-acc' : '') + (i === entries.length - 1 ? ' is-last' : '');
      h += '<div class="' + cls + '"><span class="row__n"><i style="background:' + esc(colorOf(e.p)) + '"></i>' + seq + '</span>';
      for (var c = 0; c < e.w.length; c++) h += '<span class="cell' + (mav[i + ':' + (c + 1)] ? ' is-mav' : '') + '" style="--i:' + c + '">' + esc(e.w[c]) + '</span>';
      var tags = '';
      if (e.mavs && e.mavs.length) tags += '<span class="tag tag--mav" title="Maverick">M</span>';
      if (e.con) tags += '<span class="tag tag--con" title="Concord">C</span>';
      if (e.acc) tags += '<span class="tag tag--acc" title="Regen">R</span>';
      if (e.key) tags += '<span class="tag tag--key" title="Keystone">K</span>';
      h += '<span class="row__pts">+' + e.total + tags + '</span></div>';
    }
    return h + '</div>';
  }
  function store(k, v) { if (window.PQT_KEY) k = window.PQT_KEY(k); try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function sstore(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function newCode() { var c = ''; for (var i = 0; i < 4; i++) c += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return c; }
  function cleanCode(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); }
  function fmtT(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); var m = Math.floor(s / 60); return m ? m + ':' + ('0' + s % 60).slice(-2) : String(s); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- MQTT relay (works across phones, laptops and networks) ---------- */
  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  var qbk = new URLSearchParams(location.search).get('broker');
  if (qbk && /^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(qbk)) BROKERS = [qbk];
  var TOPIC = 'blaccuniversal/pqt/v1/';
  var BUILD = 2612230145, PLAY_BUILD = 12;   // bump on every deploy (PLAY_BUILD must match pqt-play.js)
  // When the host runs a newer build, screens and phones reload themselves to match it.
  function follow(b, mine) {
    if (!b || b <= mine) return;
    try { var t = JSON.parse(sessionStorage.getItem('pqt_follow') || '{}'); if (t.b === b && Date.now() - t.at < 60000) return; sessionStorage.setItem('pqt_follow', JSON.stringify({ b: b, at: Date.now() })); } catch (e) {}
    setTimeout(function () { location.reload(); }, 300);
  }
  // Connects to every broker at once and sends on all of them, so a phone, the host and the screen
  // always share at least one broker, even when one is slow or blocked on a network.
  function mqLink(o) {
    var dead = false, cls = [];
    function anyOn() { return cls.some(function (c) { return c && c.connected; }); }
    function one(url, k) {
      if (dead || !window.mqtt) return;
      var opts = { clientId: 'pqt_' + Math.random().toString(16).slice(2, 10), clean: true, connectTimeout: 8000, reconnectPeriod: 2000, keepalive: 20 };
      if (o.will) opts.will = { topic: o.will.topic, payload: JSON.stringify(o.will.payload), retain: true, qos: 0 };
      var cl; try { cl = window.mqtt.connect(url, opts); } catch (e) { setTimeout(function () { one(url, k); }, 2000); return; }
      cls[k] = cl;
      cl.on('connect', function () { o.onState && o.onState(anyOn(), url); o.onConnect && o.onConnect(cl, url); });
      cl.on('close', function () { o.onState && o.onState(anyOn(), url); });
      cl.on('offline', function () { o.onState && o.onState(anyOn(), url); });
      cl.on('message', function (t, p, pk) { var m; try { m = JSON.parse(p.toString()); } catch (e) { return; } o.onMessage && o.onMessage(t, m, url, !!(pk && pk.retain)); });
      cl.on('error', function () {});
    }
    BROKERS.forEach(one);
    return {
      pub: function (t, obj, retain) { var s = JSON.stringify(obj); cls.forEach(function (cl) { if (cl && cl.connected) try { cl.publish(t, s, { qos: 0, retain: !!retain }); } catch (e) {} }); },
      on: anyOn,
      end: function () { dead = true; cls.forEach(function (cl) { if (cl) try { cl.end(true); } catch (e) {} }); cls = []; }
    };
  }

  /* ---------- content parsing ---------- */
  function parseWords(txt) {
    return String(txt || '').split(/\n+/).map(function (l) {
      var m = l.split(':'); if (!m[0].trim()) return null;
      return { w: m[0].trim().toUpperCase(), x: (m.slice(1).join(':') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 6) };
    }).filter(Boolean);
  }
  function parseBoards(txt) {
    return String(txt || '').split(/\n\s*\n/).map(function (b) {
      var lines = b.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (lines.length < 2) return null;
      var ans = lines.slice(1).map(function (l) {
        var m = l.match(/^(.*?)[\s,;:\-–—]+(\d+)\s*$/);
        return m ? { a: m[1].trim(), p: parseInt(m[2], 10) } : { a: l, p: 0 };
      }).slice(0, 8);
      return { q: lines[0], a: ans };
    }).filter(Boolean);
  }

  function blocks(txt) { return String(txt || '').split(/\n\s*\n/).map(function (b) { return b.split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }).filter(function (b) { return b.length; }); }
  function parseNames(txt) { return blocks(txt).map(function (b) { return { a: b[0], clues: b.slice(1) }; }).filter(function (x) { return x.clues.length; }); }
  function parseSpell(txt) { return String(txt || '').split('\n').map(function (l) { var p = l.split('|').map(function (s) { return s.trim(); }); return p[0] ? { w: p[0].toUpperCase(), d: p[1] || '', e: p[2] || '' } : null; }).filter(Boolean); }
  function ansLabel(s) { var m = String(s || '').match(/^answers?\s*[:\-–—]\s*(.*)$/i); return m ? m[1].trim() : s; }
  function parseQA(txt) { return blocks(txt).map(function (b) { var img = '', bb = false; b = b.filter(function (l) { if (/^(black\s*box|box)$/i.test(l.trim())) { bb = true; return false; } var m = l.match(/^image:\s*(\S+)/i); if (m) { img = m[1]; return false; } return true; }); var qs = [b[0]], r = 1; while (r < b.length - 1 && (/^\[[A-H]\]/.test(b[r]) || /^true or false\??$/i.test(b[r]))) qs.push(b[r++]); return b.length ? { q: qs.join(' '), a: ansLabel(b[r]) || '', img: img, bb: bb } : null; }).filter(Boolean); }
  function alphaVals(a) { var w = String(a || '').toUpperCase().replace(/[^A-Z]/g, ''); if (!w) return null; var t = 0; for (var i = 0; i < w.length; i++) t += w.charCodeAt(i) - 64; return { f: w.charCodeAt(0) - 64, l: w.charCodeAt(w.length - 1) - 64, t: t, n: w.length }; }
  function parseAlpha(txt) { return String(txt || '').split('\n').map(function (l) { var p = l.split('|').map(function (x) { return x.trim(); }); if (!p[0] || !p[1]) return null; var v = alphaVals(p[0]); if (!v) return null; return { a: p[0].toUpperCase(), q: p[1], hard: /^hard$/i.test(p[2] || ''), f: v.f, t: v.t, n: v.n, l: v.l }; }).filter(Boolean); }
  var STAR_BEATS = [['late-night', 'Late Night', 80], ['rainy-window', 'Rainy Window', 72], ['dusty-tape', 'Dusty Tape', 86], ['sunday', 'Sunday', 92], ['slow-burn', 'Slow Burn', 66], ['cypher', 'Cypher', 94], ['metronome', 'Metronome', 90]];
  var STAR_LEVELS = [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced'], ['expert', 'Expert'], ['free', 'Freestyle (no words)']];
  function parsePw(txt) { return blocks(txt).map(function (b) { var ws = []; b.forEach(function (l) { l.split(',').forEach(function (w) { w = w.trim(); if (/[A-Za-z]/.test(w)) ws.push(w); }); }); ws = ws.slice(0, 10).map(function (w) { return { w: w, l: w.replace(/[^A-Za-z]/g, '').charAt(0).toUpperCase() }; }); ws.sort(function (a, c) { return a.l < c.l ? -1 : a.l > c.l ? 1 : 0; }); return ws; }).filter(function (x) { return x.length; }); }
  var PW_TIME = 10000;
  var CHA_TIME = 60000;
  var PICT_TIME = 60000;
  function parseTalk(txt) { return String(txt || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean); }
  function parseAgenda(txt) { return blocks(txt).map(function (b) { var m = b[0].match(/^(.*?)\s+[-\u2013\u2014]\s+(.*)$/); return { title: (m ? m[1] : b[0]).trim(), time: (m ? m[2] : '').trim(), lines: b.slice(1) }; }).filter(function (x) { return x.title; }); }
  function qSplit(s) {
    s = String(s || ''); var o = { stem: s, opts: [], tf: false };
    var m = s.match(/\s*True or false\??\s*$/i); if (m) { o.tf = true; s = s.slice(0, m.index); o.stem = s; }
    var k = s.search(/\[[A-H]\]/);
    if (k > -1) { o.stem = s.slice(0, k).trim(); o.opts = s.slice(k).split(/(?=\[[A-H]\])/).map(function (x) { var mm = x.match(/^\[([A-H])\]\s*([\s\S]*)$/); return mm ? [mm[1], mm[2].trim()] : null; }).filter(Boolean); }
    return o;
  }
  function qHtml(s, cls, ans) {
    var o = qSplit(s), h = '<p class="' + cls + '">' + esc(tie(o.stem)) + '</p>', A = String(ans || '').trim();
    var letter = (A.match(/^\[?([A-H])\]/) || [])[1], tf = /^true\b/i.test(A) ? 'True' : /^false\b/i.test(A) ? 'False' : '';
    function mark(on) { return A ? (on ? ' class="is-right"' : ' class="is-wrong"') : ''; }
    if (o.opts.length) h += '<ul class="q-opts' + (A ? ' is-marked' : '') + '">' + o.opts.map(function (x) { var right = letter ? x[0] === letter : A.toLowerCase() === x[1].toLowerCase(); return '<li' + mark(right) + '><b>' + x[0] + '</b><span>' + esc(x[1]) + '</span></li>'; }).join('') + '</ul>';
    if (o.tf) h += '<ul class="q-opts q-opts--tf' + (A ? ' is-marked' : '') + '"><li' + mark(tf === 'True') + '><span>True</span></li><li' + mark(tf === 'False') + '><span>False</span></li></ul>';
    return h;
  }

  var QA_TYPES = { names: 1, spell: 1, written: 1, roulette: 1, rapid: 1, talk: 1, alpha: 1 };
  var QA_TIME = { names: 10000, written: 11000, roulette: 11000, rapid: 6000, spell: 30000, alpha: 20000 };
  var QA_BOARD = { spell: 1, rapid: 1 };
  var SEQ = { written: 1, roulette: 1, alpha: 1 }, SEQ_N = 10;
  // Adult 18+ round types — each is its own round (not Discussion, not Bemaamoo, not Spelling
  // Bee), with its own card bank. They replace the whole round list in Adult mode (see GORDER
  // below); Regular and Kids keep today's full round list, unaffected. Flirty/cheeky, never explicit.
  var PARTY_ROUNDS = [
    { key: 'nhie', label: 'Never Have I Ever', noun: 'statement',
      rules: ['A statement goes up on the screen.', 'Everyone who\u2019s done it puts a finger down (or takes a sip).', 'No points \u2014 just confessions.'],
      help: 'One statement per line, starting "Never have I ever \u2026".' },
    { key: 'mostlikely', label: 'Most Likely To', noun: 'scenario',
      rules: ['A scenario goes up on the screen.', 'Everyone points at the person they think fits.', 'No points \u2014 majority rules, arguments encouraged.'],
      help: 'One scenario per line, starting "Most likely to \u2026".' },
    { key: 'wyr', label: 'Would You Rather', noun: 'question',
      rules: ['Two options go up on the screen.', 'Everyone picks a side and defends it.', 'No points \u2014 just good debate.'],
      help: 'One question per line: "Would you rather X or Y?"' },
    { key: 'ttal', label: 'Two Truths and a Lie', noun: 'set',
      rules: ['Three statements go up on the screen.', 'The group votes on which one is the lie.', 'No points \u2014 just good guessing.'],
      help: 'One set per line: three statements separated by " / " (which one\u2019s the lie stays between you and the room).' },
    { key: 'kmk', label: 'Kiss, Marry, Kill', noun: 'set',
      rules: ['Three names go up on the screen.', 'Everyone picks who they\u2019d kiss, marry and kill.', 'No points \u2014 chaos is the reward.'],
      help: 'One set of three names per line: "Kiss, Marry, Kill: A, B, C."' },
    { key: 'confess', label: 'Confession Box', noun: 'prompt',
      rules: ['A confession prompt goes up on the screen.', 'Share yours, or call on someone else to share theirs.', 'No points \u2014 just honesty.'],
      help: 'One prompt per line, starting "Confess: \u2026".' },
    { key: 'flags', label: 'Red Flag or Green Flag', noun: 'behaviour',
      rules: ['A behaviour goes up on the screen.', 'Everyone votes: red flag or green flag.', 'No points \u2014 just a very honest group chat.'],
      help: 'One behaviour per line, starting "Red flag or green flag: \u2026".' },
    { key: 'ratedate', label: 'Rate the Date', noun: 'scenario',
      rules: ['A date scenario goes up on the screen.', 'Everyone rates it out of 10 and says why.', 'No points \u2014 just hot takes.'],
      help: 'One scenario per line, starting "Rate this date: \u2026".' },
    { key: 'tord', label: 'Truth or Dare', noun: 'card',
      rules: ['A truth or a dare goes up on the screen.', 'Answer honestly, or do the dare.', 'No points \u2014 just nerve.'],
      help: 'One per line, starting "Truth: \u2026" or "Dare: \u2026".' },
    { key: 'yourtype', label: 'Who\u2019s Your Type', noun: 'prompt',
      rules: ['A describe-without-naming prompt goes up on the screen.', 'One person describes, everyone else guesses who they mean.', 'No points \u2014 just good gossip.'],
      help: 'One prompt per line \u2014 something to describe without naming names.' },
    { key: 'truthdrink', label: 'Truth or Drink', noun: 'question',
      rules: ['A question goes up on the screen.', 'Answer honestly, or take a drink instead \u2014 drinking is always optional, never required.', 'No points \u2014 just honesty (or not).'],
      help: 'One question per line, starting "Truth or drink: \u2026".' },
    { key: 'target', label: 'Pick Your Target', noun: 'card',
      rules: ['Each card picks its target a different way \u2014 left, right, by name, by group vote.', 'Find your person, then answer the truth or do the dare.', 'No points \u2014 just nerve (and a good memory for names).'],
      help: 'One per line, starting "Truth: \u2026" or "Dare: \u2026" \u2014 each should name how to pick the target (e.g. "Person to your right \u2014 \u2026").' }
  ];
  var PARTY = {}; PARTY_ROUNDS.forEach(function (r) { PARTY[r.key] = 1; QA_TYPES[r.key] = 1; });
  // Impostor: a secret-role deduction round, not a card round — it gets its own bespoke state
  // (H.imp) and screen view, the same way Bemaamoo does, rather than going through the generic
  // "qa" card engine. One device (the host's) is passed hand to hand for the reveal and the vote,
  // exactly like a physical party game; the shared screen only ever shows what's safe for everyone
  // to see (the category + a countdown during discussion, the full reveal only once it's over).
  var IMPOSTOR_WORDS = {
    'Afrobeats':        { word: 'Burna Boy',        impostor: 'Wizkid' },
    'Nollywood':        { word: 'Living in Bondage', impostor: 'King of Boys' },
    'Nigerian Food':    { word: 'Jollof Rice',       impostor: 'Fried Rice' },
    'Street Food':      { word: 'Suya',              impostor: 'Kebab' },
    'Soft Drinks':      { word: 'Fanta',             impostor: 'Sprite' },
    'Lagos Landmarks':  { word: 'Third Mainland',    impostor: 'Lekki-Ikoyi' },
    'Social Apps':      { word: 'Instagram',         impostor: 'Snapchat' },
    'Dating Apps':      { word: 'Tinder',            impostor: 'Hinge' },
    'Streaming':        { word: 'Netflix',           impostor: 'Showmax' },
    'Phones':           { word: 'iPhone',            impostor: 'Samsung' },
    'Sports':           { word: 'Football',          impostor: 'Basketball' },
    'Football Clubs':   { word: 'Arsenal',           impostor: 'Chelsea' },
    'Athletes':         { word: 'Messi',             impostor: 'Ronaldo' },
    'Fast Food':        { word: 'Pizza',              impostor: 'Burger' },
    'Travel':           { word: 'Airport',           impostor: 'Train Station' },
    'Beach vs Bush':    { word: 'Beach',              impostor: 'Waterfall' },
    'Music Genres':     { word: 'Afrobeats',         impostor: 'Amapiano' },
    'Instruments':      { word: 'Guitar',            impostor: 'Keyboard' },
    'Animals':          { word: 'Elephant',          impostor: 'Rhino' },
    'Big Cats':         { word: 'Lion',              impostor: 'Tiger' },
    'Drinks':           { word: 'Palm Wine',         impostor: 'Zobo' },
    'Cocktails':        { word: 'Margarita',         impostor: 'Mojito' },
    'Celebrities':      { word: 'Beyoncé',           impostor: 'Rihanna' },
    'Comedians':        { word: 'Basketmouth',       impostor: 'AY' },
    'Reality TV':       { word: 'Big Brother',       impostor: 'Love Island' },
    'Superheroes':      { word: 'Spider-Man',        impostor: 'Batman' },
    'Weddings':         { word: 'Traditional',       impostor: 'White Wedding' },
    'House Party':      { word: 'Owambe',            impostor: 'Afterparty' },
    'Professions':      { word: 'Doctor',             impostor: 'Nurse' },
    'Tech Giants':       { word: 'Google',            impostor: 'Microsoft' },
    'Cars':             { word: 'Toyota',             impostor: 'Honda' },
    'Fashion':          { word: 'Agbada',             impostor: 'Kaftan' },
    'Hair':             { word: 'Braids',             impostor: 'Locs' },
    'Board Games':      { word: 'Ludo',               impostor: 'Whot' },
    'Religions':        { word: 'Church',             impostor: 'Mosque' },
    'School Subjects':  { word: 'Mathematics',        impostor: 'Further Maths' },
    'Universities':     { word: 'UI',                 impostor: 'UNILAG' },
    'Candy':            { word: 'Chin Chin',          impostor: 'Puff Puff' },
    'Weather':          { word: 'Harmattan',          impostor: 'Rainy Season' },
    'Public Transport': { word: 'Keke',               impostor: 'Okada' }
  };
  var IMPOSTOR_CATS = Object.keys(IMPOSTOR_WORDS);
  // Menu metadata for the Game-tab quick-start grid: one short tag + one-line description per
  // round, in each mode's own GNAME. Adult's party rounds already carry a noun; everything else
  // (standard rounds, Impostor) gets its tag/desc here. Missing an entry just means a plainer card.
  var ROUND_META = {
    impostor:  { tag: 'Deduction', desc: 'Everyone gets the same word \u2014 except the Impostor. Find them before they blend in.', icon: '\uD83D\uDD75\uFE0F' },
    nhie:      { tag: 'Social',   desc: 'Confess what you\u2019ve never done \u2014 or find out who has.', icon: '\uD83D\uDE4B' },
    mostlikely:{ tag: 'Social',   desc: 'A scenario goes up. Everyone points at who fits.', icon: '\uD83D\uDC49' },
    wyr:       { tag: 'Social',   desc: 'Two options, no escaping. Pick one and defend it.', icon: '\uD83E\uDD37' },
    ttal:      { tag: 'Bluffing', desc: 'Three statements, one lie. The room has to guess which.', icon: '\uD83E\uDD2B' },
    kmk:       { tag: 'Social',   desc: 'Three names. Kiss one, marry one, kill one.', icon: '\uD83D\uDC8B' },
    confess:   { tag: 'Social',   desc: 'Anonymous-feeling confessions, read straight off the card.', icon: '\uD83D\uDD2E' },
    flags:     { tag: 'Social',   desc: 'A behaviour goes up. Red flag, green flag \u2014 the room decides.', icon: '\uD83D\uDEA9' },
    ratedate:  { tag: 'Social',   desc: 'A date scenario goes up. Rate it out of 10.', icon: '\u2B50' },
    tord:      { tag: 'Classic',  desc: 'Answer honestly, or do the dare. No backing out.', icon: '\uD83D\uDD25' },
    yourtype:  { tag: 'Guessing', desc: 'Describe someone without naming them \u2014 everyone guesses who.', icon: '\uD83C\uDFAD' },
    truthdrink:{ tag: 'Classic',  desc: 'Answer honestly, or take a drink. Drinking is always optional.', icon: '\uD83E\uDD43' },
    target:    { tag: 'Social',   desc: 'Left, right, by name, by vote \u2014 the card picks your target.', icon: '\uD83C\uDFAF' },
    talk:      { tag: 'Social',   desc: 'One topic at a time. Share your thoughts, hear each other out.', icon: '\uD83D\uDCAC' },
    names:     { tag: 'Guessing', desc: 'A clue goes up. "Hi, my name is\u2026" \u2014 answer fast for more points.', icon: '\uD83D\uDC64' },
    spell:     { tag: 'Word',     desc: 'Hear it, spell it. One shot, no retries.', icon: '\uD83D\uDC1D' },
    written:   { tag: 'Trivia',   desc: 'Ten questions, written down, revealed at the end.', icon: '\uD83D\uDCDD' },
    roulette:  { tag: 'Trivia',   desc: 'Ten questions, any topic, same rules as Written Round.', icon: '\uD83C\uDFB2' },
    rapid:     { tag: 'Trivia',   desc: 'Quickfire questions, one at a time, straight answers.', icon: '\u26A1' },
    alpha:     { tag: 'Puzzle',   desc: 'First letter, last letter, total \u2014 work out the word.', icon: '\uD83D\uDD24' },
    words:     { tag: 'Word',     desc: 'Name anything in the category \u2014 except the banned words.', icon: '\u26D4' },
    answers:   { tag: 'Survey',   desc: 'Survey says! Guess the board\u2019s most popular answers.', icon: '\uD83C\uDFAF' },
    pw:        { tag: 'Word',     desc: 'One word clue, one guess. Make them say the password.', icon: '\uD83D\uDD11' },
    bmo:       { tag: 'Word',     desc: 'Build words on a shared board, turn by turn, on your phones.', icon: '\uD83E\uDDE9' },
    star:      { tag: 'Performance', desc: 'Freestyle on the beat. The judges score every turn.', icon: '\uD83C\uDFA4' },
    race:      { tag: 'Live',     desc: 'Two letters, first team to call a real word wins the battle.', icon: '\uD83C\uDFC1' },
    nrace:     { tag: 'Live',     desc: 'Two numbers, first team with the right answer wins.', icon: '\uD83D\uDD22' },
    catchphrase:{tag: 'Live',    desc: 'Describe it before the buzzer \u2014 don\u2019t get caught holding it.', icon: '\uD83D\uDCE3' },
    lyrics:    { tag: 'Music',   desc: 'Finish the line before the beat drops.', icon: '\uD83C\uDFB5' },
    charades:  { tag: 'Live',    desc: 'Act it out \u2014 no talking, no spelling, no pointing at objects.', icon: '\uD83C\uDFAD' },
    pictionary:{ tag: 'Live',    desc: 'Draw it \u2014 no letters, no numbers, no talking. Your team guesses live.', icon: '\u270F\uFE0F' }
  };
  var ADULT_DEFAULTS_V1 = {
    nhie: [
      "Never have I ever stalked an ex’s new partner online.",
      "Never have I ever lied about my age on a date.",
      "Never have I ever ghosted someone after a great first date.",
      "Never have I ever been in love with two people at once.",
      "Never have I ever sent a text to the wrong person and panicked.",
      "Never have I ever pretended to like a gift from a partner.",
      "Never have I ever gone through a partner’s phone.",
      "Never have I ever said \"I love you\" and not meant it.",
      "Never have I ever dated someone my friends warned me about.",
      "Never have I ever had a crush on a friend’s partner.",
      "Never have I ever faked a text message to leave a bad date early.",
      "Never have I ever been caught checking out someone in front of my partner."
    ],
    mostlikely: [
      "Most likely to fall in love on a flight.",
      "Most likely to text an ex at 2am.",
      "Most likely to marry the first person who makes them laugh.",
      "Most likely to ghost someone over a bad joke.",
      "Most likely to cry at their own wedding speech.",
      "Most likely to date someone just because they’re persistent.",
      "Most likely to get back with an ex \"just this once.\"",
      "Most likely to fall for someone completely wrong for them.",
      "Most likely to overshare on a first date.",
      "Most likely to plan a whole future after one date.",
      "Most likely to stay friends with every ex.",
      "Most likely to swipe right on a dare."
    ],
    wyr: [
      "Would you rather date someone hilarious but unreliable, or boring but completely loyal?",
      "Would you rather always know when your partner is lying, or never have to lie yourself?",
      "Would you rather have a partner who’s terrible at gifts or terrible at remembering dates?",
      "Would you rather date your opposite or your mirror image?",
      "Would you rather have one great love story or several good ones?",
      "Would you rather be the one who always apologises first or never have to apologise at all?",
      "Would you rather have a partner who travels constantly or one who never leaves the house?",
      "Would you rather be too in love to think straight or never feel that way at all?",
      "Would you rather date someone famous and never have privacy, or anonymous and never be envied?",
      "Would you rather have amazing chemistry with bad timing, or perfect timing with average chemistry?",
      "Would you rather know your partner’s search history, or your partner know yours?",
      "Would you rather be with someone who spoils you or someone who challenges you?"
    ],
    ttal: [
      "I’ve been dumped over text / I’ve never cried over a breakup / I once dated two people at once by accident",
      "I’ve stalked an ex’s wedding photos / I’ve never had a crush on a coworker / I once got back with someone I swore I was done with",
      "I’ve ghosted someone after one date / I’ve never lied on a dating app / I once fell for someone I met in a group chat",
      "I’ve been proposed to and said no / I’ve never gone on a blind date / I once dated someone my parents hated",
      "I’ve kissed someone whose name I didn’t know / I’ve never had a situationship / I once drove hours for a first date",
      "I’ve pretended to be busy to avoid a date / I’ve never dated two people from the same friend group / I once said \"I love you\" first and regretted it",
      "I’ve had a partner’s parent like me more than them / I’ve never broken up with someone over text / I once chose a pet over an ex in the breakup",
      "I’ve matched with someone I already knew and didn’t tell them / I’ve never cried during a proposal / I once lied about how I met my partner to sound more interesting"
    ],
    kmk: [
      "Kiss, Marry, Kill: Rihanna, Beyoncé, Nicki Minaj.",
      "Kiss, Marry, Kill: Drake, Burna Boy, Wizkid.",
      "Kiss, Marry, Kill: your celebrity crush, your first love, your last ex.",
      "Kiss, Marry, Kill: the last three people who liked your Instagram post.",
      "Kiss, Marry, Kill: three people from this group (keep it playful).",
      "Kiss, Marry, Kill: your favourite musician, your favourite actor, your favourite athlete.",
      "Kiss, Marry, Kill: three people you’ve matched with but never met.",
      "Kiss, Marry, Kill: your type on paper, your actual type, your ex’s type."
    ],
    flags: [
      "Red flag or green flag: they want to meet your friends within the first week.",
      "Red flag or green flag: they’ve never apologised first, ever.",
      "Red flag or green flag: they still like all their ex’s old photos.",
      "Red flag or green flag: they only text after 11pm.",
      "Red flag or green flag: they call you \"bestie\" by the third date.",
      "Red flag or green flag: they want a joint Spotify account immediately.",
      "Red flag or green flag: \"my ex was crazy\" in the first conversation.",
      "Red flag or green flag: they’ve never had a relationship longer than three months and brag about it.",
      "Red flag or green flag: they introduce you as \"my friend\" after three months.",
      "Red flag or green flag: they want to split every bill exactly down the middle."
    ]
  };
  var ADULT_DEFAULTS = {
    nhie: [
      "[Mild] Never have I ever pretended to like a gift from a partner.",
      "[Mild] Never have I ever sent a text to the wrong person and panicked.",
      "[Mild] Never have I ever lied about my age on a date.",
      "[Mild] Never have I ever shown up late to a first date on purpose to seem busy.",
      "[Mild] Never have I ever stalked someone’s profile before a first date.",
      "[Mild] Never have I ever cancelled plans because I didn’t feel like getting dressed.",
      "[Mild] Never have I ever pretended to be sick to get out of a date.",
      "[Mild] Never have I ever laughed at a joke that wasn’t funny just to be polite.",
      "[Mild] Never have I ever rehearsed a conversation in my head before having it.",
      "[Mild] Never have I ever forgotten someone’s name right after they told me.",
      "[Mild] Never have I ever waited to reply to a text so I wouldn’t seem too eager.",
      "[Mild] Never have I ever pretended to know a song I’d never heard.",
      "[Mild] Never have I ever googled someone before meeting them.",
      "[Mild] Never have I ever taken way too long to pick an outfit for a date.",
      "[Mild] Never have I ever practiced what I’d say if I bumped into my ex.",
      "[Mild] Never have I ever lied about already having plans to avoid an outing.",
      "[Mild] Never have I ever pretended to be busy to avoid replying immediately.",
      "[Mild] Never have I ever double-texted and immediately regretted it.",
      "[Mild] Never have I ever told someone I was “five minutes away” when I hadn’t left the house.",
      "[Mild] Never have I ever rewritten a text message five times before sending it.",
      "[Spicy] Never have I ever ghosted someone after a great first date.",
      "[Spicy] Never have I ever been in love with two people at once.",
      "[Spicy] Never have I ever gone through a partner’s phone.",
      "[Spicy] Never have I ever dated someone my friends warned me about.",
      "[Spicy] Never have I ever had a crush on a friend’s partner.",
      "[Spicy] Never have I ever faked a text message to leave a bad date early.",
      "[Spicy] Never have I ever been caught checking out someone in front of my partner.",
      "[Spicy] Never have I ever kept talking to an ex “just in case.”",
      "[Spicy] Never have I ever lied about how I met my current partner.",
      "[Spicy] Never have I ever liked an ex’s photo and immediately unliked it.",
      "[Spicy] Never have I ever flirted with someone just to make another person jealous.",
      "[Spicy] Never have I ever pretended to be single when I wasn’t.",
      "[Spicy] Never have I ever had a partner’s parent like me more than them.",
      "[Spicy] Never have I ever matched with someone I already knew and said nothing.",
      "[Spicy] Never have I ever dated someone for the lifestyle, not the person.",
      "[Spicy] Never have I ever kissed someone to make a situation less awkward.",
      "[Spicy] Never have I ever been the reason a friendship group fell apart over a crush.",
      "[Spicy] Never have I ever pretended not to see a message so I didn’t have to answer right away.",
      "[Spicy] Never have I ever had feelings for someone I was only supposed to be “casual” with.",
      "[Spicy] Never have I ever said “we’re just friends” when we very much were not.",
      "[After Dark] Never have I ever been caught in a lie about where I actually was.",
      "[After Dark] Never have I ever sent a message I immediately wished I could unsend.",
      "[After Dark] Never have I ever had a situationship I couldn’t explain to my friends.",
      "[After Dark] Never have I ever dated two people at once without meaning to.",
      "[After Dark] Never have I ever had a secret that would change how people in this room see me.",
      "[After Dark] Never have I ever been someone’s “what could have been.”",
      "[After Dark] Never have I ever let someone believe something about me that wasn’t true.",
      "[After Dark] Never have I ever kept a relationship secret from everyone.",
      "[After Dark] Never have I ever had a close call that almost ended a relationship.",
      "[After Dark] Never have I ever been the other person in someone else’s relationship, even briefly.",
      "[After Dark] Never have I ever lied to get out of an awkward morning after.",
      "[After Dark] Never have I ever had feelings for someone I was never supposed to.",
      "[After Dark] Never have I ever had a relationship nobody in this room knows about.",
      "[After Dark] Never have I ever broken something off right before it got too real.",
      "[After Dark] Never have I ever had an almost-relationship that still crosses my mind.",
      "[After Dark] Never have I ever done something on a first date I’d never admit to my parents.",
      "[After Dark] Never have I ever had to choose between two people at the same time.",
      "[After Dark] Never have I ever let a secret slip that wasn’t mine to tell.",
      "[After Dark] Never have I ever had a version of a story I tell that isn’t quite the full truth.",
      "[After Dark] Never have I ever kept something from a partner that they really should have known."
    ],
    mostlikely: [
      "Most likely to fall in love on a flight.",
      "Most likely to text an ex at 2am.",
      "Most likely to marry the first person who makes them laugh.",
      "Most likely to ghost someone over a bad joke.",
      "Most likely to cry at their own wedding speech.",
      "Most likely to date someone just because they’re persistent.",
      "Most likely to get back with an ex “just this once.”",
      "Most likely to fall for someone completely wrong for them.",
      "Most likely to overshare on a first date.",
      "Most likely to plan a whole future after one date.",
      "Most likely to stay friends with every ex.",
      "Most likely to swipe right on a dare.",
      "Most likely to fall asleep mid-date.",
      "Most likely to show up to a date in the wrong outfit for the venue.",
      "Most likely to double-book two dates in one night.",
      "Most likely to accidentally send a message meant for someone else to the wrong person.",
      "Most likely to become famous for something ridiculous.",
      "Most likely to date two people without either one knowing.",
      "Most likely to spend their entire salary in one weekend.",
      "Most likely to get engaged after knowing someone for a month.",
      "Most likely to bring up their ex on a first date.",
      "Most likely to cry during a romance movie and deny it.",
      "Most likely to fall in love with someone they met in a group chat.",
      "Most likely to propose at the wrong moment.",
      "Most likely to get a tattoo of a partner’s name and regret it.",
      "Most likely to date their best friend’s sibling.",
      "Most likely to say “I love you” first and mean it less than they thought.",
      "Most likely to stalk a crush’s entire social media history in one sitting.",
      "Most likely to still have feelings for someone from secondary school.",
      "Most likely to plan an elaborate proposal and botch it.",
      "Most likely to end up married to someone they met at this party.",
      "Most likely to forget an anniversary.",
      "Most likely to cry happy tears at someone else’s wedding.",
      "Most likely to pick a partner based on their car.",
      "Most likely to survive a breakup by posting thirst traps.",
      "Most likely to date someone their friends secretly can’t stand.",
      "Most likely to fall for a long-distance relationship.",
      "Most likely to lie about their job to impress a date.",
      "Most likely to have a group chat dedicated entirely to their love life.",
      "Most likely to break up over a text message.",
      "Most likely to get back together with an ex at a wedding.",
      "Most likely to fake an emergency to leave a bad date.",
      "Most likely to fall in love with their therapist (hypothetically).",
      "Most likely to accidentally like an ex’s photo from three years ago.",
      "Most likely to have the messiest situationship in the room.",
      "Most likely to say yes to a destination wedding they can’t afford.",
      "Most likely to date someone purely for the Instagram pictures.",
      "Most likely to cancel a date because of the weather.",
      "Most likely to end up on a reality dating show.",
      "Most likely to be the one everyone goes to for relationship advice, despite their own chaos.",
      "Most likely to get proposed to in public and say no.",
      "Most likely to have a secret admirer in this room.",
      "Most likely to date someone from a different country they met on holiday.",
      "Most likely to pick their partner’s outfit for them.",
      "Most likely to still be in the group chat with an ex’s friends.",
      "Most likely to fall in love with someone purely over voice notes.",
      "Most likely to say “we’re taking a break” and mean forever.",
      "Most likely to have three situationships at once.",
      "Most likely to cry over a breakup playlist in traffic.",
      "Most likely to marry for the wedding, not the marriage.",
      "Most likely to confess a crush at exactly the wrong time."
    ],
    wyr: [
      "Would you rather date someone hilarious but unreliable, or boring but completely loyal?",
      "Would you rather always know when your partner is lying, or never have to lie yourself?",
      "Would you rather have a partner who’s terrible at gifts or terrible at remembering dates?",
      "Would you rather date your opposite or your mirror image?",
      "Would you rather have one great love story or several good ones?",
      "Would you rather be the one who always apologises first or never have to apologise at all?",
      "Would you rather have a partner who travels constantly or one who never leaves the house?",
      "Would you rather be too in love to think straight or never feel that way at all?",
      "Would you rather date someone famous and never have privacy, or anonymous and never be envied?",
      "Would you rather have amazing chemistry with bad timing, or perfect timing with average chemistry?",
      "Would you rather know your partner’s search history, or your partner know yours?",
      "Would you rather be with someone who spoils you or someone who challenges you?",
      "Would you rather find out a secret your partner is keeping, or keep one of your own forever?",
      "Would you rather have your ex show up to your wedding, or your partner’s ex be the officiant?",
      "Would you rather date someone who never remembers your birthday, or someone who never lets you forget theirs?",
      "Would you rather be in a relationship with no arguments but no passion, or lots of passion but constant arguments?",
      "Would you rather your partner read every text you’ve ever sent, or you read every text they’ve ever sent?",
      "Would you rather marry for money and be unhappy, or marry for love and struggle financially?",
      "Would you rather have a partner who’s always right, or one who’s always wrong but admits it?",
      "Would you rather be each other’s first love, or each other’s last?",
      "Would you rather date someone exactly like your parent, or someone the complete opposite?",
      "Would you rather have a long engagement or get married within a year of meeting?",
      "Would you rather your partner be terrible at texting but great in person, or the reverse?",
      "Would you rather have a partner who’s overly honest, or one who tells you what you want to hear?",
      "Would you rather date someone who’s broke but ambitious, or wealthy but complacent?",
      "Would you rather give up your phone for a week or let your partner read every message on it?",
      "Would you rather have your partner’s family love you more than they do, or the opposite?",
      "Would you rather be in a relationship where you always pick the restaurant, or never get a say?",
      "Would you rather date someone who cries at everything, or someone who never cries?",
      "Would you rather have a partner who’s always on time, or one who’s endlessly fun but always late?",
      "Would you rather know exactly how your relationship ends, or have no idea at all?",
      "Would you rather be with someone who’s loyal but distant, or affectionate but a little unreliable?",
      "Would you rather your relationship be public and dramatic, or private and quiet?",
      "Would you rather have one soulmate you never meet, or several good partners you do?",
      "Would you rather date someone who’s terrible with money, or terrible with time?",
      "Would you rather your partner remember every detail you’ve ever told them, or forget the awkward ones?",
      "Would you rather have a partner who never gets jealous, or one who gets a little jealous because they care?",
      "Would you rather be the one who got away, or the one who never let go?",
      "Would you rather date someone your friends love but you’re unsure about, or someone you love but your friends don’t?",
      "Would you rather have a relationship built on friendship first, or attraction first?"
    ],
    ttal: [
      "I’ve been dumped over text / I’ve never cried over a breakup / I once dated two people at once by accident",
      "I’ve stalked an ex’s wedding photos / I’ve never had a crush on a coworker / I once got back with someone I swore I was done with",
      "I’ve ghosted someone after one date / I’ve never lied on a dating app / I once fell for someone I met in a group chat",
      "I’ve been proposed to and said no / I’ve never gone on a blind date / I once dated someone my parents hated",
      "I’ve kissed someone whose name I didn’t know / I’ve never had a situationship / I once drove hours for a first date",
      "I’ve pretended to be busy to avoid a date / I’ve never dated two people from the same friend group / I once said “I love you” first and regretted it",
      "I’ve had a partner’s parent like me more than them / I’ve never broken up with someone over text / I once chose a pet over an ex in the breakup",
      "I’ve matched with someone I already knew and didn’t tell them / I’ve never cried during a proposal / I once lied about how I met my partner to sound more interesting",
      "I’ve been someone’s rebound / I’ve never had a long-distance relationship / I once cancelled a date because of the weather",
      "I’ve kept a relationship secret for months / I’ve never liked an ex’s photo by accident / I once fell for my best friend’s sibling",
      "I’ve cried in front of a date / I’ve never been proposed to in public / I once gave someone a fake number",
      "I’ve had two first dates in one day / I’ve never fallen for someone online before meeting them / I once lied about my job to impress a date",
      "I’ve stayed friends with every ex / I’ve never had a crush on a teacher or boss / I once planned a whole future after one date",
      "I’ve been caught checking someone’s phone / I’ve never had a partner propose and taken it back / I once dated someone for their car",
      "I’ve had a partner cheat on me / I’ve never cheated on anyone / I once forgave something I probably shouldn’t have",
      "I’ve fallen asleep on a date / I’ve never had a date go so badly I left early / I once texted the wrong person something I regret",
      "I’ve dated someone purely for their Instagram / I’ve never had a secret admirer / I once lied about being single",
      "I’ve been in a love triangle / I’ve never had feelings for two people at once / I once chose the wrong one on purpose",
      "I’ve had an ex show up uninvited / I’ve never had a relationship end over money / I once dated someone my friends couldn’t stand",
      "I’ve pretended an emergency to leave a bad date / I’ve never ghosted anyone / I once faked being sick to avoid someone",
      "I’ve been in a situationship for over a year / I’ve never had an almost-relationship I still think about / I once kept talking to an ex “just in case”",
      "I’ve had my photo used on a fake dating profile / I’ve never been catfished / I once lied about my age online",
      "I’ve broken up with someone the week of a trip we planned together / I’ve never cancelled a wedding / I once got cold feet at the altar, almost",
      "I’ve dated a friend’s ex / I’ve never had a friendship end over a crush / I once chose a friend over a partner",
      "I’ve had a partner read my texts without permission / I’ve never snooped through anyone’s phone / I once found something I wish I hadn’t",
      "I’ve been in love with someone who didn’t know / I’ve never confessed a crush and regretted it / I once said nothing and regretted that more",
      "I’ve had a whirlwind romance that ended as fast as it started / I’ve never had a six-month situationship / I once moved in with someone after two months",
      "I’ve lied about how long I’ve been single / I’ve never told someone I was over an ex when I wasn’t / I once used a new relationship to get over an old one",
      "I’ve had a partner’s ex message me / I’ve never messaged a partner’s ex / I once became friends with an ex’s new partner",
      "I’ve had a first kiss I regret / I’ve never had a first date I regret / I once regretted a whole relationship, honestly"
    ],
    kmk: [
      "Kiss, Marry, Kill: Rihanna, Beyoncé, Nicki Minaj.",
      "Kiss, Marry, Kill: Drake, Burna Boy, Wizkid.",
      "Kiss, Marry, Kill: your celebrity crush, your first love, your last ex.",
      "Kiss, Marry, Kill: the last three people who liked your Instagram post.",
      "Kiss, Marry, Kill: three people from this group (keep it playful).",
      "Kiss, Marry, Kill: your favourite musician, your favourite actor, your favourite athlete.",
      "Kiss, Marry, Kill: three people you’ve matched with but never met.",
      "Kiss, Marry, Kill: your type on paper, your actual type, your ex’s type.",
      "Kiss, Marry, Kill: Davido, Tiwa Savage, Asake.",
      "Kiss, Marry, Kill: Beyoncé, Adele, Rihanna.",
      "Kiss, Marry, Kill: your celebrity crush from school, your celebrity crush now, your partner’s celebrity crush.",
      "Kiss, Marry, Kill: the richest person you know, the funniest person you know, the most dramatic person you know.",
      "Kiss, Marry, Kill: your first kiss, your longest relationship, your most recent ex.",
      "Kiss, Marry, Kill: three fictional characters from your favourite show.",
      "Kiss, Marry, Kill: the last person you texted, the last person who texted you, your emergency contact.",
      "Kiss, Marry, Kill: Burna Boy, Wizkid, Davido.",
      "Kiss, Marry, Kill: your celebrity doppelgänger, your partner’s celebrity doppelgänger, a random celebrity picked by the group.",
      "Kiss, Marry, Kill: the host, the person to your left, the person to your right.",
      "Kiss, Marry, Kill: three people from a reality show everyone in the room has seen.",
      "Kiss, Marry, Kill: your celebrity crush, their celebrity crush, a celebrity you can’t stand.",
      "Kiss, Marry, Kill: three athletes you’ve heard of but don’t really follow.",
      "Kiss, Marry, Kill: a musician, an actor, a comedian — you pick which is which.",
      "Kiss, Marry, Kill: three people who have the same first name as someone in this room.",
      "Kiss, Marry, Kill: your celebrity type, your partner’s celebrity type, your best friend’s celebrity type.",
      "Kiss, Marry, Kill: three fictional villains everyone secretly likes.",
      "Kiss, Marry, Kill: the last three people you followed on social media.",
      "Kiss, Marry, Kill: your celebrity crush from ten years ago, five years ago, right now.",
      "Kiss, Marry, Kill: a pop star, a rapper, an afrobeats star.",
      "Kiss, Marry, Kill: three people in this room’s celebrity look-alikes.",
      "Kiss, Marry, Kill: the person who texts the most, the person who shows up uninvited, the person who never replies.",
      "Kiss, Marry, Kill: three characters from a movie the whole room has definitely seen.",
      "Kiss, Marry, Kill: the funniest celebrity you know of, the most good-looking, the most talented.",
      "Kiss, Marry, Kill: your celebrity crush, your friend’s celebrity crush, your partner’s celebrity crush.",
      "Kiss, Marry, Kill: three singers everyone in the room has streamed this year.",
      "Kiss, Marry, Kill: a celebrity chef, a celebrity athlete, a celebrity comedian.",
      "Kiss, Marry, Kill: three people from your university or secondary school days.",
      "Kiss, Marry, Kill: the last three celebrities mentioned in a group chat you’re in.",
      "Kiss, Marry, Kill: three people everyone in the room agrees are good-looking.",
      "Kiss, Marry, Kill: your celebrity crush, a celebrity your friends think is overrated, a celebrity you’ve never understood the hype about.",
      "Kiss, Marry, Kill: three musicians who’d perform at your dream concert."
    ],
    confess: [
      "Confess: what’s a lie you’ve told to get out of a date?",
      "Confess: have you ever liked someone your friend also liked?",
      "Confess: what’s the last thing you searched about an ex?",
      "Confess: what’s a relationship habit you know is toxic but keep doing?",
      "Confess: have you ever pretended to be over someone when you weren’t?",
      "Confess: what’s the pettiest reason you’ve ever ended things with someone?",
      "Confess: what’s the most you’ve snooped through a partner’s phone?",
      "Confess: have you ever kept talking to an ex “just in case”?",
      "Confess: what’s a secret you’ve never told a partner?",
      "Confess: what’s the real reason behind your last breakup?"
    ],
    flags: [
      "Red flag or green flag: they want to meet your friends within the first week.",
      "Red flag or green flag: they’ve never apologised first, ever.",
      "Red flag or green flag: they still like all their ex’s old photos.",
      "Red flag or green flag: they only text after 11pm.",
      "Red flag or green flag: they call you “bestie” by the third date.",
      "Red flag or green flag: they want a joint Spotify account immediately.",
      "Red flag or green flag: “my ex was crazy” in the first conversation.",
      "Red flag or green flag: they’ve never had a relationship longer than three months and brag about it.",
      "Red flag or green flag: they introduce you as “my friend” after three months.",
      "Red flag or green flag: they want to split every bill exactly down the middle.",
      "Red flag or green flag: they check your phone “just to see the time.”",
      "Red flag or green flag: they remember small details from your first conversation.",
      "Red flag or green flag: they’ve blocked every ex on every platform.",
      "Red flag or green flag: they still follow every ex on every platform.",
      "Red flag or green flag: they ask your star sign before asking your name.",
      "Red flag or green flag: they’re polite to waiters and rude to their siblings.",
      "Red flag or green flag: they plan the whole date down to the minute.",
      "Red flag or green flag: they never plan anything and expect you to.",
      "Red flag or green flag: they say “I don’t do labels” after two months.",
      "Red flag or green flag: they introduce you to their mother on the first date.",
      "Red flag or green flag: they want to know your location at all times.",
      "Red flag or green flag: they never post you on social media.",
      "Red flag or green flag: they post you on social media within the first week.",
      "Red flag or green flag: they get along better with your friends than with you.",
      "Red flag or green flag: they remember your coffee order after one date.",
      "Red flag or green flag: they’ve never been single for more than a week.",
      "Red flag or green flag: they say “trust issues” as a personality trait.",
      "Red flag or green flag: they genuinely like your cooking, even when it’s bad.",
      "Red flag or green flag: they’ve never apologised in any relationship, ever, by their own admission.",
      "Red flag or green flag: they want to go on vacation together after one month.",
      "Red flag or green flag: they always let you pick the restaurant.",
      "Red flag or green flag: they never let you pick the restaurant.",
      "Red flag or green flag: they text “wyd” at 1am and nothing else.",
      "Red flag or green flag: they remember your family members’ names.",
      "Red flag or green flag: they’ve never introduced you to a single friend.",
      "Red flag or green flag: they apologise even when it’s not their fault.",
      "Red flag or green flag: they get defensive the moment you bring up anything.",
      "Red flag or green flag: they ask thoughtful questions and actually listen to the answers.",
      "Red flag or green flag: they’ve got a whole folder of your old texts saved.",
      "Red flag or green flag: they’re still “figuring things out” with someone else while seeing you.",
      "Red flag or green flag: they show up early, every time, without being asked.",
      "Red flag or green flag: they’ve never said sorry first in any argument you’ve had.",
      "Red flag or green flag: they genuinely celebrate your wins, even the small ones.",
      "Red flag or green flag: they go quiet for days with no explanation, then act like nothing happened.",
      "Red flag or green flag: they ask about your day and remember the answer tomorrow.",
      "Red flag or green flag: they compare you to an ex, out loud, more than once.",
      "Red flag or green flag: they make plans with you weeks in advance and keep them.",
      "Red flag or green flag: they’ve never met your friends and don’t seem to want to.",
      "Red flag or green flag: they’re the same person in private as they are in public.",
      "Red flag or green flag: they keep score of who paid last time."
    ],
    ratedate: [
      "Rate this date: dinner at 9, they show up at 9:40, no apology.",
      "Rate this date: they ordered for you without asking and got it wrong.",
      "Rate this date: they brought their best friend “just to meet you.”",
      "Rate this date: candlelight and a slow playlist, then they bring up their ex.",
      "Rate this date: they planned a surprise picnic and it started raining.",
      "Rate this date: no texting back for three days, then “sorry, was busy.”",
      "Rate this date: they talked about their job the whole time, never asked about yours.",
      "Rate this date: they cried about their ex halfway through the main course.",
      "Rate this date: they showed up two hours early “to make sure the spot was good.”",
      "Rate this date: flowers that were clearly bought at a petrol station on the way."
    ],
    tord: [
      "Truth: what’s the most embarrassing thing in your search history right now?",
      "Dare: let the group read your last three text messages out loud.",
      "Truth: what’s a text you sent that you wish you could unsend?",
      "Dare: do your best impression of someone in this room.",
      "Truth: what’s the real reason your last relationship ended?",
      "Dare: call or text your crush right now and say something bold.",
      "Truth: what’s something you’d only confess after a second drink?",
      "Dare: let the group pick your next dating app bio.",
      "Truth: what’s the boldest move you’ve ever made on someone out of your league?",
      "Dare: show the group the last photo in your camera roll.",
      "Truth: what’s a deal-breaker you’ve broken for the right face?",
      "Dare: swap seats with someone and stay in character as them for one round."
    ],
    yourtype: [
      "Describe your ideal partner without naming anyone — everyone guesses who you mean.",
      "Describe your worst ex without naming them — everyone guesses the vibe.",
      "Describe your celebrity crush using only three words — everyone guesses who it is.",
      "Describe the last person you had a crush on without saying their name.",
      "Describe your dream first date without saying where it’s actually based on.",
      "Describe your type using only movie or song titles.",
      "Describe the person in this room you think is most “your type,” without pointing.",
      "Describe your most memorable ex in one sentence, no names."
    ],
    truthdrink: [
      "Truth or drink: what’s the pettiest reason you’ve ever ended things with someone?",
      "Truth or drink: what’s a lie you told on a first date that you’ve never corrected?",
      "Truth or drink: who in this room would you trust with a secret, no question asked?",
      "Truth or drink: what’s the most embarrassing thing you’ve done to get someone’s attention?",
      "Truth or drink: have you ever liked someone your friend also liked?",
      "Truth or drink: what’s the real reason behind your last breakup?",
      "Truth or drink: what’s a secret talent nobody in this room knows about?",
      "Truth or drink: what’s the worst gift you’ve ever received and pretended to love?",
      "Truth or drink: have you ever pretended to be someone you’re not to impress a date?",
      "Truth or drink: what’s the most money you’ve ever spent on impulse?",
      "Truth or drink: what’s a rumour about you that’s actually true?",
      "Truth or drink: have you ever snooped through a partner’s phone?",
      "Truth or drink: what’s the longest you’ve gone without telling someone how you feel?",
      "Truth or drink: what’s the worst advice you’ve ever given a friend about their relationship?",
      "Truth or drink: have you ever shown up somewhere uninvited?",
      "Truth or drink: what’s a habit you have that you know annoys people?",
      "Truth or drink: what’s the last thing you lied about, even a small one?",
      "Truth or drink: have you ever pretended to be sick to get out of plans?",
      "Truth or drink: what’s something you’ve done that you’d never let your parents find out about?",
      "Truth or drink: what’s the most trouble you’ve ever gotten into with a friend?",
      "Truth or drink: have you ever been caught talking about someone behind their back?",
      "Truth or drink: what’s the last text you sent that you immediately regretted?",
      "Truth or drink: what’s a secret you’ve kept from your closest friend?",
      "Truth or drink: have you ever flirted with someone to get something out of it?",
      "Truth or drink: what’s the most dramatic thing you’ve done over a relationship?",
      "Truth or drink: what’s a white lie you tell so often it feels true now?",
      "Truth or drink: have you ever gone through someone’s social media out of jealousy?",
      "Truth or drink: what’s the worst thing you’ve said about a friend’s partner, to someone else?",
      "Truth or drink: what’s something you regret not saying to someone?",
      "Truth or drink: have you ever pretended to have more money than you do?",
      "Truth or drink: what’s the most awkward date you’ve ever been on?",
      "Truth or drink: have you ever been the reason for a breakup that wasn’t yours to cause?",
      "Truth or drink: what’s a text conversation you still think about?",
      "Truth or drink: what’s the biggest exaggeration on your CV or bio?",
      "Truth or drink: have you ever taken credit for something you didn’t do?",
      "Truth or drink: what’s something petty you did that you’re still proud of?",
      "Truth or drink: have you ever pretended not to see a message for days?",
      "Truth or drink: what’s the biggest secret you’re keeping right now?",
      "Truth or drink: have you ever broken a promise you made to someone you love?",
      "Truth or drink: what’s the most you’ve ever exaggerated a story to impress people?",
      "Truth or drink: have you ever had a crush on someone completely inappropriate for the situation?",
      "Truth or drink: what’s something you’ve done for love that you now find ridiculous?",
      "Truth or drink: have you ever lied about where you were to avoid a difficult conversation?",
      "Truth or drink: what’s the last thing that made you ugly-cry?",
      "Truth or drink: have you ever been jealous of a friend’s success?",
      "Truth or drink: what’s the biggest risk you’ve taken for someone?",
      "Truth or drink: have you ever been caught in a lie by someone you were trying to impress?",
      "Truth or drink: what’s a confession you’ve never said out loud until now?",
      "Truth or drink: have you ever stayed in a relationship longer than you should have, and why?",
      "Truth or drink: what’s the most impulsive decision you’ve ever made?",
      "Truth or drink: what’s something you did as a teenager that still makes you cringe?"
    ],
    target: [
      "Truth: Person to your right — what’s one thing about them you’ve wondered but never asked?",
      "Dare: Person to your right — give them your most convincing compliment, no laughing allowed.",
      "Truth: Shortest name in the room — honest first impression of them?",
      "Dare: Call out a letter. Whoever’s name starts with it gets a slow dance with you — hum your own music.",
      "Truth: Call out a letter. Whoever’s name starts with it: what’s the last lie you told to dodge an awkward conversation?",
      "Dare: Person across from you — they pick your new nickname for the rest of the night.",
      "Truth: Two seats to your left — would you trust them with a secret? Why or why not?",
      "Dare: Shortest name in the room — give them a dramatic, over-the-top awards-show introduction.",
      "Truth: Whoever spoke right before you — what’s a compliment you’ve been meaning to give them?",
      "Dare: Two seats to your left — whisper something that sounds scandalous but is completely innocent.",
      "Truth: Person directly across from you — guess their \"type,\" based on vibes alone.",
      "Dare: Whoever spoke right before you — answer their next three questions in your most dramatic voice.",
      "Truth: Name someone whose letter-count matches today’s date — what do you respect about them?",
      "Dare: Group vote — convince the room in 30 seconds why that person should be a reality TV star.",
      "Truth: Person to your left — what’s a rumor you’ve heard about them, true or not?",
      "Dare: Person to your right — hold eye contact for 20 seconds, no laughing, no breaking.",
      "Truth: Longest name in the room — if the tables were turned, what dare would you give them?",
      "Dare: Longest name in the room — let them style your hair or pick an accessory for the rest of the game.",
      "Truth: Group vote — pick someone. Secret talent you’ve never shown off?",
      "Dare: Pick by letter-count matching your age — deliver a compliment sandwich so over-the-top it loops back around to funny.",
      "Truth: Youngest person here — what did you think of them the first time you met?",
      "Dare: Person across from you — speak only in your most dramatic movie-trailer voice until your next turn.",
      "Truth: Oldest person here — what’s a piece of advice you’d actually take from them?",
      "Dare: Whoever’s name starts with the same letter as yours — trade one accessory for the next round.",
      "Truth: First person to make eye contact with you — be honest, have you ever had a crush on someone in this room?",
      "Dare: Person to your left — let them draw something on your hand with a pen, their design.",
      "Truth: Whoever’s phone battery is lowest — what’s on your home screen wallpaper and why?",
      "Dare: Group vote — give that person a fully-clothed, 15-second dance, no touching.",
      "Truth: Person wearing the most red (or closest to it) — what’s your actual red flag?",
      "Dare: Person two to your right — do your best impression of them for ten seconds.",
      "Truth: Last person to use the bathroom — what’s the most \"them\" thing you’ve ever seen them do?",
      "Dare: Whoever’s phone battery is lowest — let them pick your caption for your next post.",
      "Truth: Pick by birthday month, closest to yours — what’s a relationship mistake you’ve made twice?",
      "Dare: Youngest person here — let them boss you around for one full round, no complaints.",
      "Truth: Person to your right — what’s something you’d only admit after a second drink, about them?",
      "Dare: Pick by shoe size closest to yours — swap one item of clothing for the rest of the game.",
      "Truth: Whoever’s sitting closest to the door — are you a flight risk in relationships? Be honest.",
      "Dare: Person across from you — give them a one-minute \"toast\" like it’s their wedding, fully improvised.",
      "Truth: Three seats to your left — what’s the real reason your last situationship ended?",
      "Dare: Whoever laughs first in the next minute — they get to pick your next dare.",
      "Truth: Name starts with a vowel — what’s a message you’ve typed and deleted before sending?",
      "Dare: Group vote — serenade that person with the first song that comes to mind, badly, on purpose.",
      "Truth: Tallest person in the room — what’s the boldest move you’ve made on someone out of your league?",
      "Dare: Person to your right — let them redo your hairstyle, no mirror allowed until it’s done.",
      "Truth: Person across from you — what’s a deal-breaker you’ve broken for the right face?",
      "Dare: Three seats to your left — tell them a two-sentence \"origin story\" for your friendship, even if you just met.",
      "Truth: Whoever laughs first in the next minute — what’s your actual type, no filter?",
      "Dare: Name starts with a vowel — they get to steal your seat for one round.",
      "Truth: Pick by shoe size, closest to yours — what’s something you do that you’d call \"a red flag but make it charming\"?",
      "Dare: Tallest person in the room — piggyback them (or let them piggyback you) across the room.",
      "Truth: Group vote — what’s the most unhinged thing you’ve done for a crush?",
      "Dare: Person across from you — confess your \"type\" out loud while maintaining a completely straight face.",
      "Truth: Person to your left — what’s a compliment that lives in your head rent-free?",
      "Dare: Pick by birthday month closest to yours — write them a one-line compliment and slide it over, no reading it aloud.",
      "Truth: Whoever texted someone most recently — what did it say, roughly?",
      "Dare: Whoever’s wearing the most red — let them pick a silly nickname to use for you the rest of the night.",
      "Truth: Last person to laugh at something you said — what’s a secret you’ve never told anyone here?",
      "Dare: Last person to use the bathroom — you have to high-five everyone in the room before sitting back down.",
      "Truth: Pick someone whose name has double letters — what’s the most embarrassing thing in your camera roll right now?",
      "Dare: Person to your left — do a 10-second \"red carpet\" strut while they announce you like a reporter.",
      "Truth: Person two to your right — what’s a green flag you didn’t appreciate until it was gone?",
      "Dare: Group vote — let that person pick a filter/face you have to make for a photo, no vetoing.",
      "Truth: Whoever’s wearing the most jewelry — what’s a compliment you fish for without admitting it?",
      "Dare: Pick someone whose name has double letters — they get to finish your sentence for your next answer.",
      "Truth: Youngest sibling in the room (or only child, if none) — what’s a habit from your family you swore you’d never pick up and did anyway?",
      "Dare: Person two to your left — attempt their signature pose or expression, on camera if allowed.",
      "Truth: Person directly behind where you’re facing — what’s your most \"unserious\" dating app opener?",
      "Dare: Whoever’s closest to the snacks — feed you one bite of something, no hands.",
      "Truth: Name starts with the same letter as yours — what’s a secret you two might actually share?",
      "Dare: Pick by who got here last — they assign you a fake job title for the night and you have to answer to it.",
      "Truth: Pick by who got here last — what’s the real reason you were late?",
      "Dare: Person across from you — hold a 15-second staring contest, loser does the next dare too.",
      "Truth: Whoever’s closest to finishing their drink — what’s something you’d do differently in your last relationship?",
      "Dare: Group vote — you have to compliment that person in three different languages (Google Translate allowed).",
      "Truth: Person to your right — what’s the nicest thing a stranger has ever said to you?",
      "Dare: Whoever’s wearing socks — let them pick your \"walk\" and you do a lap of the room with it.",
      "Truth: Group vote — what’s a rumor about yourself you’ve never corrected because it’s kind of funny?",
      "Dare: Name starts with the same letter as yours — you two do a synchronized dance move, your choice.",
      "Truth: Pick by middle name initial — what’s a love language you didn’t know you had until recently?",
      "Dare: Person to your right — let them pick a nickname that sticks for the rest of the party.",
      "Truth: Person across from you — what’s the most embarrassing thing you’ve Googled this month?",
      "Dare: Pick by zodiac sign closest to yours — swap seats with them for one full round.",
      "Truth: Whoever’s phone is face-down — what’s one notification you’d panic about right now?",
      "Dare: Whoever’s phone is face-down — they get to post one (tame, pre-approved) status on your behalf.",
      "Truth: Last person to stand up — what’s a compliment you give yourself that nobody else has to?",
      "Dare: Last person to stand up — they get to redo your pose for your next photo.",
      "Truth: Pick someone by zodiac sign closest to yours — what’s your most toxic trait, said with love?",
      "Dare: Person to your left — give them a genuine, specific compliment, no jokes allowed.",
      "Truth: Person to your left — what’s a text you’ve drafted but never sent?",
      "Dare: Group vote — you owe that person a favor of their choosing, within reason, before the night ends.",
      "Truth: Whoever’s wearing socks — what’s the weirdest thing you find attractive?",
      "Dare: Whoever has the most siblings — tell them the most dramatic thing that happened at your last job/school.",
      "Truth: Group vote — what’s a secret talent you’d only reveal here?",
      "Dare: Person to your right — let them pick your drink order for the rest of the night.",
      "Truth: Pick by who’s sitting cross-legged — what’s the most dramatic thing you’ve done over a crush?",
      "Dare: Whoever’s name has the most syllables — do their best \"entrance\" as if they just walked in for the first time.",
      "Truth: Person across from you — what’s a compliment you want but never get?",
      "Dare: Two seats to your left — trade one fun fact about yourself they didn’t know before tonight.",
      "Truth: Whoever spoke last — what’s something about you they’d never guess?",
      "Dare: Group vote — slow-dance with that person for 10 seconds, fully clothed, keep it light.",
      "Truth: Pick by who has the most siblings — what’s a habit you picked up from an ex?",
      "Dare: Person across from you — let them caption a photo of you, posted or not, their call.",
      "Truth: Person to your right — describe your ideal first date, honestly.",
      "Dare: Whoever checked their phone most recently — they design your next \"character\" for the rest of the game (accent optional).",
      "Truth: Whoever’s name has the most syllables — what’s the last thing that made you blush?",
      "Dare: Pick someone by favorite season matching yours — exchange your most-used emoji and explain why.",
      "Truth: Group vote — what’s the pettiest thing you’ve ever done in a relationship?",
      "Dare: Person to your right — they get three questions, you answer honestly, no vetoes.",
      "Truth: Person two to your left — what’s a compliment you’ve never said out loud to anyone?",
      "Dare: Whoever’s closest to the door — escort them on a dramatic \"runway walk\" back to their seat.",
      "Truth: Whoever checked their phone most recently — what’s a text that still lives in your head?",
      "Dare: Group vote — you have to end your next three sentences with \"...and that’s on period.\"",
      "Truth: Pick someone by favorite season matching yours — what’s the most impulsive thing you’ve done for someone?",
      "Dare: Person to your left — let them pick your pose for the group photo at the end of the night.",
      "Truth: Person across from you — what’s your most unserious green flag?",
      "Dare: Pick by middle initial — do a 10-second impression of a celebrity, their choice.",
      "Truth: Whoever’s closest to the snacks — what’s a secret that’s not that deep but you still haven’t told anyone?",
      "Dare: Person two to your right — give them a genuine thank-you for something small they’ve done, out loud.",
      "Truth: Group vote — final question: what’s a compliment someone here deserves that you’ve never said?",
      "Dare: Final dare, group vote — that person gets to pick the next game’s theme song, no objections."
    ]
  };
  function sq0() { return H.qa.start || 0; }
  function sqN() { var ln = (QA[H.qa.type] || []).length, st = H.qa.start || 0; return Math.max(0, Math.min(H.qa.cnt || SEQ_N, SEQ_N, ln - st)); }   // everyone answers every question, then an answer reveal

  /* =====================================================================
     SCREEN
     ===================================================================== */
  if (mode === 'screen') {
    var code = cleanCode(new URLSearchParams(location.search).get('code')) || sstore('pqt_screen_code') || newCode();
    if (code.length !== 4) code = newCode();
    sstore('pqt_screen_code', code);
    var S = null, lastSig = {}, lastView = null, prevScores = [], tileKey = null;
    var timerEnd = 0, timerRun = false, timerLeft = 0, timerTotal = 0;
    var main = $('[data-main]'), clock = $('[data-clock]');
    var audio = null;

    function beep(freq, dur, type, vol, when) {
      if (!audio) return;
      var t = audio.currentTime + (when || 0), o = audio.createOscillator(), g = audio.createGain();
      o.type = type || 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + dur + 0.05);
    }
    var FX = {
      ding: function () { beep(880, 0.25, 'sine', 0.3); beep(1320, 0.4, 'sine', 0.22, 0.12); },
      ok: function () { beep(660, 0.15, 'triangle', 0.3); beep(990, 0.25, 'triangle', 0.25, 0.1); },
      buzz: function () { beep(110, 0.7, 'sawtooth', 0.35); beep(116, 0.7, 'square', 0.12); },
      skip: function () { beep(300, 0.12, 'triangle', 0.2); },
      end: function () { beep(523, 0.18, 'square', 0.25); beep(392, 0.18, 'square', 0.25, 0.2); beep(262, 0.6, 'square', 0.25, 0.4); },
      tick: function () { beep(1000, 0.05, 'square', 0.12); },
      win: function () { [523, 659, 784, 1047].forEach(function (f, i) { beep(f, 0.3, 'triangle', 0.25, i * 0.12); }); }
    };

    function codeTxt() { $$('[data-code]').forEach(function (el) { el.textContent = code; }); }
    codeTxt();

    /* tap to start: unlocks sound and goes full screen */
    var tap = $('[data-tap]');
    if (tap) tap.querySelector('button').addEventListener('click', function () {
      try { audio = new (window.AudioContext || window.webkitAudioContext)(); FX.ok(); } catch (e) {}
      try { if (window.Beat) window.Beat.unlock(); if (window.PQTStar) window.PQTStar.preload(); } catch (e) {}
      try { var d = document.documentElement; (d.requestFullscreen || d.webkitRequestFullscreen || function () {}).call(d); } catch (e) {}
      tap.hidden = true;
    });
    document.addEventListener('dblclick', function () {
      try { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); } catch (e) {}
    });

    /* link */
    var bc = null, peer = null, idTries = 0, sinks = [], mq = null, mqOn = false, lastSeq = 0, seenFx = [];
    var pictStrokeMap = {}, pictStrokeOrder = [], pictEpoch = -1;
    function pictCtx() { var cv = document.querySelector('[data-pcanvas]'); return cv ? cv.getContext('2d') : null; }
    function pictResetStrokes() { pictStrokeMap = {}; pictStrokeOrder = []; }
    function pictRedraw() {
      var ctx = pictCtx(); if (!ctx) return;
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#fff';
      pictStrokeOrder.forEach(function (sid) {
        var pts = (pictStrokeMap[sid] || []).slice().sort(function (a, b) { return a[0] - b[0]; });
        if (pts.length < 2) return;
        ctx.beginPath(); ctx.moveTo(pts[0][1], pts[0][2]);
        for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][1], pts[i][2]);
        ctx.stroke();
      });
    }
    function reply(m) {
      if (bc) try { bc.postMessage(m); } catch (e) {}
      sinks.forEach(function (c) { try { if (c.open) c.send(m); } catch (e) {} });
    }
    var curHid = '';
    function onMsg(m, old) {
      if (!m || typeof m !== 'object') return;
      if (m.t === 'state') { follow(m.b, BUILD); if (m.hid && m.hid !== curHid) { if (old && curHid) return; curHid = m.hid; lastSeq = 0; } if (m.seq && m.seq <= lastSeq) { if (m.seq === lastSeq) reply({ t: 'ack' }); return; } if (m.seq) lastSeq = m.seq; apply(m.s); reply({ t: 'ack' }); }
      else if (m.t === 'fx') {
        if (m.id) { if (seenFx.indexOf(m.id) > -1) return; seenFx.push(m.id); if (seenFx.length > 60) seenFx.shift(); } if (m.fx === 'splash') { showSplash(m.text, m.sub); FX.ding(); return; } if (FX[m.fx]) FX[m.fx](); if (m.fx === 'buzz' && m.bigX) bigX(); }
      else if (m.t === 'ping') reply({ t: 'ack' });
      else if (m.t === 'draw') {
        if (pictEpoch === -1 && m.ep != null) pictEpoch = m.ep;
        if (m.op === 'clear') { pictEpoch = m.ep != null ? m.ep : pictEpoch + 1; pictResetStrokes(); pictRedraw(); }
        else if (m.ep !== pictEpoch) { /* stray message from a stale word/epoch — ignore */ }
        else if (m.op === 'undo') { if (m.sid != null) { delete pictStrokeMap[m.sid]; var oi = pictStrokeOrder.indexOf(m.sid); if (oi > -1) pictStrokeOrder.splice(oi, 1); } pictRedraw(); }
        else if (m.op === 'start') { if (!pictStrokeMap[m.sid]) { pictStrokeMap[m.sid] = []; pictStrokeOrder.push(m.sid); } pictStrokeMap[m.sid].push([m.seq || 0, m.x, m.y]); pictRedraw(); }
        else if (m.op === 'pt') { if (!pictStrokeMap[m.sid]) { pictStrokeMap[m.sid] = []; pictStrokeOrder.push(m.sid); } pictStrokeMap[m.sid].push([m.seq || 0, m.x, m.y]); pictRedraw(); }
        else if (m.op === 'end') { /* strokes are already committed incrementally above */ }
      }
    }
    function startMQ() {
      if (mq) mq.end();
      var base = TOPIC + code + '/';
      mq = mqLink({
        will: { topic: base + 'screen', payload: { on: false } },
        onConnect: function (cl) { cl.subscribe([base + 'state', base + 'fx']); cl.publish(base + 'screen', JSON.stringify({ on: true, at: Date.now() }), { retain: true }); },
        onMessage: function (t, m, u, old) { onMsg(m, old); },
        onState: function (on) { mqOn = on; setNet(); }
      });
    }
    function startBC() {
      if (!('BroadcastChannel' in window)) return;
      if (bc) bc.close();
      bc = new BroadcastChannel(PREFIX + code);
      bc.onmessage = function (e) { onMsg(e.data); };
      bc.postMessage({ t: 'hello' });
    }
    function startPeer() {
      if (!window.Peer) return;
      if (peer) try { peer.destroy(); } catch (e) {}
      peer = new window.Peer(PREFIX + code, { debug: 0 });
      peer.on('open', function () { idTries = 0; setNet('ready'); });
      peer.on('connection', function (c) {
        sinks.push(c);
        c.on('data', onMsg);
        c.on('open', function () { c.send({ t: 'hello' }); });
        c.on('close', function () { sinks = sinks.filter(function (x) { return x !== c; }); });
      });
      peer.on('disconnected', function () { setNet('retry'); setTimeout(function () { try { peer.reconnect(); } catch (e) { startPeer(); } }, 1500); });
      peer.on('error', function (err) {
        if (err && err.type === 'unavailable-id') {
          idTries++;
          if (idTries > 3) { code = newCode(); sstore('pqt_screen_code', code); codeTxt(); startBC(); startMQ(); lastSig = {}; render(); idTries = 0; }
          setTimeout(startPeer, 2500);
        } else if (err && /network|server-error|socket/.test(err.type)) { setNet('retry'); setTimeout(startPeer, 4000); }
      });
    }
    var peerOn = false;
    function setNet(s) { if (s === 'ready') peerOn = true; else if (s) peerOn = false; var el = $('[data-net]'); if (el) el.textContent = (mqOn || peerOn) ? 'Online' : 'Connecting…'; }
    startBC(); startMQ(); startPeer();
    if (!window.Peer) setNet('local');

    /* render */
    function sig(o) { return JSON.stringify(o); }
    function apply(s) {
      S = s;
      var tagEl = $('[data-tag]'); if (tagEl) tagEl.textContent = (s.title && s.title !== 'People, Quests & Triumphs') ? s.title : 'People, Quests & Triumphs';
      paintPause(); paintBox();
      var t = s.timer || {};
      timerTotal = t.total || 0; timerRun = !!t.running; timerLeft = t.remaining || 0;
      timerEnd = Date.now() + timerLeft;
      render();
    }
    function teamsSorted() { return S.teams.map(function (t, i) { return { t: t, i: i }; }).sort(function (a, b) { return b.t.score - a.t.score; }); }
    function render() {
      var v = S ? S.view : 'join';
      var data;
      if (v === 'lobby') data = { teams: S.teams.map(function (t) { return [t.name, t.color]; }), title: S.title, n: S.rounds };
      else if (v === 'rounds') data = { plan: S.plan };
      else if (v === 'scores') data = { teams: S.teams };
      else if (v === 'ranking') data = { teams: S.teams };
      else if (v === 'words') data = { w: S.words, team: S.teams[S.words.team] || null };
      else if (v === 'answers') data = { f: S.feud, teams: S.teams.map(function (t) { return t.name; }) };
      else if (v === 'intro') data = { r: S.round, n: S.rounds, rt: S.roundType, teams: S.teams.map(function (t) { return [t.name, t.color]; }), w: S.words.team };
      else if (v === 'turn' || v === 'turnend') data = { w: S.words, team: S.teams[S.words.team] || null };
      else if (v === 'winner') data = { teams: S.teams };
      else if (v === 'fm') data = { fm: S.fm };
      else if (v === 'qa') data = { qa: S.qa, teams: S.teams.map(function (t) { return t.name; }) };
      else if (v === 'star') data = { st: S.star };
      else if (v === 'race') data = { race: S.race };
      else if (v === 'nrace') data = { nrace: S.nrace };
      else if (v === 'catchphrase') data = { catchphrase: S.catchphrase };
      else if (v === 'pw') data = { pw: S.pw };
      else if (v === 'charades') data = { cha: S.cha };
      else if (v === 'pictionary') data = { pict: S.pict };
      else if (v === 'bmo') data = { bmo: S.bmo };
      else data = {};
      var sg = v + sig(data);
      if (sg === lastSig.v) return;
      lastSig.v = sg;
      var changed = v !== lastView;
      if (v === 'answers' && !changed && S.feud && S.feud.key === tileKey) { updateFeud(); return; }
      var html = VIEWS[v] ? VIEWS[v]() : VIEWS.join();
      main.innerHTML = '<div class="sc-view' + (changed ? '' : ' sc-view--same') + '">' + html + '</div>';
      if (!changed) main.firstChild.style.animation = 'none';
      fitQ(main);
      if (v === 'answers') { tileKey = S.feud && S.feud.key; updateFeud(true); }
      fitStage(); setTimeout(fitStage, 650);
      if (window.PQTStar) { var stp = v === 'star' && S.star && S.star.phase === 'play'; if (stp) { var sh = $('[data-sst]', main); if (sh) window.PQTStar.mount(sh, { key: S.star.seed, team: S.star.team, preset: S.star.preset, bpm: S.star.bpm, level: S.star.level, bars: S.star.bars, seed: S.star.seed }); } else window.PQTStar.stop(); }
      if (v === 'scores') {
        $$('.sc-score', main).forEach(function (el, i) { if (prevScores[i] != null && S.teams[i] && S.teams[i].score > prevScores[i]) el.classList.add('is-bump'); });
      }
      if (S) prevScores = S.teams.map(function (t) { return t.score; });
      lastView = v;
      raceFrame(v);
      tickClock(true);
    }
    function raceFrame(v) {
      var f = document.querySelector('.sc-raceframe'), src = v === 'race' && S && S.race && S.race.room ? '/pqt/wordrace/screen/?embed=1&c=' + encodeURIComponent(S.race.room) : '';
      if (!src) { if (f) f.remove(); } else if (!(f && f.getAttribute('data-src') === src)) { if (f) f.remove(); f = document.createElement('iframe'); f.className = 'sc-raceframe'; f.title = 'Word Race'; f.setAttribute('data-src', src); f.src = src; f.allow = 'fullscreen'; document.body.appendChild(f); }
      var f2 = document.querySelector('.sc-nraceframe'), src2 = v === 'nrace' && S && S.nrace && S.nrace.room ? '/pqt/numberrace/screen/?embed=1&c=' + encodeURIComponent(S.nrace.room) : '';
      if (!src2) { if (f2) f2.remove(); } else if (!(f2 && f2.getAttribute('data-src') === src2)) { if (f2) f2.remove(); f2 = document.createElement('iframe'); f2.className = 'sc-raceframe sc-nraceframe'; f2.title = 'Number Race'; f2.setAttribute('data-src', src2); f2.src = src2; f2.allow = 'fullscreen'; document.body.appendChild(f2); }
      var f3 = document.querySelector('.sc-cpframe'), src3 = v === 'catchphrase' && S && S.catchphrase && S.catchphrase.room ? '/pqt/catchphrase/screen/?embed=1&c=' + encodeURIComponent(S.catchphrase.room) : '';
      if (!src3) { if (f3) f3.remove(); } else if (!(f3 && f3.getAttribute('data-src') === src3)) { if (f3) f3.remove(); f3 = document.createElement('iframe'); f3.className = 'sc-raceframe sc-cpframe'; f3.title = 'Catchphrase'; f3.setAttribute('data-src', src3); f3.src = src3; f3.allow = 'fullscreen'; document.body.appendChild(f3); }
    }
    var VIEWS = {
      race: function () { return '<div class="sc-intro"><p class="sc-intro__r">Word Race</p><h1 class="sc-intro__t">Loading…</h1></div>'; },
      nrace: function () { return '<div class="sc-intro"><p class="sc-intro__r">Number Race</p><h1 class="sc-intro__t">Loading…</h1></div>'; },
      catchphrase: function () { return '<div class="sc-intro"><p class="sc-intro__r">Catchphrase</p><h1 class="sc-intro__t">Loading…</h1></div>'; },
      bmo: function () {
        var b = S.bmo;
        if (!b || !b.on) return '<div class="sc-intro"><p class="sc-intro__r">Bemaamoo</p><h1 class="sc-intro__t">Loading…</h1></div>';
        if (b.dictStatus !== 'ready') return '<div class="sc-intro"><p class="sc-intro__r">' + esc(b.catName || 'Bemaamoo') + '</p><h1 class="sc-intro__t">Loading the word list…</h1></div>';
        var t = S.teams[b.turn] || {};
        var turnLine = b.done ? '<span class="bmo-turn">Round finished</span>' : '<span class="bmo-turn" style="--c:' + esc(t.color || '#999') + '"><i></i>' + esc(t.name || '') + '’s turn</span>';
        return '<div class="sc-bmo"><p class="sc-bmo-cat">' + esc(b.catName || '') + '</p><div class="bmo-head">' + turnLine + '</div><div class="bmo-wrap">' + bmoBoardHTML(b.R, function (p) { return (S.teams[p] || {}).color || '#999'; }, function (p) { return (S.teams[p] || {}).name || ''; }) + '</div></div>';
      },
      impostor: function () {
        var im = S.imp;
        if (!im) return '<div class="sc-intro"><p class="sc-intro__r">Impostor</p><h1 class="sc-intro__t">Loading…</h1></div>';
        if (im.phase === 'reveal') return '<div class="sc-intro"><p class="sc-intro__r">Impostor \u00b7 ' + esc(im.cat) + '</p><h1 class="sc-intro__t">Passing the phone\u2026</h1><p class="sc-intro__sub">Shh \u2014 everyone\u2019s seeing their role. Nothing to see here yet.</p></div>';
        if (im.phase === 'discuss') return '<div class="sc-imp"><p class="sc-intro__r">Impostor \u00b7 ' + esc(im.cat) + '</p><h1 class="sc-imp__h">DISCUSS</h1><p class="sc-intro__sub">Share words related to the category.<br>The Impostor is hiding among you.</p><div class="sc-imp__timer" data-ringnum></div></div>';
        if (im.phase === 'vote') return '<div class="sc-intro"><p class="sc-intro__r">Impostor \u00b7 ' + esc(im.cat) + '</p><h1 class="sc-intro__t">VOTE</h1><p class="sc-intro__sub">The room is voting, one at a time, on the host\u2019s device.</p></div>';
        // result
        return '<div class="sc-imp sc-imp--result"><p class="sc-intro__r">Impostor \u00b7 ' + esc(im.cat) + '</p><h1 class="sc-imp__h">' + (im.caught ? 'CAUGHT!' : 'GOT AWAY WITH IT') + '</h1><p class="sc-intro__sub">The room voted out <b>' + esc(im.elimName || 'nobody') + '</b>. The Impostor was <b>' + esc(im.impName) + '</b>.</p><div class="sc-imp__words"><span>Word</span><b>' + esc(im.word) + '</b><span>Impostor had</span><b>' + esc(im.impWord) + '</b></div></div>';
      },
      join: function () {
        return '<div class="sc-join"><div class="card card--white sc-join__card"><p class="eyebrow" style="color:#555">Screen code</p><div class="sc-join__code" data-code>' + esc(code) + '</div></div>' +
          '<div><p class="sc-join__lead">On your phone or laptop, open</p><p class="sc-join__url">blaccuniversal.com/pqt/host</p>' +
          '<ul class="sc-join__steps"><li><b>1.</b> Type the code you see here.</li><li><b>2.</b> Tap Connect. This screen follows the host.</li><li><b>3.</b> Double-click or tap the screen for full screen.</li></ul></div></div>';
      },
      lobby: function () {
        var teams = S.teams.length ? '<div class="sc-lobby__teams"><p class="sc-lobby__teamslbl">' + (S.mode === 'adult' ? 'Players' : 'Teams') + ' playing</p><p class="sc-lobby__teamsrow">' + S.teams.map(function (t, i) { return '<span class="sc-lobby__teamitem">' + (i ? '<i class="sc-lobby__dot">·</i>' : '') + esc(t.name) + '</span>'; }).join('') + '</p></div>' : '';
        return '<div class="sc-lobby"><div class="sc-lobby__logo"><img class="pq-logo" src="/assets/pqt/pqt-logo.png" alt="PQT · People, Quests &amp; Triumphs · MMXXIV" width="1400" height="298"></div>' + teams + '</div>';
      },
      rounds: function () {
        var items = (S.plan || []).map(function (g, i) { return '<li class="sc-rounds__item"><b class="sc-rounds__no">' + ('0' + (i + 1)).slice(-2) + '</b><span class="sc-rounds__name">' + esc(GNAME[g] || g) + '</span></li>'; }).join('');
        return '<div class="sc-lobby sc-rounds"><p class="sc-rounds__label">Rounds tonight</p><ol class="sc-rounds__list">' + items + '</ol></div>';
      },
      scores: function () {
        return '<div class="sc-scores">' + S.teams.map(function (t) {
          return '<div class="card sc-score" style="--c:' + t.color + '"><div class="sc-score__name">' + esc(t.name) + '</div><div class="sc-score__pts">' + t.score + '</div>' + (t.rounds && t.rounds.length ? '<div class="sc-score__bd">' + t.rounds.map(function (v, r) { return '<span><em>R' + (r + 1) + '</em>' + (v == null ? '–' : v) + '</span>'; }).join('') + (t.pen ? '<span class="is-pen"><em>Pen</em>' + t.pen + '</span>' : '') + '</div>' : '') + (t.strikes ? '<div class="sc-score__x">' + new Array(t.strikes + 1).join('✕') + '</div>' : '') + '</div>';
        }).join('') + '</div>';
      },
      ranking: function () {
        var rows = teamsSorted(), rank = 0, last = null;
        return '<div class="sc-lb' + (rows.length > 8 ? ' sc-lb--many' : '') + '"><div class="sc-lb__head"><span>Rank</span><span>Team</span><span>Points</span></div>' +
          rows.map(function (r, k) {
            if (r.t.score !== last) { rank = k + 1; last = r.t.score; }
            return '<div class="sc-lb__row" style="--c:' + r.t.color + ';animation-delay:' + (k * 0.08) + 's"><span class="sc-lb__rank">#' + rank + '</span><span class="sc-lb__team"><i></i><span>' + esc(r.t.name) + '</span></span><span class="sc-lb__pts">' + r.t.score + '</span></div>';
          }).join('') + '</div>';
      },
      agenda: function () {
        var a = S.agenda;
        if (!a || !a.n) return '<div class="sc-intro"><p class="sc-intro__r">Agenda</p><h1 class="sc-intro__t" style="font-size:6vh">No items yet</h1></div>';
        return '<div class="sc-intro sc-agenda"><p class="sc-intro__r">Agenda · ' + (a.idx + 1) + ' of ' + a.n + '</p><h1 class="sc-intro__t sc-agenda__t">' + esc(a.title || '') + '</h1>' +
          (a.time ? '<p class="sc-agenda__time">' + esc(a.time) + '</p>' : '') +
          (a.lines && a.lines.length ? '<ul class="sc-intro__rules sc-agenda__list">' + a.lines.map(function (l) { return '<li><span>' + esc(l) + '</span></li>'; }).join('') + '</ul>' : '') + '</div>';
      },
      words: function () {
        var w = S.words, t = S.teams[w.team] || { name: 'Team', color: '#fff' };
        var C = 2 * Math.PI * 46;
        return '<div class="sc-words"><div class="sc-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="5"/><circle data-ring cx="50" cy="50" r="46" fill="none" stroke="' + '#ff6a2b' + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="0"/></svg><div class="sc-ring__num" data-ringnum>' + fmtT(timerRun ? timerEnd - Date.now() : timerLeft) + '</div></div>' +
          '<div><div class="sc-words__team" style="--c:' + t.color + '"><i></i>' + esc(t.name) + '</div><div class="sc-words__title">All Except These Ones</div>' +
          '<div class="sc-tally"><div class="card card--o"><b>' + w.correct + '</b><span>Correct</span></div><div class="card"><b>' + w.skipped + '</b><span>Skipped</span></div><div class="card"><b>' + w.buzzed + '</b><span>Buzzed</span></div></div>' +
          '<div class="sc-stream">' + (w.stream || []).map(function (s) { return '<span class="' + s[1] + '">' + esc(s[0]) + '</span>'; }).join('') + '</div></div></div>';
      },
      intro: function () {
        var QR = {
          names: ['A vague description of a famous person or thing appears.', 'Respond with “Hi, my name is…” and the answer.', 'Give as many answers as you can within 10 seconds.'],
          spell: ['Pick a number. Delegate a player to spell.', 'You’ll hear the word, its meaning and an example.', 'You get only one shot at spelling.'],
          written: ['Ten questions: science, art, business, tech, geography and more.', 'Each question gets 11 seconds, starting once it’s been read aloud. Write your answers down.', 'Answers are revealed at the end of the round.'],
          roulette: ['Ten questions, any topic.', 'Each question gets 11 seconds, starting once it’s been read aloud. Write your answers down.', 'Answers are revealed at the end of the round.'],
          rapid: ['Pick a number. The question behind it is read to you.', 'Answer within 6 seconds of the question being read.', 'Try as many times as you can within your time.'],
          talk: ['A topic goes up on the screen.', 'Share your thoughts. Hear each other out.', 'No points, just good conversation.'],
          alpha: ['Every team answers every puzzle: first letter, total, length and last letter, plus a clue. A = 1 … Z = 26.', 'Each puzzle gets 20 seconds. Write it down, or answer on your phone.', 'Answers are revealed at the end of the round.'],
          star: ['One rapper per team, one turn each.', 'Follow the ball. Land the rhyme on the fourth beat of every bar.', 'The judges score every turn.'],
          race: ['Two letters spin, then stop: one to start the word, one to end it.', 'First team to call a real word that fits wins the battle.', 'Bangarang: three battles. 1v1: first to win two. 3 points per battle won. Champion 3 game points, runner-up 2, every other team 1.'],
          nrace: ['A countdown — 5, 4, 3, 2, 1 — then two numbers appear.', 'First team to call the right answer (the host’s chosen operation on both numbers) wins the battle.', 'Bangarang: three battles. 1v1: first to win two. 3 points per battle won. Champion 3 game points, runner-up 2, every other team 1.'],
          pw: ['Ten letters light up, one at a time. Each one starts a hidden word.', 'The describer gives a one-word clue. The guesser names the word.', 'Each letter lasts 10 seconds. Every word guessed is a point.'],
          bmo: ['Teams take turns adding one word to a shared board. Answer on your phone.', 'A word scores its length, plus bonuses: Maverick, Concord and Regen.', 'No time to answer? The turn is skipped and play moves on.'],
          charades: ['One actor per turn. Act it out — no talking, no spelling, no pointing at objects.', 'Your team shouts guesses. Get it right, tap ✓ and the next word comes up.', 'One continuous timer per turn, set by the host (up to 10 minutes). Every word guessed is a point.'],
          pictionary: ['One artist per turn, drawing on the host phone — it shows live on this screen.', 'No talking, no writing letters or numbers, no gestures. Only drawing.', 'Your team shouts guesses. Get it right, tap ✓ and the next word comes up.']
        };
        PARTY_ROUNDS.forEach(function (r) { QR[r.key] = r.rules; });
        if (S.roundType === 'lyrics') return '<div class="sc-intro sc-intro--hold"><p class="sc-intro__r">Round ' + (S.round || 1) + (S.rounds ? ' of ' + S.rounds : '') + ' · Finish The Lyrics</p><h1 class="sc-intro__t">Use Presentation</h1><p class="sc-intro__sub">Interface is getting curated.</p>' + (S.lyr ? '<div class="sc-chips" style="margin-top:5vh"><span class="sc-chip"><i style="background:' + S.lyr.color + '"></i>' + (S.lyr.res != null ? (S.lyr.res ? (S.lyr.pv === 1 ? 'Bonus point · ' : 'Point · ') + esc(S.lyr.res) : 'Nobody got it') : (S.lyr.bonus ? 'Bonus · ' : '') + esc(S.lyr.team) + ' · you’re up') + '</span></div>' : '') + '</div>';
        if (QR[S.roundType]) {
          var NM = { names: 'Hi, My Name Is…', spell: 'Spelling Bee', written: 'Written Round', roulette: 'Roulette', rapid: 'Rapid Fire', talk: 'Discussion', alpha: 'AlphaSum', star: 'Superstar', race: 'Word Race', nrace: 'Number Race', pw: 'Password', bmo: 'Bemaamoo', charades: 'Charades', pictionary: 'Pictionary' };
          PARTY_ROUNDS.forEach(function (r) { NM[r.key] = r.label; });
          return '<div class="sc-intro"><p class="sc-intro__r">Round ' + (S.round || 1) + (S.rounds ? ' of ' + S.rounds : '') + '</p><h1 class="sc-intro__t">' + NM[S.roundType] + '</h1>' +
            '<ol class="sc-intro__rules">' + QR[S.roundType].map(function (r, i) { return '<li style="animation-delay:' + (0.35 + i * 0.15) + 's"><b>0' + (i + 1) + '</b>' + esc(r) + '</li>'; }).join('') + '</ol>' +
            (S.phones ? '<div class="sc-phj"><span>Answer on your phone</span><b>blaccuniversal.com/pqt/play</b><em>' + esc(S.code) + '</em></div>' : '') + '</div>';
        }
        var isW = S.roundType === 'words';
        var rules = isW ? ['One clue giver per team, against the clock.', 'Describe the word. Don’t say it, or any banned word.', 'Every word guessed is a point. A buzz costs one.']
                        : ['One team at a time answers the same questions against the clock.', 'Right answers show on the board with their points. An answer another team already gave scores nothing.', 'Each team’s answers are recapped after their turn. At the end, every answer is revealed.'];
        return '<div class="sc-intro"><p class="sc-intro__r">Round ' + (S.round || 1) + (S.rounds ? ' of ' + S.rounds : '') + '</p><h1 class="sc-intro__t">' + (isW ? 'All Except These Ones' : 'Quests Feud') + '</h1>' +
          '<ol class="sc-intro__rules">' + rules.map(function (r, i) { return '<li style="animation-delay:' + (0.35 + i * 0.15) + 's"><b>0' + (i + 1) + '</b>' + esc(r) + '</li>'; }).join('') + '</ol>' +
          '<p class="sc-intro__teams">' + S.teams.map(function (t, i) { return '<span class="sc-intro__teamitem">' + (i ? '<i class="sc-intro__dot">·</i>' : '') + esc(t.name) + '</span>'; }).join('') + '</p></div>';
      },
      turn: function () {
        var t = S.teams[S.words.team] || { name: 'Team', color: '#fff' };
        return '<div class="sc-turn" style="--c:' + t.color + '"><p class="sc-intro__r">Up next</p><h1 class="sc-turn__team"><i></i>' + esc(t.name) + '</h1><p class="sc-turn__sub">Clue giver, take the host phone. Everyone else: get ready.</p><p class="sc-turn__time">' + fmtT(timerTotal) + '</p></div>';
      },
      turnend: function () {
        var w = S.words, t = S.teams[w.team] || { name: 'Team', color: '#fff' };
        return '<div class="sc-turn" style="--c:' + t.color + '"><p class="sc-intro__r">' + (w.why === 'ended' ? 'Turn ended' : 'Time’s up') + '</p><h1 class="sc-turn__team"><i></i>' + esc(t.name) + '</h1>' +
          '<div class="sc-tally sc-tally--big"><div class="card card--o"><b>' + (w.pts >= 0 ? '+' : '') + w.pts + '</b><span>Points this turn</span></div><div class="card"><b>' + w.correct + '</b><span>Correct</span></div><div class="card"><b>' + w.skipped + '</b><span>Skipped</span></div><div class="card"><b>' + w.buzzed + '</b><span>Buzzed</span></div></div>' +
          '<div class="sc-stream">' + (w.stream || []).map(function (s) { return '<span class="' + s[1] + '">' + esc(s[0]) + '</span>'; }).join('') + '</div></div>';
      },
      winner: function () {
        var r = teamsSorted(), top = r[0] ? r[0].t : null;
        var order = [r[1], r[0], r[2]];
        var pod = order.map(function (x, k) {
          if (!x) return '<div class="sc-pod sc-pod--empty"></div>';
          var place = k === 1 ? 1 : k === 0 ? 2 : 3;
          return '<div class="sc-pod sc-pod--' + place + '" style="--c:' + x.t.color + '"><span class="sc-pod__name">' + esc(x.t.name) + '</span><span class="sc-pod__pts">' + x.t.score + '</span><div class="sc-pod__block"><b>' + place + '</b></div></div>';
        }).join('');
        var conf = ''; for (var i = 0; i < 70; i++) conf += '<i style="left:' + (Math.random() * 100).toFixed(1) + '%;animation-delay:' + (Math.random() * 3).toFixed(2) + 's;animation-duration:' + (3 + Math.random() * 3).toFixed(2) + 's;background:' + ['#ff6a2b', '#f3f3f3', '#f2b23a', '#e2461c'][i % 4] + '"></i>';
        return '<div class="sc-win"><div class="sc-confetti" aria-hidden="true">' + conf + '</div><p class="sc-intro__r">Champions</p><h1 class="sc-win__t">' + esc(top ? top.name : '') + '</h1><div class="sc-podium">' + pod + '</div></div>';
      },
      fm: function () {
        var f = S.fm; if (!f) return '';
        function tiles(n, show, cls) { var h = '<div class="sc-fmb' + (cls || '') + '">'; for (var i = 0; i < n; i++) { var s = show[i]; h += '<div class="sc-fmb__t' + (s ? ' is-on' + (s.hl ? ' is-hl' : '') : '') + '"><span class="sc-fmb__n">' + (i + 1) + '</span>' + (s ? '<b>' + esc(s.a) + '</b><em>' + s.p + '</em>' + (s.by ? '<small>' + esc(s.by) + '</small>' : '') : '') + '</div>'; } return h + '</div>'; }
        if (f.phase === 'ready') return '<div class="sc-qa"><p class="sc-intro__r">Quests Feud · ' + esc(f.team) + ', you’re up</p><p class="sc-fm__sub">' + pl(f.n, 'question') + ' · 40 seconds</p><ol class="sc-fmq">' + (f.qs || []).map(function (q, i) { return '<li style="animation-delay:' + (0.3 + i * 0.35) + 's"><b>' + (i + 1) + '</b><span>' + esc(q) + '</span></li>'; }).join('') + '</ol></div>';
        if (f.phase === 'answer') {
          var show = {}; if (f.hit) show[f.hit.i] = { a: f.hit.a, p: f.hit.p, hl: 1 };
          var msg = f.msg === 'taken' ? '<div class="sc-fm__msg is-warn">Already given by ' + esc(f.takenBy) + ' · no points</div>' : f.msg === 'miss' ? '<div class="sc-fm__msg is-miss">Not on the board</div>' : f.msg === 'pass' ? '<div class="sc-fm__msg is-miss">Pass</div>' : '';
          return '<div class="sc-qa"><div class="sc-qa__top"><p class="sc-intro__r">Quests Feud · ' + esc(f.team) + ' · ' + (f.qi + 1) + ' of ' + f.n + '</p><span class="sc-qa__timer" data-ringnum></span></div><p class="sc-qa__q" style="margin-top:2vh">' + esc(tie(f.q)) + '</p>' + tiles(f.na, show) + msg + '</div>';
        }
        if (f.phase === 'recap') return '<div class="sc-qa"><p class="sc-intro__r">' + esc(f.team) + '’s answers</p><div class="sc-fmr">' + f.items.map(function (it, i) { return '<div class="sc-fmr__r' + (it ? ' is-on' + (it.miss ? ' is-miss' : '') : '') + '"><span class="sc-fmr__q">' + esc(it ? it.q : f.qs[i]) + '</span><b>' + (it ? (it.taken ? esc(it.tbA) + '<small>' + esc(it.tbBy) + ' said it first · no points</small>' : it.out ? 'Out of time' : it.pass ? 'Passed' : it.miss ? 'Not on the board' : esc(it.a)) : '') + '</b><em>' + (it ? it.p : '') + '</em></div>'; }).join('') + '</div><p class="sc-fmr__tot">Total <b>' + f.total + '</b></p></div>';
        if (f.phase === 'final') return '<div class="sc-qa"><p class="sc-intro__r">All the answers · ' + (f.rq + 1) + ' of ' + f.n + '</p><p class="sc-qa__q" style="margin-top:2vh">' + esc(tie(f.q)) + '</p>' + tiles(f.all.length, f.all, ' sc-fmb--all') + '</div>';
        return '<div class="sc-qa"><p class="sc-intro__r">Quests Feud · round totals</p><div class="sc-fm sc-fm--tot" style="margin-top:5vh">' + (f.totals || []).map(function (r, i) { return '<div class="sc-fm__r' + (i === 0 ? ' is-top' : '') + '"><b>' + (i + 1) + '</b><span>' + esc(r.team) + '</span><em>' + r.p + '</em></div>'; }).join('') + '</div></div>';
      },
      star: function () {
        var st = S.star; if (!st) return '';
        var info = esc(st.beatName) + ' · ' + st.bpm + ' BPM · ' + st.bars + ' bars · ' + esc(st.levelName);
        if (st.phase === 'play') return '<div class="sc-star" data-sst></div>';
        if (st.phase === 'done') return '<div class="sc-turn"><p class="sc-intro__r">Superstar · time’s up</p><h1 class="sc-turn__team">' + esc(st.team) + '</h1><p class="sc-turn__sub">' + (st.score != null ? '<b class="sc-star__pts">+' + st.score + '</b> points from the judges' : 'The judges are scoring…') + '</p></div>';
        return '<div class="sc-turn"><p class="sc-intro__r">Superstar · up next</p><h1 class="sc-turn__team">' + esc(st.team) + '</h1><p class="sc-turn__sub">Rapper, step up to the mic.</p><p class="sc-star__info">' + info + '</p></div>';
      },
      pw: function () {
        var p = S.pw; if (!p) return '';
        var tm = '<span class="pw-team" style="--c:' + p.color + '"><i></i>' + esc(p.team) + '</span>';
        if (p.phase === 'ready') return '<div class="sc-turn" style="--c:' + p.color + '"><p class="sc-intro__r">Password · question ' + p.no + '</p><h1 class="sc-turn__team"><i></i>' + esc(p.team) + '</h1><p class="sc-turn__sub">Describer, take the host phone. ' + p.n + ' letters, 10 seconds each.</p></div>';
        if (p.phase === 'count') return '<div class="pw"><div class="pw-head"><p class="sc-intro__r">Password · question ' + p.no + '</p>' + tm + '</div><div class="pw-count"><span>3</span><span>2</span><span>1</span><span class="is-go">Begin</span></div></div>';
        var tiles = p.tiles.map(function (t, i) {
          var cls = t.s === 'cur' ? ' is-cur' : t.s === 'ok' ? ' is-ok' : t.s === 'miss' ? ' is-miss' : t.s === 'wait' ? ' is-wait' : '';
          return '<div class="pw-t' + cls + '"><b>' + esc(t.l || '') + '</b>' + (t.w ? '<span>' + esc(t.w) + '</span>' : '') + (t.s === 'cur' ? '<em class="pw-bar"><i style="--from:' + (timerTotal ? Math.max(0, Math.min(1, (timerRun ? timerEnd - Date.now() : timerLeft) / timerTotal)) : 1).toFixed(3) + ';--d:' + Math.max(0, timerRun ? timerEnd - Date.now() : 0) + 'ms' + (timerRun ? '' : ';animation-play-state:paused') + '"></i></em>' : '') + '</div>';
        }).join('');
        var foot = p.phase === 'done' ? '<p class="pw-score"><b>+' + p.got + '</b><span>' + (p.got === 1 ? 'point' : 'points') + ' · ' + esc(p.team) + '</span></p>' : '<p class="pw-score pw-score--live"><b>' + p.got + '</b><span>correct</span></p>';
        return '<div class="pw' + (p.phase === 'up' ? ' is-up' : '') + '"><div class="pw-head"><p class="sc-intro__r">Password · question ' + p.no + '</p>' + tm + (p.phase === 'play' ? '<span class="sc-qa__timer pw-clock" data-ringnum></span>' : '') + '</div><div class="pw-grid' + (p.n > 5 ? ' is-two' : '') + '" style="--n:' + Math.min(5, p.n) + '">' + tiles + '</div>' + foot + (p.phase === 'up' ? '<div class="pw-up' + (p.why === 'time' ? '' : ' is-calm') + '"><span>' + (p.why === 'time' ? 'Time up' : p.why === 'ended' ? 'Turn ended' : 'All done') + '</span></div>' : '') + '</div>';
      },
      charades: function () {
        var c = S.cha; if (!c) return '<div class="sc-intro"><p class="sc-intro__r">Charades</p><h1 class="sc-intro__t">Loading…</h1></div>';
        if (c.phase === 'ready') { var secs = c.secs || 60, dur = secs % 60 === 0 && secs >= 60 ? (secs / 60) + (secs === 60 ? ' minute' : ' minutes') : secs + ' seconds'; return '<div class="sc-turn" style="--c:' + c.color + '"><p class="sc-intro__r">Charades</p><h1 class="sc-turn__team"><i></i>' + esc(c.team) + '</h1><p class="sc-turn__sub">Actor, take the host phone. No talking, no spelling, no pointing at objects. ' + dur + '.</p></div>'; }
        if (c.phase === 'count') return '<div class="pw"><div class="pw-head"><p class="sc-intro__r">Charades</p><span class="pw-team" style="--c:' + c.color + '"><i></i>' + esc(c.team) + '</span></div><div class="pw-count"><span>3</span><span>2</span><span>1</span><span class="is-go">Act!</span></div></div>';
        if (c.phase === 'play') {
          var C = 2 * Math.PI * 46;
          return '<div class="sc-words"><div class="sc-ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="5"/><circle data-ring cx="50" cy="50" r="46" fill="none" stroke="#ff6a2b" stroke-width="5" stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="0"/></svg><div class="sc-ring__num" data-ringnum>' + fmtT(timerRun ? timerEnd - Date.now() : timerLeft) + '</div></div>' +
            '<div><div class="sc-words__team" style="--c:' + c.color + '"><i></i>' + esc(c.team) + '</div><div class="sc-words__title">Charades</div>' +
            '<div class="sc-tally"><div class="card card--o"><b>' + c.got + '</b><span>Correct</span></div><div class="card"><b>' + Math.max(0, c.n - c.got) + '</b><span>Passed</span></div></div></div></div>';
        }
        return '<div class="sc-turn" style="--c:' + c.color + '"><p class="sc-intro__r">' + (c.why === 'ended' ? 'Turn ended' : 'Time’s up') + '</p><h1 class="sc-turn__team"><i></i>' + esc(c.team) + '</h1><div class="sc-tally sc-tally--big"><div class="card card--o"><b>+' + c.got + '</b><span>Points this turn</span></div></div></div>';
      },
      pictionary: function () {
        var c = S.pict; if (!c) return '<div class="sc-intro"><p class="sc-intro__r">Pictionary</p><h1 class="sc-intro__t">Loading…</h1></div>';
        if (c.phase === 'ready') { var secs = c.secs || 60, dur = secs % 60 === 0 && secs >= 60 ? (secs / 60) + (secs === 60 ? ' minute' : ' minutes') : secs + ' seconds'; return '<div class="sc-turn" style="--c:' + c.color + '"><p class="sc-intro__r">Pictionary</p><h1 class="sc-turn__team"><i></i>' + esc(c.team) + '</h1><p class="sc-turn__sub">Artist, take the host phone. No talking, no letters, no numbers, no gestures — only drawing. ' + dur + '.</p></div>'; }
        if (c.phase === 'count') return '<div class="pw"><div class="pw-head"><p class="sc-intro__r">Pictionary</p><span class="pw-team" style="--c:' + c.color + '"><i></i>' + esc(c.team) + '</span></div><div class="pw-count"><span>3</span><span>2</span><span>1</span><span class="is-go">Draw!</span></div></div>';
        if (c.phase === 'play') {
          pictResetStrokes();
          return '<div class="sc-pict"><div class="sc-pict__top"><div class="sc-pict__who"><i style="background:' + c.color + '"></i><b>' + esc(c.team) + '</b></div><div class="sc-pict__stat"><div><b>' + c.got + '</b><span>Correct</span></div><div><b>' + Math.max(0, c.n - c.got) + '</b><span>Passed</span></div></div><div class="sc-pict__timer" data-ringnum>' + fmtT(timerRun ? timerEnd - Date.now() : timerLeft) + '</div></div><div class="sc-pict__canvas"><canvas data-pcanvas width="800" height="600"></canvas></div></div>';
        }
        return '<div class="sc-turn" style="--c:' + c.color + '"><p class="sc-intro__r">' + (c.why === 'ended' ? 'Turn ended' : 'Time’s up') + '</p><h1 class="sc-turn__team"><i></i>' + esc(c.team) + '</h1><div class="sc-tally sc-tally--big"><div class="card card--o"><b>+' + c.got + '</b><span>Points this turn</span></div></div></div>';
      },
      qa: function () {
        var q = S.qa; if (!q) return '';
        var NM = { names: 'Hi, My Name Is…', spell: 'Spelling Bee', written: 'Written Round', roulette: 'Roulette', rapid: 'Rapid Fire', talk: 'Discussion', alpha: 'AlphaSum' };
        PARTY_ROUNDS.forEach(function (r) { NM[r.key] = r.label; });
        if (q.mode === 'board') {
          return '<div class="sc-qa"><p class="sc-intro__r">' + NM[q.type] + '</p><h2 class="sc-qa__h">' + (q.picker ? esc(q.picker) + ', pick a number' : 'Pick a number') + '</h2><div class="sc-numboard">' +
            Array.apply(null, Array(q.n)).map(function (_, i) { return '<span class="' + (q.used.indexOf(i) > -1 ? 'is-used' : '') + '">' + (i + 1) + '</span>'; }).join('') + '</div></div>';
        }
        var head = '<div class="sc-qa__top"><p class="sc-intro__r">' + NM[q.type] + ' · ' + (q.type === 'spell' ? 'Word ' : (q.type === 'talk' || PARTY[q.type]) ? 'Prompt ' : q.type === 'alpha' ? 'Puzzle ' : 'Question ') + (q.idx + 1) + (QA_BOARD[q.type] ? '' : ' of ' + q.n) + (SEQ[q.type] && q.phase === 'reveal' ? ' · Answer reveal' : q.rc ? ' · Recap' : '') + '</p>' + (QA_TIME[q.type] && !(SEQ[q.type] && q.phase === 'reveal') ? '<span class="sc-qa__timer" data-ringnum></span>' : '') + '</div>' + (S.phones && q.phase !== 'reveal' ? '<p class="sc-qa__join">Phones: blaccuniversal.com/pqt/play · <b>' + esc(S.code) + '</b></p>' : '');
        if (q.bd) head += '<p class="sc-qa__who' + (q.bd.bonus ? ' is-bonus' : '') + '">' + (q.bd.res != null ? (q.bd.res ? (q.bd.bonus ? 'Bonus point · ' : 'Point · ') + esc(q.bd.res) : 'Nobody got it') : (q.bd.bonus ? 'Bonus · ' + esc(q.bd.cur) : esc(q.bd.cur))) + '</p>';
        var mark = q.mark === 'ok' ? '<span class="sc-mark-ok">✓</span>' : q.mark === 'no' ? '<span class="sc-mark-no">✕</span>' : '';
        if (q.type === 'names') return '<div class="sc-qa">' + head + '<div class="sc-qa__clues">' + (q.clues || []).map(function (c) { return '<p>' + esc(c) + '</p>'; }).join('') + '</div><div class="sc-qa__ans' + (q.a ? ' is-on' : '') + '"><span>Hi, my name is…</span><b>' + esc(q.a || '') + '</b>' + mark + '</div></div>';
        if (q.type === 'spell') return '<div class="sc-qa">' + head + '<div class="sc-qa__word' + (q.w ? ' is-on' : '') + '">' + (q.w ? esc(q.w) : '<i>???</i>') + mark + '</div><p class="sc-qa__def">' + esc(q.d || '') + '</p>' + (q.e ? '<p class="sc-qa__ex">' + (/^[“"]/.test(q.e) ? esc(q.e) : '“' + esc(q.e) + '”') + '</p>' : '') + '</div>';
        if (q.type === 'alpha') return '<div class="sc-qa sc-qa--alpha">' + head + '<div class="sc-asf"><span class="sc-asf__c sc-asf__c--f">' + esc(q.f || '') + '</span><span class="sc-asf__b">[</span><span class="sc-asf__t">' + esc(q.t || '') + '</span>' + (q.hard ? '' : '<span class="sc-asf__d">·</span><span class="sc-asf__n">' + esc(q.len || '') + '</span>') + '<span class="sc-asf__b">]</span><span class="sc-asf__c sc-asf__c--l">' + esc(q.l || '') + '</span></div><p class="sc-qa__q sc-asf__clue">' + esc(q.q || '') + '</p><div class="sc-qa__ans' + (q.a ? ' is-on' : '') + '"><span>Answer</span><b>' + esc(q.a || '') + '</b>' + mark + '</div></div>';
        if (q.type === 'talk' || PARTY[q.type]) return '<div class="sc-qa sc-qa--talk">' + head + '<p class="sc-qa__q sc-qa__q--big">' + esc(q.q || '') + '</p></div>';
        return '<div class="sc-qa sc-qa--' + q.type + '">' + head + '<div class="sc-qa__body' + (q.img ? ' has-img' : '') + '"><div class="sc-qa__qw">' + qHtml(q.q, 'sc-qa__q', q.a) + '</div>' + (q.img ? '<img class="sc-qa__img" src="' + esc(q.img) + '" alt="">' : '') + '</div><div class="sc-qa__ans' + (q.a ? ' is-on' : '') + '"><span>Answer</span><b>' + esc(q.a || '') + '</b>' + mark + '</div></div>';
      },
      answers: function () {
        var f = S.feud;
        if (!f || !f.q) return '<p class="sc-feud__q">No question yet</p>';
        var n = Math.max(f.n, 4), tiles = '';
        for (var i = 0; i < 8 && i < (n <= 4 ? 4 : n <= 6 ? 6 : 8); i++) {
          tiles += '<div class="sc-tile' + (i >= f.n ? ' sc-tile--empty' : '') + '" data-tile="' + i + '"><div class="sc-tile__in"><div class="sc-tile__f">' + (i < f.n ? i + 1 : '') + '</div><div class="sc-tile__b"><span data-ta></span><b data-tp></b></div></div></div>';
        }
        var rows = Math.ceil((n <= 4 ? 4 : n <= 6 ? 6 : 8) / 2);
        return '<div class="sc-feud"><p class="sc-feud__q">' + esc(f.q) + '</p><div class="sc-board" style="grid-template-rows:repeat(' + rows + ',auto)">' + tiles + '</div>' +
          '<div class="sc-feud__foot"><div class="sc-bank"><b data-bank>0</b><span>Points on the board</span></div><p class="sc-award" data-award></p><p class="sc-steal" data-steal hidden>Steal!</p><div class="sc-x" data-x><i>✕</i><i>✕</i><i>✕</i></div></div></div>';
      }
    };
    function updateFeud() {
      var f = S.feud; if (!f) return;
      $$('[data-tile]', main).forEach(function (el) {
        var i = +el.getAttribute('data-tile'), r = f.out[i];
        if (r) { el.querySelector('[data-ta]').textContent = r.a; el.querySelector('[data-tp]').textContent = r.p; }
        el.classList.toggle('is-out', !!r);
      });
      var b = $('[data-bank]', main); if (b) b.textContent = f.bank;
      var a = $('[data-award]', main); if (a) a.textContent = f.awardedTo != null && S.teams[f.awardedTo] ? pl(f.awardedPts, 'point') + ' to ' + S.teams[f.awardedTo].name : '';
      $$('[data-x] i', main).forEach(function (x, i) { x.classList.toggle('is-on', i < f.strikes); });
      var st = $('[data-steal]', main); if (st) st.hidden = !(f.strikes >= 3 && f.awardedTo == null);
      fitStage();
    }
    // Keep every view inside the stage: if it is taller than the space between the header and the
    // code/footer line, shrink the whole view to fit, so nothing ever covers the code or the logo.
    function fitStage() {
      var v = main.firstElementChild; if (!v) return;
      v.style.zoom = '';
      var cs = getComputedStyle(main), avail = main.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom), need = v.scrollHeight;
      if (need > avail + 1) v.style.zoom = Math.max(0.55, (avail / need) * 0.97).toFixed(3);
    }
    var fitT = null;
    function fitSoon() { clearTimeout(fitT); fitT = setTimeout(fitStage, 80); }
    window.addEventListener('resize', fitSoon);
    function showSplash(text, sub) {
      var d = document.createElement('div'); d.className = 'sc-splash';
      d.innerHTML = '<div><p class="sc-splash__t">' + esc(text) + '</p>' + (sub ? '<p class="sc-splash__s">' + esc(sub) + '</p>' : '') + '</div>';
      document.body.appendChild(d); setTimeout(function () { d.classList.add('is-out'); }, 2000); setTimeout(function () { d.remove(); }, 2600);
    }
    /* Rapid Fire black box + prize wheel (drawn over the screen, outside the main repaint so animations keep going) */
    var bxEl = null, bxKey = '', bxTick = null;
    var WH_TONE = [['wha', '#f1d27c', '#a97b22', '#15110a'], ['whb', '#2a2a2a', '#0b0b0b', '#f1d27c'], ['whc', '#9a7424', '#5a3f0c', '#fff3cf']], WH_NO = ['whn', '#7a1616', '#350707', '#ffe3d6'];
    function wheelHtml(items, hi) {
      var N = items.length, R = 232, cx = 250, cy = 250, segs = '', lab = '', a = 360 / N, defs = '', k, studs = '';
      function pt(deg, r) { var t = deg * Math.PI / 180; return [cx + r * Math.sin(t), cy - r * Math.cos(t)]; }
      WH_TONE.concat([WH_NO]).forEach(function (t) { defs += '<radialGradient id="' + t[0] + '" cx="250" cy="250" r="232" gradientUnits="userSpaceOnUse"><stop offset=".12" stop-color="' + t[2] + '"/><stop offset="1" stop-color="' + t[1] + '"/></radialGradient>'; });
      items.forEach(function (it, i) {
        var no = /try\s*again/i.test(it), tn2 = no ? WH_NO : WH_TONE[i % 2]; if (!no && N % 2 && N > 1 && i === N - 1) tn2 = WH_TONE[2];
        var p0 = pt(i * a, R), p1 = pt((i + 1) * a, R);
        segs += N === 1 ? '<circle cx="250" cy="250" r="' + R + '" fill="url(#' + tn2[0] + ')"/>' : '<path d="M250 250 L' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + ' A' + R + ' ' + R + ' 0 ' + (a > 180 ? 1 : 0) + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) + ' Z" fill="url(#' + tn2[0] + ')" stroke="#d9b45a" stroke-width="2.2"' + (hi === i ? ' class="is-hit"' : '') + '/>';
        var mid = (i + .5) * a, ty = cy - R * .55, fs = Math.max(13, Math.min(27, 150 / (Math.max(3, String(it).length) * .58)));
        lab += '<text transform="rotate(' + mid.toFixed(2) + ' 250 250) rotate(-90 250 ' + ty.toFixed(1) + ')" x="250" y="' + (ty + fs * .35).toFixed(1) + '" text-anchor="middle" font-size="' + fs.toFixed(1) + '" font-weight="800" letter-spacing=".6" fill="' + tn2[3] + '">' + esc(String(it).toUpperCase()) + '</text>';
      });
      for (k = 0; k < 24; k++) { var sp = pt(k * 15, 238.5); studs += '<circle cx="' + sp[0].toFixed(1) + '" cy="' + sp[1].toFixed(1) + '" r="2.6" fill="#f6dc8d"/>'; }
      return '<div class="sc-wh"><svg class="sc-wh__rim" viewBox="0 0 500 500"><defs><linearGradient id="whr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8e29a"/><stop offset=".3" stop-color="#b8892a"/><stop offset=".55" stop-color="#f3d27a"/><stop offset="1" stop-color="#7d5a12"/></linearGradient></defs><circle cx="250" cy="250" r="249" fill="url(#whr)"/><circle cx="250" cy="250" r="245" fill="#0b0b0b"/>' + studs + '<circle cx="250" cy="250" r="233.5" fill="none" stroke="url(#whr)" stroke-width="3"/></svg>' +
        '<svg class="sc-wh__disc" viewBox="0 0 500 500"><defs>' + defs + '</defs>' + segs + lab + '</svg>' +
        '<svg class="sc-wh__top" viewBox="0 0 500 500"><defs><radialGradient id="whh" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3c4"/><stop offset=".45" stop-color="#c9a040"/><stop offset="1" stop-color="#5e430b"/></radialGradient><linearGradient id="whp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9a7424"/><stop offset=".5" stop-color="#fbe9a8"/><stop offset="1" stop-color="#9a7424"/></linearGradient></defs><circle cx="250" cy="250" r="38" fill="#0b0b0b" stroke="#d9b45a" stroke-width="3"/><circle cx="250" cy="250" r="30" fill="url(#whh)"/><circle cx="250" cy="250" r="9" fill="#1a1308" stroke="#fbe9a8" stroke-width="2"/><path d="M231 4 H269 V34 L250 50 L231 34 Z" fill="url(#whp)" stroke="#2a1d05" stroke-width="3" stroke-linejoin="round"/></svg></div>';
    }
    function bxStop() { if (bxTick) { clearInterval(bxTick); bxTick = null; } }
    function paintBox() {
      var b = S && S.qa && S.qa.bx;
      if (!b) { if (bxEl) { bxEl.remove(); bxEl = null; } bxKey = ''; bxStop(); return; }
      var key = (b.st === 'box' ? 'box' : 'wheel') + '|' + (b.items || []).join('~') + '|' + (b.at || 0);
      if (bxEl && bxKey === key) { paintBoxRes(b); return; }
      var fresh = !bxEl || bxKey.slice(0, 3) === 'box' !== (b.st === 'box'); if (bxEl) bxEl.remove(); bxStop();
      bxEl = document.createElement('div'); bxEl.className = 'sc-bx' + (fresh ? '' : ' is-still'); bxKey = key;
      if (b.st === 'box') {
        bxEl.innerHTML = '<div class="sc-bx__in"><div class="sc-bx__swing"><img class="sc-bx__img" src="/assets/pqt/blackbox.webp" alt="Black box"></div><p class="sc-bx__by"><i style="background:' + b.color + '"></i>' + esc(b.team) + ' won a black box</p><div class="sc-bx__btn">Spin the wheel</div></div>';
      } else {
        bxEl.innerHTML = '<div class="sc-bx__in sc-bx__in--wh"><p class="sc-bx__by"><i style="background:' + b.color + '"></i>' + esc(b.team) + '</p>' + (b.items && b.items.length ? wheelHtml(b.items, b.st === 'won' ? b.i : -1) : '<p class="sc-bx__empty">The wheel is empty</p>') + '<div class="sc-bx__res" data-bxres></div></div>';
        var disc = bxEl.querySelector('.sc-wh__disc');
        if (disc && b.at) {
          var N = b.items.length, seg = 360 / N, fin = b.k * 360 - (b.i + .5 + b.j) * seg, el = Date.now() - b.at;
          if (el >= b.dur) disc.style.transform = 'rotate(' + fin + 'deg)';
          else {
            disc.style.transform = 'rotate(0deg)';
            requestAnimationFrame(function () { requestAnimationFrame(function () { disc.style.transition = 'transform ' + b.dur + 'ms cubic-bezier(.1,.6,.08,1) ' + (-Math.max(0, el)) + 'ms'; disc.style.transform = 'rotate(' + fin + 'deg)'; }); });
            var lastI = -1; bxTick = setInterval(function () {
              var m = /matrix\(([^,]+),([^,]+)/.exec(getComputedStyle(disc).transform || ''); if (!m) return;
              var ang = Math.atan2(+m[2], +m[1]) * 180 / Math.PI, at = (((-ang) % 360) + 360) % 360, ix = Math.floor(at / seg);
              if (lastI !== -1 && ix !== lastI) beep(700 + (ix % 5) * 60, 0.04, 'square', 0.08); lastI = ix;
              if (Date.now() - b.at > b.dur + 300) bxStop();
            }, 40);
          }
        }
      }
      document.body.appendChild(bxEl); paintBoxRes(b);
    }
    function paintBoxRes(b) {
      var r = bxEl && bxEl.querySelector('[data-bxres]'); if (!r) return;
      var t = b.st === 'won' ? (/try\s*again/i.test(b.prize) ? '<b>Try again</b>' : '<span>wins</span><b>' + esc(b.prize) + '</b>') : '';
      if (r.getAttribute('data-k') !== t) { r.setAttribute('data-k', t); r.innerHTML = t; r.classList.toggle('is-on', !!t); }
      bxEl.classList.toggle('is-won', b.st === 'won');
    }
    var pauseEl = null;
    function paintPause() {
      var on = S && S.paused;
      if (on && !pauseEl) { pauseEl = document.createElement('div'); pauseEl.className = 'sc-pause'; pauseEl.innerHTML = '<div><div class="sc-pause__logo"><img class="pq-logo" src="/assets/pqt/pqt-logo.png" alt="PQT · People, Quests &amp; Triumphs · MMXXIV" width="1400" height="298"></div><p class="sc-pause__t">Be right back</p>' + (S.title && S.title !== 'People, Quests & Triumphs' ? '<p class="sc-pause__s">' + esc(S.title) + '</p>' : '') + '</div>'; document.body.appendChild(pauseEl); }
      else if (!on && pauseEl) { pauseEl.remove(); pauseEl = null; }
    }
    function bigX() {
      var d = document.createElement('div'); d.className = 'sc-bigx'; d.innerHTML = '<span class="sc-bigx__box"><i></i><i></i></span>';
      document.body.appendChild(d); setTimeout(function () { d.remove(); }, 950);
    }
    var lastSec = null;
    function tickClock(force) {
      var left = timerRun ? Math.max(0, timerEnd - Date.now()) : timerLeft;
      var show = S && timerTotal > 0 && ['words', 'join', 'intro', 'turn', 'turnend', 'winner', 'lobby', 'qa', 'fm', 'star', 'race', 'nrace', 'pw', 'charades', 'pictionary'].indexOf(S.view) < 0 && (timerRun || left < timerTotal);
      clock.hidden = !show;
      clock.querySelector('span').textContent = fmtT(left);
      clock.classList.toggle('is-low', timerRun && left <= 10000);
      var rn = $('[data-ringnum]', main), ring = $('[data-ring]', main);
      if (rn) { rn.textContent = fmtT(left); rn.classList.toggle('is-low', left <= 10000 && timerTotal > 0); }
      if (ring) { var C = 2 * Math.PI * 46; ring.setAttribute('stroke-dashoffset', (timerTotal ? C * (1 - left / timerTotal) : 0).toFixed(1)); }
      var sec = Math.ceil(left / 1000);
      if (timerRun && sec !== lastSec && sec <= 5 && sec > 0 && !force) FX.tick();
      lastSec = sec;
    }
    setInterval(tickClock, 200);
    render();
    if (window.PQTStar) setTimeout(window.PQTStar.preload, 1500);
    return;
  }

  /* =====================================================================
     HOST
     ===================================================================== */
  if (mode !== 'host') return;
  // window.PQT_MODE is already set by the mode picker before pqtMain() runs (see boot IIFE below),
  // so a brand-new host on Adult 18+ seeds individual player names instead of team names.
  var modeNow0 = (window.PQT_MODE === 'kids' || window.PQT_MODE === 'adult') ? window.PQT_MODE : 'regular';
  var CHA_DEFAULT = ['Dancing in the rain', 'Brushing your teeth', 'A sleeping cat', 'Riding a bicycle', 'Taking a selfie', 'A chicken laying an egg', 'Eating spaghetti', 'A superhero flying', 'Washing the dishes', 'A snake slithering', 'Driving a car', 'Blowing up a balloon', 'A crying baby', 'Playing the guitar', 'Fishing', 'A gorilla beating its chest', 'Tying your shoelaces', 'A ghost haunting a house', 'Surfing a wave', 'Texting while walking', 'A robot malfunctioning', 'Milking a cow', 'Shooting a basketball', 'A sneeze', 'Ironing clothes', 'A kangaroo hopping', 'Proposing marriage', 'Climbing a ladder', 'A volcano erupting', 'Brushing your hair', 'A penguin waddling', 'Changing a lightbulb', 'A scuba diver', 'Flipping a pancake', 'A lion roaring', 'Skateboarding', 'Opening a stuck jar', 'A spider crawling', 'Juggling', 'Falling asleep in class', 'Trying not to laugh in a quiet room', 'Stubbing your toe on a table', 'Carrying too many shopping bags at once', 'Parallel parking badly', 'Waiting for a kettle to boil', 'Hanging clothes on a line in the wind', 'Trying to open a stubborn umbrella', 'Catching a falling plate before it breaks', 'Rocking a baby to sleep', 'Searching your pockets for your keys', 'Tiptoeing past a sleeping person', 'Fanning yourself in the heat', 'Getting a splinter out of your finger', 'Trying to thread a needle', 'Folding a fitted bedsheet', 'Balancing on one leg', 'Blowing out birthday candles', 'Peeling an orange', 'Cracking an egg one-handed', 'Whisking batter in a bowl', 'Setting a table for dinner', 'Wiping down a table after a spill', 'Trying to parallel-park a shopping cart', 'Pushing a stalled car', 'Changing a flat tyre', 'Jump-starting a car battery', 'Checking tyre pressure at a filling station', 'Pumping fuel into a car', 'Hailing a bus', 'Squeezing into a crowded bus', 'Giving up your seat for an elder', 'Reading a map upside down', 'Getting lost and asking for directions', 'Photobombing someone\'s picture', 'Scrolling through a phone nonstop', 'Typing a long message with one thumb', 'A phone battery dying mid-call', 'Video-calling someone with a bad network', 'Charging a phone with almost no battery', 'Watching a scary movie and flinching', 'Laughing so hard you cry', 'Trying to keep a straight face', 'Yawning uncontrollably', 'Hiccuping and trying to stop', 'Sneezing three times in a row', 'Getting a shock from static electricity', 'Slipping on a banana peel', 'Tripping over your own feet', 'Doing the moonwalk', 'Breakdancing on a flattened cardboard box', 'Stretching before a run', 'Jogging in place to warm up', 'Lifting weights at the gym', 'Catching your breath after running', 'Jumping rope', 'Doing sit-ups', 'Cracking your knuckles', 'Massaging a sore back', 'Applying sunscreen at the beach', 'Building a sandcastle', 'Getting knocked over by a wave', 'Flying a kite', 'Chasing a butterfly', 'Catching fireflies at night', 'Roasting marshmallows over a fire', 'Pitching a tent', 'Getting rained on without an umbrella', 'Shaking an umbrella dry indoors', 'Slipping on ice', 'Building a snowman', 'Having a snowball fight', 'Shivering and rubbing your hands together for warmth', 'Wiping sweat off your forehead', 'An elephant spraying water with its trunk', 'A monkey scratching itself', 'A crocodile snapping its jaws', 'A hippo yawning', 'A giraffe reaching for leaves', 'A zebra galloping', 'A hyena laughing', 'A vulture circling overhead', 'A camel spitting', 'A peacock showing off its feathers', 'A parrot mimicking speech', 'A chameleon changing colour', 'A frog catching a fly with its tongue', 'A duck waddling and quacking', 'A rooster crowing at dawn', 'A goat bleating and headbutting', 'A sheep being sheared', 'A donkey refusing to move', 'A cat coughing up a hairball', 'A dog chasing its own tail', 'A dog shaking off water', 'A cat knocking something off a table on purpose', 'A bird building a nest', 'A bear catching a fish in a river', 'A shark circling in the water', 'A dolphin leaping out of the sea', 'An octopus squeezing through a tiny gap', 'A bee buzzing from flower to flower', 'A traffic officer directing cars at a busy junction', 'A mechanic fixing an engine', 'A tailor measuring fabric', 'A barber giving someone a haircut', 'A hairdresser braiding hair', 'A nurse checking a patient\'s temperature', 'A teacher writing on a chalkboard', 'A pupil raising their hand to answer', 'A security guard checking a bag', 'A cleaner mopping a floor', 'A market woman calling out her prices', 'A tailor pedaling an old sewing machine', 'A painter decorating a wall', 'A welder sparking metal together', 'A farmer tilling the soil', 'A farmer harvesting crops', 'A fisherman casting a net', 'A baker kneading dough', 'A chef flipping food in a pan', 'A waiter balancing plates', 'A bartender shaking a cocktail', 'A pilot greeting passengers', 'A flight attendant demonstrating safety instructions', 'A news anchor reading headlines', 'A DJ mixing music', 'A photographer asking people to say cheese', 'A tailor fitting a suit', 'A shoemaker repairing shoes', 'A librarian shushing someone', 'A plumber fixing a leaking pipe', 'An electrician fixing a wire', 'A judge banging a gavel', 'A lawyer making a closing argument', 'A preacher delivering a sermon', 'A tour guide pointing out a landmark', 'A lifeguard blowing a whistle and diving in', 'Pounding yam in a mortar', 'Grinding pepper with a mortar and pestle', 'Stirring a pot of jollof rice', 'Frying akara by the roadside', 'Selling roasted corn and pear', 'Carrying a basin on your head', 'Carrying firewood on your head', 'Fetching water from a well', 'Washing clothes by hand in a bucket', 'Sweeping a compound at dawn', 'An okada rider weaving through traffic', 'A keke napep driver turning a sharp corner', 'A danfo conductor shouting out bus stops', 'A bus conductor collecting fares mid-journey', 'Haggling with a trader over a price', 'A hawker selling pure water through a car window', 'A hawker balancing a tray while weaving through traffic', 'NEPA taking light and everyone groaning', 'Lighting a candle during a blackout', 'Pull-starting a generator', 'Charging your phone the moment light comes back', 'Wiping harmattan dust off a car', 'Shivering in the cold harmattan morning', 'A town crier beating a gong to announce news', 'A masquerade chasing children in the street', 'Drumming at a traditional festival', 'Dancing azonto', 'A bride dancing into her wedding reception', 'Spraying money on a dancing celebrant', 'Negotiating a bride price', 'A new baby\'s naming ceremony — tasting salt, honey and pepper', 'An elder blessing a child by placing a hand on their head', 'Kneeling to greet an elder', 'Removing your shoes before entering a house', 'Taking off a cap to greet an elder', 'An Imam calling people to prayer', 'Kneeling and praying on a mat', 'A church choir clapping and singing', 'A pastor laying hands to pray for someone', 'A chief priest pouring libation to the ground', 'A durbar horse rider parading in traditional regalia', 'A griot playing a talking drum', 'A village chief addressing his people', 'Tying a wrapper around your waist', 'An agbada billowing in the wind as you walk', 'Washing your hands before eating with your fingers', 'Eating pounded yam and soup with your hand', 'Sharing jollof rice at a party', 'Arguing about whose jollof rice is better', 'Pushing a car that has run out of fuel', 'Jumping over a gutter to cross the road', 'Dodging a pothole while driving', 'A conductor hanging off a moving bus shouting the destination', 'Carrying a heavy load on your head while walking gracefully', 'A superhero changing into costume in a phone booth', 'A detective examining a magnifying glass clue', 'A pirate digging for buried treasure', 'A knight raising a sword and shield', 'A cowboy twirling a lasso', 'A ninja sneaking silently across a room', 'A mad scientist mixing a bubbling potion', 'A mummy walking stiffly with arms outstretched', 'A zombie shuffling slowly', 'A vampire baring fangs at midnight', 'A werewolf howling at the moon', 'An alien communicating with strange gestures', 'Robin Hood firing an arrow', 'A caveman discovering fire for the first time', 'A king waving from a throne', 'A princess waving from a balcony', 'A court jester juggling and making faces', 'A wizard casting a spell with a wand', 'Santa Claus delivering gifts and saying ho-ho-ho', 'The Tooth Fairy sneaking in to leave a coin', 'Scoring the winning goal in a football match', 'Celebrating a goal with a knee slide', 'Taking a penalty kick and missing', 'Dribbling past defenders', 'Heading a football into the net', 'Serving in a game of tennis', 'Swinging a golf club', 'Bowling a cricket ball', 'Batting in a game of cricket', 'Dunking a basketball', 'Spiking a volleyball', 'Swimming the butterfly stroke', 'Diving off a high board', 'Running the last stretch of a marathon', 'Crossing a finish line in triumph', 'Lifting a trophy', 'Boxing and dodging a punch', 'A wrestler pinning an opponent', 'Doing a perfect cartwheel', 'A gymnast landing a flip', 'Doing a wheelie on a bicycle', 'Fishing and reeling in a big catch', 'Playing table tennis', 'Playing a game of draughts/checkers', 'Playing ayo/mancala', 'Flying a kite at the beach', 'Skipping rope with friends', 'Playing a game of tag', 'A teacher marking exercise books', 'A pupil copying notes from the board', 'A pupil dozing off in class and jolting awake', 'Sweeping a classroom after school', 'Lining up for assembly', 'Doing homework at the last minute', 'Studying for an exam under candlelight', 'Cramming notes the night before a test', 'A parent scolding a child for coming home late', 'Doing dishes after a big family meal', 'Setting up a canopy and chairs for a party', 'Blowing up balloons for a party', 'Decorating a cake', 'Lighting candles on a birthday cake', 'Opening a gift and faking a surprised face', 'Hosting visitors and offering them a seat', 'Bringing out drinks for guests', 'Seeing a visitor off at the gate', 'A grandmother telling a folktale by moonlight', 'Children gathered around listening to a story', 'An elder narrating a proverb with a wise nod'].join('\n');
  var PICT_DEFAULT = ['Umbrella', 'Sunglasses', 'Toothbrush', 'Ladder', 'Bicycle', 'Guitar', 'Telephone', 'Television', 'Camera', 'Candle', 'Clock', 'Mirror', 'Suitcase', 'Backpack', 'Key', 'Lock', 'Hammer', 'Scissors', 'Broom', 'Bucket', 'Spoon', 'Fork', 'Plate', 'Cup', 'Kettle', 'Frying pan', 'Fan', 'Lightbulb', 'Battery', 'Remote control', 'Laptop', 'Keyboard', 'Mouse (computer)', 'Headphones', 'Microphone', 'Flag', 'Balloon', 'Kite', 'Drum', 'Whistle', 'Crown', 'Ring', 'Necklace', 'Watch', 'Wallet', 'Umbrella stand', 'Pillow', 'Blanket', 'Mattress', 'Curtain', 'Elephant', 'Giraffe', 'Lion', 'Monkey', 'Zebra', 'Crocodile', 'Snake', 'Tortoise', 'Parrot', 'Eagle', 'Shark', 'Dolphin', 'Octopus', 'Spider', 'Butterfly', 'Bee', 'Ant', 'Frog', 'Camel', 'Kangaroo', 'Penguin', 'Owl', 'Peacock', 'Rooster', 'Goat', 'Sheep', 'Donkey', 'Horse', 'Cow', 'Pig', 'Jollof rice', 'Pounded yam', 'Suya', 'Egusi soup', 'Plantain', 'Akara', 'Moi moi', 'Chin chin', 'Puff puff', 'Pepper soup', 'Pizza', 'Hamburger', 'Ice cream', 'Pancake', 'Popcorn', 'Watermelon', 'Pineapple', 'Banana', 'Mango', 'Coconut', 'Egg', 'Bread', 'Cake', 'Coffee', 'Tea', 'Milk', 'Honey', 'Soup', 'Noodles', 'Sandwich', 'Rainbow', 'Sun', 'Moon', 'Star', 'Cloud', 'Lightning', 'Volcano', 'Waterfall', 'Mountain', 'Desert', 'Island', 'River', 'Ocean', 'Beach', 'Forest', 'Tree', 'Flower', 'Cactus', 'Snow', 'Rain', 'Church', 'Mosque', 'Market', 'School', 'Hospital', 'Castle', 'Lighthouse', 'Bridge', 'Pyramid', 'Skyscraper', 'Farm', 'Zoo', 'Stadium', 'Airport', 'Train station', 'Palace', 'Tent', 'Igloo', 'Windmill', 'Factory', 'Aeroplane', 'Helicopter', 'Train', 'Submarine', 'Rocket', 'Canoe', 'Danfo bus', 'Okada', 'Keke napep', 'Tricycle', 'Ship', 'Hot air balloon', 'Wheelbarrow', 'Skateboard', 'Tractor', 'Fire truck', 'Ambulance', 'Taxi', 'Bicycle pump', 'Traffic light', 'Doctor', 'Teacher', 'Police officer', 'Chef', 'Farmer', 'Soldier', 'Firefighter', 'Pilot', 'Nurse', 'Footballer', 'Masquerade', 'Bride', 'King', 'Queen', 'Wizard', 'Superhero', 'Pirate', 'Astronaut', 'Clown', 'Ballerina', 'Sleeping', 'Running', 'Swimming', 'Dancing', 'Crying', 'Laughing', 'Praying', 'Fighting', 'Flying', 'Falling', 'Climbing', 'Jumping', 'Singing', 'Cooking', 'Fishing', 'Hugging', 'Shaking hands', 'Waving goodbye', 'Pointing', 'Clapping', 'Naira note', 'Ankara fabric', 'Agbada', 'Gele (head tie)', 'Talking drum', 'Kola nut', 'Palm tree', 'Calabash', 'Mortar and pestle', 'Wrapper', 'Durbar horse', 'Yam tuber', 'Cassava', 'Groundnut', 'Hibiscus flower (zobo)', 'Generator', 'Candle during blackout', 'Water tank', 'Borehole', 'Village hut', 'Griot', 'Chief\'s staff', 'Traditional mask', 'Cowrie shells', 'Baobab tree', 'Savanna', 'Camel caravan', 'Nile river', 'Great pyramid', 'Victoria Falls', 'Time flies', 'Raining cats and dogs', 'A piece of cake', 'Butterflies in your stomach', 'Head in the clouds', 'Cold feet', 'Spill the beans', 'Break the ice', 'Under the weather', 'On thin ice', 'Birthday party', 'Wedding', 'Christmas tree', 'New Yam Festival', 'Eid prayer', 'Graduation', 'Carnival', 'Independence Day flag', 'Fireworks', 'New Year countdown', 'Football', 'Basketball', 'Tennis racket', 'Boxing gloves', 'Swimming pool', 'Chess board', 'Ayo/mancala board', 'Bowling pin', 'Skipping rope', 'Table tennis'].join('\n');
  var DEF = {
    code: '', title: 'People, Quests & Triumphs', view: 'lobby', tab: 'teams',
    teams: modeNow0 === 'adult'
      ? [{ name: 'Player 1', color: COLORS[0], score: 0 }, { name: 'Player 2', color: COLORS[1], score: 0 }, { name: 'Player 3', color: COLORS[2], score: 0 }, { name: 'Player 4', color: COLORS[3], score: 0 }]
      : [{ name: 'Team A', color: COLORS[0], score: 0 }, { name: 'Team B', color: COLORS[1], score: 0 }, { name: 'Team C', color: COLORS[2], score: 0 }],
    timer: { total: 60000, remaining: 60000, running: false, endsAt: 0 },
    words: { team: 0, deck: [], pos: 0, correct: 0, skipped: 0, buzzed: 0, stream: [], buzzCost: 1 },
    feud: { qi: 0, out: {}, strikes: 0, awardedTo: null, awardedPts: 0 },
    wordsTxt: window.PQT_SAMPLE_WORDS || '', boardsTxt: window.PQT_SAMPLE_BOARDS || '',
    round: 0, roundType: '', paused: false, ledger: [], plan: ['words', 'answers', 'words'],
    namesTxt: window.PQT_SAMPLE_NAMES || '', spellTxt: window.PQT_SAMPLE_SPELL || '', writtenTxt: window.PQT_SAMPLE_WRITTEN || '', rouletteTxt: window.PQT_SAMPLE_ROULETTE || '', rapidTxt: window.PQT_SAMPLE_RAPID || '', talkTxt: window.PQT_SAMPLE_TALK || '', alphaTxt: window.PQT_SAMPLE_ALPHA || '', agendaTxt: window.PQT_SAMPLE_AGENDA || '', agendaIdx: 0,
    bmoCat: 'words_en', bmoTurns: 4,
    star: { team: 0, preset: 'late-night', bpm: 80, level: 'beginner', bars: 16, seed: 0, phase: 'idle', done: [], score: null, startedAt: 0 },
    qa: { type: '', mode: 'board', idx: 0, clue: 1, revealed: false, mark: '', phase: 'ask' }, qaUsed: {}, qaPos: {},
    wheelTxt: null, wheelLeft: null, bxWins: [], pwTxt: window.PQT_SAMPLE_PW || '', pw: { qi: 0, team: 0, phase: 'idle', cur: 0, res: [], done: [], used: [] },
    charadesTxt: CHA_DEFAULT, cha: { team: 0, phase: 'idle', curIdx: -1, curWord: '', log: [], got: 0, done: [], bag: [], ms: CHA_TIME },
    pictionaryTxt: PICT_DEFAULT, pict: { team: 0, phase: 'idle', curIdx: -1, curWord: '', log: [], got: 0, done: [], bag: [], ms: PICT_TIME }
  };
  PARTY_ROUNDS.forEach(function (r) { DEF[r.key + 'Txt'] = ''; });
  var H = store('pqt_host') || JSON.parse(JSON.stringify(DEF));
  Object.keys(DEF).forEach(function (k) { if (H[k] == null) H[k] = JSON.parse(JSON.stringify(DEF[k])); });
  // Hosts still on the first 40 sample words get the bigger sample list automatically
  if (window.PQT_SAMPLE_WORDS && H.wordsTxt === window.PQT_SAMPLE_WORDS.split('\n').slice(0, 40).join('\n')) H.wordsTxt = window.PQT_SAMPLE_WORDS;
  if (H.tab === 'words' || H.tab === 'answers') H.tab = 'quiz';
  // Kids / Regular / Adult 18+ — each mode keeps its own card banks (words, questions, agenda, etc.);
  // everything else (teams, scores, round state, saved games) stays shared across modes.
  var CARD_KEYS = ['wordsTxt', 'boardsTxt', 'namesTxt', 'spellTxt', 'writtenTxt', 'rouletteTxt', 'rapidTxt', 'talkTxt', 'alphaTxt', 'pwTxt', 'wheelTxt', 'bmoCat', 'bmoTurns', 'agendaTxt', 'agendaIdx'];
  PARTY_ROUNDS.forEach(function (r) { CARD_KEYS.push(r.key + 'Txt'); });
  H.mode = (window.PQT_MODE === 'kids' || window.PQT_MODE === 'adult' || window.PQT_MODE === 'party') ? window.PQT_MODE : 'regular';
  // Static copy that says "Teams" is patched once here for Adult 18+, which plays with named
  // individuals (so the host enters player names) rather than teams of several people.
  if (H.mode === 'adult') {
    $$('[data-teamword]').forEach(function (el) { el.textContent = 'Players'; });
    var edb = $('[data-teamword-edit]'); if (edb) edb.textContent = 'Add or edit players';
    var adb = $('[data-teamword-add]'); if (adb) adb.textContent = '+ Add player';
  }
  (function () {
    var bank = store('cards_' + H.mode);
    if (!bank && H.mode === 'regular') {
      // First run after this update: Regular's cards still live on the shared blob — adopt them as-is.
      bank = {}; CARD_KEYS.forEach(function (k) { bank[k] = H[k]; });
      store('cards_regular', bank);
    }
    CARD_KEYS.forEach(function (k) { H[k] = (bank && bank[k] !== undefined) ? bank[k] : JSON.parse(JSON.stringify(DEF[k])); });
    // Adult 18+'s (and Party's, which plays every round including these) first-ever visit on a
    // code starts with ready-made decks for the party-style rounds.
    if (!bank && (H.mode === 'adult' || H.mode === 'party')) PARTY_ROUNDS.forEach(function (r) { H[r.key + 'Txt'] = (ADULT_DEFAULTS[r.key] || []).join('\n'); });
    // One-time content upgrade: codes that seeded Adult before this bigger content pass get the
    // new, larger decks too \u2014 but only for a round a host hasn't touched (still the old starter
    // text, exactly). A round the host has already edited is left alone. A round that's brand new
    // (no old default ever existed for it, like Truth or Drink or Pick Your Target) just gets
    // seeded if the host doesn't have it yet. Bumped to V3 so hosts who already ran the V2 pass
    // (before Pick Your Target existed) still get that one round seeded.
    if (bank && H.mode === 'adult' && !bank.partyV3) {
      PARTY_ROUNDS.forEach(function (r) {
        var hasOldDefault = Object.prototype.hasOwnProperty.call(ADULT_DEFAULTS_V1, r.key);
        var old = (ADULT_DEFAULTS_V1[r.key] || []).join('\n');
        if (!hasOldDefault ? (bank[r.key + 'Txt'] === undefined) : (bank[r.key + 'Txt'] === old || H[r.key + 'Txt'] === old)) {
          H[r.key + 'Txt'] = (ADULT_DEFAULTS[r.key] || []).join('\n');
        }
        bank[r.key + 'Txt'] = H[r.key + 'Txt'];
      });
      bank.partyV2 = true; bank.partyV3 = true;
      store('cards_adult', bank);
    }
  })();
  (function () { var mb = $('[data-mode-badge]'); if (mb && H.mode !== 'regular') { mb.hidden = false; mb.textContent = H.mode === 'kids' ? 'Kids' : H.mode === 'party' ? 'Party' : 'Adult 18+'; } })();
  // Adult mode's Cards tab shows only its own party-round sections; Classic/Kids show only the
  // standard set; Party plays every round, so it shows both. Each Cards-tab <details> block is
  // tagged data-cardmode="party" or "std".
  (function () { $$('[data-cardmode]').forEach(function (el) { var tag = el.getAttribute('data-cardmode'); el.hidden = H.mode === 'party' ? false : H.mode === 'adult' ? tag !== 'party' : tag !== 'std'; }); })();
  var WORDS = parseWords(H.wordsTxt), BOARDS = parseBoards(H.boardsTxt);
  var QA = {};
  var PW = [];
  var CHA = [];
  var PICT = [];
  var AGENDA = [];
  function loadQA() { PW = parsePw(H.pwTxt); CHA = parseTalk(H.charadesTxt); PICT = parseTalk(H.pictionaryTxt); QA ={ names: parseNames(H.namesTxt), spell: parseSpell(H.spellTxt), written: parseQA(H.writtenTxt), roulette: parseQA(H.rouletteTxt), rapid: parseQA(H.rapidTxt), talk: parseTalk(H.talkTxt), alpha: parseAlpha(H.alphaTxt) }; PARTY_ROUNDS.forEach(function (r) { QA[r.key] = parseTalk(H[r.key + 'Txt']); }); AGENDA = parseAgenda(H.agendaTxt); if (!AGENDA.length) H.agendaIdx = 0; else if (H.agendaIdx >= AGENDA.length) H.agendaIdx = AGENDA.length - 1; }
  loadQA();
  if (H.pw && H.pw.phase === 'count') setTimeout(function () { pwBegin(); }, 600);
  if (H.qa && H.qa.bx && H.qa.bx.stage === 'spin') setTimeout(function () { bxLand(); }, Math.max(150, H.qa.bx.at + H.qa.bx.dur + 250 - Date.now()));
  if (!H.words.deck.length || H.words.deck.length !== WORDS.length) { H.words.deck = shuffle(WORDS.map(function (_, i) { return i; })); H.words.pos = 0; }
  if (H.timer.running && H.timer.endsAt) { H.timer.remaining = Math.max(0, H.timer.endsAt - Date.now()); if (!H.timer.remaining) H.timer.running = false; }
  var hist = [];
  function snap() { hist.push(JSON.stringify(H)); if (hist.length > 40) hist.shift(); }
  function save() {
    var snap = {}; CARD_KEYS.forEach(function (k) { snap[k] = H[k]; delete H[k]; });
    store('pqt_host', H);
    CARD_KEYS.forEach(function (k) { H[k] = snap[k]; });
    store('cards_' + H.mode, snap);
  }

  /* link */
  var hbc = null, hpeer = null, conn = null, bcSeen = 0, retryT = null, linkState = 'off';
  var HID = Math.random().toString(36).slice(2, 10);   // this host window
  function release(msg) {   // another controller took this screen: stop sending to it
    if (hmq) { hmq.end(); hmq = null; } if (hbc) { try { hbc.close(); } catch (e) {} hbc = null; } if (conn) { try { conn.close(); } catch (e) {} conn = null; }
    clearTimeout(retryT); H.code = ''; mqScreen = false; linkState = 'off'; save(); paintLink(); if (msg) toast(msg);
  }
  function pub() {
    var t = H.timer, left = t.running ? Math.max(0, t.endsAt - Date.now()) : t.remaining;
    var w = H.words, b = BOARDS[H.feud.qi], f = H.feud, out = {}, bank = 0;
    if (b) Object.keys(f.out).forEach(function (i) { var a = b.a[i]; if (a) { out[i] = { a: a.a, p: a.p }; if (f.out[i] === 'p') bank += a.p; } });
    return {
      view: H.view, title: H.title, code: H.code, mode: H.mode, phones: !!(phOn() && H.code), round: H.round, rounds: H.plan.length, plan: H.plan.slice(), roundType: H.roundType, paused: H.paused,
      teams: H.teams.map(function (x, i) { var rp = roundPts(i); return { name: x.name, color: x.color, score: x.score, rounds: rp.rounds, pen: rp.pen, strikes: x.strikes || 0 }; }),
      timer: { total: t.total, remaining: left, running: t.running },
      words: { team: w.team, correct: w.correct, skipped: w.skipped, buzzed: w.buzzed, stream: w.stream.slice(-14), pts: w.correct - (w.buzzCost ? w.buzzed : 0), why: w.why || 'time' },
      lyr: H.roundType === 'lyrics' && H.lyr && H.teams[H.lyr.cur] ? { team: tn(H.lyr.cur), color: H.teams[H.lyr.cur].color, bonus: H.lyr.cur !== H.lyr.owner, res: H.lyr.res == null ? null : H.lyr.res < 0 ? '' : tn(H.lyr.res), pv: H.lyr.pv, no: H.lyr.no } : null, qa: qaPub(), star: starPub(), pw: pwPub(), cha: chaPub(), pict: pictPub(), race: H.race && H.roundType === 'race' ? { room: H.race.room } : null, nrace: H.nrace && H.roundType === 'nrace' ? { room: H.nrace.room } : null, catchphrase: H.catchphrase && H.roundType === 'catchphrase' ? { room: H.catchphrase.room } : null, bmo: bmoPub(), imp: impPub(),
      fm: fmPub(),
      feud: b ? { key: H.feud.qi + ':' + b.q, q: b.q, n: b.a.length, out: out, strikes: f.strikes, bank: f.awardedTo != null ? 0 : bank, awardedTo: f.awardedTo, awardedPts: f.awardedPts } : null,
      agenda: AGENDA.length ? { idx: H.agendaIdx || 0, n: AGENDA.length, title: AGENDA[H.agendaIdx || 0].title, time: AGENDA[H.agendaIdx || 0].time, lines: AGENDA[H.agendaIdx || 0].lines } : null
    };
  }
  var hmq = null, mqScreen = false, seqN = 0; var scrOn = {};
  function qaItem() { var q = H.qa, list = QA[q.type] || []; return list[q.idx]; }
  function qaPub() {
    var q = H.qa; if (!q.type) return null;
    var list = QA[q.type] || [], it = list[q.idx], o = { rc: !!(q.rc && q.phase === 'ask'), picker: QA_BOARD[q.type] ? tn(turnTeam()) : '', bd: QA_BOARD[q.type] && q.bd && q.mode === 'q' ? { owner: tn(q.bd.owner), cur: tn(q.bd.cur), bonus: q.bd.cur !== q.bd.owner, res: q.bd.res == null ? null : q.bd.res < 0 ? '' : tn(q.bd.res) } : null, type: q.type, mode: q.mode, n: SEQ[q.type] ? sqN() : list.length, idx: SEQ[q.type] ? q.idx - sq0() : q.idx, used: H.qaUsed[q.type] || [], revealed: q.revealed, mark: q.mark, phase: q.phase };
    if (q.mode === 'q' && it) {
      if (q.type === 'names') { o.clues = it.clues.slice(0, q.clue); o.total = it.clues.length; if (q.revealed) o.a = it.a; }
      else if (q.type === 'spell') { o.d = it.d; o.e = q.revealed ? it.e : it.e.replace(new RegExp(it.w.replace(/[^A-Za-z]/g, ''), 'gi'), '______'); if (q.revealed) o.w = it.w; }
      else if (q.type === 'talk' || PARTY[q.type]) { o.q = it; }
      else if (q.type === 'alpha') { o.q = it.q; o.f = it.f; o.t = it.t; o.len = it.n; o.l = it.l; o.hard = it.hard; if (q.revealed) o.a = it.a; }
      else { o.q = it.q; o.img = it.img; if (q.revealed) o.a = it.a; o.bx = bxPub(q, it); }
    }
    return o;
  }
  function send(m) {
    if (m.t === 'state') { m.seq = Date.now() * 100 + (seqN = (seqN + 1) % 100); m.b = BUILD; m.hid = HID; }
    if (m.t === 'fx') m.id = Math.random().toString(36).slice(2, 10);
    if (hbc) try { hbc.postMessage(m); } catch (e) {}
    if (conn && conn.open) try { conn.send(m); } catch (e) {}
    if (hmq && H.code && (m.t === 'state' || m.t === 'fx' || m.t === 'draw')) hmq.pub(TOPIC + H.code + '/' + (m.t === 'state' ? 'state' : 'fx'), m, m.t === 'state');
  }
  function startHostMQ(code) {
    if (hmq) hmq.end(); mqScreen = false; scrOn = {};
    var base = TOPIC + code + '/';
    hmq = mqLink({
      onConnect: function (cl) { cl.subscribe(base + 'screen'); cl.subscribe(base + 'in'); cl.subscribe(base + 'host'); cl.publish(base + 'host', JSON.stringify({ hid: HID, at: Date.now() })); push(); },
      onMessage: function (t, m, url, old) { if (t === base + 'host') { if (!old && m && m.hid && m.hid !== HID) release('Another device took over screen ' + code + '. Connect again to take it back.'); return; } if (t === base + 'in') { phoneMsg(m); return; } if (t === base + 'screen') { var was = mqScreen; scrOn[url] = !!(m && m.on); mqScreen = Object.keys(scrOn).some(function (k) { return scrOn[k]; }); if (mqScreen && !was) push(); paintLink(); } },
      onState: function () { paintLink(); }
    });
  }
  function push() { save(); if (hasGame() && !push._t) push._t = setTimeout(function () { push._t = 0; if (hasGame()) { var mine = saves().filter(function (g) { return g.id === H.gameId; })[0]; saveGame(mine && !mine.auto ? mine.name : H.title, !(mine && !mine.auto)); } }, 4000); send({ t: 'state', s: pub() }); if (hmq && H.code) hmq.pub(TOPIC + H.code + '/play', playState(), true); if (typeof renderTeams === 'function' && root) renderTeams(); }
  function fx(name, extra) { var m = { t: 'fx', fx: name }; if (extra) for (var k in extra) m[k] = extra[k]; send(m); }
  function onHostMsg(m, via) {
    if (!m) return;
    if (via === 'bc') bcSeen = Date.now();
    if (m.t === 'host' && m.hid && m.hid !== HID) { release('Another tab took over this screen.'); return; }
    if (m.t === 'hello') push();
    paintLink();
  }
  function connect(code) {
    code = cleanCode(code); if (code.length !== 4) return false;
    H.code = code; save();
    if (hbc) hbc.close();
    if ('BroadcastChannel' in window) { hbc = new BroadcastChannel(PREFIX + code); hbc.onmessage = function (e) { onHostMsg(e.data, 'bc'); }; hbc.postMessage({ t: 'ping' }); hbc.postMessage({ t: 'host', hid: HID }); }
    linkState = 'wait'; startHostMQ(code); paintLink();
    clearTimeout(retryT);
    if (window.Peer) {
      if (!hpeer || hpeer.destroyed) {
        hpeer = new window.Peer({ debug: 0 });
        hpeer.on('open', dial);
        hpeer.on('error', function (err) {
          if (err && err.type === 'peer-unavailable') { linkState = 'missing'; paintLink(); retryT = setTimeout(dial, 3000); }
          else { linkState = 'wait'; paintLink(); retryT = setTimeout(function () { if (hpeer) try { hpeer.destroy(); } catch (e) {} hpeer = null; connect(H.code); }, 4000); }
        });
        hpeer.on('disconnected', function () { try { hpeer.reconnect(); } catch (e) {} });
      } else dial();
    }
    push();
    return true;
  }
  function dial() {
    if (!hpeer || hpeer.destroyed || !hpeer.open || !H.code) return;
    if (conn) try { conn.close(); } catch (e) {}
    conn = hpeer.connect(PREFIX + H.code, { reliable: true });
    conn.on('open', function () { linkState = 'on'; paintLink(); push(); });
    conn.on('data', function (m) { onHostMsg(m, 'peer'); });
    conn.on('close', function () { linkState = 'wait'; paintLink(); clearTimeout(retryT); retryT = setTimeout(dial, 2000); });
  }
  function linked() { return !!H.code && ((conn && conn.open) || Date.now() - bcSeen < 7000 || (hmq && hmq.on() && mqScreen)); }
  function paintLink() {
    var el = $('[data-status]'); if (!el) return;
    var on = linked();
    el.className = 'hc-status ' + (on ? 'is-on' : H.code ? 'is-wait' : '');
    el.querySelector('span').textContent = on ? 'Screen ' + H.code : H.code ? (linkState === 'missing' ? 'Looking for ' + H.code + '…' : 'Connecting ' + H.code + '…') : 'Connect screen';
    var ms = $('[data-m-scr]'); if (ms) { ms.textContent = on ? 'Screen ' + H.code + ' connected' : H.code ? 'Connecting to ' + H.code + '…' : 'Connect a screen'; $('[data-m-scrsub]').textContent = on ? 'Tap to change or disconnect.' : 'Show the game on a TV, projector or laptop.'; $('[data-m-scrdot]').className = on ? 'is-on' : ''; }
    var ns = $('.hc-nowscr'); if (ns) ns.hidden = on || !(H.round > 0);
    var cs = $('[data-connect-sec]'); if (cs) cs.hidden = (on || (H.round > 0 && !H.ended)) && !cs.dataset.force;   // tucked away once the game is running; tap the screen status to bring it back
  }
  setInterval(function () { send({ t: 'ping' }); paintLink(); }, 2500);
  setInterval(function () { if (H.code) send({ t: 'state', s: pub() }); }, 5000);

  /* timer */
  function timerLeft() { var t = H.timer; return t.running ? Math.max(0, t.endsAt - Date.now()) : t.remaining; }
  function timerStart() { var t = H.timer; if (t.running) return; if (t.remaining <= 0) t.remaining = t.total; t.running = true; t.endsAt = Date.now() + t.remaining; push(); paintTimer(); }
  function timerPause() { var t = H.timer; if (!t.running) return; t.remaining = timerLeft(); t.running = false; push(); paintTimer(); }
  function timerReset(total) { var t = H.timer; if (total) t.total = total; t.running = false; t.remaining = t.total; push(); paintTimer(); }
  function timerAdd(ms) { var t = H.timer; if (t.running) t.endsAt += ms; else t.remaining = Math.max(0, t.remaining + ms); if (timerLeft() > t.total) t.total = timerLeft(); push(); paintTimer(); }
  function paintTimer() {
    var n = $('[data-tnum]'), left = timerLeft();
    if (n) { n.textContent = fmtT(left); n.classList.toggle('is-low', left <= 10000); }
    var tf = $('[data-tflow]'); if (tf) tf.textContent = fmtT(left);
    var b = $('[data-tgo]'); if (b) b.textContent = H.timer.running ? 'Pause' : 'Start';
    $$('[data-tset]').forEach(function (x) { x.classList.toggle('is-on', +x.getAttribute('data-tset') === H.timer.total); });
  }
  setInterval(function () {
    var t = H.timer;
    if (t.running && Date.now() >= t.endsAt && H.view === 'pw' && H.pw.phase === 'play') { t.running = false; t.remaining = 0; pwMark('miss', 'time'); }
    else if (t.running && Date.now() >= t.endsAt) { t.running = false; t.remaining = 0; if (H.view === 'fm' && H.fm && H.fm.phase === 'answer') { H.fm.phase = 'recap'; H.fm.rc = 0; H.fm.last = null; renderAll(); toast('Time’s up for ' + ((H.teams[fmTeam()] || {}).name || '')); } else if (H.view === 'star' && H.star.phase === 'play') { H.star.phase = 'done'; renderAll(); } else if (H.view === 'words') { H.words.why = 'time'; H.view = 'turnend'; renderViews(); renderTab(); paintNow(); toast('Time’s up for ' + (team(H.words.team) || {}).name); }
      else if (H.view === 'qa' && H.qa.type === 'alpha' && H.qa.phase !== 'reveal' && H.qa.mode === 'q') {
        H.qa.tEnd = Date.now(); var at = H.qa.idx;
        setTimeout(function () { if (H.view !== 'qa' || H.qa.type !== 'alpha' || H.qa.phase === 'reveal' || H.qa.idx !== at || H.timer.running) return; if (at + 1 < sq0() + sqN()) qaNext(1); else { toast('Last puzzle done · start the answer reveal'); renderAll(); } }, 1800);
      }
      else if (H.roundType === 'bmo' && H.bmo && !H.bmo.done) { bmoSkip(); }
      else if (H.roundType === 'impostor' && H.imp && H.imp.phase === 'discuss') { impStartVote(); }
      else if (H.view === 'charades' && H.cha && H.cha.phase === 'play') { chaTimeUp(); }
      else if (H.view === 'pictionary' && H.pict && H.pict.phase === 'play') { pictTimeUp(); }
      push(); fx('end'); }
    paintTimer();
  }, 200);

  /* actions */
  function team(i) { return H.teams[i]; }
  function pts(i, d, kind) { var t = team(i); if (!t || !d) return; t.score += d; H.ledger.push([i, d]); var r = kind === 'pen' ? 'pen' : String(H.round || 0); H.byRound = H.byRound || {}; var br = H.byRound[r] = H.byRound[r] || {}; br[i] = (br[i] || 0) + d; }
  function roundPts(i) { var br = H.byRound || {}, out = [], jn = (H.teams[i] || {}).joined || 0; for (var r = 1; r <= Math.max(H.round, 0); r++) out.push(r < jn ? null : (br[r] || {})[i] || 0); return { rounds: out, extra: (br['0'] || {})[i] || 0, pen: (br.pen || {})[i] || 0 }; }
  function addScore(i, d) { snap(); pts(i, d); push(); renderTeams(); if (H.tab === 'quiz') renderTab(); }
  var toastT = null;
  function toast(msg) { var el = $('[data-toast]'); if (!el) return; el.textContent = msg; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 2200); }
  function splash(text, sub) { fx('splash', { text: text, sub: sub || '' }); }
  function resetTally() { var w = H.words; w.correct = w.skipped = w.buzzed = 0; w.stream = []; }
  /* ---------- phones: teams join with the screen code and answer Written Round / AlphaSum ---------- */
  var PHONE_OK = { alpha: 1 };   // rounds teams can answer on their phones
  function phOn() { return !!(PHONE_OK[H.roundType] && H.round > 0 && (H.planPh || [])[H.round - 1]); }
  function rkey() { return (H.gameId || 'g') + ':' + H.round; }
  function phNorm(x) { return String(x == null ? '' : x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(the|a|an)\b/g, ' ').replace(/\s+/g, ' ').trim(); }
  function phAuto(ans, correct) {
    var a = phNorm(ans); if (!a) return false;
    return String(correct || '').split(/\s*\/\s*|\s+or\s+/i).some(function (alt) {
      var c = phNorm(alt.replace(/\(.*?\)/g, '')); if (!c) return false;
      if (a === c || a.replace(/ /g, '') === c.replace(/ /g, '')) return true;
      return c.length >= 4 && a.length >= 3 && (c.indexOf(a) === 0 && a.length >= c.length * .6 || a.indexOf(c) > -1);
    });
  }
  function phState() { var P = H.ph; if (!P || P.rk !== rkey()) P = H.ph = { rk: rkey(), ans: {}, mark: {}, seen: -1, added: false }; return P; }
  function phTeams() { var P = H.ph; if (!P || P.rk !== rkey()) return []; return Object.keys(P.ans).map(Number).filter(function (t) { return H.teams[t]; }); }
  function phMark(t, i) { var P = phState(), k = t + ':' + i; if (P.mark[k] != null) return P.mark[k]; var it = (QA[H.roundType] || [])[sq0() + i], a = (P.ans[t] || {})[i]; if (!it) return false; if (H.roundType === 'alpha') return !!a && asKey(a) === asKey(it.a); return phAuto(a, it.a); }
  function asKey(x) { return String(x == null ? '' : x).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z]/g, ''); }   // AlphaSum: exact spelling, spaces and punctuation ignored
  function phFill() { var P = phState(); if (P.added) return; var n = sqN(), wd = H.qa.wd = H.qa.wd || {}; phTeams().forEach(function (t) { var c = 0; for (var i = 0; i < n; i++) if (phMark(t, i)) c++; wd[t] = c; }); }
  function phoneMsg(m) {
    if (!m || !m.dev || typeof m.dev !== 'string') return;
    H.devs = H.devs || {};
    if (m.t === 'join') {
      var name = String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 24); if (!name) return;
      var ti = -1; H.teams.forEach(function (t, i) { if (ti < 0 && phNorm(t.name) === phNorm(name)) ti = i; });
      if (ti < 0) {
        if (H.teams.length >= MAXT) return;
        var used = H.teams.map(function (t) { return t.color; });
        H.teams.push({ name: name, color: COLORS.filter(function (c) { return used.indexOf(c) < 0; })[0] || COLORS[H.teams.length % COLORS.length], score: 0, strikes: 0, joined: H.round || 0 });
        ti = H.teams.length - 1; toast(name + ' joined on a phone');
      } else if (H.devs[m.dev] !== ti) toast(H.teams[ti].name + ' joined on a phone');
      H.devs[m.dev] = ti; push(); renderAll(); return;
    }
    if (m.t === 'ans') {
      var tid = H.devs[m.dev]; if (tid == null || !H.teams[tid] || m.rk !== rkey() || !phOn() || H.qa.phase === 'reveal') return;
      var P = phState(), i = +m.i; if (!(i >= 0) || i >= sqN() || i > Math.max(P.seen, H.qa.idx - sq0())) return;
      if (H.roundType === 'alpha') {
        if (i > H.qa.idx - sq0()) return;   // phones lock answers when time runs out; a late-arriving answer for an earlier puzzle still counts
        if (P.ans[tid] && P.ans[tid][i]) return;   // first answer is final
      }
      (P.ans[tid] = P.ans[tid] || {})[i] = String(m.a == null ? '' : m.a).slice(0, 80);
      save(); clearTimeout(phoneMsg._t); phoneMsg._t = setTimeout(function () { push(); if (H.tab === 'quiz') renderTab(); }, 250);
    }
    // Bemaamoo: a team plays a word on their turn. Scored and broadcast instantly — no reveal phase.
    if (m.t === 'word') {
      var tid2 = H.devs[m.dev]; if (tid2 == null || !H.teams[tid2]) return;
      var res = bmoWord(tid2, String(m.w == null ? '' : m.w).slice(0, 40));
      H.bmoFb = { dev: m.dev, n: m.n, res: res };
      push(); if (H.tab === 'quiz') renderTab();
    }
  }
  function phItem(type, it) {
    if (!it) return null;
    if (type === 'alpha') return { f: it.f, t: it.t, n: it.hard ? '' : it.n, l: it.l, c: it.q, h: it.hard ? 1 : 0 };
    return { q: it.q + (it.opts && it.opts.length ? '' : '') };
  }
  function playState() {
    var o = { v: 1, b: PLAY_BUILD, seq: Date.now(), title: H.title, teams: H.teams.map(function (t) { return { name: t.name, color: t.color }; }), devs: H.devs || {}, on: false };
    if (H.round && !H.ended) o.now = { round: H.round, rounds: H.plan.length, name: GNAME[H.roundType] || '' };
    if (H.ended) o.over = true;
    o.scores = H.teams.map(function (t) { return t.score; });
    if (H.roundType === 'bmo' && H.bmo && !H.ended) {
      var rb = H.bmo, R = bmoRound();
      o.on = true; o.type = 'bmo'; o.name = 'Bemaamoo';
      o.bmo = { cat: window.BMO ? window.BMO.catName(rb.cat) : rb.cat, dictStatus: rb.dictStatus, done: rb.done, turn: rb.game.turn, R: R ? { entries: R.entries, gaps: R.gaps || [] } : null };
      if (H.bmoFb) o.bmoFbFor = H.bmoFb;
      var bt = H.timer; o.timer = { left: bt.running ? Math.max(0, bt.endsAt - Date.now()) : bt.remaining, running: bt.running, total: bt.total };
      return o;
    }
    if (!phOn() || H.ended) return o;
    var q = H.qa, list = QA[H.roundType] || [], P = phState();
    var s0 = sq0(), rel = q.idx - s0;
    if (q.phase !== 'reveal' && H.view === 'qa') P.seen = Math.max(P.seen, rel);
    var t = H.timer, left = t.running ? Math.max(0, t.endsAt - Date.now()) : t.remaining;
    o.on = true; o.rk = rkey(); o.type = H.roundType; o.name = GNAME[H.roundType]; o.round = H.round; o.n = sqN();
    o.phase = q.phase === 'reveal' ? 'reveal' : 'ask'; o.cur = H.view === 'qa' ? rel : -1;
    o.qs = []; for (var i = 0; i <= P.seen && i < sqN(); i++) o.qs.push(phItem(H.roundType, list[s0 + i]));
    o.timer = { left: left, running: t.running, total: t.total };
    o.count = {}; Object.keys(P.ans).forEach(function (k) { o.count[k] = Object.keys(P.ans[k]).filter(function (x) { return P.ans[k][x]; }).length; });
    if (o.phase === 'reveal') {
      o.rev = []; o.res = {};
      var shown = qaRv() - s0;   // phones only get answers the host has revealed
      for (var r = 0; r <= shown && r < sqN(); r++) o.rev.push(list[s0 + r].a);
      phTeams().forEach(function (tm) { o.res[tm] = []; for (var r2 = 0; r2 <= shown && r2 < sqN(); r2++) o.res[tm].push(phMark(tm, r2) ? 1 : 0); });
    }
    return o;
  }
  function phJoinBox() {
    return H.code ? '<div class="hc-phj"><div><b>Teams can answer on their phones</b><span>Open <u>blaccuniversal.com/pqt/play</u> and enter code <em>' + esc(H.code) + '</em>, then their team name. Answer sheets still work too.</span></div></div>'
      : '<div class="hc-phj"><div><b>Answering on phones?</b><span>Connect a screen first. Teams join with the screen’s code at blaccuniversal.com/pqt/play.</span></div></div>';
  }
  function phHostAsk() {
    var P = phState(), n = sqN(), devs = H.devs || {}, on = {};
    Object.keys(devs).forEach(function (d) { if (H.teams[devs[d]]) on[devs[d]] = 1; });
    var ids = Object.keys(on).map(Number);
    var out = phJoinBox();
    if (ids.length) out += '<div class="hc-phl">' + ids.map(function (t) { var c = Object.keys(P.ans[t] || {}).filter(function (x) { return P.ans[t][x]; }).length; return '<span style="--c:' + H.teams[t].color + '"><i></i>' + esc(H.teams[t].name) + '<b>' + c + '/' + n + '</b></span>'; }).join('') + '</div>';
    return out;
  }
  function phHostReveal(it) {
    var ids = phTeams(); if (!ids.length || !it) return '';
    var i = H.qa.idx - sq0(), P = phState();
    return '<p class="hc-sub" style="margin-top:16px">Phone answers · ' + (H.roundType === 'alpha' ? 'puzzle ' : 'question ') + (i + 1) + '</p><div class="hc-pha">' + ids.map(function (t) {
      var a = (P.ans[t] || {})[i] || '', ok = phMark(t, i);
      return '<button type="button" class="hc-pha__r' + (ok ? ' is-ok' : '') + '" data-phm="' + t + ':' + i + '" style="--c:' + H.teams[t].color + '"><i></i><span class="hc-pha__n">' + esc(H.teams[t].name) + '</span><span class="hc-pha__a">' + (a ? esc(a) : '<em>No answer</em>') + '</span><b>' + (ok ? '✓' : '✕') + '</b></button>';
    }).join('') + '</div><p class="hc-note" style="margin-top:6px">Matched automatically. Tap a team to flip it.</p>';
  }
  function startRound(type) {
    snap(); H.round++; H.roundType = type; H.ledger = []; H.paused = false;
    resetTally(); H.timer.running = false; H.timer.remaining = H.timer.total;
    if (type === 'answers') { H.feud = { qi: H.feud.qi || 0, out: {}, strikes: 0, awardedTo: null, awardedPts: 0 }; fmNew(); }
    H.picks = {}; H.words.done = [];
    if (type === 'star') starReset();
    if (type === 'race') raceNew();
    if (type === 'nrace') nraceNew();
    if (type === 'catchphrase') catchphraseNew();
    if (type === 'bmo') bmoNew();
    if (type === 'impostor') impNew();
    if (type === 'pw') pwReset();
    if (type === 'charades') chaReset();
    if (type === 'pictionary') pictReset();
    if (type === 'lyrics') { H.lyr = null; lyrState(); }
    if (SEQ[type]) H.ph = null;
    if (QA_TYPES[type]) H.qa = { wr: {}, type: type, mode: QA_BOARD[type] ? 'board' : 'q', idx: (H.qaPos[type] || 0) % Math.max(1, (QA[type] || []).length), clue: 1, revealed: false, mark: '', phase: 'ask' };
    if (SEQ[type]) { var ln = (QA[type] || []).length, cn = Math.min(SEQ_N, ln), st = H.qa.idx; if (st + cn > ln) st = 0; H.qa.start = st; H.qa.cnt = cn; H.qa.idx = st; }
    if (H.round > H.plan.length) H.plan.push(type); else H.plan[H.round - 1] = type;
    H.view = 'intro'; H.tab = 'quiz'; push(); renderAll(); toast('Round ' + H.round + ' of ' + H.plan.length + ' · ' + GNAME[type]);
  }
  var GNAME = { lyrics: 'Finish The Lyrics', pw: 'Password', race: 'Word Race', nrace: 'Number Race', catchphrase: 'Catchphrase', words: 'All Except These Ones', answers: 'Quests Feud', names: 'Hi, My Name Is…', spell: 'Spelling Bee', written: 'Written Round', roulette: 'Roulette', rapid: 'Rapid Fire', talk: 'Discussion', alpha: 'AlphaSum', star: 'Superstar', bmo: 'Bemaamoo', impostor: 'Impostor', charades: 'Charades', pictionary: 'Pictionary' };
  PARTY_ROUNDS.forEach(function (r) { GNAME[r.key] = r.label; });
  // Adult 18+'s round picker is just its own party-game rounds — Bemaamoo, Spelling Bee and the
  // rest of the standard list don't belong in an 18+ game night. Classic and Kids keep the
  // standard list only. Party is every round the console has, standard and party-style alike —
  // a full game night in one mode. Impostor is bespoke (not a PARTY_ROUNDS card round) but
  // belongs in Adult's (and Party's) list alongside them.
  var GORDER = H.mode === 'adult'
    ? PARTY_ROUNDS.map(function (r) { return r.key; }).concat(['impostor', 'charades', 'pictionary']).sort(function (a, b) { return GNAME[a].localeCompare(GNAME[b]); })
    : H.mode === 'party'
      ? Object.keys(GNAME).sort(function (a, b) { return GNAME[a].localeCompare(GNAME[b]); })
      : Object.keys(GNAME).filter(function (k) { return !PARTY[k] && k !== 'impostor'; }).sort(function (a, b) { return GNAME[a].localeCompare(GNAME[b]); });
  function nextPlanned() { return H.round < H.plan.length ? H.plan[H.round] : null; }
  // Written Round / AlphaSum: counts set on the score sheet (and phone results) are added when the round is left, even if "Add" wasn't tapped
  function addPending() {
    if (!SEQ[H.roundType] || !H.qa) return;
    if (phOn()) phFill();
    var wd = H.qa.wd || {}, msg = [];
    H.teams.forEach(function (t, i) { var v = wd[i] || 0; if (v) { pts(i, v); msg.push(t.name + ' +' + v); } });
    H.qa.wd = {}; if (H.ph) H.ph.added = true;
    if (msg.length) { save(); toast('Added · ' + msg.join(' · ')); }
  }
  // Rounds scored by the host (Written Round, AlphaSum): warn before moving on if some teams have no points from this round
  function unscored() {
    if (!SEQ[H.roundType] || !H.round || H.ended) return [];
    var wd = (H.qa && H.qa.wd) || {}, br = (H.byRound || {})[String(H.round)] || {};
    if (phOn() && H.ph && !H.ph.added) { var tmp = {}; phTeams().forEach(function (t) { var c = 0, n = sqN(); for (var i = 0; i < n; i++) if (phMark(t, i)) c++; tmp[t] = c; }); Object.keys(tmp).forEach(function (k) { if (tmp[k]) wd[k] = wd[k] || tmp[k]; }); }
    return H.teams.map(function (t, i) { return { i: i, name: t.name, color: t.color }; }).filter(function (x) { return !br[x.i] && !wd[x.i]; });
  }
  function goNext(force) {
    var miss = force ? [] : unscored();
    if (miss.length) {
      var box = $('[data-unscored]'), all = miss.length === H.teams.length;
      box.querySelector('[data-us-msg]').innerHTML = '<b>' + (all ? 'No points added for ' + esc(GNAME[H.roundType]) + ' yet' : 'Some teams have no points from ' + esc(GNAME[H.roundType])) + '</b><span>' +
        miss.map(function (x) { return '<i style="background:' + x.color + '"></i>' + esc(x.name); }).join('') + '</span>';
      closeSheets(); box.hidden = false; return;
    }
    addPending(); var n = nextPlanned(); if (n) startRound(n); else openEnd();
  }
  var PHONE_IC = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M11 18.5h2"/></svg>';
  var PAPER_IC = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2.5H7a1.5 1.5 0 0 0-1.5 1.5v16A1.5 1.5 0 0 0 7 21.5h10a1.5 1.5 0 0 0 1.5-1.5V7z"/><path d="M14 2.5V7h4.5M9 12h6M9 15.5h6M9 9h2"/></svg>';
  function renderPlan() {
    var lists = $$('[data-plan-list]'); if (!lists.length) return;
    $$('[data-plan-count]').forEach(function (c) { c.textContent = H.plan.length; });
    var html = H.plan.map(function (g, i) {
      var done = i < H.round, cur = i === H.round - 1;
      var ph = !!(H.planPh || [])[i];
      return '<li class="hc-plan__li"><button class="hc-plan__r' + (done ? ' is-done' : '') + (cur ? ' is-cur' : '') + '" type="button" data-plan-i="' + i + '"' + (done ? ' disabled' : '') + '><span>Round ' + (i + 1) + (cur ? ' · now' : done ? ' · played' : '') + '</span><b>' + GNAME[g] + '</b></button>' +
        (PHONE_OK[g] ? '<button type="button" class="hc-plan__ph' + (ph ? ' is-on' : '') + '" data-plan-ph="' + i + '"' + (done ? ' disabled' : '') + ' aria-pressed="' + ph + '" title="Answer on phones">' + (ph ? PHONE_IC : PAPER_IC) + '<span>' + (ph ? 'Phones' : 'Paper') + '</span></button>' : '') + '</li>';
    }).join('');
    lists.forEach(function (l) { l.innerHTML = html; });
  }
  function paintMenu() {
    var ps0 = $('.hc-plansec'); if (ps0) ps0.hidden = H.round > 0 && !H.ended;
    var fr = isFresh(), gbx = $('.hc-gbtns'); if (gbx) gbx.classList.toggle('is-fresh', fr);
    var gs = $('[data-gsum]'); if (gs) gs.innerHTML = fr ? '<b>New game</b><span>Set up your ' + teamWord() + 's and rounds to begin.</span>' : H.ended ? '<b>' + esc(H.title || 'PQT') + '</b><span>Game over · the winner is on the screen.</span>' : '<b>' + esc(H.title || 'PQT') + '</b><span>' + pl(H.teams.length, teamWord()) + ' · ' + pl(H.plan.length, 'round') + ' · ' + H.plan.map(function (g) { return GNAME[g]; }).join(', ') + '</span>';
    var gb = $('[data-gstart]'); if (gb) gb.hidden = !!H.ended || fr;
    var so = $('[data-setup-open]'); if (so) { so.textContent = H.ended ? 'Set up the next game' : fr ? 'Set up a game' : 'Set up'; so.classList.toggle('pbtn--white', !!H.ended || fr); }
    var svl = $('[data-saves-link]'); if (svl) svl.hidden = !(fr && saves().length);
    var gt = $('[data-m-gtitle]'); if (gt) gt.textContent = H.title || 'This game';
    var n = nextPlanned(), b = $('[data-m-next]'), sb = $('[data-m-next-sub]');
    if (b) b.textContent = isFresh() ? 'Set up a game' : H.ended ? 'Game over · set up a new one' : n ? 'Start round ' + (H.round + 1) + ' of ' + H.plan.length : 'All rounds played · end game';
    if (sb) sb.textContent = H.ended ? 'Name, teams and rounds for the next game.' : n ? GNAME[n] + ' · from your game plan' : 'Final scores and the winner on screen.';
    var ps = $('[data-m-plan-sub]'); if (ps) ps.textContent = pl(H.plan.length, 'round');
  }
  function restartRound() {
    if (!H.roundType) { toast('No round to restart yet'); return; }
    snap(); H.ledger.forEach(function (l) { var t = team(l[0]); if (t) t.score -= l[1]; }); H.ledger = []; if (H.byRound) delete H.byRound[String(H.round)]; H.words.done = [];
    resetTally(); H.timer.running = false; H.timer.remaining = H.timer.total;
    if (H.roundType === 'answers') { H.feud = { qi: H.feud.qi, out: {}, strikes: 0, awardedTo: null, awardedPts: 0 }; var keepQs = H.fm ? H.fm.qs : null; fmNew(); if (keepQs) H.fm.qs = keepQs; }
    if (H.roundType === 'star') starReset();
    if (H.roundType === 'race') raceNew();
    if (H.roundType === 'nrace') nraceNew();
    if (H.roundType === 'catchphrase') catchphraseNew();
    if (H.roundType === 'bmo') bmoNew();
    if (H.roundType === 'pw') pwReset();
    if (H.roundType === 'charades') chaReset();
    if (H.roundType === 'pictionary') pictReset();
    if (SEQ[H.roundType]) H.ph = null;
    if (QA_TYPES[H.roundType]) { H.qaUsed[H.roundType] = []; var oq = H.qa || {}; H.qa = { type: H.roundType, mode: QA_BOARD[H.roundType] ? 'board' : 'q', idx: 0, clue: 1, revealed: false, mark: '', phase: 'ask' }; if (SEQ[H.roundType]) { H.qa.start = oq.type === H.roundType ? oq.start || 0 : 0; H.qa.cnt = Math.min(SEQ_N, (QA[H.roundType] || []).length - H.qa.start); H.qa.idx = H.qa.start; } }
    H.view = 'intro'; push(); renderAll(); splash('Round ' + H.round, 'Restarted'); toast('Round ' + H.round + ' restarted');
  }
  function newGame() {
    H.gameId = Date.now().toString(36); H.ended = false;
    snap(); H.teams.forEach(function (t) { t.score = 0; t.strikes = 0; }); H.byRound = {}; H.round = 0; H.roundType = ''; H.ledger = []; H.paused = false;
    resetTally(); H.words.team = 0; H.timer.running = false; H.timer.remaining = H.timer.total;
    H.feud = { qi: 0, out: {}, strikes: 0, awardedTo: null, awardedPts: 0 };
    H.qa = { type: '', mode: 'board', idx: 0, clue: 1, revealed: false, mark: '', phase: 'ask' }; H.qaUsed = {}; H.qaPos = {}; H.bq = null; H.picks = {}; H.wheelLeft = null; H.bxWins = [];
    H.view = 'lobby'; push(); renderAll(); splash('New game', H.title); toast('New game started');
  }
  /* ---------- Word Race round: the tournament runs inside the console, using this game's teams ---------- */
  function raceCode() { var c = ''; for (var i = 0; i < 4; i++) c += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return c; }
  /* Word Race game points by final placing: champion 3, runner-up 2, every other team 1 for playing */
  function racePts(t, r) { r = r || (H.race && H.race.result) || {}; return t.name === r.champion ? 3 : (r.runner && t.name === r.runner) ? 2 : 1; }
  function raceNew() {
    if (!window.WREngine) { toast('Word Race did not load. Reload the page.'); return; }
    var E = window.WREngine, T = E.create((H.title || 'PQT') + ' · Word Race', { answerMode: 'voice' });
    H.teams.slice(0, 12).forEach(function (t) { try { E.addTeam(T, t.name); } catch (e) {} });
    T.room = raceCode(); T.pqt = { game: H.gameId || '', round: H.round };
    store('wr_t_' + T.id, T);
    var ix = store('wr_index') || []; ix.unshift({ id: T.id, name: T.name, created: T.created, status: 'setup', champion: null, teams: T.teams.length }); store('wr_index', ix.slice(0, 40));
    H.race = { id: T.id, room: T.room, result: null, added: false };
  }
  function renderRace() {
    var r = H.race; if (!r) return '<p class="hc-note hc-lead">Word Race did not start. Restart the round.</p>';
    var nx = nextPlanned(), out = '';
    if (r.result) {
      out += '<div class="hc-turn is-done"><span>Champion</span><b>' + esc(r.result.champion) + '</b></div><p class="hc-sub" style="margin-top:14px">Game points · champion 3 · runner-up 2 · everyone else 1</p><div class="hc-racepts">' +
        r.result.teams.map(function (t) { var pp = racePts(t, r.result); return '<div><span>' + esc(t.name) + ' <i>' + (pp === 3 ? 'champion' : pp === 2 ? 'runner-up' : 'played') + '</i></span><b>' + pp + '</b></div>'; }).join('') + '</div>' +
        (r.added ? '<p class="hc-note">Added to the game scores.</p>' : '<button class="pbtn pbtn--white pbtn--lg pbtn--block" data-race="add" type="button">Add these to the game scores</button>') +
        '<button class="pbtn pbtn--o pbtn--lg pbtn--block hc-fin" data-gonext type="button">' + (nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>';
    } else out += '<p class="hc-note">Teams come from this game. Run the tournament below.</p>';
    return out;
  }
  function paintRace() {
    var box = $('[data-racebox]'); if (!box) return;
    var on = H.roundType === 'race' && H.race && !H.ended;
    box.hidden = !on;
    var f = box.querySelector('iframe'), src = on ? '/pqt/wordrace/host/?embed=1&t=' + encodeURIComponent(H.race.id) : '';
    if (!on) { if (f) f.remove(); return; }
    if (!f || f.getAttribute('data-src') !== src) { if (f) f.remove(); f = document.createElement('iframe'); f.className = 'hc-raceframe'; f.title = 'Word Race'; f.setAttribute('data-src', src); f.src = src; box.appendChild(f); }
  }
  function raceAct(a) {
    var r = H.race; if (!r) return; snap();
    if (a.indexOf('scene-') === 0) { var v = a.slice(6); if (v === 'rules') { H.view = 'intro'; push(); renderAll(); return; } r.scene = v; H.view = 'race'; var fr = document.querySelector('.hc-raceframe'); if (fr && fr.contentWindow) fr.contentWindow.postMessage({ wrHost: 1, t: 'scene', v: v }, location.origin); push(); renderAll(); return; }
    if (a === 'show') { H.view = 'race'; }
    else if (a === 'intro') { H.view = 'intro'; }
    else if (a === 'add' && r.result && !r.added) { r.result.teams.forEach(function (t) { var i = -1; H.teams.forEach(function (x, k) { if (x.name === t.name) i = k; }); var p = racePts(t, r.result); if (i > -1 && p > 0) pts(i, p); }); r.added = true; fx('win'); toast('Word Race points added'); }
    push(); renderAll();
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.wr) return;
    var d = e.data, f = document.querySelector('.hc-raceframe');
    if (d.t === 'h' && f) f.style.height = Math.max(400, d.h) + 'px';
    if (d.t === 'done' && H.race && d.id === H.race.id) { H.race.result = { champion: d.champion, runner: d.runner || '', teams: d.teams }; save(); renderAll(); toast(d.champion + ' win Word Race'); }
    if (d.t === 'scene' && H.race && H.roundType === 'race') { H.race.scene = d.v; H.view = 'race'; push(); renderAll(); }
  });
  /* ---------- Number Race round: same mechanics as Word Race (tournament engine, Bangarang, scoring), different battles ---------- */
  function nraceCode() { var c = ''; for (var i = 0; i < 4; i++) c += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return c; }
  /* Number Race game points by final placing: champion 3, runner-up 2, every other team 1 for playing */
  function nracePts(t, r) { r = r || (H.nrace && H.nrace.result) || {}; return t.name === r.champion ? 3 : (r.runner && t.name === r.runner) ? 2 : 1; }
  function nraceNew() {
    if (!window.NREngine) { toast('Number Race did not load. Reload the page.'); return; }
    var E = window.NREngine, T = E.create((H.title || 'PQT') + ' · Number Race', { answerMode: 'voice' });
    H.teams.slice(0, 12).forEach(function (t) { try { E.addTeam(T, t.name); } catch (e) {} });
    T.room = nraceCode(); T.pqt = { game: H.gameId || '', round: H.round };
    store('nr_t_' + T.id, T);
    var ix = store('nr_index') || []; ix.unshift({ id: T.id, name: T.name, created: T.created, status: 'setup', champion: null, teams: T.teams.length }); store('nr_index', ix.slice(0, 40));
    H.nrace = { id: T.id, room: T.room, result: null, added: false };
  }
  function renderNRace() {
    var r = H.nrace; if (!r) return '<p class="hc-note hc-lead">Number Race did not start. Restart the round.</p>';
    var nx = nextPlanned(), out = '';
    if (r.result) {
      out += '<div class="hc-turn is-done"><span>Champion</span><b>' + esc(r.result.champion) + '</b></div><p class="hc-sub" style="margin-top:14px">Game points · champion 3 · runner-up 2 · everyone else 1</p><div class="hc-racepts">' +
        r.result.teams.map(function (t) { var pp = nracePts(t, r.result); return '<div><span>' + esc(t.name) + ' <i>' + (pp === 3 ? 'champion' : pp === 2 ? 'runner-up' : 'played') + '</i></span><b>' + pp + '</b></div>'; }).join('') + '</div>' +
        (r.added ? '<p class="hc-note">Added to the game scores.</p>' : '<button class="pbtn pbtn--white pbtn--lg pbtn--block" data-nrace="add" type="button">Add these to the game scores</button>') +
        '<button class="pbtn pbtn--o pbtn--lg pbtn--block hc-fin" data-gonext type="button">' + (nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>';
    } else out += '<p class="hc-note">Teams come from this game. Run the tournament below.</p>';
    return out;
  }
  function paintNRace() {
    var box = $('[data-nracebox]'); if (!box) return;
    var on = H.roundType === 'nrace' && H.nrace && !H.ended;
    box.hidden = !on;
    var f = box.querySelector('iframe'), src = on ? '/pqt/numberrace/host/?embed=1&t=' + encodeURIComponent(H.nrace.id) : '';
    if (!on) { if (f) f.remove(); return; }
    if (!f || f.getAttribute('data-src') !== src) { if (f) f.remove(); f = document.createElement('iframe'); f.className = 'hc-raceframe'; f.title = 'Number Race'; f.setAttribute('data-src', src); f.src = src; box.appendChild(f); }
  }
  function nraceAct(a) {
    var r = H.nrace; if (!r) return; snap();
    if (a.indexOf('scene-') === 0) { var v = a.slice(6); if (v === 'rules') { H.view = 'intro'; push(); renderAll(); return; } r.scene = v; H.view = 'nrace'; var fr = document.querySelector('.hc-raceframe'); if (fr && fr.contentWindow) fr.contentWindow.postMessage({ nrHost: 1, t: 'scene', v: v }, location.origin); push(); renderAll(); return; }
    if (a === 'show') { H.view = 'nrace'; }
    else if (a === 'intro') { H.view = 'intro'; }
    else if (a === 'add' && r.result && !r.added) { r.result.teams.forEach(function (t) { var i = -1; H.teams.forEach(function (x, k) { if (x.name === t.name) i = k; }); var p = nracePts(t, r.result); if (i > -1 && p > 0) pts(i, p); }); r.added = true; fx('win'); toast('Number Race points added'); }
    push(); renderAll();
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.nr) return;
    var d = e.data, f = document.querySelector('.hc-raceframe');
    if (d.t === 'h' && f) f.style.height = Math.max(400, d.h) + 'px';
    if (d.t === 'done' && H.nrace && d.id === H.nrace.id) { H.nrace.result = { champion: d.champion, runner: d.runner || '', teams: d.teams }; save(); renderAll(); toast(d.champion + ' win Number Race'); }
    if (d.t === 'scene' && H.nrace && H.roundType === 'nrace') { H.nrace.scene = d.v; H.view = 'nrace'; push(); renderAll(); }
  });
  /* ---------- Catchphrase round: own engine (team turns, skip-to-bonus chain), same embedded-iframe
     pattern as Word Race / Number Race, but scoring is raw accumulated points, not a placing, and the
     host's own in-iframe UI (not a parent-driven “scene”) runs the whole turn/bonus flow. ---------- */
  function catchphraseNew() {
    if (!window.CPEngine) { toast('Catchphrase did not load. Reload the page.'); return; }
    var E = window.CPEngine, T = E.create((H.title || 'PQT') + ' · Catchphrase', H.teams.slice(0, 8).map(function (t) { return t.name; }));
    T.room = raceCode(); T.pqt = { game: H.gameId || '', round: H.round };
    store('cp_t_' + T.id, T);
    var ix = store('cp_index') || []; ix.unshift({ id: T.id, name: T.name, created: T.created, teams: T.teams.length }); store('cp_index', ix.slice(0, 40));
    H.catchphrase = { id: T.id, room: T.room, result: null, added: false };
  }
  function renderCatchphrase() {
    var r = H.catchphrase; if (!r) return '<p class="hc-note hc-lead">Catchphrase did not start. Restart the round.</p>';
    var nx = nextPlanned(), out = '';
    if (r.result) {
      out += '<p class="hc-sub">Final scores</p><div class="hc-racepts">' + r.result.teams.slice().sort(function (a, b) { return b.pts - a.pts; }).map(function (t) { return '<div><span>' + esc(t.name) + '</span><b>' + t.pts + '</b></div>'; }).join('') + '</div>' +
        (r.added ? '<p class="hc-note">Added to the game scores.</p>' : '<button class="pbtn pbtn--white pbtn--lg pbtn--block" data-catchphrase="add" type="button">Add these to the game scores</button>') +
        '<button class="pbtn pbtn--o pbtn--lg pbtn--block hc-fin" data-gonext type="button">' + (nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>';
    } else {
      out += '<p class="hc-note">Teams come from this game. Set up categories and start play in the console below.</p>' +
        '<div class="hc-row" style="margin:10px 0"><button class="pbtn' + (H.view === 'catchphrase' ? ' pbtn--white' : '') + '" type="button" data-catchphrase="show">Show on the big screen</button><button class="pbtn' + (H.view !== 'catchphrase' ? ' pbtn--white' : '') + '" type="button" data-catchphrase="intro">Back to round intro</button></div>';
    }
    return out;
  }
  function paintCatchphrase() {
    var box = $('[data-cpbox]'); if (!box) return;
    var on = H.roundType === 'catchphrase' && H.catchphrase && !H.ended;
    box.hidden = !on;
    var f = box.querySelector('iframe'), src = on ? '/pqt/catchphrase/host/?embed=1&t=' + encodeURIComponent(H.catchphrase.id) : '';
    if (!on) { if (f) f.remove(); return; }
    if (!f || f.getAttribute('data-src') !== src) { if (f) f.remove(); f = document.createElement('iframe'); f.className = 'hc-raceframe hc-cpframe'; f.title = 'Catchphrase'; f.setAttribute('data-src', src); f.src = src; box.appendChild(f); }
  }
  function catchphraseAct(a) {
    var r = H.catchphrase; if (!r) return; snap();
    if (a === 'show') H.view = 'catchphrase';
    else if (a === 'intro') H.view = 'intro';
    else if (a === 'add' && r.result && !r.added) { r.result.teams.forEach(function (t) { var i = -1; H.teams.forEach(function (x, k) { if (x.name === t.name) i = k; }); if (i > -1 && t.pts) pts(i, t.pts); }); r.added = true; fx('win'); toast('Catchphrase points added'); }
    push(); renderAll();
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.cp !== 1) return;
    var d = e.data, f = document.querySelector('.hc-cpframe');
    if (d.t === 'h' && f) f.style.height = Math.max(400, d.h) + 'px';
    if (d.t === 'done' && H.catchphrase && d.id === H.catchphrase.id) { H.catchphrase.result = { teams: d.teams }; save(); renderAll(); toast('Catchphrase finished'); }
  });
  /* ---------- Bemaamoo round: a shared board, one word per turn, real Bemaamoo scoring (base +
     Maverick + Concord + Regen + Keystone) via the real game's own engine. Same embedded-iframe
     pattern as Word Race / Catchphrase, but points are added to the game score live, turn by turn,
     the moment the engine resolves a word — there’s no end-of-round “add to scores” step. ---------- */
  /* ---------- Bemaamoo: native round, no separate room — teams answer at blaccuniversal.com/pqt/play
     with the same game code as every other phone round (AlphaSum included). The real Bemaamoo engine
     (window.BMO) runs the scoring; the word list is fetched once by the host and cached in BMO_DICT.
     The per-turn clock (H.timer, same clock every round uses) is only armed once the list has actually
     finished loading — on a slow connection teams used to lose their turn before the board even showed. */
  var BMO_CATS = window.BMO ? window.BMO.CATS : [];
  var BMO_DICT = { cat: null, full: null, mav: null };
  var BMO_TURN_MS = 25000;
  function bmoFetchSet(file) {
    return fetch('/assets/bemaamoo/words/' + file + '?v=19').then(function (r) { if (!r.ok) throw new Error('bmo dict'); return r.text(); }).then(function (t) {
      var s = new Set(); t.split('\n').forEach(function (w) { w = w.trim(); if (w) s.add(w); }); return s;
    });
  }
  var BMO_LOADING = {};   // cat -> in-flight fetch promise, so a prefetch and a round-start never fetch the same list twice
  // Resolves once BMO_DICT holds this category — fetches it only if it isn't already cached or already loading.
  function bmoEnsureDict(cat) {
    if (BMO_DICT.cat === cat && BMO_DICT.full) return Promise.resolve();
    if (BMO_LOADING[cat]) return BMO_LOADING[cat];
    var full = window.BMO.listFile(cat, false), mav = window.BMO.hasMavList(cat) ? window.BMO.listFile(cat, true) : null;
    var p = Promise.all([bmoFetchSet(full), mav ? bmoFetchSet(mav) : Promise.resolve(null)]).then(function (r) {
      BMO_DICT = { cat: cat, full: r[0], mav: r[1] };
    }).finally(function () { delete BMO_LOADING[cat]; });
    BMO_LOADING[cat] = p;
    return p;
  }
  // Called in the background as soon as the host picks a category in Cards, so by the time they press
  // Start the list is often already sitting in BMO_DICT — the wait happens earlier, while they're still
  // setting up, instead of after the round (and the clock) have already started.
  function bmoPrefetch(cat) { if (window.BMO && cat) bmoEnsureDict(cat).catch(function () {}); }
  function bmoLoadDict(cat) {
    bmoEnsureDict(cat).then(function () {
      if (!H.bmo || H.bmo.cat !== cat) return;   // the round moved on while this was loading
      H.bmo.dictStatus = 'ready';
      bmoArmTurn();
      push(); renderAll();
    }).catch(function () {
      if (!H.bmo || H.bmo.cat !== cat) return;
      H.bmo.dictStatus = 'error'; push(); renderAll();
      toast('Could not load the word list — check the connection and try again.');
    });
  }
  function bmoNew() {
    if (!window.BMO) { toast('Bemaamoo did not load. Reload the page.'); return; }
    var cat = H.bmoCat || 'words_en', turns = Math.max(1, +H.bmoTurns || 4);
    var players = H.teams.slice(0, 12).map(function (t) { return { name: t.name }; });
    var G = window.BMO.create({ players: players, category: cat, limit: turns * Math.max(1, players.length) });
    H.bmo = { game: G, cat: cat, turns: turns, done: false, dictStatus: 'loading' };
    H.timer.running = false; H.timer.remaining = 0; H.timer.total = BMO_TURN_MS;
    bmoLoadDict(cat);
  }
  function bmoRound() { return H.bmo && H.bmo.game ? H.bmo.game.rounds[H.bmo.game.rounds.length - 1] : null; }
  function bmoArmTurn() {
    // Never while the list is still loading, and never before the host has actually put the board
    // up on the screen — a team's clock shouldn't run while nobody can see whose turn it is yet.
    if (!H.bmo || H.bmo.dictStatus !== 'ready' || H.bmo.done || H.view !== 'bmo') return;
    H.timer.total = BMO_TURN_MS; H.timer.remaining = BMO_TURN_MS; H.timer.running = false;
    timerStart();
  }
  function bmoFinish() {
    H.bmo.done = true; H.timer.running = false; H.timer.remaining = 0;
    save(); push(); renderAll(); fx('end'); toast('Bemaamoo round finished');
  }
  function bmoSkip() {
    var r = H.bmo; if (!r || !r.game || r.done || r.dictStatus !== 'ready') return;
    snap(); window.BMO.skip(r.game);
    if (bmoRound().done) { bmoFinish(); return; }
    save(); bmoArmTurn(); push(); renderAll();
  }
  // Called from phoneMsg() when a team submits a word for their turn. Returns {ok, why} or {ok:true, w, total, ...}.
  function bmoWord(teamIdx, raw) {
    var r = H.bmo;
    if (!r || r.done || H.roundType !== 'bmo') return { ok: false, why: 'closed' };
    if (r.dictStatus !== 'ready' || !BMO_DICT.full || BMO_DICT.cat !== r.cat) return { ok: false, why: 'loading' };
    if (teamIdx !== r.game.turn) return { ok: false, why: 'turn' };
    var chk = window.BMO.check(r.game, raw, BMO_DICT.full);
    if (!chk.ok) return chk;
    snap();
    var e = window.BMO.add(r.game, raw, { mav: BMO_DICT.mav });
    pts(e.p, e.total);
    if (bmoRound().done) { bmoFinish(); } else { save(); bmoArmTurn(); push(); renderAll(); }
    return { ok: true, w: e.w, total: e.total, mav: !!(e.mavs && e.mavs.length), con: !!e.con, acc: !!e.acc, key: !!e.key };
  }
  function bmoPub() {
    var r = H.bmo; if (!r || H.roundType !== 'bmo') return null;
    var R = bmoRound();
    return { on: true, catName: window.BMO ? window.BMO.catName(r.cat) : r.cat, dictStatus: r.dictStatus, done: r.done, turn: r.game.turn, R: R ? { entries: R.entries, gaps: R.gaps || [] } : null };
  }
  function renderBmo() {
    var r = H.bmo; if (!r) return '<p class="hc-note hc-lead">Bemaamoo did not start. Restart the round.</p>';
    var nx = nextPlanned(), catName = window.BMO ? window.BMO.catName(r.cat) : r.cat;
    var out = '<p class="hc-note">' + esc(catName) + ' · ' + r.turns + ' turns each · words are checked and scored instantly as each team plays on their phone.</p>' + phJoinBox();
    if (r.dictStatus === 'loading') out += '<p class="hc-note hc-lead">Loading the ' + esc(catName) + ' word list… the clock won’t start until this is ready.</p>';
    else if (r.dictStatus === 'error') out += '<p class="hc-note hc-lead" style="color:#ff8f82">Could not load the word list.</p><div class="hc-row" style="margin:10px 0"><button class="pbtn" type="button" data-bmo="retry">Try again</button></div>';
    else {
      var R = bmoRound(), cur = H.teams[r.game.turn] || {};
      if (!r.done) out += '<div class="bmo-head"><span class="bmo-turn" style="--c:' + esc(cur.color || '#999') + '"><i></i>' + esc(cur.name || '') + '’s turn</span><span class="bmo-timer' + (timerLeft() <= 10000 ? ' is-low' : '') + '" data-tnum>' + fmtT(timerLeft()) + '</span></div>';
      out += '<div class="bmo-wrap">' + bmoBoardHTML(R, function (p) { return (H.teams[p] || {}).color || '#999'; }, function (p) { return tn(p); }) + '</div>';
      if (!r.done) out += '<div class="hc-row" style="margin:10px 0"><button class="pbtn" type="button" data-bmo="skip">Skip this turn</button><button class="pbtn' + (H.view === 'bmo' ? ' pbtn--white' : '') + '" type="button" data-bmo="show">Show on the big screen</button></div>';
    }
    if (r.done) out += '<button class="pbtn pbtn--o pbtn--lg pbtn--block hc-fin" data-gonext type="button">' + (nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>';
    return out;
  }
  function bmoAct(a) {
    var r = H.bmo; if (!r) return;
    if (a === 'skip') { bmoSkip(); return; }
    if (a === 'retry') { bmoLoadDict(r.cat); renderAll(); return; }
    if (a === 'show') { H.view = 'bmo'; bmoArmTurn(); }
    else if (a === 'intro') H.view = 'intro';
    push(); renderAll();
  }
  function starPub() {
    var s = H.star; if (!s || H.roundType !== 'star') return null;
    var b = STAR_BEATS.filter(function (x) { return x[0] === s.preset; })[0] || STAR_BEATS[0], lv = STAR_LEVELS.filter(function (x) { return x[0] === s.level; })[0] || STAR_LEVELS[0];
    return { phase: s.phase, team: tn(s.team), preset: s.preset, beatName: b[1], bpm: s.bpm, level: s.level, levelName: lv[1].replace(/ \(.*\)/, ''), bars: s.bars, seed: s.seed, score: s.score };
  }
  function starReset() { var o = H.star || {}; H.star = { team: 0, preset: o.preset || 'late-night', bpm: o.bpm || 80, level: o.level || 'beginner', bars: o.bars || 16, seed: 0, phase: 'idle', done: [], score: null, startedAt: 0 }; }
  var IMP_DISCUSS_MS = 90000;
  function impNew() {
    var o = H.imp || {};
    H.imp = { cat: o.cat || IMPOSTOR_CATS[0], phase: 'setup', players: [], impIdx: null, viewIdx: 0, shown: false, voteIdx: 0, votes: {}, elim: null };
  }
  function impDeal() {
    var r = H.imp; if (!r) return;
    r.players = H.teams.slice(0, 16).map(function (t) { return t.name; });
    if (r.players.length < 3) { toast('Add at least 3 players (teams) first'); return; }
    r.impIdx = Math.floor(Math.random() * r.players.length);
    r.phase = 'reveal'; r.viewIdx = 0; r.shown = false;
    H.timer.running = false; H.timer.remaining = 0;
    save(); push(); renderAll();
  }
  function impReveal() { var r = H.imp; if (!r) return; r.shown = true; save(); push(); renderAll(); }
  function impNextReveal() {
    var r = H.imp; if (!r) return;
    r.shown = false;
    if (r.viewIdx < r.players.length - 1) { r.viewIdx++; }
    else { r.phase = 'discuss'; H.timer.total = IMP_DISCUSS_MS; H.timer.remaining = IMP_DISCUSS_MS; H.timer.running = false; H.view = 'impostor'; timerStart(); }
    save(); push(); renderAll();
  }
  function impStartVote() { var r = H.imp; if (!r) return; timerPause(); r.phase = 'vote'; r.voteIdx = 0; r.votes = {}; save(); push(); renderAll(); }
  function impCastVote(target) {
    var r = H.imp; if (!r || r.phase !== 'vote') return;
    r.votes[r.voteIdx] = target;
    if (r.voteIdx < r.players.length - 1) r.voteIdx++;
    else {
      var counts = {}; Object.keys(r.votes).forEach(function (k) { var v = r.votes[k]; counts[v] = (counts[v] || 0) + 1; });
      var top = null, topN = -1; Object.keys(counts).forEach(function (k) { if (counts[k] > topN) { topN = counts[k]; top = +k; } });
      r.elim = top; r.phase = 'result';
    }
    save(); push(); renderAll();
  }
  function impPub() {
    var r = H.imp; if (!r || H.roundType !== 'impostor') return null;
    // Never send the word, the impostor's identity, or anyone's vote before the result phase —
    // the shared screen only shows what's safe for the whole room to see at each stage.
    var out = { phase: r.phase, cat: r.cat, playerN: r.players.length };
    if (r.phase === 'result') { out.impName = r.players[r.impIdx]; out.elimName = r.elim != null ? r.players[r.elim] : null; out.caught = r.elim === r.impIdx; out.word = IMPOSTOR_WORDS[r.cat].word; out.impWord = IMPOSTOR_WORDS[r.cat].impostor; }
    return out;
  }
  function renderImp() {
    var r = H.imp; if (!r) return '<p class="hc-note hc-lead">Impostor did not start. Restart the round.</p>';
    var nx = nextPlanned(), finLbl = nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner';
    var fin = '<button class="pbtn pbtn--o pbtn--lg pbtn--block hc-fin" data-gonext type="button">' + finLbl + '</button>';
    if (r.phase === 'setup') {
      return '<p class="hc-note">One device gets passed hand to hand for the reveal \u2014 nothing shows on the big screen until everyone\u2019s seen their role.</p>' +
        '<p class="hc-sub">Category</p><div class="hc-impcats">' + IMPOSTOR_CATS.map(function (c) { return '<button class="hc-impcat' + (r.cat === c ? ' is-on' : '') + '" type="button" data-impcat="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div>' +
        '<div class="hc-row" style="margin-top:14px"><button class="pbtn pbtn--o pbtn--lg pbtn--block" type="button" data-imp="deal">Deal roles (' + H.teams.length + ' players)</button></div>';
    }
    if (r.phase === 'reveal') {
      var vi = r.viewIdx, isImp = vi === r.impIdx, wd = IMPOSTOR_WORDS[r.cat];
      return '<p class="hc-note">Hand the device to <b>' + esc(r.players[vi]) + '</b>.</p>' +
        (!r.shown
          ? '<div class="hc-row" style="margin-top:10px"><button class="pbtn pbtn--lg pbtn--block" type="button" data-imp="reveal">Tap to see your role</button></div>'
          : '<div class="hc-impcard' + (isImp ? ' is-imp' : '') + '"><p class="hc-impcard__who">' + (isImp ? 'YOU ARE THE IMPOSTOR' : 'You\u2019re a Civilian') + '</p>' + (isImp ? '<p class="hc-impcard__note">Blend in. Don\u2019t get caught.</p>' : '<p class="hc-impcard__word">' + esc(wd.word) + '</p>') + '</div>' +
            '<div class="hc-row" style="margin-top:14px"><button class="pbtn pbtn--lg pbtn--block" type="button" data-imp="next">' + (vi < r.players.length - 1 ? 'Done \u2014 pass to ' + esc(r.players[vi + 1]) + ' →' : 'Everyone\u2019s ready \u2192') + '</button></div>');
    }
    if (r.phase === 'discuss') {
      return '<p class="hc-note">' + esc(r.cat) + ' \u2014 the room shares words related to the category out loud. The Impostor is hiding among them.</p>' +
        '<p class="hc-imptimer' + (timerLeft() <= 15000 ? ' is-low' : '') + '" data-tnum>' + fmtT(timerLeft()) + '</p>' +
        '<div class="hc-row"><button class="pbtn pbtn--o pbtn--lg pbtn--block" type="button" data-imp="vote">Vote now</button></div>';
    }
    if (r.phase === 'vote') {
      var vi2 = r.voteIdx;
      return '<p class="hc-note">Hand the device to <b>' + esc(r.players[vi2]) + '</b> \u2014 who do they think is the Impostor?</p>' +
        '<div class="hc-impvotes">' + r.players.map(function (p, i) { return i === vi2 ? '' : '<button class="hc-impvote" type="button" data-impvote="' + i + '">' + esc(p) + '</button>'; }).join('') + '</div>';
    }
    // result
    return '<div class="hc-impresult"><p class="hc-impresult__badge">' + (r.elim === r.impIdx ? 'Caught! \uD83C\uDF89' : 'Got away with it \uD83D\uDE08') + '</p>' +
      '<p class="hc-note">The room voted out <b>' + esc(r.elim != null ? r.players[r.elim] : 'nobody') + '</b>. The Impostor was <b>' + esc(r.players[r.impIdx]) + '</b>.</p>' +
      '<p class="hc-impresult__words">Word: <b>' + esc(IMPOSTOR_WORDS[r.cat].word) + '</b> · Impostor had: <b>' + esc(IMPOSTOR_WORDS[r.cat].impostor) + '</b></p>' +
      '<div class="hc-row" style="margin-top:14px"><button class="pbtn" type="button" data-imp="again">Play again, same players</button></div>' + fin + '</div>';
  }
  function impAct(a) {
    var r = H.imp; if (!r) return;
    if (a === 'deal') { impDeal(); return; }
    if (a === 'reveal') { impReveal(); return; }
    if (a === 'next') { impNextReveal(); return; }
    if (a === 'vote') { impStartVote(); return; }
    if (a === 'again') { impNew(); push(); renderAll(); return; }
  }
  function starDur() { var s = H.star; return Math.round((s.bars + 1) * 4 * 60000 / s.bpm) + 900; }
  function starAct(a) {
    var s = H.star; snap();
    if (a === 'ready') { s.phase = 'ready'; s.score = null; H.view = 'star'; }
    else if (a === 'start') { s.phase = 'play'; s.score = null; s.seed = (Math.random() * 1e9) | 0; s.startedAt = Date.now(); H.view = 'star'; H.timer.total = starDur(); H.timer.remaining = H.timer.total; H.timer.running = false; push(); timerStart(); renderAll(); return; }
    else if (a === 'stop') { s.phase = 'done'; H.timer.running = false; H.timer.remaining = 0; fx('end'); }
    else if (a === 'next') { var nx = -1; for (var k = 1; k <= H.teams.length; k++) { var c = (s.team + k) % H.teams.length; if (s.done.indexOf(c) < 0) { nx = c; break; } } if (nx > -1) s.team = nx; s.phase = 'ready'; s.score = null; H.view = 'star'; }
    else if (a === 'back') { s.phase = 'idle'; H.view = 'intro'; }
    push(); renderAll();
  }
  function starScore(n) { var s = H.star; snap(); if (s.score != null) pts(s.team, -s.score); s.score = n; if (n) pts(s.team, n); if (s.done.indexOf(s.team) < 0) s.done.push(s.team); fx(n ? 'win' : 'buzz'); push(); renderAll(); toast((n ? '+' + n : 'No points') + ' to ' + tn(s.team)); }
  function renderStar() {
    var s = H.star, t = H.teams[s.team] || { name: '' }, out = '';
    out += '<div class="fm-prog">' + H.teams.map(function (x, i) { return '<span class="' + (s.done.indexOf(i) > -1 ? 'is-done' : i === s.team ? 'is-on' : '') + '">' + esc(x.name) + '</span>'; }).join('') + '</div>';
    if (s.phase === 'play') return out + '<div class="hc-flow"><span>' + esc(t.name) + ' · <b data-tflow>' + fmtT(timerLeft()) + '</b></span><button class="pbtn pbtn--sm" data-star="stop" type="button">End turn</button></div><p class="hc-note hc-lead">The beat, the words and the ball are playing on the screen. Make sure the screen’s sound is up.</p>';
    if (s.phase === 'done') {
      out += '<div class="hc-turn is-done"><span>Time’s up</span><b><i style="background:' + t.color + '"></i>' + esc(t.name) + '</b></div><p class="hc-sub" style="margin-top:14px">Judges’ score</p><div class="hc-starscore">' + [0, 1, 2, 3, 4, 5].map(function (n) { return '<button class="pbtn pbtn--lg' + (s.score === n ? ' pbtn--white' : '') + '" data-star-score="' + n + '" type="button">' + n + '</button>'; }).join('') + '</div><p class="hc-note">Tap a score to add it. Tap another to change it.</p>';
      if (s.score != null) {
        var all = s.done.length >= H.teams.length, nx2 = nextPlanned();
        out += all ? '<p class="hc-note" style="margin:6px 0 8px">Every team has rapped.</p><button class="pbtn pbtn--white pbtn--lg pbtn--block" data-gonext type="button">' + (nx2 ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>'
          : '<button class="pbtn pbtn--white pbtn--lg pbtn--block" data-star="next" type="button">Next rapper →</button>';
      }
      return out;
    }
    var free = H.teams.map(function (_, i) { return i; }).filter(function (i) { return s.done.indexOf(i) < 0; });
    out += '<div class="hc-starset">' +
      '<label><span>Rapper from</span><select class="hc-sel" data-star-k="team">' + H.teams.map(function (x, i) { return '<option value="' + i + '"' + (i === s.team ? ' selected' : '') + '>' + esc(x.name) + (s.done.indexOf(i) > -1 ? ' · played' : '') + '</option>'; }).join('') + '</select></label>' +
      '<label><span>Beat</span><select class="hc-sel" data-star-k="preset">' + STAR_BEATS.map(function (b) { return '<option value="' + b[0] + '"' + (b[0] === s.preset ? ' selected' : '') + '>' + b[1] + ' · ' + b[2] + ' BPM</option>'; }).join('') + '</select></label>' +
      '<label><span>Level</span><select class="hc-sel" data-star-k="level">' + STAR_LEVELS.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === s.level ? ' selected' : '') + '>' + l[1] + '</option>'; }).join('') + '</select></label>' +
      '<div class="hc-starbars"><span>Bars</span>' + [8, 16, 32].map(function (n) { return '<button class="pbtn pbtn--sm' + (s.bars === n ? ' is-on' : '') + '" data-star-bars="' + n + '" type="button">' + n + '</button>'; }).join('') + '<span class="hc-note" style="margin:0 0 0 auto">' + fmtT(starDur()) + (starDur() < 60000 ? ' s' : ' min') + '</span></div></div>';
    out += s.phase === 'ready' ? '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-star="start" type="button">Start ' + esc(t.name) + '’s turn</button><p class="hc-note">A metronome counts 1, 2, 3, Go on the screen, then the beat drops.</p>'
      : '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-star="ready" type="button">Show “' + esc(t.name) + ' up next”</button>';
    if (!free.length) out += '<p class="hc-note">Every team has rapped. You can still give a team another go.</p>';
    return out;
  }
  /* ---------- Password: ten letters, ten seconds each; one point per word guessed ---------- */
  var pwT = null;
  function pwReset() { var o = H.pw || {}; H.pw = { qi: PW.length ? (o.next || 0) % PW.length : 0, next: o.next || 0, team: 0, phase: 'idle', cur: 0, res: [], done: [], used: [] }; }
  function pwSet() { return PW[H.pw.qi] || []; }
  function pwPub() {
    var p = H.pw; if (!p || H.roundType !== 'pw') return null;
    var set = pwSet(), t = H.teams[p.team] || { name: '', color: '#fff' }, got = 0;
    var tiles = set.map(function (x, i) {
      var r = p.res[i], s = '';
      if (r === 'ok') { s = 'ok'; got++; }
      else if (r) s = 'miss';
      else if (p.phase === 'play' && i === p.cur) s = 'cur';
      var show = s === 'ok' || p.phase === 'done';
      return { l: s || p.phase === 'done' ? x.l : '', w: show ? x.w : '', s: s || (p.phase === 'done' ? 'miss' : '') };
    });
    return { phase: p.phase, no: p.used.indexOf(p.qi) > -1 ? p.used.indexOf(p.qi) + 1 : p.used.length + 1, n: set.length, team: t.name, color: t.color, tiles: tiles, got: got, why: p.why || 'done' };
  }
  function pwNextLetter(why) {
    var p = H.pw, n = pwSet().length; p.cur++;
    if (p.cur >= n) { p.phase = 'up'; p.why = why || 'done'; H.timer.running = false; H.timer.remaining = 0; fx('end'); clearTimeout(pwT); pwT = setTimeout(function () { if (H.pw.phase === 'up') { H.pw.phase = 'done'; if (H.pw.done.indexOf(H.pw.team) < 0) H.pw.done.push(H.pw.team); push(); renderAll(); } }, 2400); return; }
    H.timer.total = PW_TIME; H.timer.remaining = PW_TIME; H.timer.running = true; H.timer.endsAt = Date.now() + PW_TIME;
  }
  function pwMark(kind, why) {
    var p = H.pw; if (p.phase !== 'play') return; snap();
    var w = (pwSet()[p.cur] || {}).w || '';
    p.res[p.cur] = kind;
    if (kind === 'ok') { pts(p.team, 1); fx('ok'); toast('+1 · ' + w); } else fx(kind === 'miss' ? 'buzz' : 'skip');
    pwNextLetter(why); push(); renderAll();
  }
  function pwBegin() { var p = H.pw; if (p.phase !== 'count') return; p.phase = 'play'; p.cur = -1; p.res = []; pwNextLetter(); push(); renderAll(); }
  function pwAct(a) {
    var p = H.pw;
    if (a === 'ready') { snap(); p.phase = 'ready'; p.res = []; p.cur = 0; H.view = 'pw'; H.timer.running = false; }
    else if (a === 'start') { snap(); if (p.used.indexOf(p.qi) < 0) p.used.push(p.qi); p.phase = 'count'; p.res = []; p.cur = 0; H.view = 'pw'; H.timer.running = false; clearTimeout(pwT); pwT = setTimeout(pwBegin, 4200); fx('tick'); }
    else if (a === 'got') return pwMark('ok');
    else if (a === 'pass') return pwMark('pass');
    else if (a === 'stop') { snap(); var n = pwSet().length; for (var i = Math.max(0, p.cur); i < n; i++) if (!p.res[i]) p.res[i] = 'miss'; p.cur = n - 1; pwNextLetter('ended'); }
    else if (a === 'reveal') { clearTimeout(pwT); p.phase = 'done'; if (p.done.indexOf(p.team) < 0) p.done.push(p.team); }
    else if (a === 'next') {
      snap(); var nt = -1; for (var k = 1; k <= H.teams.length; k++) { var c = (p.team + k) % H.teams.length; if (p.done.indexOf(c) < 0) { nt = c; break; } }
      p.team = nt < 0 ? (p.team + 1) % H.teams.length : nt;
      var q = p.qi; for (var j = 1; j <= PW.length; j++) { var cand = (p.qi + j) % PW.length; if (p.used.indexOf(cand) < 0) { q = cand; break; } }
      p.qi = q; p.next = (q + 1) % Math.max(1, PW.length); p.phase = 'idle'; p.res = []; p.cur = 0; H.view = 'intro';
    }
    push(); renderAll();
  }
  function renderPw() {
    var p = H.pw, set = pwSet(), t = H.teams[p.team] || { name: '', color: '#fff' }, out = '';
    if (!PW.length) return '<p class="mute">No Password words yet. Add some in the Cards tab.</p>';
    out += '<div class="fm-prog">' + H.teams.map(function (x, i) { return '<span class="' + (p.done.indexOf(i) > -1 ? 'is-done' : i === p.team ? 'is-on' : '') + '">' + esc(x.name) + '</span>'; }).join('') + '</div>';
    var strip = '<div class="pw-hstrip">' + set.map(function (x, i) { var r = p.res[i]; return '<span class="' + (r === 'ok' ? 'is-ok' : r ? 'is-miss' : p.phase === 'play' && i === p.cur ? 'is-cur' : '') + '">' + x.l + '</span>'; }).join('') + '</div>';
    if (p.phase === 'play') {
      var cw = set[p.cur] || { w: '', l: '' };
      return out + '<div class="hc-flow"><span>' + esc(t.name) + ' · letter ' + (p.cur + 1) + ' of ' + set.length + '</span><b data-tflow>' + fmtT(timerLeft()) + '</b></div>' +
        '<div class="card card--white wcard hc-qcard pw-hcard"><p class="eyebrow" style="color:#666">Only the describer sees this</p><div class="pw-hl">' + esc(cw.l) + '</div><div class="wcard__word">' + esc(cw.w) + '</div></div>' +
        '<div class="w-actions pw-hact"><button class="pbtn pbtn--good pbtn--lg" data-pw="got" type="button">✓ Got it</button><button class="pbtn pbtn--lg" data-pw="pass" type="button">Pass</button></div>' + strip +
        '<button class="pbtn pbtn--sm pbtn--ghost" data-pw="stop" type="button" style="margin-top:12px">End this question</button>';
    }
    if (p.phase === 'count') return out + '<div class="hc-flow"><span>' + esc(t.name) + ' · 3, 2, 1…</span></div><p class="hc-note hc-lead">The countdown is on the screen. The first letter comes up next.</p>';
    if (p.phase === 'up' || p.phase === 'done') {
      var got = p.res.filter(function (r) { return r === 'ok'; }).length, allDone = H.teams.every(function (_, i) { return p.done.indexOf(i) > -1 || (p.phase === 'up' && i === p.team); }), nx = nextPlanned();
      out += '<div class="hc-turn is-done"><span>' + (p.phase === 'up' ? (p.why === 'time' ? 'Time up' : p.why === 'ended' ? 'Turn ended' : 'All letters played') : 'Question done') + '</span><b><i style="background:' + t.color + '"></i>+' + got + ' · ' + esc(t.name) + '</b></div>';
      out += '<div class="pw-hlist">' + set.map(function (x, i) { var r = p.res[i]; return '<div class="' + (r === 'ok' ? 'is-ok' : 'is-miss') + '"><b>' + x.l + '</b><span>' + esc(x.w) + '</span><em>' + (r === 'ok' ? '✓' : r === 'pass' ? 'Pass' : '✕') + '</em></div>'; }).join('') + '</div>';
      if (p.phase === 'up') out += '<button class="pbtn pbtn--lg pbtn--block" data-pw="reveal" type="button" style="margin-top:12px">Show every word</button>';
      else {
        var nxt = -1; for (var k = 1; k <= H.teams.length; k++) { var c = (p.team + k) % H.teams.length; if (p.done.indexOf(c) < 0) { nxt = c; break; } }
        out += allDone ? '<p class="hc-note" style="margin:12px 0 8px">Every team has played.</p><button class="pbtn pbtn--white pbtn--lg pbtn--block" data-gonext type="button">' + (nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button><button class="pbtn pbtn--lg pbtn--block pbtn--ghost" data-pw="next" type="button" style="margin-top:8px">Play another question</button>'
          : '<button class="pbtn pbtn--white pbtn--lg pbtn--block" data-pw="next" type="button" style="margin-top:12px">Next: ' + esc((H.teams[nxt] || {}).name || '') + ' →</button>';
      }
      return out;
    }
    out += '<div class="hc-starset">' +
      '<label><span>Team</span><select class="hc-sel" data-pw-k="team">' + H.teams.map(function (x, i) { return '<option value="' + i + '"' + (i === p.team ? ' selected' : '') + '>' + esc(x.name) + (p.done.indexOf(i) > -1 ? ' · played' : '') + '</option>'; }).join('') + '</select></label>' +
      '<label><span>Letters</span><select class="hc-sel" data-pw-k="qi">' + PW.map(function (s2, i) { return '<option value="' + i + '"' + (i === p.qi ? ' selected' : '') + '>' + (i + 1) + '. ' + s2.map(function (x) { return x.l; }).join(' ') + (p.used.indexOf(i) > -1 ? ' · played' : '') + '</option>'; }).join('') + '</select></label></div>';
    out += p.phase === 'ready' && H.view === 'pw'
      ? '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-pw="start" type="button">Start · 3, 2, 1</button><p class="hc-note">Hand this phone to ' + esc(t.name) + '’s describer. Each word shows here as its letter lights up. Tap ✓ when it’s guessed.</p>'
      : '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-pw="ready" type="button">Show “' + esc(t.name) + ' up next”</button><p class="hc-note">' + set.length + ' letters · ' + (PW_TIME / 1000) + ' seconds each · 1 point per word guessed.</p>';
    return out;
  }

  /* ---------- Charades: one continuous timer per turn; act it out, no talking ---------- */
  var chaT = null;
  var TURN_LENGTHS = [[30000, '30s'], [60000, '60s'], [90000, '90s'], [120000, '2m'], [180000, '3m'], [300000, '5m'], [600000, '10m']];
  function chaReset() { var ms = (H.cha && H.cha.ms) || CHA_TIME; H.cha = { team: 0, phase: 'idle', curIdx: -1, curWord: '', log: [], got: 0, done: [], bag: [], ms: ms }; }
  function chaBag() { var c = H.cha; if (!c.bag || !c.bag.length) c.bag = CHA.length ? shuffle(CHA.map(function (_, i) { return i; })) : []; return c.bag; }
  function chaDraw() { var c = H.cha, bag = chaBag(); if (!bag.length) { c.curIdx = -1; c.curWord = ''; return; } c.curIdx = bag.shift(); c.curWord = CHA[c.curIdx] || ''; }
  function chaPub() {
    var c = H.cha; if (!c || H.roundType !== 'charades') return null;
    var t = H.teams[c.team] || { name: '', color: '#fff' };
    return { phase: c.phase, team: t.name, color: t.color, got: c.got, n: c.log.length, why: c.why || 'done', secs: Math.round((c.ms || CHA_TIME) / 1000) };
  }
  function chaMark(kind) {
    var c = H.cha; if (c.phase !== 'play') return; snap();
    var w = c.curWord; c.log.push({ w: w, k: kind });
    if (kind === 'got') { c.got++; pts(c.team, 1); fx('ok'); toast('+1 · ' + w); }
    else { chaBag().push(c.curIdx); fx('skip'); }
    chaDraw(); push(); renderAll();
  }
  function chaTimeUp() {
    var c = H.cha; if (c.phase !== 'play') return;
    c.phase = 'done'; c.why = 'time'; H.timer.running = false; H.timer.remaining = 0;
    if (c.done.indexOf(c.team) < 0) c.done.push(c.team);
    fx('end'); push(); renderAll();
  }
  function chaBegin() { var c = H.cha; if (c.phase !== 'count') return; c.phase = 'play'; c.log = []; c.got = 0; chaDraw(); var ms = c.ms || CHA_TIME; H.timer.total = ms; H.timer.remaining = ms; H.timer.running = true; H.timer.endsAt = Date.now() + ms; push(); renderAll(); }
  function chaAct(a) {
    var c = H.cha;
    if (a === 'ready') { snap(); c.phase = 'ready'; H.view = 'charades'; H.timer.running = false; }
    else if (a === 'start') { snap(); c.phase = 'count'; H.view = 'charades'; H.timer.running = false; clearTimeout(chaT); chaT = setTimeout(chaBegin, 4200); fx('tick'); }
    else if (a === 'got') return chaMark('got');
    else if (a === 'pass') return chaMark('pass');
    else if (a === 'stop') { snap(); chaTimeUp(); return; }
    else if (a === 'next') {
      snap(); var nt = -1; for (var k = 1; k <= H.teams.length; k++) { var cc = (c.team + k) % H.teams.length; if (c.done.indexOf(cc) < 0) { nt = cc; break; } }
      c.team = nt < 0 ? (c.team + 1) % H.teams.length : nt;
      c.phase = 'idle'; c.log = []; c.got = 0; H.view = 'intro';
    }
    push(); renderAll();
  }
  function renderCha() {
    var c = H.cha, t = H.teams[c.team] || { name: '', color: '#fff' }, out = '';
    if (!CHA.length) return '<p class="mute">No Charades words yet. Add some in the Cards tab.</p>';
    out += '<div class="fm-prog">' + H.teams.map(function (x, i) { return '<span class="' + (c.done.indexOf(i) > -1 ? 'is-done' : i === c.team ? 'is-on' : '') + '">' + esc(x.name) + '</span>'; }).join('') + '</div>';
    if (c.phase === 'play') {
      return out + '<div class="hc-flow"><span>' + esc(t.name) + ' acting · ' + c.got + ' correct</span><b data-tflow>' + fmtT(timerLeft()) + '</b></div>' +
        '<div class="card card--white wcard hc-qcard"><p class="eyebrow" style="color:#666">Only the actor sees this</p><div class="wcard__word" style="margin-top:10px">' + esc(c.curWord || 'No more words!') + '</div></div>' +
        '<div class="hc-row2"><button class="pbtn pbtn--good pbtn--lg" data-cha="got" type="button">✓ Got it</button><button class="pbtn pbtn--lg" data-cha="pass" type="button">Pass</button></div>' +
        '<button class="pbtn pbtn--sm pbtn--ghost" data-cha="stop" type="button" style="margin-top:12px">End this turn</button>';
    }
    if (c.phase === 'count') return out + '<div class="hc-flow"><span>' + esc(t.name) + ' · 3, 2, 1…</span></div><p class="hc-note hc-lead">The countdown is on the screen. Get ready to act.</p>';
    if (c.phase === 'done') {
      var allDone = H.teams.every(function (_, i) { return c.done.indexOf(i) > -1; }), nx = nextPlanned();
      out += '<div class="hc-turn is-done"><span>' + (c.why === 'ended' ? 'Turn ended' : 'Time’s up') + '</span><b><i style="background:' + t.color + '"></i>+' + c.got + ' · ' + esc(t.name) + '</b></div>';
      if (c.log.length) out += '<div class="pw-hlist">' + c.log.map(function (x, i) { return '<div class="' + (x.k === 'got' ? 'is-ok' : 'is-miss') + '"><b>' + (i + 1) + '</b><span>' + esc(x.w) + '</span><em>' + (x.k === 'got' ? '✓' : 'Pass') + '</em></div>'; }).join('') + '</div>';
      var nxt = -1; for (var k = 1; k <= H.teams.length; k++) { var cc = (c.team + k) % H.teams.length; if (c.done.indexOf(cc) < 0) { nxt = cc; break; } }
      out += allDone ? '<p class="hc-note" style="margin:12px 0 8px">Every team has played.</p><button class="pbtn pbtn--white pbtn--lg pbtn--block" data-gonext type="button">' + (nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>'
        : '<button class="pbtn pbtn--white pbtn--lg pbtn--block" data-cha="next" type="button" style="margin-top:12px">Next: ' + esc((H.teams[nxt] || {}).name || '') + ' →</button>';
      return out;
    }
    out += '<div class="hc-starset"><label><span>Team</span><select class="hc-sel" data-cha-k="team">' + H.teams.map(function (x, i) { return '<option value="' + i + '"' + (i === c.team ? ' selected' : '') + '>' + esc(x.name) + (c.done.indexOf(i) > -1 ? ' · played' : '') + '</option>'; }).join('') + '</select></label></div>';
    if (c.phase !== 'ready') out += '<div class="hc-wset__t" style="margin:0 0 14px;flex-wrap:wrap"><span>Turn length</span>' + TURN_LENGTHS.map(function (x) { return '<button class="pbtn pbtn--sm' + ((c.ms || CHA_TIME) === x[0] ? ' is-on' : '') + '" data-chatset="' + x[0] + '" type="button">' + x[1] + '</button>'; }).join('') + '</div>';
    out += c.phase === 'ready' && H.view === 'charades'
      ? '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-cha="start" type="button">Start · 3, 2, 1</button><p class="hc-note">Hand this phone to ' + esc(t.name) + '’s actor — nobody else should see the screen.</p>'
      : '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-cha="ready" type="button">Show “' + esc(t.name) + ' up next”</button><p class="hc-note">No talking, no spelling, no pointing at objects. ' + Math.round((c.ms || CHA_TIME) / 1000) + ' seconds per turn · 1 point per word acted out correctly.</p>';
    return out;
  }

  /* ---------- Pictionary: drawer sketches on this phone, strokes stream live to the screen ---------- */
  var pictT = null;
  var hostStrokes = [], hostCur = null, hostDrawing = false, hostLastSend = 0;
  var pictEpoch = 0, pictSid = 0, pictPtSeq = 0;
  function hostPCanvas() { return $('[data-hcanvas]'); }
  function hostPCtx() { var cv = hostPCanvas(); return cv ? cv.getContext('2d') : null; }
  function hostPRedraw() {
    var ctx = hostPCtx(); if (!ctx) return;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#fff';
    hostStrokes.concat(hostCur ? [hostCur] : []).forEach(function (s) {
      if (!s || s.length < 2) return;
      ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]);
      for (var i = 1; i < s.length; i++) ctx.lineTo(s[i][0], s[i][1]);
      ctx.stroke();
    });
  }
  function hostPClear(bcast) { hostStrokes = []; hostCur = null; hostPRedraw(); pictEpoch++; pictSid = 0; pictPtSeq = 0; if (bcast !== false) send({ t: 'draw', op: 'clear', ep: pictEpoch }); }
  function hostPUndo() { hostStrokes.pop(); hostCur = null; hostPRedraw(); send({ t: 'draw', op: 'undo', ep: pictEpoch, sid: pictSid }); pictSid--; }
  function hostPPoint(e) {
    var cv = hostPCanvas(); if (!cv) return null;
    var r = cv.getBoundingClientRect();
    var x = Math.round((e.clientX - r.left) / r.width * cv.width);
    var y = Math.round((e.clientY - r.top) / r.height * cv.height);
    return { x: Math.max(0, Math.min(cv.width, x)), y: Math.max(0, Math.min(cv.height, y)) };
  }
  function pictReset() { var ms = (H.pict && H.pict.ms) || PICT_TIME; H.pict = { team: 0, phase: 'idle', curIdx: -1, curWord: '', log: [], got: 0, done: [], bag: [], ms: ms }; }
  function pictBag() { var c = H.pict; if (!c.bag || !c.bag.length) c.bag = PICT.length ? shuffle(PICT.map(function (_, i) { return i; })) : []; return c.bag; }
  function pictNext() { var c = H.pict, bag = pictBag(); if (!bag.length) { c.curIdx = -1; c.curWord = ''; return; } c.curIdx = bag.shift(); c.curWord = PICT[c.curIdx] || ''; }
  function pictPub() {
    var c = H.pict; if (!c || H.roundType !== 'pictionary') return null;
    var t = H.teams[c.team] || { name: '', color: '#fff' };
    return { phase: c.phase, team: t.name, color: t.color, got: c.got, n: c.log.length, why: c.why || 'done', secs: Math.round((c.ms || PICT_TIME) / 1000) };
  }
  function pictMark(kind) {
    var c = H.pict; if (c.phase !== 'play') return; snap();
    var w = c.curWord; c.log.push({ w: w, k: kind });
    if (kind === 'got') { c.got++; pts(c.team, 1); fx('ok'); toast('+1 · ' + w); }
    else { pictBag().push(c.curIdx); fx('skip'); }
    pictNext(); hostPClear(); push(); renderAll();
  }
  function pictTimeUp() {
    var c = H.pict; if (c.phase !== 'play') return;
    c.phase = 'done'; c.why = 'time'; H.timer.running = false; H.timer.remaining = 0;
    if (c.done.indexOf(c.team) < 0) c.done.push(c.team);
    fx('end'); push(); renderAll();
  }
  function pictBegin() { var c = H.pict; if (c.phase !== 'count') return; c.phase = 'play'; c.log = []; c.got = 0; pictNext(); hostPClear(); var ms = c.ms || PICT_TIME; H.timer.total = ms; H.timer.remaining = ms; H.timer.running = true; H.timer.endsAt = Date.now() + ms; push(); renderAll(); }
  function pictAct(a) {
    var c = H.pict;
    if (a === 'ready') { snap(); c.phase = 'ready'; H.view = 'pictionary'; H.timer.running = false; }
    else if (a === 'start') { snap(); c.phase = 'count'; H.view = 'pictionary'; H.timer.running = false; clearTimeout(pictT); pictT = setTimeout(pictBegin, 4200); fx('tick'); }
    else if (a === 'got') return pictMark('got');
    else if (a === 'pass') return pictMark('pass');
    else if (a === 'stop') { snap(); pictTimeUp(); return; }
    else if (a === 'clear') { hostPClear(); return; }
    else if (a === 'undo') { hostPUndo(); return; }
    else if (a === 'next') {
      snap(); var nt = -1; for (var k = 1; k <= H.teams.length; k++) { var cc = (c.team + k) % H.teams.length; if (c.done.indexOf(cc) < 0) { nt = cc; break; } }
      c.team = nt < 0 ? (c.team + 1) % H.teams.length : nt;
      c.phase = 'idle'; c.log = []; c.got = 0; H.view = 'intro';
    }
    push(); renderAll();
  }
  function renderPict() {
    var c = H.pict, t = H.teams[c.team] || { name: '', color: '#fff' }, out = '';
    if (!PICT.length) return '<p class="mute">No Pictionary words yet. Add some in the Cards tab.</p>';
    out += '<div class="fm-prog">' + H.teams.map(function (x, i) { return '<span class="' + (c.done.indexOf(i) > -1 ? 'is-done' : i === c.team ? 'is-on' : '') + '">' + esc(x.name) + '</span>'; }).join('') + '</div>';
    if (c.phase === 'play') {
      hostStrokes = []; hostCur = null;
      return out + '<div class="hc-flow"><span>' + esc(t.name) + ' drawing · ' + c.got + ' correct</span><b data-tflow>' + fmtT(timerLeft()) + '</b></div>' +
        '<p class="eyebrow" style="color:#666;margin:6px 0">Only the artist sees this word</p><div class="wcard__word hc-pword">' + esc(c.curWord || 'No more words!') + '</div>' +
        '<div class="hc-drawpad"><canvas data-hcanvas width="800" height="600" style="touch-action:none"></canvas></div>' +
        '<div class="hc-row2" style="margin-top:10px"><button class="pbtn pbtn--sm" data-pict="undo" type="button">Undo stroke</button><button class="pbtn pbtn--sm" data-pict="clear" type="button">Clear</button></div>' +
        '<div class="hc-row2" style="margin-top:8px"><button class="pbtn pbtn--good pbtn--lg" data-pict="got" type="button">✓ Got it</button><button class="pbtn pbtn--lg" data-pict="pass" type="button">Pass</button></div>' +
        '<button class="pbtn pbtn--sm pbtn--ghost" data-pict="stop" type="button" style="margin-top:12px">End this turn</button>';
    }
    if (c.phase === 'count') return out + '<div class="hc-flow"><span>' + esc(t.name) + ' · 3, 2, 1…</span></div><p class="hc-note hc-lead">The countdown is on the screen. Get ready to draw.</p>';
    if (c.phase === 'done') {
      var allDone = H.teams.every(function (_, i) { return c.done.indexOf(i) > -1; }), nx = nextPlanned();
      out += '<div class="hc-turn is-done"><span>' + (c.why === 'ended' ? 'Turn ended' : 'Time’s up') + '</span><b><i style="background:' + t.color + '"></i>+' + c.got + ' · ' + esc(t.name) + '</b></div>';
      if (c.log.length) out += '<div class="pw-hlist">' + c.log.map(function (x, i) { return '<div class="' + (x.k === 'got' ? 'is-ok' : 'is-miss') + '"><b>' + (i + 1) + '</b><span>' + esc(x.w) + '</span><em>' + (x.k === 'got' ? '✓' : 'Pass') + '</em></div>'; }).join('') + '</div>';
      var nxt = -1; for (var k = 1; k <= H.teams.length; k++) { var cc = (c.team + k) % H.teams.length; if (c.done.indexOf(cc) < 0) { nxt = cc; break; } }
      out += allDone ? '<p class="hc-note" style="margin:12px 0 8px">Every team has played.</p><button class="pbtn pbtn--white pbtn--lg pbtn--block" data-gonext type="button">' + (nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>'
        : '<button class="pbtn pbtn--white pbtn--lg pbtn--block" data-pict="next" type="button" style="margin-top:12px">Next: ' + esc((H.teams[nxt] || {}).name || '') + ' →</button>';
      return out;
    }
    out += '<div class="hc-starset"><label><span>Team</span><select class="hc-sel" data-pict-k="team">' + H.teams.map(function (x, i) { return '<option value="' + i + '"' + (i === c.team ? ' selected' : '') + '>' + esc(x.name) + (c.done.indexOf(i) > -1 ? ' · played' : '') + '</option>'; }).join('') + '</select></label></div>';
    if (c.phase !== 'ready') out += '<div class="hc-wset__t" style="margin:0 0 14px;flex-wrap:wrap"><span>Turn length</span>' + TURN_LENGTHS.map(function (x) { return '<button class="pbtn pbtn--sm' + ((c.ms || PICT_TIME) === x[0] ? ' is-on' : '') + '" data-pictset="' + x[0] + '" type="button">' + x[1] + '</button>'; }).join('') + '</div>';
    out += c.phase === 'ready' && H.view === 'pictionary'
      ? '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-pict="start" type="button">Start · 3, 2, 1</button><p class="hc-note">Hand this phone to ' + esc(t.name) + '’s artist — nobody else should see the screen.</p>'
      : '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-pict="ready" type="button">Show “' + esc(t.name) + ' up next”</button><p class="hc-note">No talking, no letters, no numbers, no gestures — only drawing. ' + Math.round((c.ms || PICT_TIME) / 1000) + ' seconds per turn · 1 point per word guessed correctly.</p>';
    return out;
  }

  /* ---- Rapid Fire black box + prize wheel ---- */
  var WHEEL_DEF = '+1 point\nTry again\n+3 points\n+5 points\nTry again\n+2 points\n+10 points\nTry again', bxT = null;
  function wheelList() { return String(H.wheelTxt == null ? WHEEL_DEF : H.wheelTxt).split('\n').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 12); }
  function wheelNow() { if (!H.wheelLeft) H.wheelLeft = wheelList(); return H.wheelLeft; }
  function bxLive(q, it) { return !!(q && q.type === 'rapid' && it && it.bb && q.bd && q.bd.res != null && q.bd.res >= 0 && q.mode === 'q'); }
  function bxPub(q, it) {
    if (!bxLive(q, it) || !q.revealed) return null;
    var b = q.bx || { stage: 'box' }; if (b.stage === 'done') return null;
    var o = { st: b.stage, team: tn(q.bd.res), color: (H.teams[q.bd.res] || {}).color || '#fff' };
    if (b.stage === 'wheel') o.items = wheelNow().slice();
    else if (b.items) { o.items = b.items; o.i = b.i; o.at = b.at; o.dur = b.dur; o.j = b.j; o.k = b.k; if (b.prize != null) o.prize = b.prize; }
    return o;
  }
  function bxLand() {
    var q = H.qa, b = q.bx; if (!b || b.stage !== 'spin') return;
    var prize = b.items[b.i]; b.stage = 'won'; b.prize = prize;
    var ix = /try\s*again/i.test(prize) ? -1 : (H.wheelLeft || []).indexOf(prize); if (ix > -1) H.wheelLeft.splice(ix, 1);
    var m = /^\+\s*(\d+)/.exec(prize); if (m && q.bd && q.bd.res >= 0) { pts(q.bd.res, +m[1]); toast('+' + m[1] + ' to ' + tn(q.bd.res)); }
    if (!/try\s*again/i.test(prize)) { H.bxWins = H.bxWins || []; H.bxWins.push({ t: q.bd.res, prize: prize, p: '' }); b.w = H.bxWins.length - 1; }
    fx('win'); push(); renderAll();
  }
  function bxAct(a) {
    var q = H.qa, it = qaItem(); if (!bxLive(q, it)) return; snap();
    if (a === 'open') { wheelNow(); q.bx = { stage: 'wheel' }; fx('ding'); }
    else if (a === 'spin') {
      var L = wheelNow().slice(); if (!L.length) return;
      var i = Math.floor(Math.random() * L.length);
      q.bx = { stage: 'spin', items: L, i: i, at: Date.now(), dur: 6500, j: (Math.random() - .5) * .7, k: 5 + Math.floor(Math.random() * 3) };
      clearTimeout(bxT); bxT = setTimeout(bxLand, 6750);
    }
    else if (a === 'close') { if (q.bx) q.bx.stage = 'done'; }
    else if (a === 'refill') { H.wheelLeft = wheelList(); toast('Wheel refilled'); }
    push(); renderAll();
  }
  function bxHost(q, it) {
    if (!it || !it.bb) return '';
    var b = q.bx || { stage: 'box' }, bd = q.bd, out = '<div class="hc-bx">';
    if (!bd || bd.res == null) return out + '<p class="hc-bx__n">📦 Black box on this question · it shows once someone gets it right.</p></div>';
    if (bd.res < 0) return out + '<p class="hc-bx__n">📦 Nobody got it · the black box stays shut.</p></div>';
    if (!q.revealed) return out + '<p class="hc-bx__n">📦 Reveal the answer to bring up the black box.</p></div>';
    var left = wheelNow().length;
    if (b.stage === 'box') out += '<p class="hc-bx__t">📦 Black box won by <b>' + esc(tn(bd.res)) + '</b></p><button class="pbtn pbtn--o pbtn--lg pbtn--block" data-bx="open" type="button">Spin the wheel</button>';
    else if (b.stage === 'wheel') out += '<p class="hc-bx__t">Wheel on screen · <b>' + left + '</b> prize' + (left === 1 ? '' : 's') + ' left</p>' + (left ? '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-bx="spin" type="button">Spin</button>' : '<p class="hc-bx__n">The wheel is empty.</p><button class="pbtn pbtn--lg pbtn--block" data-bx="refill" type="button">Refill the wheel</button>');
    else if (b.stage === 'spin') out += '<p class="hc-bx__t">Spinning…</p>';
    else if (b.stage === 'won') out += '<p class="hc-bx__t"><b>' + esc(tn(bd.res)) + '</b>' + (/try\s*again/i.test(b.prize) ? ' got <b>Try again</b>' : ' wins <b>' + esc(b.prize) + '</b>') + '</p>' + (b.w != null && H.bxWins[b.w] ? '<input class="hc-in hc-bx__in" data-bxp="' + b.w + '" type="text" maxlength="40" placeholder="Player who won the black box" value="' + esc(H.bxWins[b.w].p || '') + '" autocomplete="off">' : '<p class="hc-bx__n">Try again · nothing to note down.</p>') + '<button class="pbtn pbtn--lg pbtn--block pbtn--white" data-bx="close" type="button">Close the wheel</button>';
    else out += '<p class="hc-bx__n">📦 Black box opened · ' + esc(tn(bd.res)) + ' won ' + esc(b.prize || '') + '.</p>';
    return out + bxLog() + '</div>';
  }
  function bxLog() {
    var w = H.bxWins || []; if (!w.length) return '';
    return '<div class="hc-bx__log"><p class="hc-bx__n">📦 Black box winners</p>' + w.map(function (x) { return '<p class="hc-bx__r"><b>' + esc(tn(x.t)) + '</b>' + (x.p ? ' · ' + esc(x.p) : '') + ' · ' + esc(x.prize) + '</p>'; }).join('') + '</div>';
  }
  function qaTimer() { var t = QA_TIME[H.qa.type]; if (!t) return; H.timer.total = t; H.timer.running = false; H.timer.remaining = t; }
  /* turns + bonus for number-board rounds */
  function tn(i) { return H.teams[i] ? H.teams[i].name : ''; }
  function bq() { var n = H.teams.length; if (!H.bq || H.bq.length !== n || H.bq.some(function (x) { return x >= n; })) H.bq = H.teams.map(function (_, i) { return i; }); return H.bq; }
  function turnTeam() { var n = H.teams.length; if (H.qa.turn == null || H.qa.turn >= n) H.qa.turn = 0; return H.qa.turn; }
  function bdAnswer(ok) {
    var q = H.qa, b = q.bd; if (!b || b.res != null) return; snap();
    if (ok) { var pv = b.cur === b.owner ? 2 : 1; pts(b.cur, pv); b.res = b.cur; b.pv = pv; q.revealed = true; q.mark = 'ok'; fx('ok'); toast('+' + pv + ' to ' + tn(b.cur) + (b.cur !== b.owner ? ' (bonus)' : '')); H.timer.running = false; H.timer.remaining = timerLeft(); push(); renderAll(); return; }
    var queue = bq(), nx = -1;
    for (var k = 0; k < queue.length; k++) if (b.tried.indexOf(queue[k]) < 0) { nx = queue[k]; break; }
    fx('buzz');
    if (nx < 0) { b.res = -1; q.revealed = true; q.mark = 'no'; H.timer.running = false; H.timer.remaining = timerLeft(); toast('No one got it'); push(); renderAll(); return; }
    queue.splice(queue.indexOf(nx), 1); queue.push(nx);   // this team has had its bonus turn
    b.cur = nx; b.tried.push(nx); q.mark = '';
    qaTimer(); push(); if (QA_TIME[q.type] && q.type !== 'spell') timerStart(); renderAll(); toast('Bonus to ' + tn(nx));
  }
  function qaShow(i, autoStart) {
    snap(); var q = H.qa; q.idx = i; q.mode = 'q'; q.clue = 1; q.revealed = false; q.mark = ''; q.bx = null; clearTimeout(bxT);
    if (QA_BOARD[q.type]) { var u = H.qaUsed[q.type] = H.qaUsed[q.type] || [], ow = turnTeam(); if (u.indexOf(i) < 0) { u.push(i); H.picks = H.picks || {}; H.picks[ow] = (H.picks[ow] || 0) + 1; } q.bd = { owner: ow, cur: ow, tried: [ow], res: null, adv: false }; }
    H.qaPos[q.type] = i; H.view = 'qa'; qaTimer(); push(); if (autoStart && QA_TIME[q.type] && q.type !== 'spell' && q.type !== 'written' && q.type !== 'roulette' && q.type !== 'rapid') timerStart(); renderAll();
  }
  function qaNext(d) {
    var q = H.qa, n = (QA[q.type] || []).length; if (!n) return;
    var i = q.idx + d; if (i < 0) i = 0;
    if (SEQ[q.type]) { if (i < sq0()) i = sq0(); n = sq0() + sqN(); }
    if (i >= n) { if (SEQ[q.type] && q.phase === 'ask') { if ((q.type === 'written' || q.type === 'roulette') && !q.rc) { q.rc = true; qaShow(sq0(), true); splash('Recap', 'Every question again, before the answers'); return; } qaPhase('reveal'); return; } goNext(); return; }
    if (SEQ[q.type] && q.phase === 'reveal') { if (d > 0 && Date.now() - qaRvAt < 600) return; snap(); q.rv = qaRv(); q.idx = i; q.revealed = i <= q.rv; q.mode = 'q'; H.view = 'qa'; push(); renderAll(); return; }
    qaShow(i, true);
  }
  // Answer reveal (Written, Roulette, AlphaSum): each question goes up on its own first; the host reads it, then reveals its answer.
  // q.rv = the last question whose answer has been shown, so going back never hides an answer again.
  var qaRvAt = 0;   // a double tap on "Reveal answer" must not also skip to the next question
  function qaRv() { var q = H.qa; return q.rv != null ? q.rv : q.revealed ? q.idx : sq0() - 1; }
  function qaShowAnswer() { var q = H.qa; if (q.revealed) return; snap(); q.rv = Math.max(qaRv(), q.idx); q.revealed = true; qaRvAt = Date.now(); fx('ding'); push(); renderAll(); }
  function qaPhase(ph) { snap(); var q = H.qa; q.phase = ph; if (ph !== 'reveal') q.rc = false; q.idx = SEQ[q.type] ? sq0() : 0; q.mode = 'q'; q.revealed = false; q.rv = q.idx - 1; H.timer.running = false; H.view = 'qa'; push(); renderAll(); if (ph === 'reveal') { phFill(); splash('Answer reveal', GNAME[q.type]); } }
  function qaReveal() { snap(); H.qa.revealed = !H.qa.revealed; if (H.qa.revealed) { H.timer.running = false; H.timer.remaining = timerLeft(); fx('ding'); } push(); renderAll(); }
  function qaClue(d) { var it = qaItem(); if (!it) return; snap(); H.qa.clue = Math.max(1, Math.min(it.clues.length, H.qa.clue + d)); push(); renderAll(); }
  function qaMark(kind, ti) {
    snap(); var q = H.qa;
    if (kind === 'ok') { var p = 1; if (q.type === 'names') { var it = qaItem(); if (it && it.clues.length > 1) p = Math.max(1, it.clues.length + 1 - q.clue); } if (ti != null) pts(ti, p); q.mark = 'ok'; q.revealed = true; fx('ok'); if (ti != null) toast('+' + p + ' to ' + H.teams[ti].name); }
    else { q.mark = 'no'; q.revealed = q.type !== 'rapid' ? true : q.revealed; fx('buzz'); }
    H.timer.running = false; H.timer.remaining = timerLeft(); push(); renderAll();
  }
  function qaBoard() { snap(); var bb = H.qa.bd; if (bb && !bb.adv) { bb.adv = true; H.qa.turn = (bb.owner + 1) % H.teams.length; } H.qa.mode = 'board'; H.timer.running = false; H.view = 'qa'; push(); renderAll(); }
  function saveResult() {
    if (!H.gameId) H.gameId = Date.now().toString(36);
    var hist = store('pqt_history') || [], rec = { id: H.gameId, at: Date.now(), title: H.title || 'PQT', rounds: H.round, games: H.plan.slice(0, H.round).map(function (g) { return GNAME[g]; }), teams: H.teams.map(function (t, i) { var rp = roundPts(i); return { name: t.name, color: t.color, score: t.score, rounds: rp.rounds, pen: rp.pen }; }).sort(function (a, b) { return b.score - a.score; }) };
    hist = hist.filter(function (r) { return r.id !== rec.id; }); hist.unshift(rec); store('pqt_history', hist.slice(0, 40));
  }
  /* ---- Quests Feud: team by team (hits show live), recap per team, then every answer ---- */
  var FM_N = 5, FM_TIME = [40000, 40000];
  function fmNew() {
    var n = Math.min(FM_N, BOARDS.length), start = H.feud.qi || 0, qs = [];
    for (var k = 0; k < n; k++) qs.push((start + k) % BOARDS.length);
    H.feud.qi = (start + n) % Math.max(1, BOARDS.length);
    H.fm = { qs: qs, order: H.teams.map(function (_, i) { return i; }), ti: 0, qi: 0, phase: 'ready', picks: {}, last: null, rc: 0, rq: 0 };
  }
  function fmTeam() { var f = H.fm; return f.order[f.ti]; }
  function fmB(qi) { return BOARDS[H.fm.qs[qi]]; }
  function fmTakenBy(qi, a, except) { var f = H.fm, who = null; f.order.forEach(function (t) { if (t !== except && (f.picks[t] || {})[qi] === a) who = t; }); return who; }
  function fmScore(t) { var f = H.fm, s = 0; f.qs.forEach(function (_, qi) { var a = (f.picks[t] || {})[qi], b = fmB(qi); if (a != null && a >= 0 && b && b.a[a]) s += b.a[a].p; }); return s; }
  var fmAutoT = null;
  function fmAuto() { clearTimeout(fmAutoT); var f = H.fm, key = f.ti + ':' + f.qi; fmAutoT = setTimeout(function () { var g = H.fm; if (g && g.phase === 'answer' && g.ti + ':' + g.qi === key) fmNextQ(); }, 1200); }
  function fmPick(a) {
    var f = H.fm, t = fmTeam(); snap(); fmAuto();
    var by = a >= 0 ? fmTakenBy(f.qi, a, t) : null;
    var pk = f.picks[t] = f.picks[t] || {}, old = pk[f.qi], b = fmB(f.qi);
    if (old != null && old >= 0 && b && b.a[old]) pts(t, -b.a[old].p);
    if (by != null) { pk[f.qi] = -3; f.tb = f.tb || {}; f.tb[t + ':' + f.qi] = { by: by, a: a }; f.last = { qi: f.qi, msg: 'taken', by: by }; fx('buzz', { bigX: true }); toast('Already given by ' + ((H.teams[by] || {}).name || '') + ' · no points'); clearTimeout(fmAutoT); fmNextQ(); return; }
    pk[f.qi] = a;
    if (a >= 0 && b && b.a[a]) { pts(t, b.a[a].p); f.last = { qi: f.qi, msg: 'hit', a: a }; fx('ok'); }
    else { f.last = { qi: f.qi, msg: a === -2 ? 'pass' : 'miss' }; fx('buzz', a === -2 ? null : { bigX: true }); clearTimeout(fmAutoT); fmNextQ(); return; }
    push(); renderAll();
  }
  function fmNextQ() { var f = H.fm; snap(); f.last = null; if (f.qi + 1 < f.qs.length) f.qi++; else { f.phase = 'recap'; f.rc = 0; H.timer.running = false; H.timer.remaining = timerLeft(); } push(); renderAll(); }
  function fmReveal() { var f = H.fm; snap(); f.shown = f.ti; H.view = 'fm'; push(); renderAll(); fx('ok'); }
  function fmStartTeam() { var f = H.fm; snap(); f.phase = 'answer'; f.qi = 0; f.last = null; H.view = 'fm'; H.timer.total = FM_TIME[Math.min(f.ti, 1)]; H.timer.remaining = H.timer.total; H.timer.running = false; push(); timerStart(); renderAll(); }
  function fmRecapNext() { var f = H.fm; snap(); if (f.rc < f.qs.length) { f.rc++; var a = (f.picks[fmTeam()] || {})[f.rc - 1]; fx(a != null && a >= 0 ? 'ok' : 'buzz'); } push(); renderAll(); }
  function fmAfterRecap() { var f = H.fm; snap(); if (f.ti + 1 < f.order.length) { f.ti++; f.phase = 'ready'; f.qi = 0; f.shown = f.ti; } else { f.phase = 'final'; f.rq = 0; splash('All the answers', GNAME.answers); } push(); renderAll(); }
  function fmFinalNext() { var f = H.fm; snap(); if (f.rq + 1 < f.qs.length) f.rq++; else f.phase = 'done'; push(); renderAll(); }
  function fmPub() {
    var f = H.fm; if (!f || H.roundType !== 'answers') return null;
    var t = fmTeam(), o = { phase: f.phase, n: f.qs.length, team: H.teams[t] ? H.teams[t].name : '' };
    if (f.phase === 'ready') o.qs = f.qs.map(function (qq) { var b = BOARDS[qq]; return b ? b.q : ''; });
    if (f.phase === 'answer') {
      var b = fmB(f.qi); o.qi = f.qi; o.q = b ? b.q : ''; o.na = b ? b.a.length : 0;
      if (f.last && f.last.qi === f.qi) { o.msg = f.last.msg; if (f.last.msg === 'hit' && b) o.hit = { i: f.last.a, a: b.a[f.last.a].a, p: b.a[f.last.a].p }; if (f.last.msg === 'taken') o.takenBy = H.teams[f.last.by] ? H.teams[f.last.by].name : ''; }
    }
    if (f.phase === 'recap') {
      o.qs = f.qs.map(function (qq) { var b = BOARDS[qq]; return b ? b.q : ''; });
      o.items = f.qs.map(function (qq, qi) { if (qi >= f.rc) return null; var b = BOARDS[qq], a = (f.picks[t] || {})[qi], ans = a != null && a >= 0 && b ? b.a[a] : null; var tb = a === -3 && f.tb ? f.tb[t + ':' + qi] : null; return { q: b ? b.q : '', a: ans ? ans.a : '', p: ans ? ans.p : 0, miss: !ans, taken: a === -3, tbBy: tb && H.teams[tb.by] ? H.teams[tb.by].name : '', tbA: tb && b && b.a[tb.a] ? b.a[tb.a].a : '', out: a == null, pass: a === -2 }; });
      o.total = o.items.reduce(function (s, x) { return s + (x ? x.p : 0); }, 0);
    }
    if (f.phase === 'final') {
      var rb = fmB(f.rq); o.rq = f.rq; o.q = rb ? rb.q : '';
      o.all = (rb ? rb.a : []).map(function (x, i) { var by = fmTakenBy(f.rq, i, -1); return { a: x.a, p: x.p, by: by != null && H.teams[by] ? H.teams[by].name : '', hl: by != null }; });
    }
    if (f.phase === 'done') o.totals = f.order.map(function (x) { return { team: H.teams[x] ? H.teams[x].name : '', p: fmScore(x) }; }).sort(function (x, y) { return y.p - x.p; });
    return o;
  }
  function endGame() { snap(); saveResult(); H.ended = true; H.timer.running = false; H.timer.remaining = timerLeft(); H.view = 'winner'; push(); renderAll(); fx('win'); toast('Winner on screen'); }
  function togglePause() { H.paused = !H.paused; push(); paintNow(); toast(H.paused ? 'Screen paused' : 'Screen resumed'); }
  function turnReady() { snap(); resetTally(); H.timer.running = false; H.timer.remaining = H.timer.total; H.view = 'turn'; push(); renderAll(); }
  function wDone() { var d = H.words.done = H.words.done || []; return d; }
  function allPlayed() { var d = wDone(); return H.teams.every(function (_, i) { return d.indexOf(i) > -1; }); }
  function turnStart() { snap(); var dn = wDone(); if (dn.indexOf(H.words.team) < 0) dn.push(H.words.team); if (H.view !== 'words') resetTally(); H.view = 'words'; H.timer.running = false; H.timer.remaining = H.timer.total; push(); timerStart(); renderAll(); }
  function nextTeam() { if (H.view === 'words') { snap(); H.words.why = timerLeft() > 0 ? 'ended' : 'time'; H.timer.running = false; H.timer.remaining = 0; H.view = 'turnend'; push(); renderAll(); if (allPlayed()) return; } if (allPlayed()) { renderAll(); return; } snap(); var dn2 = wDone(), n = H.teams.length, nt = H.words.team; for (var s = 1; s <= n; s++) { var c2 = (H.words.team + s) % n; if (dn2.indexOf(c2) < 0) { nt = c2; break; } } H.words.team = nt; resetTally(); H.timer.running = false; H.timer.remaining = H.timer.total; H.view = 'turn'; push(); renderAll(); }
  function ensureDeck() { var w = H.words; if (!w.deck || w.deck.length !== WORDS.length || w.pos >= w.deck.length || w.pos < 0) { w.deck = shuffle(WORDS.map(function (_, i) { return i; })); w.pos = 0; } return w; }
  function curCard() { var w = ensureDeck(); return WORDS[w.deck[w.pos]]; }
  function nextCard() { var w = ensureDeck(); w.pos++; if (w.pos >= w.deck.length) { w.deck = shuffle(w.deck); w.pos = 0; } }
  function wordAct(kind) {
    var c = curCard(); if (!c) return;
    snap();
    var w = H.words, t = team(w.team);
    if (kind === 'ok') { w.correct++; pts(w.team, 1); w.stream.push([c.w, 'ok']); fx('ok'); }
    else if (kind === 'skip') { w.skipped++; w.stream.push([c.w, 'sk']); fx('skip'); }
    else if (kind === 'buzz') { w.buzzed++; if (w.buzzCost) pts(w.team, -w.buzzCost); w.stream.push([c.w, 'no']); fx('buzz'); }
    nextCard(); push(); renderTab();
  }
  function newTurn(ti) {
    snap(); var w = H.words; w.team = ti; w.correct = w.skipped = w.buzzed = 0; w.stream = [];
    H.timer.running = false; H.timer.remaining = H.timer.total; H.view = 'words';
    push(); renderAll();
  }
  function feudToggle(i) {
    snap(); var f = H.feud;
    if (f.out[i]) delete f.out[i]; else { f.out[i] = f.awardedTo != null ? 's' : 'p'; fx('ding'); }
    push(); renderTab();
  }
  function feudStrike() { snap(); var f = H.feud; f.strikes = Math.min(3, f.strikes + 1); fx('buzz', { bigX: true }); push(); renderTab(); }
  function feudBank() { var b = BOARDS[H.feud.qi], s = 0; if (b) Object.keys(H.feud.out).forEach(function (i) { if (H.feud.out[i] === 'p' && b.a[i]) s += b.a[i].p; }); return s; }
  function feudAward(ti) { var raw = feudBank(); if (!raw) return; var p = Math.ceil(raw / 10); snap(); pts(ti, p); H.feud.awardedTo = ti; H.feud.awardedPts = p; fx('win'); push(); renderTab(); toast(pl(p, 'point') + ' to ' + H.teams[ti].name); }
  function feudRevealAll() { snap(); var b = BOARDS[H.feud.qi]; if (!b) return; b.a.forEach(function (_, i) { if (!H.feud.out[i]) H.feud.out[i] = 's'; }); fx('ding'); push(); renderTab(); }
  function feudGo(qi) { snap(); H.feud = { qi: (qi + BOARDS.length) % Math.max(1, BOARDS.length), out: {}, strikes: 0, awardedTo: null, awardedPts: 0 }; H.view = 'answers'; push(); renderAll(); }
  function setView(v) { H.view = v; push(); renderViews(); paintNow(); }
  var VIEWNAME = { pw: 'Password', race: 'Word Race', nrace: 'Number Race', star: 'Superstar', fm: 'Quests Feud', qa: 'Question on screen', lobby: 'Lobby', rounds: 'Rounds', scores: 'Scores', ranking: 'Ranking', agenda: 'Agenda', winner: 'Winner', words: 'All Except These Ones · playing', answers: 'Quests Feud board', intro: 'Round intro', turn: 'Up next', turnend: 'Time’s up', impostor: 'Impostor · discussion on screen', charades: 'Charades · acting on screen', pictionary: 'Pictionary · drawing on screen' };
  function agendaGo(i) { if (!AGENDA.length) return; H.agendaIdx = ((i % AGENDA.length) + AGENDA.length) % AGENDA.length; H.view = 'agenda'; push(); renderViews(); paintNow(); }
  function paintNow() {
    var v = $('[data-now-view]'); if (!v) return;
    var ms = $('[data-mscores]');
    if (ms) { var showS = H.round > 0 && H.teams.length; ms.hidden = !showS; if (showS) { var hs = H.teams.map(function (t, i) { return '<button type="button" data-tab="teams" class="hc-ms" style="--c:' + t.color + '"><i></i><span>' + esc(t.name) + '</span><b>' + t.score + '</b></button>'; }).join(''); if (ms._h !== hs) { ms._h = hs; ms.innerHTML = hs; } } }
    v.textContent = (H.paused ? 'Paused · ' : '') + (VIEWNAME[H.view] || H.view);
    if (H.view === 'qa') v.textContent = (H.paused ? 'Paused · ' : '') + (H.qa.mode === 'board' ? 'Number board' : GNAME[H.qa.type] + ' · ' + (SEQ[H.qa.type] ? (H.qa.phase === 'reveal' ? 'answer ' : '') + (H.qa.idx - sq0() + 1) + ' of ' + sqN() : (H.qa.idx + 1) + ' of ' + ((QA[H.qa.type] || []).length)));
    if (H.ended) { v.textContent = 'Game over'; $('[data-now-round]').textContent = (H.title || 'PQT') + ' · winner on screen'; } else
    $('[data-now-round]').textContent = H.round ? 'Round ' + H.round + ' of ' + H.plan.length + ' · ' + GNAME[H.roundType] : isFresh() ? 'New game · not set up yet' : pl(H.plan.length, 'round') + ' planned · not started';
    var pb = $('[data-pause]'); pb.textContent = H.paused ? 'Resume screen' : 'Pause screen'; pb.classList.toggle('is-on', H.paused);
    var mp = $('[data-m-pause]'); if (mp) mp.textContent = H.paused ? 'Resume screen' : 'Pause screen';
    $('[data-now]').classList.toggle('is-paused', H.paused);
  }

  /* ---------- render host ---------- */
  var root = $('[data-host]');
  var wake = null;
  function keepAwake() { try { if (navigator.wakeLock && document.visibilityState === 'visible' && !wake) navigator.wakeLock.request('screen').then(function (w) { wake = w; w.addEventListener('release', function () { wake = null; }); }).catch(function () {}); } catch (e) {} }
  document.addEventListener('visibilitychange', keepAwake); document.addEventListener('pointerdown', keepAwake, { passive: true });
  function renderAll() { renderViews(); renderTabs(); renderTab(); renderTeams(); paintTimer(); paintLink(); paintNow(); paintMenu(); renderPlan(); }
  function renderViews() { var gameV = ['words', 'answers', 'qa', 'intro', 'turn', 'turnend', 'star', 'fm', 'race', 'nrace', 'pw', 'charades', 'pictionary'].indexOf(H.view) > -1; $$('[data-view]').forEach(function (b) { var v = b.getAttribute('data-view'); b.classList.toggle('is-on', v === 'game' ? gameV : v === H.view); }); var gb = $('[data-view-game]'); if (gb) gb.textContent = H.roundType ? 'Game · ' + GNAME[H.roundType] : 'Game'; var isRace = H.roundType === 'race' && H.race && !H.ended, gr = $('[data-game-row]'), rv = $('[data-race-views]'); if (gr) gr.hidden = isRace; if (rv) { rv.hidden = !isRace; $$('[data-race^="scene-"]', rv).forEach(function (b) { var v = b.getAttribute('data-race').slice(6); b.classList.toggle('is-on', isRace && (v === 'rules' ? H.view === 'intro' : H.view === 'race' && (H.race.scene || 'battle') === v)); }); }
    var ap = $('[data-agenda-ctrl]'); if (ap) { ap.hidden = H.view !== 'agenda'; if (!ap.hidden) { var ai = H.agendaIdx || 0, it = AGENDA[ai]; var pos = $('[data-agenda-pos]', ap); if (pos) pos.textContent = AGENDA.length ? (ai + 1) + ' of ' + AGENDA.length : 'No items yet'; var ttl = $('[data-agenda-title]', ap); if (ttl) ttl.textContent = it ? it.title + (it.time ? ' · ' + it.time : '') : 'Add items in Cards → Agenda'; var pv = $('[data-agenda="prev"]', ap), nx = $('[data-agenda="next"]', ap); if (pv) pv.disabled = AGENDA.length < 2; if (nx) nx.disabled = AGENDA.length < 2; } }
    var isNRace = H.roundType === 'nrace' && H.nrace && !H.ended, nrv = $('[data-nrace-views]'); if (gr && isNRace) gr.hidden = true; if (nrv) { nrv.hidden = !isNRace; $$('[data-nrace^="scene-"]', nrv).forEach(function (b) { var v = b.getAttribute('data-nrace').slice(6); b.classList.toggle('is-on', isNRace && (v === 'rules' ? H.view === 'intro' : H.view === 'nrace' && (H.nrace.scene || 'battle') === v)); }); } }
  function paneOf() { if (H.ended && H.tab === 'quiz') return 'quiz'; return H.tab === 'quiz' && (H.roundType === 'words' || H.roundType === 'answers') ? H.roundType : H.tab; }
  function renderTabs() { var pn = paneOf(); $$('[data-tab]').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-tab') === H.tab); }); $$('[data-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-pane') !== pn; }); }
  function teamOpts(sel) { return H.teams.map(function (t, i) { return '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join(''); }
  function renderTeams() {
    var box = $('[data-teams]'); if (!box) return;
    if (box.contains(document.activeElement) && document.activeElement.classList.contains('team__name')) { // keep typing focus
      $$('.team__score', box).forEach(function (s, i) { if (H.teams[i]) s.textContent = H.teams[i].score; }); return;
    }
    var bd = '';
    if (H.round > 0) {
      var hasPen = H.teams.some(function (_, i) { return roundPts(i).pen; });
      bd = '<div class="hc-bd"><p class="hc-sub">Points by round</p><div class="hc-bd__w"><table><thead><tr><th></th>' + Array.apply(null, Array(H.round)).map(function (_, r) { return '<th title="' + esc(GNAME[H.plan[r]] || '') + '">R' + (r + 1) + '</th>'; }).join('') + (hasPen ? '<th>Pen</th>' : '') + '<th>Total</th></tr></thead><tbody>' +
        H.teams.map(function (t, i) { var rp = roundPts(i); return '<tr><td><i style="background:' + t.color + '"></i>' + esc(t.name) + '</td>' + rp.rounds.map(function (v) { return '<td' + (v == null ? ' class="is-na"' : '') + '>' + (v == null ? '–' : v) + '</td>'; }).join('') + (hasPen ? '<td class="is-pen">' + (rp.pen || '') + '</td>' : '') + '<td><b>' + t.score + '</b></td></tr>'; }).join('') + '</tbody></table></div></div>';
    }
    var strikes = '<div class="hc-strk"><p class="hc-sub">Strikes <span>3 strikes = −' + (H.penalty || 3) + '<button class="pbtn pbtn--sm pbtn--ghost" data-pen="-1" type="button" aria-label="Smaller penalty">−</button><button class="pbtn pbtn--sm pbtn--ghost" data-pen="1" type="button" aria-label="Bigger penalty">+</button></span></p>' +
      H.teams.map(function (t, i) { var s = t.strikes || 0; return '<div class="hc-strk__r"><i style="background:' + t.color + '"></i><span>' + esc(t.name) + '</span><b class="hc-strk__x">' + [0, 1, 2].map(function (k) { return '<em class="' + (k < s ? 'is-on' : '') + '">✕</em>'; }).join('') + '</b><button class="pbtn pbtn--sm pbtn--ghost" data-unstrike="' + i + '" type="button"' + (s ? '' : ' disabled') + ' aria-label="Remove a strike">Undo</button><button class="pbtn pbtn--sm pbtn--bad" data-strike="' + i + '" type="button">Strike</button></div>'; }).join('') + '</div>';
    box.innerHTML = H.teams.map(function (t, i) {
      return '<div class="team"><span class="team__sw" style="background:' + t.color + '"></span><input class="team__name" data-tname="' + i + '" value="' + esc(t.name) + '" aria-label="' + teamWord(true) + ' name">' +
        '<div class="team__ctl"><button class="pbtn" data-sc="' + i + ':-1" aria-label="Minus 1">−</button><span class="team__score">' + t.score + '</span><button class="pbtn" data-sc="' + i + ':1" aria-label="Plus 1">+</button><button class="pbtn pbtn--ghost" data-sc="' + i + ':5">+5</button></div></div>';
    }).join('') + bd + strikes;
  }
  function teamAward(lbl) { return '<div class="hc-row hc-award">' + H.teams.map(function (t, i) { return '<button class="pbtn pbtn--sm" data-qok="' + i + '"><i style="width:3px;height:14px;background:' + t.color + '"></i>' + esc(t.name) + '</button>'; }).join('') + '<button class="pbtn pbtn--sm pbtn--bad" data-qno>' + (lbl || 'Wrong') + '</button></div>'; }
  function renderFM() {
    var f = H.fm, t = fmTeam(), tm = H.teams[t] || { name: '' }, out = '';
    var prog = '<div class="fm-prog">' + f.order.map(function (x, k) { return '<span class="' + (k < f.ti || f.phase === 'final' || f.phase === 'done' ? 'is-done' : k === f.ti ? 'is-on' : '') + '">' + esc((H.teams[x] || {}).name || '') + '</span>'; }).join('') + '</div>';
    if (H.view === 'intro' || f.phase === 'ready') {
      var shown = H.view === 'fm' && f.shown === f.ti;
      return prog + (shown
        ? '<p class="hc-note hc-lead">The ' + (f.qs.length === 1 ? 'question is' : f.qs.length + ' questions are') + ' on the screen. Give ' + esc(tm.name) + ' a moment to read them, then start the clock.</p><button class="pbtn pbtn--o pbtn--lg pbtn--block" data-fm="start" type="button">Start ' + esc(tm.name) + ' · ' + fmtT(FM_TIME[Math.min(f.ti, 1)]) + 's</button>'
        : '<p class="hc-note hc-lead">Every team answers the same ' + (f.qs.length === 1 ? 'question' : f.qs.length + ' questions') + ', one team at a time. First, reveal the questions on the screen.</p><button class="pbtn pbtn--o pbtn--lg pbtn--block" data-fm="reveal" type="button">Reveal the ' + (f.qs.length === 1 ? 'question' : f.qs.length + ' questions') + '</button><button class="pbtn pbtn--lg pbtn--block pbtn--ghost" data-fm="start" type="button" style="margin-top:8px">Skip and start ' + esc(tm.name) + ' · ' + fmtT(FM_TIME[Math.min(f.ti, 1)]) + 's</button>');
    }
    if (f.phase === 'answer') {
      var b = fmB(f.qi), mine = (f.picks[t] || {})[f.qi], last = f.last && f.last.qi === f.qi ? f.last : null;
      out += prog + '<div class="fm-head"><span>' + esc(tm.name) + ' · question ' + (f.qi + 1) + ' of ' + f.qs.length + '</span><b data-tflow>' + fmtT(timerLeft()) + '</b></div><p class="fq">' + esc(b ? b.q : '') + '</p>';
      if (last && last.msg === 'taken') out += '<p class="fm-msg is-warn">Already given by ' + esc((H.teams[last.by] || {}).name || '') + '. No points for this one.</p>';
      out += '<div class="fans">' + (b ? b.a : []).map(function (a, i) { var by = fmTakenBy(f.qi, i, t); return '<button class="fan' + (by != null ? ' is-taken' : '') + (mine === i ? ' is-cur' : '') + '" data-fmp="' + i + '" type="button"><span class="fan__n">' + (i + 1) + '</span><span>' + esc(a.a) + (by != null ? '<em> · ' + esc((H.teams[by] || {}).name || '') + ' has it</em>' : '') + '</span><span class="fan__p">' + a.p + '</span></button>'; }).join('') + '</div>';
      out += '<div class="w-actions" style="grid-template-columns:1fr 1fr;margin-top:10px"><button class="pbtn pbtn--bad pbtn--lg" data-fmp="-1" type="button">Not on the board</button><button class="pbtn pbtn--lg" data-fmp="-2" type="button">Pass</button></div>';
      out += '<div class="fm-auto"><button class="pbtn pbtn--sm pbtn--ghost" data-fm="back" type="button"' + (f.qi ? '' : ' disabled') + '>← Back</button><span>' + (mine != null ? 'Next question in a moment…' : 'Tap their answer · it moves on by itself') + '</span></div>';
      return out;
    }
    if (f.phase === 'recap') {
      out += prog + '<div class="fm-head"><span>' + esc(tm.name) + '’s answers · recap</span></div><div class="fm-rev">' + f.qs.map(function (qq, qi) { var bb = BOARDS[qq], a = (f.picks[t] || {})[qi], ans = a != null && a >= 0 && bb ? bb.a[a] : null; return '<div class="' + (qi < f.rc ? 'is-on' : '') + '"><b>' + esc(bb ? bb.q : '') + '</b><span>' + (ans ? esc(ans.a) : a === -2 ? 'Passed' : a === -3 ? (function () { var tb = f.tb && f.tb[t + ':' + qi], tbb = tb && bb ? bb.a[tb.a] : null; return (tbb ? esc(tbb.a) + ' · ' : '') + esc(tb && H.teams[tb.by] ? H.teams[tb.by].name : 'another team') + ' said it first'; })() : a == null ? 'Out of time' : 'Not on the board') + '</span><em>' + (ans ? ans.p : 0) + '</em></div>'; }).join('') + '</div>';
      var lastT = f.ti + 1 >= f.order.length;
      out += f.rc < f.qs.length ? '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-fm="recap" type="button">Reveal answer ' + (f.rc + 1) + '</button>' : '<button class="pbtn pbtn--white pbtn--lg pbtn--block" data-fm="afterrecap" type="button">' + (lastT ? 'Show all the answers →' : 'Next: ' + esc((H.teams[f.order[f.ti + 1]] || {}).name || '') + ' →') + '</button>';
      return out;
    }
    if (f.phase === 'final') {
      var rb = fmB(f.rq);
      return prog + '<div class="fm-head"><span>All the answers · question ' + (f.rq + 1) + ' of ' + f.qs.length + '</span></div><p class="fq">' + esc(rb ? rb.q : '') + '</p><p class="hc-note hc-lead">The full board is on the screen, with the teams that found each answer.</p><button class="pbtn pbtn--white pbtn--lg pbtn--block" data-fm="finalnext" type="button">' + (f.rq + 1 < f.qs.length ? 'Next question →' : 'Show round totals →') + '</button>';
    }
    var nx = nextPlanned();
    return prog + '<p class="hc-note hc-lead">Quests Feud is done. The round totals are on the screen.</p><button class="pbtn pbtn--white pbtn--lg pbtn--block" data-gonext type="button">' + (nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>';
  }
  function skipBtn() { return (H.round > 0 && !H.ended && H.roundType) ? '<button class="hc-skip" type="button" data-m="skip">' + (nextPlanned() ? 'Skip this round · go to round ' + (H.round + 1) : 'Skip this round · finish game') + '</button>' : ''; }
  function renderQuiz() {
    if (isFresh()) return '<div class="hc-fresh"><b>No rounds yet</b><span>Tap “Set up a game” above. Your rounds show up here once the game is set up.</span></div>';
    var html = renderQuizInner();
    if (PHONE_OK[H.roundType] && H.round > 0 && !H.ended) html = '<div class="hc-phsw"><span><b>Answer on phones</b><em>' + (phOn() ? 'Teams answer this round on their phones.' : 'This round is on paper.') + '</em></span><button type="button" class="hc-sw' + (phOn() ? ' is-on' : '') + '" data-phsw role="switch" aria-checked="' + phOn() + '" aria-label="Answer on phones"><i></i></button></div>' + html;
    if (H.round > 0 && !H.ended && H.roundType) html += '<button class="hc-skip" type="button" data-m="skip">' + (nextPlanned() ? 'Skip this round · go to round ' + (H.round + 1) : 'Skip this round · finish game') + '</button>';
    return html;
  }
  /* Finish The Lyrics: scored like Rapid Fire. Team up: 2 points. Miss: bonus passes to the next team for 1 point. */
  function lyrNew(L, owner) { L.owner = owner; L.cur = owner; L.tried = [owner]; L.res = null; L.pv = 0; }
  function lyrState() {
    var n = H.teams.length, L = H.lyr;
    if (!L || L.no == null) { L = H.lyr = { no: 1, turn: 0, bq: [], log: [] }; lyrNew(L, 0); }
    if (L.owner >= n || L.cur >= n) lyrNew(L, 0);
    if (!L.bq || L.bq.length !== n || L.bq.some(function (x) { return x >= n; })) L.bq = H.teams.map(function (_, i) { return i; });
    return L;
  }
  function renderLyrics() {
    var nl = nextPlanned(), out = '<div class="hc-turn"><span>Finish The Lyrics</span><b>Use Presentation</b></div><p class="hc-note hc-lead">Interface is getting curated. Play each lyric from your presentation and mark the answer here.</p>';
    if (!H.teams.length) return out + '<p class="mute">Add ' + teamWord() + 's first.</p>';
    var L = lyrState(), bonus = L.cur !== L.owner, ct = H.teams[L.cur] || {};
    out += '<p class="hc-sub" style="margin-top:18px">Lyric ' + L.no + '</p>';
    if (L.res == null) {
      out += '<div class="hc-turn' + (bonus ? ' is-bonus' : '') + '"><span>' + (bonus ? 'Bonus · ' + esc(tn(L.owner)) + ' missed' : 'Answering') + '</span><b><i style="background:' + (ct.color || '#fff') + '"></i>' + esc(tn(L.cur)) + '</b></div>';
      out += '<div class="hc-lyr__acts"><button class="pbtn pbtn--lg pbtn--white" type="button" data-lyr="ok">Correct · +' + (bonus ? 1 : 2) + '</button><button class="pbtn pbtn--lg" type="button" data-lyr="no">' + (bonus ? 'Wrong · pass bonus' : 'Wrong · bonus to next') + '</button></div>';
      if (!bonus) out += '<p class="hc-sub" style="margin-top:18px">Change the team up</p><div class="hc-lyr__teams">' + H.teams.map(function (t, i) {
        return '<button type="button" class="hc-lyr__t' + (i === L.owner ? ' is-on' : '') + '" data-lyr-team="' + i + '" style="--c:' + t.color + '"><i></i><span>' + esc(t.name) + '</span><b>' + t.score + '</b></button>';
      }).join('') + '</div>';
    } else {
      out += '<div class="hc-turn is-done"><span>' + (L.res < 0 ? 'Nobody got it' : L.res !== L.owner ? 'Bonus point' : 'Point') + '</span><b>' + (L.res < 0 ? 'No points' : '+' + L.pv + ' · ' + esc(tn(L.res))) + '</b></div>';
      out += '<button class="pbtn pbtn--lg pbtn--white pbtn--block" type="button" data-lyr="next" style="margin-top:12px">Next lyric · ' + esc(tn((L.owner + 1) % H.teams.length)) + ' up</button>';
    }
    out += '<p class="hc-note">Like Rapid Fire: the team up gets 2 points. A miss passes the bonus to the next team for 1 point, until someone gets it or every team has tried.</p>';
    if (L.log.length) out += '<ol class="hc-lyr__log">' + L.log.slice(-6).reverse().map(function (x) { return '<li><span>' + esc(x[0]) + '</span><b>' + esc(x[1]) + '</b></li>'; }).join('') + '</ol>';
    out += '<button class="pbtn pbtn--o pbtn--lg pbtn--block hc-fin" data-gonext type="button">' + (nl ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>';
    return out;
  }
  function lyrAct(d) {
    var L = lyrState(); snap();
    if (d.lyrTeam != null) { if (L.res == null && L.cur === L.owner) lyrNew(L, +d.lyrTeam); push(); renderAll(); return; }
    if (d.lyr === 'next') { L.no++; lyrNew(L, (L.owner + 1) % H.teams.length); push(); renderAll(); return; }
    if (L.res != null) return;
    if (d.lyr === 'ok') {
      var pv = L.cur === L.owner ? 2 : 1; pts(L.cur, pv); L.res = L.cur; L.pv = pv;
      L.log.push(['Lyric ' + L.no + ' · ' + tn(L.cur), (pv === 1 ? 'Bonus · ' : 'Correct · ') + '+' + pv]); fx('ok'); toast('+' + pv + ' to ' + tn(L.cur) + (pv === 1 ? ' (bonus)' : ''));
    } else if (d.lyr === 'no') {
      var queue = L.bq, nx = -1;
      for (var k = 0; k < queue.length; k++) if (L.tried.indexOf(queue[k]) < 0) { nx = queue[k]; break; }
      fx('buzz'); L.log.push(['Lyric ' + L.no + ' · ' + tn(L.cur), 'Wrong']);
      if (nx < 0) { L.res = -1; toast('No one got it'); }
      else { queue.splice(queue.indexOf(nx), 1); queue.push(nx); L.cur = nx; L.tried.push(nx); toast('Bonus to ' + tn(nx)); }
    }
    push(); renderAll();
  }
  function renderQuizInner() {
    if (H.roundType === 'lyrics' && !H.ended) return renderLyrics();
    if (H.ended) return '<p class="hc-note hc-lead">This game is over. Use “Set up the next game” above to keep playing.</p>';
    if (H.roundType === 'star') return renderStar();
    if (H.roundType === 'race') return renderRace();
    if (H.roundType === 'nrace') return renderNRace();
    if (H.roundType === 'catchphrase') return renderCatchphrase();
    if (H.roundType === 'bmo') return renderBmo();
    if (H.roundType === 'impostor') return renderImp();
    if (H.roundType === 'pw') return renderPw();
    if (H.roundType === 'charades') return renderCha();
    if (H.roundType === 'pictionary') return renderPict();
    var q = H.qa, type = QA_TYPES[H.roundType] ? H.roundType : '';
    if (!type) return '<p class="hc-note hc-lead">Start one of these rounds:</p><div class="hc-qstart">' + GORDER.map(function (t) {
      var n = t === 'words' ? WORDS.length : t === 'answers' ? BOARDS.length : t === 'pw' ? PW.length : t === 'charades' ? CHA.length : t === 'pictionary' ? PICT.length : t === 'impostor' ? IMPOSTOR_CATS.length : (QA[t] || []).length;
      var meta = t === 'star' ? STAR_BEATS.length + ' built-in beats' : t === 'lyrics' ? 'Use presentation' : (t === 'race' || t === 'nrace') ? 'Live tournament' : (t === 'catchphrase' || t === 'bmo') ? 'Live team phones' : t === 'impostor' ? n + ' categories' : n + ' in your cards';
      var mt = ROUND_META[t] || {};
      return '<button class="hc-mi" data-round="' + t + '" type="button"><span class="hc-mi__top"><span class="hc-mi__ic">' + (mt.icon || '\u2022') + '</span>' + (mt.tag ? '<span class="hc-mi__tag">' + esc(mt.tag) + '</span>' : '') + '</span><b>' + GNAME[t] + '</b>' + (mt.desc ? '<em>' + esc(mt.desc) + '</em>' : '') + '<span>' + meta + '</span></button>';
    }).join('') + '</div>';
    var list = QA[type] || [], it = list[q.idx], out = '';
    var last = SEQ[type] ? q.idx + 1 >= sq0() + sqN() : q.idx + 1 >= list.length, rel = SEQ[type] ? q.idx - sq0() : q.idx, tot = SEQ[type] ? sqN() : list.length, finLbl = nextPlanned() ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner', fin = '<button class="pbtn pbtn--o pbtn--lg pbtn--block hc-fin" data-gonext type="button">' + finLbl + '</button>';
    if (!list.length) return '<p class="mute">No ' + GNAME[type] + ' content yet. Add some in the Cards tab.</p>';
    if (phOn() && q.phase !== 'reveal' && H.view === 'intro') out += phHostAsk();
    if (H.view === 'intro') out += '<div class="hc-flowbox"><button class="pbtn pbtn--o pbtn--lg pbtn--block" ' + (QA_BOARD[type] ? 'data-qboard' : 'data-qgo="' + q.idx + '"') + '>' + (QA_BOARD[type] ? 'Show the number board' : 'Show ' + ((type === 'talk' || PARTY[type]) ? 'the prompt' : (type === 'alpha' ? 'puzzle ' : 'question ') + (rel + 1))) + '</button></div>';
    if (QA_BOARD[type] && !(q.mode === 'q' && H.view === 'qa')) {
      var used = H.qaUsed[type] || [];
      out += '<p class="hc-sub">Number board · <b class="hc-pick" style="color:' + (H.teams[turnTeam()] || {}).color + '">' + esc(tn(turnTeam())) + '</b> picks · <label class="hc-pickch">change <select data-qturn>' + teamOpts(turnTeam()) + '</select></label></p><div class="hc-board">' + list.map(function (qi, i) { return '<button class="hc-num' + (qi && qi.bb ? ' has-box' : '') + (used.indexOf(i) > -1 ? ' is-used' : '') + (q.mode === 'q' && q.idx === i ? ' is-cur' : '') + '" data-qgo="' + i + '">' + (i + 1) + '</button>'; }).join('') + '</div>';
      if (H.view === 'qa' && (q.mode === 'board' || used.length >= list.length)) out += (used.length >= list.length ? '<p class="hc-note" style="margin:0 0 8px">Every number has been played.</p>' : '') + fin;
    }
    var ansSt = SEQ[type] && q.phase === 'reveal' ? (q.revealed ? ' · on screen' : ' · not on screen yet') : '';
    if (q.mode === 'q' && it && H.view === 'qa') {
      if (type === 'names') {
        out += '<div class="card card--white wcard hc-qcard"><p class="eyebrow" style="color:#666">' + (q.idx + 1) + ' of ' + list.length + ' · answer</p><div class="wcard__word">' + esc(it.a) + '</div></div>';
        out += '<div class="hc-qtext">' + it.clues.map(function (c, k) { return '<p class="' + (k < q.clue ? '' : 'is-off') + '">' + esc(c) + '</p>'; }).join('') + '</div>';
        if (it.clues.length > 1) out += '<div class="hc-row"><button class="pbtn pbtn--sm" data-qclue="1">Next clue (' + q.clue + '/' + it.clues.length + ')</button><span class="hc-note" style="margin:0">Worth ' + Math.max(1, it.clues.length + 1 - q.clue) + ' now</span></div>';
      } else if (type === 'spell') {
        out += '<div class="card card--white wcard hc-qcard"><p class="eyebrow" style="color:#666">Word ' + (q.idx + 1) + ' · say it aloud</p><div class="wcard__word">' + esc(it.w) + '</div><p class="hc-qdef">' + esc(it.d) + '</p><p class="hc-qex">' + esc(it.e) + '</p></div>';
      } else if (type === 'alpha') {
        out += '<div class="hc-qtext"><p class="hc-qlabel">' + (q.phase === 'reveal' ? 'Answer reveal · ' : '') + 'Puzzle ' + (rel + 1) + ' of ' + tot + (it.hard ? ' · hard' : '') + '</p><p class="hc-asf"><b>' + it.f + '</b> [ <b>' + it.t + '</b>' + (it.hard ? '' : ' · <b>' + it.n + '</b>') + ' ] <b>' + it.l + '</b></p><p>' + esc(it.q) + '</p></div><div class="card card--white wcard hc-qcard"><p class="eyebrow" style="color:#666">Answer' + ansSt + '</p><div class="wcard__word hc-qans">' + esc(it.a) + '</div></div>';
      } else if (type === 'talk' || PARTY[type]) {
        out += '<div class="card card--white wcard hc-qcard"><p class="eyebrow" style="color:#666">' + (PARTY[type] ? 'Prompt ' : 'Topic ') + (q.idx + 1) + ' of ' + list.length + '</p><div class="hc-qtopic">' + esc(it) + '</div></div>';
      } else {
        out += '<div class="hc-qtext"><p class="hc-qlabel">' + (SEQ[type] && q.phase === 'reveal' ? 'Answer reveal · ' : q.rc ? 'Recap · ' : '') + 'Question ' + (rel + 1) + ' of ' + tot + '</p>' + qHtml(it.q, '', it.a) + (it.img ? '<img class="hc-qimg" src="' + esc(it.img) + '" alt="">' : '') + '</div><div class="card card--white wcard hc-qcard"><p class="eyebrow" style="color:#666">Answer' + ansSt + '</p><div class="wcard__word hc-qans">' + esc(it.a) + '</div></div>';
      }
      if (type === 'talk' || PARTY[type]) { var pr = PARTY[type] ? PARTY_ROUNDS.filter(function (r) { return r.key === type; })[0] : null; out += '<div class="w-actions" style="grid-template-columns:1fr 1fr"><button class="pbtn pbtn--lg" data-qnext="-1">← Previous</button><button class="pbtn pbtn--lg pbtn--white" data-qnext="1">' + (last ? finLbl : 'Next ' + (pr ? pr.noun : 'topic') + ' →') + '</button></div>'; }
      else if (SEQ[type] && q.phase === 'ask') out += '<div class="w-actions" style="grid-template-columns:1fr 2fr"><button class="pbtn pbtn--lg" data-qnext="-1">← Back</button><button class="pbtn pbtn--lg pbtn--white" data-qnext="1">' + (!last ? (type === 'alpha' ? 'Next puzzle →' : 'Next question →') : (type === 'written' || type === 'roulette') && !q.rc ? 'Recap this round →' : 'Start answer reveal →') + '</button></div>' + ((type === 'written' || type === 'roulette') && QA_TIME[type] ? '<div class="hc-row" style="margin:10px 0"><button class="pbtn pbtn--o pbtn--block" data-qtime>' + (H.timer.running ? 'Pause timer' : 'Start ' + fmtT(QA_TIME[type]) + 's timer') + '</button></div>' : '') + '<p class="hc-note">Each ' + (type === 'alpha' ? 'puzzle' : 'question') + ' gets ' + fmtT(QA_TIME[type]) + ' seconds' + ((type === 'written' || type === 'roulette') ? ' — read it out, then start the timer' : '') + '. The answer stays hidden until the reveal.</p>' + (phOn() ? phHostAsk() : '');
      else if (SEQ[type]) out += '<div class="w-actions" style="grid-template-columns:1fr 2fr"><button class="pbtn pbtn--lg" data-qnext="-1">← Back</button>' + (q.revealed ? '<button class="pbtn pbtn--lg pbtn--white" data-qnext="1">' + (last ? finLbl : type === 'alpha' ? 'Next puzzle →' : 'Next question →') + '</button>' : '<button class="pbtn pbtn--lg pbtn--o" data-qanswer type="button">Reveal answer</button>') + '</div>' + phHostReveal(it) + '<p class="hc-sub" style="margin-top:16px">Score the round</p><p class="hc-note" style="margin:0 0 8px">' + (phTeams().length ? 'Phone teams are counted for you. For answer sheets, count each team’s correct answers and set them here.' : 'Count each team’s correct answers, set them here, then add them all at once.') + '</p><div class="hc-wd">' + H.teams.map(function (t, i) { var v = (H.qa.wd || {})[i] || 0; return '<div class="hc-wd__r"><i style="background:' + t.color + '"></i><span class="hc-wd__n">' + esc(t.name) + '<em>' + t.score + ' now</em></span><button class="pbtn" data-wd="' + i + ':-1" type="button" aria-label="Less">−</button><b class="hc-wd__v' + (v ? ' is-set' : '') + '">' + (v > 0 ? '+' : '') + v + '</b><button class="pbtn" data-wd="' + i + ':1" type="button" aria-label="More">+</button></div>'; }).join('') + '</div><button class="pbtn pbtn--white pbtn--lg pbtn--block" data-wd-go type="button"' + (H.teams.some(function (_, i) { return (H.qa.wd || {})[i]; }) ? '' : ' disabled') + '>Add points to all teams</button>';
      else {
        out += '<div class="hc-row" style="margin:10px 0"><button class="pbtn" data-qreveal>' + (q.revealed ? 'Hide answer' : 'Reveal answer') + '</button>' + (QA_TIME[type] ? '<button class="pbtn" data-qtime>' + (H.timer.running ? 'Pause timer' : 'Start ' + fmtT(QA_TIME[type]) + 's timer') + '</button>' : '') + '</div>';
        if (QA_BOARD[type] && q.bd) {
          var bd = q.bd;
          out += bd.res == null ? '<div class="hc-turn' + (bd.cur !== bd.owner ? ' is-bonus' : '') + '"><span>' + (bd.cur !== bd.owner ? 'Bonus · ' + esc(tn(bd.owner)) + ' missed' : 'Answering') + '</span><b><i style="background:' + (H.teams[bd.cur] || {}).color + '"></i>' + esc(tn(bd.cur)) + '</b></div><div class="w-actions" style="grid-template-columns:1fr 1fr"><button class="pbtn pbtn--good pbtn--lg" data-bd="1" type="button">✓ Correct</button><button class="pbtn pbtn--bad pbtn--lg" data-bd="0" type="button">✕ ' + (type === 'spell' ? 'Misspelt' : 'Wrong') + '</button></div>'
            : '<div class="hc-turn is-done"><span>' + (bd.res < 0 ? 'Nobody got it' : (bd.res !== bd.owner ? 'Bonus point' : 'Point')) + '</span><b>' + (bd.res < 0 ? 'No points' : '+' + (bd.pv || 1) + ' · ' + esc(tn(bd.res))) + '</b></div>';
          out += bxHost(q, it);
          out += '<div class="w-actions" style="grid-template-columns:1fr;margin-top:12px"><button class="pbtn pbtn--lg pbtn--white" data-qboard>Back to the board · ' + esc(tn(bd.adv ? H.qa.turn : (bd.owner + 1) % H.teams.length)) + ' picks next</button></div>';
        } else out += '<p class="hc-sub">Correct? Tap the team</p>' + teamAward(type === 'spell' ? 'Misspelt' : 'Wrong');
        if (!QA_BOARD[type]) out += '<div class="w-actions" style="grid-template-columns:1fr 1fr;margin-top:12px">' + '<button class="pbtn pbtn--lg" data-qnext="-1">← Back</button><button class="pbtn pbtn--lg pbtn--white" data-qnext="1">' + (last ? finLbl : 'Next →') + '</button>' + '</div>';
      }
    }
    return out;
  }
  function renderTab() {
    var tab = paneOf();
    if (tab === 'words') {
      var c = curCard(), w = H.words, t = team(w.team);
      var nx = nextPlanned(), nextBtn = '<button class="pbtn pbtn--sm" data-gonext>' + (nx ? 'Round ' + (H.round + 1) + ' →' : 'Show winner →') + '</button>';
      var flow = H.roundType !== 'words' ? '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-round="words">Start round ' + (H.round + 1) + ' · All Except These Ones</button>' :
        H.view === 'words' ? '<div class="hc-flow"><span>' + esc(t ? t.name : '') + ' · <b data-tflow>' + fmtT(timerLeft()) + '</b></span><button class="pbtn pbtn--sm" data-nextteam>End turn</button></div>' :
        H.view === 'turnend' && allPlayed() ? '<div class="hc-flow hc-flow--end"><span>' + (H.words.why === 'ended' ? 'Turn ended' : 'Time’s up') + ' · ' + esc(t ? t.name : '') + ' got ' + w.correct + '. Every team has played.</span></div><button class="pbtn pbtn--white pbtn--lg pbtn--block" data-gonext type="button">' + (nx ? 'Start round ' + (H.round + 1) + ' →' : 'Finish game · show winner') + '</button>' :
        H.view === 'turn' ? '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-turnstart>Start ' + esc(t ? t.name : '') + '’s turn · ' + fmtT(H.timer.total) + '</button>' :
        H.view === 'turnend' ? '<div class="hc-flow hc-flow--end"><span>' + (H.words.why === 'ended' ? 'Turn ended' : 'Time’s up') + ' · ' + esc(t ? t.name : '') + ' got ' + w.correct + '</span><span class="hc-row"><button class="pbtn pbtn--o pbtn--sm" data-nextteam>Next team →</button></span></div>' :
        '<button class="pbtn pbtn--o pbtn--lg pbtn--block" data-turnready>Show “' + esc(t ? t.name : '') + ' up next”</button>';
      $('[data-wpane]').innerHTML = '<div class="hc-flowbox">' + flow + '</div>' +
        '<div class="hc-wset"' + (H.view === 'words' ? ' hidden' : '') + '><label><span>Team</span><select class="hc-sel" data-wteam>' + teamOpts(w.team) + '</select></label><div class="hc-wset__t"><span>Turn</span>' + [30000, 60000, 90000, 120000].map(function (ms) { return '<button class="pbtn pbtn--sm' + (H.timer.total === ms ? ' is-on' : '') + '" data-tset="' + ms + '" type="button">' + (ms < 120000 ? ms / 1000 + 's' : '2m') + '</button>'; }).join('') + '</div><label class="hc-wset__b"><input type="checkbox" data-buzzcost' + (w.buzzCost ? ' checked' : '') + '> Buzz costs a point</label></div>' +
        (c ? '<div class="card card--white wcard"><p class="eyebrow" style="color:#666">Only the clue giver sees this</p><div class="wcard__word">' + esc(c.w) + '</div><ul class="wcard__x">' + c.x.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '<p class="mute">Add words in the Cards tab.</p>') +
        '<div class="w-actions"><button class="pbtn pbtn--good pbtn--lg" data-w="ok">✓ Got it</button><button class="pbtn pbtn--lg" data-w="skip">Skip</button><button class="pbtn pbtn--bad pbtn--lg" data-w="buzz">✕ Buzz</button></div>' +
        '<div class="w-stats"><span>' + esc(t ? t.name : '') + '</span><span>✓ ' + w.correct + ' · Skip ' + w.skipped + ' · ✕ ' + w.buzzed + '</span></div>' + skipBtn();
    } else if (tab === 'answers' && H.fm && H.roundType === 'answers') {
      $('[data-fpane]').innerHTML = renderFM() + skipBtn();
    } else if (tab === 'answers') {
      var b = BOARDS[H.feud.qi], f = H.feud, bank = feudBank();
      $('[data-fpane]').innerHTML = !b ? '<p class="mute">Add questions in the Cards tab.</p>' :
        (H.roundType !== 'answers' ? '<div class="hc-flowbox"><button class="pbtn pbtn--o pbtn--lg pbtn--block" data-round="answers">Start round ' + (H.round + 1) + ' · Quests Feud</button></div>' : H.view !== 'answers' ? '<div class="hc-flowbox"><button class="pbtn pbtn--o pbtn--lg pbtn--block" data-view="answers">Show the board</button></div>' : '') +
        (f.strikes >= 3 && f.awardedTo == null ? '<p class="hc-steal">Three strikes · the other team can steal</p>' : '') +
        (H.roundType === 'answers' && f.awardedTo != null ? '<div class="hc-flow hc-flow--end"><span>Board done · ' + f.awardedPts + ' to ' + esc(H.teams[f.awardedTo] ? H.teams[f.awardedTo].name : '') + '</span><span class="hc-row"><button class="pbtn pbtn--sm" data-fnext>Next question</button><button class="pbtn pbtn--o pbtn--sm" data-gonext>' + (nextPlanned() ? 'Round ' + (H.round + 1) + ' →' : 'Winner →') + '</button></span></div>' : '') +
        '<div class="hc-row" style="margin:12px 0"><select class="hc-sel hc-grow" data-fq>' + BOARDS.map(function (x, i) { return '<option value="' + i + '"' + (i === f.qi ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(x.q.slice(0, 48)) + '</option>'; }).join('') + '</select><button class="pbtn pbtn--sm" data-fnext>Next</button></div>' +
        '<p class="fq">' + esc(b.q) + '</p><div class="fans">' + b.a.map(function (a, i) {
          return '<button class="fan' + (f.out[i] ? ' is-out' : '') + '" data-fa="' + i + '"><span class="fan__n">' + (i + 1) + '</span><span>' + esc(a.a) + '</span><span class="fan__p">' + a.p + '</span></button>';
        }).join('') + '</div>' +
        '<div class="hc-row" style="margin-top:12px;justify-content:space-between"><div class="hc-row"><button class="pbtn pbtn--bad" data-fx>✕ Strike</button><div class="strikes">' + [0, 1, 2].map(function (i) { return '<i class="' + (i < f.strikes ? 'is-on' : '') + '">✕</i>'; }).join('') + '</div><button class="pbtn pbtn--sm pbtn--ghost" data-fxclear>Clear</button></div>' +
        '<button class="pbtn pbtn--sm" data-fall>Reveal rest</button></div>' +
        '<h2 style="margin:18px 0 8px">' + (f.awardedTo != null ? 'Awarded ' + f.awardedPts + ' to ' + esc(H.teams[f.awardedTo] ? H.teams[f.awardedTo].name : '') : 'Bank: ' + bank + ' — give to') + '</h2>' +
        (f.awardedTo != null ? '' : '<div class="hc-row">' + H.teams.map(function (t, i) { return '<button class="pbtn pbtn--sm" data-faw="' + i + '"' + (bank ? '' : ' disabled') + '><i style="width:8px;height:8px;border-radius:50%;background:' + t.color + '"></i>' + esc(t.name) + '</button>'; }).join('') + '</div>') +
        '<p class="hc-note">Tap an answer to reveal it on the screen (tap again to hide). Points count towards the bank until you award them. “Reveal rest” shows the remaining answers without adding points.</p>' + skipBtn();
    } else if (tab === 'quiz') {
      $('[data-qpane]').innerHTML = renderQuiz(); var qh = $('[data-pane="quiz"] h2'); if (qh) qh.textContent = (QA_TYPES[H.roundType] || H.roundType === 'star' || H.roundType === 'race' || H.roundType === 'nrace' || H.roundType === 'catchphrase' || H.roundType === 'bmo' || H.roundType === 'pw' || H.roundType === 'charades' || H.roundType === 'pictionary') && !H.ended ? GNAME[H.roundType] : 'Games';
      paintRace(); paintNRace(); paintCatchphrase();
    } else if (tab === 'cards') {
      var wa = $('[data-wtxt]'), ba = $('[data-btxt]');
      if (document.activeElement !== wa) wa.value = H.wordsTxt;
      if (document.activeElement !== ba) ba.value = H.boardsTxt;
      ['names', 'spell', 'written', 'roulette', 'rapid', 'talk', 'alpha', 'pw', 'charades', 'pictionary', 'agenda'].concat(PARTY_ROUNDS.map(function (r) { return r.key; })).forEach(function (k) { var el = $('[data-qtxt="' + k + '"]'); if (el && document.activeElement !== el) el.value = H[k + 'Txt'] || ''; }); var wl = $('[data-qtxt="wheel"]'); if (wl && document.activeElement !== wl) wl.value = H.wheelTxt == null ? WHEEL_DEF : H.wheelTxt;
      var CC = { words: pl(WORDS.length, 'word'), boards: pl(BOARDS.length, 'question'), names: pl(QA.names.length, 'person', 'people'), spell: pl(QA.spell.length, 'word'), written: pl(QA.written.length, 'question'), roulette: pl(QA.roulette.length, 'question'), rapid: pl(QA.rapid.length, 'question'), talk: pl(QA.talk.length, 'topic'), alpha: pl(QA.alpha.length, 'puzzle'), pw: pl(PW.length, 'question'), charades: pl(CHA.length, 'word'), pictionary: pl(PICT.length, 'word'), agenda: pl(AGENDA.length, 'item') };
      PARTY_ROUNDS.forEach(function (r) { CC[r.key] = pl((QA[r.key] || []).length, r.noun); });
      $$('[data-cc]').forEach(function (el) { el.textContent = CC[el.getAttribute('data-cc')] || ''; });
      var bc = $('[data-bmocat]');
      if (bc) { if (!bc.options.length && BMO_CATS.length) bc.innerHTML = BMO_CATS.map(function (g) { return '<optgroup label="' + esc(g.g) + '">' + g.c.map(function (c) { return '<option value="' + esc(c[0]) + '">' + esc(c[1]) + '</option>'; }).join('') + '</optgroup>'; }).join(''); if (document.activeElement !== bc) bc.value = H.bmoCat; bmoPrefetch(bc.value); }
      var bt = $('[data-bmoturns]'); if (bt && document.activeElement !== bt) bt.value = H.bmoTurns;
    }
  }

  /* events */
  root.addEventListener('click', function (e) {
    var b = e.target.closest('button,[data-tab],[data-menu-close],[data-pick-close]'); if (!b) return;
    var d = b.dataset;
    if (d.bx) { bxAct(d.bx); return; }
    if (d.tab) { H.tab = d.tab; save(); renderTabs(); renderTab(); }
    else if (d.lyr != null || d.lyrTeam != null) lyrAct(d);
    else if (d.view === 'game') { var gv = H.roundType === 'words' ? 'words' : H.roundType === 'answers' ? 'fm' : H.roundType === 'star' ? 'star' : H.roundType === 'race' ? 'race' : H.roundType === 'nrace' ? 'nrace' : H.roundType === 'pw' ? 'pw' : H.roundType === 'charades' ? 'charades' : H.roundType === 'pictionary' ? 'pictionary' : H.roundType === 'lyrics' ? 'intro' : (QA_TYPES[H.roundType] || H.roundType === 'bmo' || H.roundType === 'catchphrase' || H.roundType === 'impostor') ? 'qa' : 'qa'; setView(gv); H.tab = 'quiz'; save(); renderTabs(); renderTab(); }
    else if (d.view) setView(d.view);
    else if (d.agenda === 'prev') agendaGo((H.agendaIdx || 0) - 1);
    else if (d.agenda === 'next') agendaGo((H.agendaIdx || 0) + 1);
    else if (d.sc) { var p = d.sc.split(':'); addScore(+p[0], +p[1]); }
    else if (d.w) wordAct(d.w);
    else if (b.hasAttribute('data-newturn')) newTurn(H.words.team);
    else if (b.hasAttribute('data-turnready')) turnReady();
    else if (b.hasAttribute('data-turnstart')) turnStart();
    else if (b.hasAttribute('data-nextteam')) nextTeam();
    else if (d.round) { closeSheets(); startRound(d.round); }
    else if (b.hasAttribute('data-pause')) togglePause();
    else if (b.hasAttribute('data-menu-open')) { closeSheets(); $('[data-menu]').hidden = false; }
    else if (b.hasAttribute('data-menu-close') || b.hasAttribute('data-pick-close')) closeSheets();
    else if (b.hasAttribute('data-setup-open')) openSetup(H.ended || H.round === 0);
    else if (b.hasAttribute('data-su-add')) { if (SU.teams.length < MAXT) { var used = SU.teams.map(function (t) { return t.color; }); SU.teams.push({ name: teamDefault(SU.teams.length), color: COLORS.filter(function (c) { return used.indexOf(c) < 0; })[0] || COLORS[0] }); paintSetup(); var ins = $$('[data-su-name]'); ins[ins.length - 1].select(); } }
    else if (d.suDel != null) { if (SU.teams.length > 2) { SU.teams.splice(+d.suDel, 1); paintSetup(); } }
    else if (d.suCol != null) { var tt = SU.teams[+d.suCol], usedC = SU.teams.map(function (x) { return x.color; }), ci = COLORS.indexOf(tt.color); for (var s2 = 1; s2 <= COLORS.length; s2++) { var nc = COLORS[(ci + s2) % COLORS.length]; if (usedC.indexOf(nc) < 0 || s2 === COLORS.length) { tt.color = nc; break; } } paintSetup(); }
    else if (d.suN) { var nn = Math.max(1, Math.min(12, SU.plan.length + +d.suN)); if (!SU.fresh) nn = Math.max(nn, H.round || 1); var cyc = (H.mode === 'adult' || H.mode === 'party') ? GORDER : ['words', 'answers', 'names', 'spell', 'written', 'rapid']; while (SU.plan.length < nn) SU.plan.push(cyc[SU.plan.length % cyc.length]); SU.plan.length = nn; paintSetup(); }
    else if (b.hasAttribute('data-su-go')) applySetup();
    else if (b.hasAttribute('data-end-go')) { closeSheets(); endGame(); }
    else if (b.hasAttribute('data-end-back')) { closeSheets(); var g2 = pickGap(); if (g2) { var bi = -1; H.teams.forEach(function (t, i) { if (bi < 0 && t.name === g2.behind[0].name) bi = i; }); if (H.qa.bd && !H.qa.bd.adv) H.qa.bd.adv = true; H.qa.turn = bi < 0 ? 0 : bi; } H.tab = 'quiz'; qaBoard(); }
    else if (d.m) menuAct(d.m, b);
    else if (d.planN) { var n = Math.max(Math.max(1, H.round), Math.min(12, H.plan.length + +d.planN)); var cyc = ['words', 'answers', 'names', 'spell', 'written', 'rapid']; while (H.plan.length < n) H.plan.push(cyc[H.plan.length % cyc.length]); H.plan.length = n; push(); renderPlan(); paintMenu(); paintNow(); }
    else if (d.suPh != null) { e.preventDefault(); SU.ph = SU.ph || []; SU.ph[+d.suPh] = !SU.ph[+d.suPh]; paintSetup(); }
    else if (d.svGo) { resumeGame(d.svGo); }
    else if (d.svSort) { store('pqt_svsort', d.svSort); renderSaves(); }
    else if (d.svReuse) { reuseGame(d.svReuse); }
    else if (d.svCopy) { var cg = saves().filter(function (x) { return x.id === d.svCopy; })[0]; if (cg) { var tx = svText(cg); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(tx) : Promise.reject()).then(function () { toast('Results copied'); }, function () { window.prompt('Copy the results', tx); }); } }
    else if (d.svDel) { if (!confirmTwice(b)) return; store('pqt_saves', saves().filter(function (g) { return g.id !== d.svDel; })); var dl = store('pqt_savedel') || {}; dl[d.svDel] = Date.now(); store('pqt_savedel', dl); renderSaves(); toast('Deleted'); vaultSoon(); }
    else if (d.planPh != null) { var pi = +d.planPh; if (pi >= H.round - 1) { snap(); H.planPh = H.planPh || []; H.planPh[pi] = !H.planPh[pi]; push(); renderAll(); } }
    else if (b.hasAttribute('data-phsw')) { snap(); H.planPh = H.planPh || []; H.planPh[H.round - 1] = !H.planPh[H.round - 1]; push(); renderAll(); toast(phOn() ? 'Phones on for this round' : 'This round is on paper'); }
    else if (d.planI != null) { var k = +d.planI; if (k >= H.round) { var order = GORDER; H.plan[k] = order[(order.indexOf(H.plan[k]) + 1) % order.length]; push(); renderPlan(); paintMenu(); } }
    else if (b.hasAttribute('data-gonext')) goNext();
    else if (b.hasAttribute('data-us-score')) { closeSheets(); if (SEQ[H.roundType] && H.qa.phase !== 'reveal') { H.view = 'qa'; qaPhase('reveal'); } H.tab = 'quiz'; save(); renderTabs(); renderTab(); setTimeout(function () { var w = $('.hc-wd') || $('[data-wd-go]'); if (w) w.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 80); }
    else if (b.hasAttribute('data-us-go')) { closeSheets(); goNext(true); }
    else if (d.star) starAct(d.star);
    else if (d.race) raceAct(d.race);
    else if (d.nrace) nraceAct(d.nrace);
    else if (d.catchphrase) catchphraseAct(d.catchphrase);
    else if (d.bmo) bmoAct(d.bmo);
    else if (d.imp) impAct(d.imp);
    else if (d.impcat != null) { if (H.imp) { H.imp.cat = d.impcat; renderAll(); } }
    else if (d.impvote != null) impCastVote(+d.impvote);
    else if (d.pw) pwAct(d.pw);
    else if (d.cha) chaAct(d.cha);
    else if (d.pict) pictAct(d.pict);
    else if (d.starScore != null) starScore(+d.starScore);
    else if (d.starBars) { snap(); H.star.bars = +d.starBars; save(); renderTab(); }
    else if (d.qgo != null) qaShow(+d.qgo, true);
    else if (b.hasAttribute('data-qboard')) qaBoard();
    else if (d.qnext) qaNext(+d.qnext);
    else if (b.hasAttribute('data-qreveal')) qaReveal();
    else if (b.hasAttribute('data-qanswer')) qaShowAnswer();
    else if (d.qclue) qaClue(+d.qclue);
    else if (d.fm) { var fa = d.fm; if (fa === 'reveal') fmReveal(); else if (fa === 'start') fmStartTeam(); else if (fa === 'nextq') fmNextQ(); else if (fa === 'recap') fmRecapNext(); else if (fa === 'afterrecap') fmAfterRecap(); else if (fa === 'finalnext') fmFinalNext(); else if (fa === 'back') { clearTimeout(fmAutoT); snap(); H.fm.last = null; if (H.fm.qi > 0) H.fm.qi--; push(); renderAll(); } }
    else if (d.fmp != null) fmPick(+d.fmp);
    else if (d.bd != null) bdAnswer(d.bd === '1');
    else if (d.qok != null) qaMark('ok', +d.qok);
    else if (b.hasAttribute('data-qno')) qaMark('no');
    else if (d.strike != null) { var si = +d.strike, stm = H.teams[si]; if (stm) { snap(); stm.strikes = (stm.strikes || 0) + 1; if (stm.strikes >= 3) { stm.strikes = 0; pts(si, -(H.penalty || 3), 'pen'); fx('buzz', { bigX: true }); toast('Third strike · −' + (H.penalty || 3) + ' to ' + stm.name); } else { fx('buzz'); toast('Strike ' + stm.strikes + ' of 3 · ' + stm.name); } push(); renderTeams(); } }
    else if (d.unstrike != null) { var ui = +d.unstrike, utm = H.teams[ui]; if (utm && utm.strikes) { snap(); utm.strikes--; push(); renderTeams(); } }
    else if (d.pen) { H.penalty = Math.max(1, Math.min(20, (H.penalty || 3) + +d.pen)); save(); renderTeams(); }
    else if (d.phm) { var pm = d.phm.split(':'), PP = phState(), kk = pm[0] + ':' + pm[1]; snap(); PP.mark[kk] = !phMark(+pm[0], +pm[1]); phFill(); push(); renderTab(); }
    else if (d.wd) { var pw = d.wd.split(':'), wd = H.qa.wd = H.qa.wd || {}; wd[pw[0]] = (wd[pw[0]] || 0) + +pw[1]; save(); renderTab(); }
    else if (b.hasAttribute('data-wd-go')) { var wd2 = H.qa.wd || {}, msg = []; snap(); if (SEQ[H.roundType]) phState().added = true; H.teams.forEach(function (t, i) { var v = wd2[i] || 0; if (v) { pts(i, v); msg.push(t.name + ' ' + (v > 0 ? '+' : '') + v); } }); H.qa.wd = {}; push(); renderTab(); fx('ok'); toast(msg.join(' · ')); }
    else if (b.hasAttribute('data-qtime')) { H.timer.running ? timerPause() : timerStart(); renderTab(); }
    else if (d.fa != null) feudToggle(+d.fa);
    else if (b.hasAttribute('data-fx')) feudStrike();
    else if (b.hasAttribute('data-fxclear')) { snap(); H.feud.strikes = 0; push(); renderTab(); }
    else if (b.hasAttribute('data-fall')) feudRevealAll();
    else if (d.faw != null) feudAward(+d.faw);
    else if (b.hasAttribute('data-fnext')) feudGo(H.feud.qi + 1);
    else if (b.hasAttribute('data-tgo')) { H.timer.running ? timerPause() : timerStart(); }
    else if (b.hasAttribute('data-treset')) timerReset();
    else if (d.tset) timerReset(+d.tset);
    else if (d.chatset) { snap(); H.cha.ms = +d.chatset; push(); renderAll(); }
    else if (d.pictset) { snap(); H.pict.ms = +d.pictset; push(); renderAll(); }
    else if (d.tadd) timerAdd(+d.tadd);
    else if (b.hasAttribute('data-addteam')) { if (H.teams.length < MAXT) { snap(); H.teams.push({ name: teamDefault(H.teams.length), color: COLORS[H.teams.length % COLORS.length], score: 0 }); push(); renderTeams(); } }
    else if (b.hasAttribute('data-rmteam')) { if (H.teams.length > 1) { snap(); H.teams.pop(); if (H.words.team >= H.teams.length) H.words.team = 0; push(); renderAll(); } }
    else if (b.hasAttribute('data-zero')) { if (confirmTwice(b)) { snap(); H.teams.forEach(function (t) { t.score = 0; }); push(); renderTeams(); } }
    else if (b.hasAttribute('data-undo')) { var s = hist.pop(); if (s) { H = JSON.parse(s); push(); renderAll(); } }
    else if (b.hasAttribute('data-connect')) { var ok = connect($('[data-codein]').value); $('[data-codein]').classList.toggle('is-bad', !ok); delete $('[data-connect-sec]').dataset.force; }
    else if (b.hasAttribute('data-change')) { closeSheets(); var cs = $('[data-connect-sec]'); if (!cs.hidden && (linked() || H.round > 0)) { delete cs.dataset.force; cs.hidden = true; } else { cs.dataset.force = '1'; cs.hidden = false; if ('open' in cs) cs.open = true; window.scrollTo(0, 0); $('[data-codein]').focus(); } }
    else if (b.hasAttribute('data-setup-edit')) openSetup(H.ended || H.round === 0);
    else if (b.hasAttribute('data-opensc')) { var w = window.open('/pqt/screen/', 'pqtscreen'); if (!w) location.href = '/pqt/screen/'; }
    else if (b.hasAttribute('data-savecards')) { H.wordsTxt = $('[data-wtxt]').value; H.boardsTxt = $('[data-btxt]').value; ['names', 'spell', 'written', 'roulette', 'rapid', 'talk', 'alpha', 'pw', 'charades', 'pictionary', 'agenda'].concat(PARTY_ROUNDS.map(function (r) { return r.key; })).forEach(function (k) { var el = $('[data-qtxt="' + k + '"]'); if (el) H[k + 'Txt'] = el.value; }); var wl2 = $('[data-qtxt="wheel"]'); if (wl2 && wl2.value !== (H.wheelTxt == null ? WHEEL_DEF : H.wheelTxt)) { H.wheelTxt = wl2.value; H.wheelLeft = null; } var bc2 = $('[data-bmocat]'); if (bc2 && bc2.value) H.bmoCat = bc2.value; var bt2 = $('[data-bmoturns]'); if (bt2 && +bt2.value) H.bmoTurns = Math.max(1, Math.min(12, +bt2.value)); H.cha.bag = []; H.pict.bag = []; loadQA(); reloadBanks(); b.textContent = 'Saved'; setTimeout(function () { b.textContent = 'Save cards'; }, 1500); }
    else if (b.hasAttribute('data-samples')) { if (confirmTwice(b)) { setBank(window.PQT_BANK || {}); toast('Your saved bank is back.'); } }
    else if (b.hasAttribute('data-bank-export')) exportBank();
    else if (b.hasAttribute('data-doc-import')) { var df = $('[data-doc-file]'); if (df) { df.value = ''; df.click(); } }
    else if (b.hasAttribute('data-bank-import')) { var fi = $('[data-bank-file]'); if (fi) { fi.value = ''; fi.click(); } }
  });
  function closeSheets() { $$('.hc-sheet').forEach(function (s) { s.hidden = true; }); }
  function menuAct(m, b) {
    if (m === 'save') {
      closeSheets();
      var nm = prompt('Name this game', H.title || ('PQT · ' + new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })));
      if (nm == null) return; nm = nm.trim(); if (!nm) return;
      if (!H.title) { H.title = nm; var tt = $('[data-title]'); if (tt) tt.value = nm; push(); }
      saveGame(nm, false); toast('Game saved · ' + nm); return;
    }
    if (m === 'saves') { openSaves(); return; }
    if (m === 'skip') {
      if (H.ended) { toast('This game is over.'); return; }
      if (!confirmTwice(b.querySelector('b') || b)) return;
      closeSheets();
      if (H.round > 0) { var was = H.round; goNext(true); toast('Round ' + was + ' skipped'); }
      else if (H.plan.length > 1) { snap(); var gone = H.plan.shift(); if (H.planPh) H.planPh.shift(); push(); renderAll(); toast(GNAME[gone] + ' skipped'); }
      else toast('Nothing to skip yet');
      return;
    }
    if (m === 'newgame') { closeSheets(); openSetup(true); }
    else if (m === 'restart') { if (!confirmTwice(b.querySelector('b'))) return; closeSheets(); restartRound(); }
    else if (m === 'next') { closeSheets(); if (H.ended || isFresh()) openSetup(true); else if (!nextPlanned()) openEnd(); else goNext(); }
    else if (m === 'pick') { closeSheets(); $('[data-pick-title]').textContent = 'Round ' + (H.round + 1); $('[data-pick]').hidden = false; }
    else if (m === 'plan') { closeSheets(); renderPlan(); $('[data-plan]').hidden = false; }
    else if (m === 'end') { closeSheets(); openEnd(); }
    else if (m === 'pause') { closeSheets(); togglePause(); }
    else if (m === 'screen') { closeSheets(); var cs = $('[data-connect-sec]'); cs.dataset.force = '1'; cs.hidden = false; if ('open' in cs) cs.open = true; $('[data-codein]').focus(); window.scrollTo(0, 0); }
    else if (m === 'open') { closeSheets(); var w = window.open('/pqt/screen/', 'pqtscreen'); if (!w) location.href = '/pqt/screen/'; }
    else if (m === 'teams' || m === 'cards') { closeSheets(); H.tab = m; save(); renderTabs(); renderTab(); var pn = $('[data-pane="' + m + '"]'); if (pn) pn.scrollIntoView({ block: 'start' }); }
    else if (m === 'lock') { try { localStorage.removeItem('pqt_pass'); } catch (e) {} location.reload(); }
    else if (m === 'logout') { if (!confirmTwice(b.querySelector('b') || b)) return; try { localStorage.removeItem('pqt_pass'); } catch (e) {} location.href = '/pqt/'; }
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheets(); });
  /* ---- setup + end sheets ---- */
  var SU = null;
  /* ---------- saved games: every visit starts fresh; games can be saved, resumed or reused ---------- */
  var KEEP = { code: 1, tab: 1, mode: 1, qaPos: 1, wordsTxt: 1, boardsTxt: 1, namesTxt: 1, spellTxt: 1, writtenTxt: 1, rouletteTxt: 1, rapidTxt: 1, talkTxt: 1, alphaTxt: 1, pwTxt: 1, wheelTxt: 1, bmoCat: 1, bmoTurns: 1, agendaTxt: 1, agendaIdx: 1 };
  PARTY_ROUNDS.forEach(function (r) { KEEP[r.key + 'Txt'] = 1; });
  function gameSnap() { var o = {}; Object.keys(H).forEach(function (k) { if (!KEEP[k]) o[k] = H[k]; }); return JSON.parse(JSON.stringify(o)); }
  function hasGame(h) { h = h || H; return !!(h.round > 0 || (h.teams || []).some(function (t) { return t.score; })); }
  function saves() { return store('pqt_saves') || []; }
  function saveGame(name, auto) {
    if (!H.gameId) H.gameId = Date.now().toString(36);
    var all = saves(), prev = all.filter(function (g) { return g.id === H.gameId; })[0];
    if (prev && !prev.auto) { name = auto ? prev.name : name; auto = false; }   // a named save keeps its name
    var list = all.filter(function (g) { return g.id !== H.gameId; });
    var rec = { id: H.gameId, name: (name || H.title || 'PQT game').slice(0, 60), at: Date.now(), auto: !!auto, round: H.round, rounds: H.plan.length, ended: !!H.ended,
      teams: H.teams.map(function (t) { return { name: t.name, color: t.color, score: t.score }; }), game: gameSnap() };
    list.unshift(rec); store('pqt_saves', list.slice(0, 30)); vaultSoon(); return rec;
  }
  var vio = { get: function () { return saves(); }, getDel: function () { return store('pqt_savedel') || {}; }, set: function (g, d) { store('pqt_saves', g); store('pqt_savedel', d); } };
  function vaultSoon() { if (window.PQT_VAULT) window.PQT_VAULT.soon(vio, 4000); }
  function vaultSync() { if (!window.PQT_VAULT) return; window.PQT_VAULT.sync(vio).then(function () { var sh = $('[data-saves]'); if (sh && !sh.hidden) renderSaves(); paintVault(); }); }
  function paintVault() { var el = $('[data-vault]'); if (!el || !window.PQT_VAULT) return; var V = window.PQT_VAULT, m = { off: '', sync: 'Syncing your games…', ok: 'Synced to your code · available on any device', fail: 'Could not sync · will retry. Games are safe on this device.', locked: 'This code’s games are locked to another key. Contact BLACC.' }; el.textContent = m[V.state] || ''; el.hidden = !el.textContent; el.className = 'hc-note hc-vault is-' + V.state; }
  if (window.PQT_VAULT) { window.PQT_VAULT.onState = paintVault; setTimeout(vaultSync, 800); setInterval(vaultSync, 90000); document.addEventListener('visibilitychange', function () { if (!document.hidden) vaultSync(); }); }
  function freshGame() {
    var keep = {}; Object.keys(KEEP).forEach(function (k) { if (H[k] !== undefined) keep[k] = H[k]; });
    var d = JSON.parse(JSON.stringify(DEF));
    Object.keys(H).forEach(function (k) { delete H[k]; });
    Object.keys(d).forEach(function (k) { H[k] = d[k]; });
    Object.keys(keep).forEach(function (k) { H[k] = keep[k]; });
    H.ready = false; H.gameId = Date.now().toString(36); H.ended = false; H.byRound = {}; H.planPh = []; H.devs = {}; H.ph = null; ensureDeck();
  }
  // When each game was last opened on this device (kept apart from the save time, which decides which copy wins when devices sync)
  function svOpened(id) { var o = store('pqt_svopen') || {}, n = {}; o[id] = Date.now(); saves().forEach(function (g) { if (o[g.id]) n[g.id] = o[g.id]; }); store('pqt_svopen', n); }
  function resumeGame(id) {
    var g = saves().filter(function (x) { return x.id === id; })[0]; if (!g) return;
    if (hasGame() && H.gameId !== id) saveGame(H.title, true);
    svOpened(id);
    var keep = {}; Object.keys(KEEP).forEach(function (k) { if (H[k] !== undefined) keep[k] = H[k]; });
    Object.keys(H).forEach(function (k) { delete H[k]; });
    var d = JSON.parse(JSON.stringify(DEF)); Object.keys(d).forEach(function (k) { H[k] = d[k]; });
    var gm = JSON.parse(JSON.stringify(g.game)); Object.keys(gm).forEach(function (k) { H[k] = gm[k]; });
    Object.keys(keep).forEach(function (k) { H[k] = keep[k]; });
    H.ready = true; H.timer.running = false; ensureDeck(); closeSheets(); push(); renderAll(); splash('Game resumed', H.title || g.name); toast('Resumed · ' + g.name);
  }
  function reuseGame(id) {
    var g = saves().filter(function (x) { return x.id === id; })[0]; if (!g) return;
    closeSheets(); openSetup(true);
    SU.title = g.game.title || ''; SU.teams = (g.game.teams || []).map(function (t) { return { name: t.name, color: t.color }; }); SU.plan = (g.game.plan || []).slice().map(function (r) { return GORDER.indexOf(r) > -1 ? r : GORDER[0]; }); SU.ph = (g.game.planPh || []).slice();
    var stEl = $('[data-su-title]'); if (stEl) stEl.value = SU.title; paintSetup();
  }
  function ago(t) { var m = Math.round((Date.now() - t) / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; var h = Math.round(m / 60); if (h < 24) return h + ' hr' + (h > 1 ? 's' : '') + ' ago'; return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }
  function svWins(g) {
    var w = (g.game && g.game.bxWins) || []; if (!w.length) return '';
    return '<div class="hc-sv__bx"><p>📦 Black box winners</p>' + w.map(function (x, i) { var t = g.teams[x.t] || { name: '', color: '#fff' }; return '<label><i style="background:' + t.color + '"></i><b>' + esc(t.name) + '</b><em>' + esc(x.prize) + '</em><input type="text" maxlength="40" data-svbx="' + g.id + '|' + i + '" value="' + esc(x.p || '') + '" placeholder="Player name" autocomplete="off"></label>'; }).join('') + '</div>';
  }
  function svText(g) {
    var t = g.name + ' · ' + new Date(g.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) + '\n\nScores\n';
    t += g.teams.slice().sort(function (a, b) { return b.score - a.score; }).map(function (x, i) { return (i + 1) + '. ' + x.name + ' — ' + x.score; }).join('\n');
    var w = (g.game && g.game.bxWins) || [];
    if (w.length) t += '\n\nBlack box winners\n' + w.map(function (x) { var tm = g.teams[x.t]; return (tm ? tm.name : '') + (x.p ? ' · ' + x.p : '') + ' — ' + x.prize; }).join('\n');
    return t;
  }
  function svEdit(v) {
    var a = v.split('|'), all = saves(), g = all.filter(function (x) { return x.id === a[0]; })[0]; return g && g.game && g.game.bxWins && g.game.bxWins[+a[1]] ? { all: all, g: g, w: g.game.bxWins[+a[1]] } : null;
  }
  function renderSaves() {
    var list = saves(), box = $('[data-saves-list]'); if (!box) return;
    var op = store('pqt_svopen') || {}, az = store('pqt_svsort') === 'az', bar = $('[data-saves-sort]');
    function last(g) { return Math.max(g.at || 0, op[g.id] || 0); }
    list.sort(function (a, b) { return (az ? String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: 'base' }) : 0) || last(b) - last(a); });
    if (bar) { bar.hidden = list.length < 2; $$('[data-sv-sort]', bar).forEach(function (x) { var on = (x.getAttribute('data-sv-sort') === 'az') === az; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); }); }
    box.innerHTML = list.length ? list.map(function (g) {
      var lead = g.teams.slice().sort(function (a, b) { return b.score - a.score; })[0];
      var st = g.ended ? 'Finished' : g.round ? 'Round ' + g.round + ' of ' + g.rounds : 'Not started';
      return '<li class="hc-sv"><div class="hc-sv__t"><b>' + esc(g.name) + (g.id === H.gameId && !isFresh() ? '<small>Open now</small>' : '') + '</b><span>' + st + ' · ' + g.teams.length + ' ' + teamWord() + 's</span><span>' + (g.auto ? 'Autosaved ' : 'Saved ') + ago(g.at) + (op[g.id] ? ' · Opened ' + ago(op[g.id]) : '') + '</span>' +
        (lead && lead.score ? '<em><i style="background:' + lead.color + '"></i>' + esc(lead.name) + ' leads with ' + lead.score + '</em>' : '') + '</div>' +
        svWins(g) +
        '<div class="hc-sv__a">' + (g.ended ? '' : '<button class="pbtn pbtn--white pbtn--sm" type="button" data-sv-go="' + g.id + '">Resume</button>') +
        '<button class="pbtn pbtn--sm" type="button" data-sv-copy="' + g.id + '">Copy results</button><button class="pbtn pbtn--sm" type="button" data-sv-reuse="' + g.id + '">Reuse setup</button><button class="pbtn pbtn--sm pbtn--ghost hc-sv__x" type="button" data-sv-del="' + g.id + '" aria-label="Delete">Delete</button></div></li>';
    }).join('') : '<li class="hc-sv__empty">No saved games yet. Use “Save game” in the menu to keep one for later.</li>';
  }
  function openSaves() { closeSheets(); renderSaves(); $('[data-saves]').hidden = false; paintVault(); vaultSync(); }
  function isFresh() { return H.ready === false && !H.round && !H.ended; }
  function inPlay() { return H.round > 0 && !H.ended && H.teams.some(function (t) { return t.score; }); }
  function openSetup(fresh) {
    // A round type carried over from another mode (or today's untouched default) may not belong
    // to this mode's round list — swap any such entry for this mode's first available round.
    var planIn = H.plan.slice().map(function (g) { return GORDER.indexOf(g) > -1 ? g : GORDER[0]; });
    SU = { fresh: !!fresh, title: H.title || '', teams: H.teams.map(function (t) { return { name: t.name, color: t.color }; }), plan: planIn, ph: (H.planPh || []).slice() };
    if (fresh && H.ended) SU.title = '';
    var stEl = $('[data-su-title]'); if (stEl) stEl.value = SU.title;
    var sv = $('[data-su-savewrap]'); sv.hidden = !(fresh && inPlay()); $('[data-su-save]').checked = true;
    $('[data-su-go]').textContent = fresh || H.round === 0 ? 'Start new game' : 'Save setup';
    $('[data-su-note]').textContent = fresh || H.round === 0 ? 'Scores start at 0 and the lobby goes up on the screen. Your cards and questions stay.' : 'New teams start from this round. Teams already playing keep their points.';
    var sl = $('[data-su-resume]'); if (sl) { var last = isFresh() ? saves()[0] : null; sl.hidden = !last; if (last) sl.querySelector('span').textContent = last.name + ' · ' + (last.ended ? 'finished' : last.round ? 'round ' + last.round + ' of ' + last.rounds : 'not started') + ' · ' + ago(last.at); }
    paintSetup(); $('[data-setup]').hidden = false;
  }
  function paintSetup() {
    $('[data-su-tn]').textContent = SU.teams.length + ' of ' + MAXT;
    $('[data-su-teams]').innerHTML = SU.teams.map(function (t, i) { return '<div class="hc-su__team"><button class="hc-su__sw" type="button" data-su-col="' + i + '" style="background:' + t.color + '" aria-label="Change colour"></button><input class="hc-input" data-su-name="' + i + '" value="' + esc(t.name) + '" maxlength="24" aria-label="' + teamWord(true) + ' name" placeholder="' + teamWord(true) + ' ' + (i + 1) + '"><button class="pbtn pbtn--sm pbtn--ghost" type="button" data-su-del="' + i + '" aria-label="Remove ' + teamWord() + '"' + (SU.teams.length <= 2 || (!SU.fresh && H.round > 0 && i < H.teams.length) ? ' disabled' : '') + '>✕</button></div>'; }).join('');
    $('[data-su-add]').disabled = SU.teams.length >= MAXT;
    $('[data-su-count]').textContent = SU.plan.length;
    var opts = GORDER;
    $('[data-su-rounds]').innerHTML = SU.plan.map(function (g, i) { var locked = !SU.fresh && i < H.round, ph = !!SU.ph[i]; return '<div class="hc-su__round' + (locked ? ' is-locked' : '') + '"><b class="hc-su__no">' + ('0' + (i + 1)).slice(-2) + '</b><select class="hc-sel" data-su-r="' + i + '"' + (locked ? ' disabled' : '') + ' aria-label="Round ' + (i + 1) + '">' + opts.map(function (o) { return '<option value="' + o + '"' + (o === g ? ' selected' : '') + '>' + GNAME[o] + '</option>'; }).join('') + '</select>' + (PHONE_OK[g] ? '<button type="button" class="hc-su__ph' + (ph ? ' is-on' : '') + '" data-su-ph="' + i + '"' + (locked ? ' disabled' : '') + ' aria-pressed="' + ph + '" aria-label="Answer on phones">' + (ph ? PHONE_IC : PAPER_IC) + '<span>' + (ph ? 'Phones' : 'Paper') + '</span></button>' : '<span class="hc-su__ph is-na" aria-hidden="true"></span>') + '</div>'; }).join('');
  }
  function applySetup() {
    var fresh = SU.fresh || H.round === 0;
    if (fresh && SU.fresh && inPlay() && $('[data-su-save]').checked) saveResult();
    snap();
    H.title = (SU.title || '').trim();
    var old = H.teams; H.teams = SU.teams.map(function (t, i) { var o = !fresh && old[i]; return { name: t.name.trim() || teamDefault(i), color: t.color, score: o ? o.score : 0, strikes: o ? o.strikes || 0 : 0, joined: o ? o.joined || 0 : (fresh ? 0 : Math.max(1, H.round)) }; });
    H.plan = SU.plan.slice(); H.planPh = (SU.ph || []).slice(0, H.plan.length);
    var t0 = $('[data-title]'); if (t0) t0.value = H.title;
    closeSheets();
    H.ready = true;
    if (fresh) newGame(); else { push(); renderAll(); toast('Setup saved'); }
  }
  function pickGap() {
    if (!QA_BOARD[H.roundType] || !H.picks) return null;
    var c = H.teams.map(function (_, i) { return H.picks[i] || 0; }), mx = Math.max.apply(null, c);
    if (!mx) return null;
    var behind = H.teams.map(function (t, i) { return { name: t.name, n: c[i] }; }).filter(function (x) { return x.n < mx; });
    return behind.length ? { max: mx, behind: behind } : null;
  }
  function openEnd() {
    addPending(); renderTeams();
    var g = pickGap(), wb = $('[data-end-warn]');
    if (wb) { wb.hidden = !g; if (g) wb.innerHTML = '<b>Not everyone has had the same number of picks</b><span>' + g.behind.map(function (x) { return esc(x.name) + (x.n ? ' has picked ' + x.n : ' hasn’t picked yet'); }).join(' · ') + '. Others have picked ' + g.max + '.</span><button class="pbtn pbtn--white" data-end-back type="button">Back to the board · ' + esc(g.behind[0].name) + ' picks</button>'; }
    $('[data-end-go]').textContent = g ? 'End anyway' : 'End game · show winner';
    $('[data-end-go]').classList.toggle('pbtn--o', !g);
    var rows = H.teams.map(function (t) { return t; }).slice().sort(function (a, b) { return b.score - a.score; });
    $('[data-end-sub]').textContent = (H.title || 'PQT') + ' · ' + H.round + ' of ' + pl(H.plan.length, 'round') + ' played';
    $('[data-end-list]').innerHTML = rows.map(function (t, i) { var rp = roundPts(H.teams.indexOf(t)); return '<li><span>' + (i + 1) + '</span><i style="background:' + t.color + '"></i><b>' + esc(t.name) + '<small>' + rp.rounds.map(function (v, r) { return 'R' + (r + 1) + ' ' + (v == null ? '–' : v); }).join(' · ') + (rp.pen ? ' · Penalty ' + rp.pen : '') + '</small></b><em>' + t.score + '</em></li>'; }).join('');
    $('[data-endsheet]').hidden = false;
  }
  /* ---- question bank: private to this host code ---- */
  var BANKF = { WORDS: 'wordsTxt', BOARDS: 'boardsTxt', NAMES: 'namesTxt', SPELL: 'spellTxt', WRITTEN: 'writtenTxt', ROULETTE: 'rouletteTxt', RAPID: 'rapidTxt', TALK: 'talkTxt', ALPHA: 'alphaTxt', PW: 'pwTxt' };
  function setBank(o) { Object.keys(BANKF).forEach(function (k) { H[BANKF[k]] = o[k] || ''; }); save(); loadQA(); reloadBanks(); renderTab(); }
  function exportBank() {
    if (!window.PQT_CRYPT) return toast('Unlock with your host code first.');
    var o = {}; Object.keys(BANKF).forEach(function (k) { o[k] = H[BANKF[k]] || ''; });
    window.PQT_CRYPT.seal(o).then(function (txt) {
      var a = document.createElement('a'), d = new Date();
      a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
      a.download = 'PQT-bank-' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '.pqtbank';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast('Bank saved. Only your code can open it.');
    }).catch(function () { toast('Couldn’t save the bank. Try again.'); });
  }
  (function () {
    var fi = $('[data-bank-file]'); if (!fi) return;
    fi.addEventListener('change', function () {
      var f = fi.files && fi.files[0]; if (!f) return;
      f.text().then(function (t) { return window.PQT_CRYPT.open(t); })
        .then(function (o) { setBank(o); toast('Bank loaded.'); })
        .catch(function () { toast('That file isn’t a bank saved with your code.'); });
    });
    var rs = $('[data-samples]'); if (rs) rs.hidden = !window.PQT_BANK;
  })();
  (function () {
    var df = $('[data-doc-file]'); if (!df) return;
    df.addEventListener('change', function () {
      var f = df.files && df.files[0]; if (!f || !window.PQT_IMPORT) return;
      toast('Reading ' + f.name + '…');
      PQT_IMPORT.read(f).then(function (r) {
        var got = Object.keys(r.rounds).filter(function (k) { return r.rounds[k].length; });
        if (!got.length) { toast('No Written, Roulette or Rapid Fire questions found in that document.'); return; }
        snap();
        var parts = [];
        got.forEach(function (k) {
          H[k + 'Txt'] = PQT_IMPORT.toText(r.rounds[k]);
          if (H.qaUsed) H.qaUsed[k] = []; if (H.qaPos) H.qaPos[k] = 0;
          var miss = r.rounds[k].filter(function (x) { return !x.a; }).length;
          parts.push(GNAME[k] + ' ' + r.rounds[k].length + (miss ? ' (' + miss + ' without answers)' : ''));
        });
        if (r.title && H.round === 0) H.title = r.title.replace(/[’']/g, '’').slice(0, 60);
        save(); loadQA(); push(); renderAll();
        var note = $('[data-doc-note]');
        if (note) { note.hidden = false; note.textContent = 'Loaded from ' + f.name + ': ' + parts.join(' · ') + '.' + (r.title && H.round === 0 ? ' Game name: ' + H.title + '.' : '') + (r.other.length ? ' Other rounds in the document (' + r.other.map(function (k) { return GNAME[k] || k; }).join(', ') + ') use your saved cards.' : ''); }
        toast('Questions loaded · ' + parts.join(' · '));
      }).catch(function (err) {
        toast(err && err.message === 'type' ? 'Upload a .docx or .txt file.' : err && err.message === 'old-browser' ? 'Update your browser to read .docx files.' : 'Couldn’t read that document.');
      });
    });
  })();
  function confirmTwice(b) {
    if (b.dataset.armed) { delete b.dataset.armed; b.textContent = b.dataset.label; return true; }
    b.dataset.label = b.textContent; b.dataset.armed = '1'; b.textContent = 'Tap again to confirm';
    setTimeout(function () { if (b.dataset.armed) { delete b.dataset.armed; b.textContent = b.dataset.label; } }, 3000);
    return false;
  }
  function reloadBanks() {
    WORDS = parseWords(H.wordsTxt); BOARDS = parseBoards(H.boardsTxt);
    H.words.deck = shuffle(WORDS.map(function (_, i) { return i; })); H.words.pos = 0;
    H.feud = { qi: 0, out: {}, strikes: 0, awardedTo: null, awardedPts: 0 };
    push(); renderTab();
  }
  root.addEventListener('input', function (e) {
    var el0 = e.target; if (SU && el0.hasAttribute('data-su-title')) SU.title = el0.value; if (SU && el0.dataset.suName != null) SU.teams[+el0.dataset.suName].name = el0.value;
    var el = e.target;
    if (el.dataset.tname != null) { H.teams[+el.dataset.tname].name = el.value.slice(0, 28) || teamWord(true); push(); }
    if (el.dataset.svbx != null) { var se = svEdit(el.dataset.svbx); if (se) { se.w.p = el.value.slice(0, 40); store('pqt_saves', se.all); vaultSoon(); if (se.g.id === H.gameId && H.bxWins) { var ix2 = +el.dataset.svbx.split('|')[1]; if (H.bxWins[ix2]) { H.bxWins[ix2].p = se.w.p; save(); } } } }
    if (el.dataset.bxp != null && H.bxWins && H.bxWins[+el.dataset.bxp]) { H.bxWins[+el.dataset.bxp].p = el.value.slice(0, 40); save(); }
    if (el.hasAttribute('data-codein')) el.value = cleanCode(el.value);
    if (el.hasAttribute('data-title')) { H.title = el.value.slice(0, 60); push(); }
  });
  root.addEventListener('change', function (e) {
    if (SU && e.target.dataset.suR != null) { SU.plan[+e.target.dataset.suR] = e.target.value; paintSetup(); }
    if (e.target.hasAttribute('data-qturn')) { H.qa.turn = +e.target.value; push(); renderTab(); }
    var el = e.target;
    if (el.hasAttribute('data-pw-k')) { snap(); H.pw[el.getAttribute('data-pw-k')] = +el.value; if (H.pw.phase === 'ready') H.pw.phase = 'idle'; push(); renderAll(); return; }
    if (el.hasAttribute('data-cha-k')) { snap(); H.cha[el.getAttribute('data-cha-k')] = +el.value; if (H.cha.phase === 'ready') H.cha.phase = 'idle'; push(); renderAll(); return; }
    if (el.hasAttribute('data-pict-k')) { snap(); H.pict[el.getAttribute('data-pict-k')] = +el.value; if (H.pict.phase === 'ready') H.pict.phase = 'idle'; push(); renderAll(); return; }
    if (el.hasAttribute('data-star-k')) { var sk = el.getAttribute('data-star-k'); snap(); if (sk === 'team') H.star.team = +el.value; else H.star[sk] = el.value; if (sk === 'preset') { var bb = STAR_BEATS.filter(function (x) { return x[0] === el.value; })[0]; if (bb) H.star.bpm = bb[2]; } push(); renderTab(); return; }
    if (el.hasAttribute('data-wteam')) { snap(); H.words.team = +el.value; push(); renderTab(); }
    if (el.hasAttribute('data-bmocat')) bmoPrefetch(el.value);
    if (el.hasAttribute('data-buzzcost')) { H.words.buzzCost = el.checked ? 1 : 0; save(); }
    if (el.hasAttribute('data-fq')) feudGo(+el.value);
    if (el.dataset.tname != null) renderAll();
  });
  root.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.hasAttribute('data-codein')) $('[data-connect]').click(); });
  root.addEventListener('pointerdown', function (e) {
    if (!e.target.hasAttribute('data-hcanvas') || !H.pict || H.pict.phase !== 'play') return;
    e.preventDefault(); e.target.setPointerCapture(e.pointerId); hostDrawing = true;
    var p = hostPPoint(e); if (!p) return;
    hostCur = [[p.x, p.y]]; hostPRedraw(); hostLastSend = Date.now();
    pictSid++; pictPtSeq = 0;
    send({ t: 'draw', op: 'start', x: p.x, y: p.y, ep: pictEpoch, sid: pictSid, seq: pictPtSeq });
  }, { passive: false });
  root.addEventListener('pointermove', function (e) {
    if (!hostDrawing || !e.target.hasAttribute('data-hcanvas')) return;
    e.preventDefault();
    var p = hostPPoint(e); if (!p || !hostCur) return;
    var ctx = hostPCtx(); var p0 = hostCur[hostCur.length - 1];
    if (ctx && p0) { ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p.x, p.y); ctx.stroke(); }
    hostCur.push([p.x, p.y]);
    var now = Date.now();
    if (now - hostLastSend >= 35) { hostLastSend = now; pictPtSeq++; send({ t: 'draw', op: 'pt', x: p.x, y: p.y, ep: pictEpoch, sid: pictSid, seq: pictPtSeq }); }
  }, { passive: false });
  root.addEventListener('pointerup', function (e) { if (!hostDrawing) return; hostDrawing = false; if (hostCur && hostCur.length > 1) hostStrokes.push(hostCur); hostCur = null; send({ t: 'draw', op: 'end', ep: pictEpoch, sid: pictSid }); });
  root.addEventListener('pointercancel', function (e) { if (!hostDrawing) return; hostDrawing = false; if (hostCur && hostCur.length > 1) hostStrokes.push(hostCur); hostCur = null; send({ t: 'draw', op: 'end', ep: pictEpoch, sid: pictSid }); });

  // every visit starts fresh: a game in progress is autosaved and can be resumed from Saved games
  if (hasGame()) saveGame(H.title, true);
  freshGame(); save();
  var t0 = $('[data-title]'); if (t0) t0.value = H.title;
  var qc = cleanCode(new URLSearchParams(location.search).get('code'));
  if (qc.length === 4) H.code = qc;
  if (H.code) { $('[data-codein]').value = H.code; connect(H.code); }
  renderAll();
}
(function () {
  // On the host page, pqtMain() also waits for the Kids/Regular/Adult mode picker (pqt-mode.js)
  // to finish, so H.mode is already set before any state is loaded or rendered.
  var booted = false;
  function boot() {
    if (booted || !window.PQT_READY) return;
    if (document.body.dataset.mode === 'host' && !window.PQT_MODE_READY) return;
    booted = true; pqtMain();
  }
  if (window.PQT_READY) boot(); else document.addEventListener('pqt:ready', boot, { once: true });
  if (window.PQT_MODE_READY) boot(); else document.addEventListener('pqt:modeready', boot, { once: true });
})();
