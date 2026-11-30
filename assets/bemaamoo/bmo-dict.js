/* Bemaamoo — word definitions + citation, for the Words categories only (dictionaryapi.dev, built on Wiktionary).
   Other categories (names, places, franchises, Road Rage, etc.) aren't wired up yet. */
(function () {
  'use strict';
  var API = 'https://api.dictionaryapi.dev/api/v2/entries/';
  // Category key -> dictionaryapi.dev language code. Dutch and Swahili aren't covered by this API yet.
  var LANG = { words_en: 'en', words_es: 'es', words_fr: 'fr', words_pt: 'pt-BR', words_de: 'de', words_it: 'it' };
  var cache = {};

  function supports(catKey) { return !!LANG[catKey]; }

  function firstDef(entries) {
    for (var i = 0; i < entries.length; i++) {
      var meanings = entries[i].meanings || [];
      for (var m = 0; m < meanings.length; m++) {
        var defs = meanings[m].definitions || [];
        if (defs.length && defs[0].definition) {
          return { pos: meanings[m].partOfSpeech || '', def: defs[0].definition, src: (entries[i].sourceUrls && entries[i].sourceUrls[0]) || '' };
        }
      }
    }
    return null;
  }

  /* resolves to { ok:true, pos, def, src } or { ok:false, reason: 'unsupported'|'not-found'|'error' } */
  function lookup(word, catKey) {
    var lang = LANG[catKey];
    if (!lang) return Promise.resolve({ ok: false, reason: 'unsupported' });
    var w = String(word || '').toLowerCase();
    var key = lang + ':' + w;
    if (cache[key]) return Promise.resolve(cache[key]);
    return fetch(API + lang + '/' + encodeURIComponent(w))
      .then(function (r) {
        if (r.status === 404) return null; // a real "the dictionary just doesn't have this word" answer, not a failure
        if (!r.ok) throw 0; // anything else non-OK (5xx, rate-limited, etc.) is a genuine failure
        return r.json();
      })
      .then(function (data) {
        var f = data && Array.isArray(data) ? firstDef(data) : null;
        var res = f
          ? { ok: true, pos: f.pos, def: f.def, src: f.src || ('https://en.wiktionary.org/wiki/' + encodeURIComponent(w)) }
          : { ok: false, reason: 'not-found' };
        cache[key] = res;
        return res;
      })
      .catch(function () {
        var res = { ok: false, reason: 'error' };
        cache[key] = res;
        return res;
      });
  }

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* shared markup for the word sheet's definition area, used by both the main game and the Daily Challenge */
  function renderDef(state, word) {
    if (state === 'loading') return '<p class="wdef__load">Looking it up…</p>';
    if (state && state.ok) {
      return (state.pos ? '<p class="wdef__pos">' + esc(state.pos) + '</p>' : '') +
        '<p class="wdef__d">' + esc(state.def) + '</p>' +
        (state.src ? '<a class="wdef__src" href="' + esc(state.src) + '" target="_blank" rel="noopener">Source ↗</a>' : '');
    }
    if (state && state.reason === 'not-found') return '<p class="wdef__none">No dictionary entry found for ' + esc(word) + '.</p>';
    if (state && state.reason === 'error') return '<p class="wdef__none">Couldn’t reach the dictionary just now.</p>';
    return '';
  }

  window.BmoDict = { supports: supports, lookup: lookup, renderDef: renderDef };
})();
