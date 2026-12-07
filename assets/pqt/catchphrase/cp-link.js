/* PQT · CATCHPHRASE link between the host console, the big screen and team phones.
   Same shape as Word Race's link (MQTT + BroadcastChannel, host publishes retained state, phones
   send to an inbox) with one addition: Catchphrase needs to keep the secret word away from every
   device except the one team it currently belongs to. So alongside the public state topic (.../s,
   which never carries a word — see cp-engine.js's publicState/redact) there is one retained topic
   PER TEAM (.../team/<id>) carrying {kind, word, cat, diff, from}. A team's phone subscribes only
   to its own team topic; nobody else's phone, and not the big screen, ever subscribes to it.
   This keeps a word from reaching the wrong screen, which is the real requirement here, though —
   like the rest of this app — it is a convention enforced by which topics each device chooses to
   read, not a server-side access check (there is no server at all in this architecture; see the
   implementation report for the same caveat as everywhere else in PQT). */
(function (root) {
  'use strict';
  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  var BASE = 'blaccuniversal/pqt/cp/v1/';
  var ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function code() { var c = ''; for (var i = 0; i < 4; i++) c += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return c; }
  function clean(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); }

  function mq(o) {
    var dead = false, conns = BROKERS.map(function (url) { return { url: url, cl: null }; });
    function notify() { o.state(conns.some(function (c) { return c.cl && c.cl.connected; })); }
    function go(c) {
      if (dead || !root.mqtt) return;
      try { c.cl = root.mqtt.connect(c.url, { clientId: 'cp_' + Math.random().toString(16).slice(2, 10), clean: true, connectTimeout: 8000, reconnectPeriod: 2000, keepalive: 20 }); }
      catch (e) { setTimeout(function () { go(c); }, 1500); return; }
      c.cl.on('connect', function () { notify(); (o.subs || []).forEach(function (s) { c.cl.subscribe(s); }); o.ready && o.ready(); });
      c.cl.on('close', notify); c.cl.on('offline', notify);
      c.cl.on('message', function (topic, p) { var m; try { m = JSON.parse(p.toString()); } catch (e) { return; } o.msg(topic, m); });
      c.cl.on('error', function () {});
    }
    conns.forEach(go);
    return {
      pub: function (topic, obj, retain) { var s = JSON.stringify(obj); conns.forEach(function (c) { if (c.cl && c.cl.connected) try { c.cl.publish(topic, s, { qos: 0, retain: !!retain }); } catch (e) {} }); },
      sub: function (topic) { conns.forEach(function (c) { if (c.cl && c.cl.connected) try { c.cl.subscribe(topic); } catch (e) {} }); },
      unsub: function (topic) { conns.forEach(function (c) { if (c.cl) try { c.cl.unsubscribe(topic); } catch (e) {} }); },
      on: function () { return conns.some(function (c) { return c.cl && c.cl.connected; }); },
      end: function () { dead = true; conns.forEach(function (c) { if (c.cl) try { c.cl.end(true); } catch (e) {} }); }
    };
  }

  /* Host: publish(state) for everyone + publishTeam(teamId, payload|null) for one team's eyes only.
     onIn(msg) for anything a team device sends (join, correct, skip, bonus answer). */
  function host(roomCode, onIn, onNet) {
    var C = clean(roomCode), sT = BASE + C + '/s', iT = BASE + C + '/i', tPrefix = BASE + C + '/team/', last = null, bc = null;
    if ('BroadcastChannel' in root) { bc = new BroadcastChannel('blaccpqt-cp-' + C); bc.onmessage = function (e) { var m = e.data || {}; if (m.k === 'i') onIn(m.d); if (m.k === 'hello' && last) bc.postMessage({ k: 's', d: last }); }; }
    var link = mq({ subs: [iT], state: function (on) { onNet && onNet(on); }, msg: function (t, m) { if (t === iT) onIn(m); }, ready: function () { if (last) link.pub(sT, last, true); } });
    return {
      code: C,
      publish: function (state) { last = state; if (bc) bc.postMessage({ k: 's', d: state }); link.pub(sT, state, true); },
      publishTeam: function (teamId, payload) { var t = tPrefix + teamId; if (bc) bc.postMessage({ k: 'team', team: teamId, d: payload }); link.pub(t, payload || { empty: true }, true); },
      online: function () { return link.on(); },
      end: function () { link.pub(sT, { gone: true }, true); link.end(); if (bc) bc.close(); }
    };
  }
  /* Viewer: the screen passes no teamId (public state only); a team phone passes its own teamId
     and also gets onPrivate(payload) whenever its own word/bonus topic changes. */
  function view(roomCode, teamId, onState, onPrivate, onNet) {
    var C = clean(roomCode), sT = BASE + C + '/s', iT = BASE + C + '/i', tT = teamId ? BASE + C + '/team/' + teamId : null, bc = null, newest = 0;
    function take(s) { if (!s) return; if (s.at && s.at < newest) return; newest = s.at || newest; onState(s); }
    if ('BroadcastChannel' in root) {
      bc = new BroadcastChannel('blaccpqt-cp-' + C);
      bc.onmessage = function (e) { var m = e.data || {}; if (m.k === 's') take(m.d); if (m.k === 'team' && teamId && m.team === teamId && onPrivate) onPrivate(m.d); };
      bc.postMessage({ k: 'hello' });
    }
    var subs = [sT]; if (tT) subs.push(tT);
    var link = mq({ subs: subs, state: function (on) { onNet && onNet(on); }, msg: function (t, m) { if (t === sT) take(m); else if (t === tT && onPrivate) onPrivate(m && m.empty ? null : m); } });
    return {
      code: C,
      send: function (msg) { if (bc) bc.postMessage({ k: 'i', d: msg }); link.pub(iT, msg, false); },
      online: function () { return link.on(); },
      end: function () { link.end(); if (bc) bc.close(); }
    };
  }
  root.CPLink = { host: host, view: view, code: code, clean: clean };
})(this);
