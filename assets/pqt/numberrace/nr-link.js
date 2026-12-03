/* PQT · NUMBER RACE link between the host console, the big screen and team phones.
   Identical transport to Word Race, on its own topic/channel namespace so the two rounds never cross wires.
   Same device: BroadcastChannel. Across devices: the MQTT relays PQT already uses.
   The host publishes one retained state message; screens and phones only read it. Phones send answers to the host's inbox. */
(function (root) {
  'use strict';
  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  var BASE = 'blaccuniversal/pqt/nr/v1/';
  var ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  function code() { var c = ''; for (var i = 0; i < 4; i++) c += ALPHA[Math.floor(Math.random() * ALPHA.length)]; return c; }
  function clean(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); }

  /* Public test brokers can go slow or stall under load with no visible disconnect, and a single
     publish can land silently if a connection is mid-reconnect. Rather than pick one broker and sit
     on it, connect to every broker in BROKERS at once and publish/subscribe to all of them — whichever
     one actually gets a message through first wins, and a stall on one is masked by the other. The
     receiving end already de-dupes by timestamp (see view()'s take()), so getting the same message
     twice is harmless. */
  function mq(o) {
    var dead = false, conns = BROKERS.map(function (url) { return { url: url, cl: null }; });
    function notify() { o.state(conns.some(function (c) { return c.cl && c.cl.connected; })); }
    function go(c) {
      if (dead || !root.mqtt) return;
      try { c.cl = root.mqtt.connect(c.url, { clientId: 'nr_' + Math.random().toString(16).slice(2, 10), clean: true, connectTimeout: 8000, reconnectPeriod: 2000, keepalive: 20 }); }
      catch (e) { setTimeout(function () { go(c); }, 1500); return; }
      c.cl.on('connect', function () { notify(); (o.subs || []).forEach(function (s) { c.cl.subscribe(s); }); o.ready && o.ready(); });
      c.cl.on('close', notify); c.cl.on('offline', notify);
      c.cl.on('message', function (topic, p) { var m; try { m = JSON.parse(p.toString()); } catch (e) { return; } o.msg(topic, m); });
      c.cl.on('error', function () {});
    }
    conns.forEach(go);
    return {
      pub: function (topic, obj, retain) { var s = JSON.stringify(obj); conns.forEach(function (c) { if (c.cl && c.cl.connected) try { c.cl.publish(topic, s, { qos: 0, retain: !!retain }); } catch (e) {} }); },
      on: function () { return conns.some(function (c) { return c.cl && c.cl.connected; }); },
      end: function () { dead = true; conns.forEach(function (c) { if (c.cl) try { c.cl.end(true); } catch (e) {} }); }
    };
  }

  /* Host: publish(state) to everyone, onIn(msg) for answers from phones. */
  function host(roomCode, onIn, onNet) {
    var C = clean(roomCode), sT = BASE + C + '/s', iT = BASE + C + '/i', last = null, bc = null;
    if ('BroadcastChannel' in root) { bc = new BroadcastChannel('blaccpqt-nr-' + C); bc.onmessage = function (e) { var m = e.data || {}; if (m.k === 'i') onIn(m.d); if (m.k === 'hello' && last) bc.postMessage({ k: 's', d: last }); }; }
    var link = mq({ subs: [iT], state: function (on) { onNet && onNet(on); }, msg: function (t, m) { if (t === iT) onIn(m); }, ready: function () { if (last) link.pub(sT, last, true); } });
    return {
      code: C,
      publish: function (state) { last = state; if (bc) bc.postMessage({ k: 's', d: state }); link.pub(sT, state, true); },
      online: function () { return link.on(); },
      end: function () { link.pub(sT, { gone: true }, true); link.end(); if (bc) bc.close(); }
    };
  }
  /* Viewer (screen or phone): onState(state), send(msg) to the host. */
  function view(roomCode, onState, onNet) {
    var C = clean(roomCode), sT = BASE + C + '/s', iT = BASE + C + '/i', bc = null, newest = 0;
    function take(s) { if (!s) return; if (s.at && s.at < newest) return; newest = s.at || newest; onState(s); }
    if ('BroadcastChannel' in root) { bc = new BroadcastChannel('blaccpqt-nr-' + C); bc.onmessage = function (e) { var m = e.data || {}; if (m.k === 's') take(m.d); }; bc.postMessage({ k: 'hello' }); }
    var link = mq({ subs: [sT], state: function (on) { onNet && onNet(on); }, msg: function (t, m) { if (t === sT) take(m); } });
    return {
      code: C,
      send: function (msg) { if (bc) bc.postMessage({ k: 'i', d: msg }); link.pub(iT, msg, false); },
      online: function () { return link.on(); },
      end: function () { link.end(); if (bc) bc.close(); }
    };
  }
  root.NRLink = { host: host, view: view, code: code, clean: clean };
})(this);
