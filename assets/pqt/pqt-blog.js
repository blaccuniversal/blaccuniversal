/* PQT blog: copy-link share (no reading-progress bar needed at this length) */
(function () {
  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var ok = b.parentNode.querySelector('.qbl-share__ok'), url = b.getAttribute('data-copy');
      var done = function () { if (!ok) return; ok.hidden = false; clearTimeout(b._t); b._t = setTimeout(function () { ok.hidden = true; }, 1800); };
      if (navigator.share && matchMedia('(hover:none)').matches) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, done); else prompt('Copy this link', url);
    });
  });
})();
