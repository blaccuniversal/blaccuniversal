/* Bemaamoo — word definitions + citation.
   Words categories: tries three independent free, no-key, CORS-enabled dictionary sources
   in order, since each has real gaps the others don't: dictionaryapi.dev (Wiktionary
   snapshot), Datamuse (WordNet, English only, covers short/obscure-but-real words well),
   then Wiktionary's own live REST API (broadest coverage, including languages the other
   two don't reach, like Dutch and Swahili). A word only counts as "not found" if none of
   the sources applicable to its language have it.
   Countries category: the list mixes plain English names, official long-form names, and
   native/alternate spellings run together with no spaces (e.g. AMERICANSAMOA), so a
   dictionary lookup doesn't apply. Instead this tries Wikipedia directly: an exact-title
   summary lookup first, then Wikipedia's own page search (which resolves native names,
   alternate spellings and run-together strings to the right article far better than a
   dictionary would), falling back to a plain Wiktionary entry as a last resort.
   Other categories (names, franchises, Road Rage, etc.) aren't wired up yet. */
(function () {
  'use strict';
  var cache = {};

  // dictionaryapi.dev language codes
  var DAPI_LANG = { words_en: 'en', words_es: 'es', words_fr: 'fr', words_pt: 'pt-BR', words_de: 'de', words_it: 'it' };
  // Wiktionary's own REST API — has editions in far more languages, including nl/sw
  var WIKT_LANG = { words_en: 'en', words_es: 'es', words_fr: 'fr', words_pt: 'pt', words_de: 'de', words_it: 'it', words_nl: 'nl', words_sw: 'sw', countries: 'en' };
  // categories that should be looked up as places/entities on Wikipedia, not in a dictionary
  var WIKI_CATS = { countries: true };

  function supports(catKey) { return !!(DAPI_LANG[catKey] || WIKT_LANG[catKey] || WIKI_CATS[catKey]); }

  function stripHtml(s) { return String(s).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); }

  function fetchJson(url) {
    return fetch(url).then(function (r) {
      if (r.status === 404) return null; // a clean "nothing here" answer, not a failure
      if (!r.ok) throw 0;
      return r.json();
    });
  }

  /* each source resolves to { ok:true, pos, def, src } or { ok:false, reason:'not-found'|'error' } */
  function fromDictionaryApiDev(word, catKey) {
    var lang = DAPI_LANG[catKey];
    if (!lang) return Promise.resolve({ ok: false, reason: 'not-found' });
    return fetchJson('https://api.dictionaryapi.dev/api/v2/entries/' + lang + '/' + encodeURIComponent(word))
      .then(function (data) {
        if (!data) return { ok: false, reason: 'not-found' };
        for (var i = 0; i < data.length; i++) {
          var meanings = data[i].meanings || [];
          for (var m = 0; m < meanings.length; m++) {
            var defs = meanings[m].definitions || [];
            if (defs.length && defs[0].definition) {
              return { ok: true, pos: meanings[m].partOfSpeech || '', def: defs[0].definition, src: (data[i].sourceUrls && data[i].sourceUrls[0]) || ('https://en.wiktionary.org/wiki/' + encodeURIComponent(word)) };
            }
          }
        }
        return { ok: false, reason: 'not-found' };
      })
      .catch(function () { return { ok: false, reason: 'error' }; });
  }

  function fromDatamuse(word, catKey) {
    if (catKey !== 'words_en') return Promise.resolve({ ok: false, reason: 'not-found' }); // English (WordNet) only
    return fetchJson('https://api.datamuse.com/words?sp=' + encodeURIComponent(word) + '&md=d&max=1')
      .then(function (data) {
        var hit = data && data[0];
        if (!hit || hit.word.toLowerCase() !== word.toLowerCase() || !hit.defs || !hit.defs.length) return { ok: false, reason: 'not-found' };
        var parts = hit.defs[0].split('\t'); // "n\tdefinition text"
        var posMap = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb', u: '' };
        return { ok: true, pos: posMap[parts[0]] || '', def: parts[1] || parts[0], src: 'https://en.wiktionary.org/wiki/' + encodeURIComponent(word) };
      })
      .catch(function () { return { ok: false, reason: 'error' }; });
  }

  function fromWiktionaryRest(word, catKey) {
    var lang = WIKT_LANG[catKey];
    if (!lang) return Promise.resolve({ ok: false, reason: 'not-found' });
    return fetchJson('https://' + lang + '.wiktionary.org/api/rest_v1/page/definition/' + encodeURIComponent(word))
      .then(function (data) {
        if (!data) return { ok: false, reason: 'not-found' };
        var sections = data[lang] || data.en || Object.values(data)[0];
        if (!sections || !sections.length) return { ok: false, reason: 'not-found' };
        for (var i = 0; i < sections.length; i++) {
          var defs = sections[i].definitions || [];
          if (defs.length && defs[0].definition) {
            return { ok: true, pos: sections[i].partOfSpeech || '', def: stripHtml(defs[0].definition), src: 'https://' + lang + '.wiktionary.org/wiki/' + encodeURIComponent(word) };
          }
        }
        return { ok: false, reason: 'not-found' };
      })
      .catch(function () { return { ok: false, reason: 'error' }; });
  }

  function titleCase(w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }
  function truncate(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s; }

  function wikiSummary(title) {
    return fetchJson('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title))
      .then(function (data) {
        if (!data || data.type === 'disambiguation' || !data.extract) return null;
        var url = (data.content_urls && data.content_urls.desktop && data.content_urls.desktop.page) || ('https://en.wikipedia.org/wiki/' + encodeURIComponent(title));
        return { ok: true, pos: data.description || '', def: truncate(data.extract, 320), src: url };
      });
  }

  function fromWikipedia(word) {
    return wikiSummary(titleCase(word))
      .then(function (res) {
        if (res) return res;
        // exact title missed (native name, alt spelling, or run together with no spaces) — let Wikipedia's own search resolve it
        return fetchJson('https://en.wikipedia.org/w/rest.php/v1/search/page?q=' + encodeURIComponent(word) + '&limit=1')
          .then(function (sr) {
            var hit = sr && sr.pages && sr.pages[0];
            if (!hit) return { ok: false, reason: 'not-found' };
            return wikiSummary(hit.title).then(function (r2) { return r2 || { ok: false, reason: 'not-found' }; });
          });
      })
      .catch(function () { return { ok: false, reason: 'error' }; });
  }

  function lookup(word, catKey) {
    if (!supports(catKey)) return Promise.resolve({ ok: false, reason: 'unsupported' });
    var w = String(word || '').toLowerCase();
    var key = catKey + ':' + w;
    if (cache[key]) return Promise.resolve(cache[key]);
    var sources = WIKI_CATS[catKey]
      ? [function (word2) { return fromWikipedia(word2); }, fromWiktionaryRest]
      : [fromDictionaryApiDev, fromDatamuse, fromWiktionaryRest];
    var sawNotFound = false;
    function tryNext(i) {
      if (i >= sources.length) {
        var res = { ok: false, reason: sawNotFound ? 'not-found' : 'error' };
        cache[key] = res;
        return res;
      }
      return sources[i](w, catKey).then(function (res) {
        if (res.ok) { cache[key] = res; return res; }
        if (res.reason === 'not-found') sawNotFound = true;
        return tryNext(i + 1);
      });
    }
    return tryNext(0);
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
    if (state && state.reason === 'not-found') return '<p class="wdef__none">No entry found for ' + esc(word) + '.</p>';
    if (state && state.reason === 'error') return '<p class="wdef__none">Couldn’t reach the lookup service just now.</p>';
    return '';
  }

  window.BmoDict = { supports: supports, lookup: lookup, renderDef: renderDef };
})();
