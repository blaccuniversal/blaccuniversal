/* HENRIETTA — passcode gate, then a library of letters that open as
   popups. Self-contained, no shared cx-gate.js: this is a single private
   page, not a construct. The passcode is never stored in plaintext —
   only a SHA-256 hash of a salted string is compared, same approach as
   the HUSTLBRK invest page. */
(function () {
  'use strict';
  var CODE_HASH = 'e8078c4b29e8362c8185b922d28d4d1db51afd826e27403cd71986f6f9a8711f';
  var K_UNLOCK = 'hn_unlock';

  function hex(buf) { return [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function sha256(s) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(hex); }

  var gate = document.getElementById('hn-gate');
  var doc = document.getElementById('hn-doc');
  var form = document.getElementById('hn-form');
  var codeInput = document.getElementById('hn-code-input');
  var err = document.getElementById('hn-err');

  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  function fmtDate(iso) {
    var d = new Date(iso);
    var h = d.getHours(), m = d.getMinutes();
    var ampm = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    var mm = (m < 10 ? '0' : '') + m;
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear() + ', ' + h12 + ':' + mm + ' ' + ampm;
  }

  var listEl = document.getElementById('hn-list');
  var letters = (window.HENRIETTA_LETTERS || []).slice().sort(function (a, b) {
    return new Date(a.postedAt) - new Date(b.postedAt);
  });

  function teaserFor(letter) {
    var body = letter.body || [];
    // skip short opening greetings ("Heyy mama,") and use the first
    // paragraph with real substance, trimmed to a readable length
    for (var i = 0; i < body.length; i++) {
      if (body[i].length > 40) {
        var t = body[i];
        return t.length > 150 ? t.slice(0, 150).replace(/\s+\S*$/, '') + '…' : t;
      }
    }
    return body[0] || '';
  }

  function renderList() {
    if (!letters.length) {
      listEl.innerHTML = '<li class="hn-empty">Nothing here yet.</li>';
      return;
    }
    listEl.innerHTML = letters.map(function (letter, i) {
      var teaser = teaserFor(letter);
      return '<li class="hn-item"><button type="button" class="hn-item__btn" data-letter-index="' + i + '">' +
        '<span class="hn-item__date">' + fmtDate(letter.postedAt) + '</span>' +
        '<span class="hn-item__x">' + teaser.replace(/</g, '&lt;') + '</span>' +
        '</button></li>';
    }).join('');
  }

  var modal = document.getElementById('hn-modal');
  var modalBody = document.getElementById('hnm-body');
  var modalClose = document.getElementById('hnm-close');
  var shareBtn = document.getElementById('hnm-share');
  var shareTip = document.getElementById('hnm-share-tip');
  var curLetter = null;

  function openLetter(i) {
    var letter = letters[i];
    if (!letter) return;
    curLetter = letter;
    var html = '<span class="hn-letter__date">' + fmtDate(letter.postedAt) + '</span>';
    if (letter.spotify) {
      html += '<div class="hn-letter__track">' +
        '<span class="hn-letter__track-tag">A song that reminds me of you</span>' +
        '<iframe style="border-radius:8px" src="https://open.spotify.com/embed/track/' + encodeURIComponent(letter.spotify) + '?utm_source=generator&theme=0" width="100%" height="152" frameBorder="0" allowfullscreen="" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" title="Song for this letter"></iframe>' +
        '</div>';
    }
    html += '<div class="hn-letter">' + letter.body.map(function (p) { return '<p>' + p.replace(/</g, '&lt;') + '</p>'; }).join('') + '</div>';
    modalBody.innerHTML = html;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    if (letter.id) { try { history.replaceState(null, '', '#' + letter.id); } catch (e) {} }
  }
  function closeLetter() {
    modal.hidden = true;
    document.body.style.overflow = '';
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }
  modalClose.addEventListener('click', closeLetter);
  modal.addEventListener('click', function (ev) { if (ev.target === modal) closeLetter(); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !modal.hidden) closeLetter(); });

  function letterUrl(letter) {
    return location.origin + location.pathname + '#' + letter.id;
  }
  function showTip(text) {
    shareTip.textContent = text;
    shareTip.hidden = false;
    shareTip.classList.add('is-on');
    clearTimeout(showTip._t);
    showTip._t = setTimeout(function () { shareTip.classList.remove('is-on'); setTimeout(function () { shareTip.hidden = true; }, 200); }, 1600);
  }
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      if (!curLetter) return;
      var url = letterUrl(curLetter);
      if (navigator.share) {
        navigator.share({ url: url }).catch(function () {});   // user-cancelled shares reject too; nothing to show for those
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { showTip('Link copied'); }, function () { showTip('Couldn’t copy'); });
      } else {
        showTip('Couldn’t copy');
      }
    });
  }

  listEl.addEventListener('click', function (ev) {
    var btn = ev.target.closest('[data-letter-index]');
    if (!btn) return;
    openLetter(parseInt(btn.getAttribute('data-letter-index'), 10));
  });

  function reveal() {
    gate.hidden = true;
    doc.hidden = false;
    renderList();
    var wanted = location.hash.slice(1);
    var idx = -1;
    if (wanted) {
      for (var i = 0; i < letters.length; i++) { if (letters[i].id === wanted) { idx = i; break; } }
    }
    if (idx > -1) {
      openLetter(idx);
    } else {
      window.scrollTo(0, 0);
    }
  }

  try {
    var saved = sessionStorage.getItem(K_UNLOCK);
    if (saved === CODE_HASH) reveal();
  } catch (e) {}

  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      err.hidden = true;
      var code = codeInput.value.trim();
      if (!code) { err.textContent = 'Please enter the passcode.'; err.hidden = false; return; }
      if (!window.crypto || !crypto.subtle) { err.textContent = 'This browser can’t verify the code. Try a different browser.'; err.hidden = false; return; }
      sha256('henrietta-library:' + code.toUpperCase()).then(function (h) {
        if (h === CODE_HASH) {
          try { sessionStorage.setItem(K_UNLOCK, h); } catch (e) {}
          reveal();
        } else {
          err.textContent = 'That passcode isn’t right.';
          err.hidden = false;
          var field = codeInput.closest('.field');
          if (field) { field.classList.add('is-no'); setTimeout(function () { field.classList.remove('is-no'); }, 400); }
        }
      });
    });
  }
})();
