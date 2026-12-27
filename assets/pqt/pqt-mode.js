/* PQT host mode picker: Kids / Classic / Party / Adult 18+.
   Shown every time a host opens /pqt/host/, before the host-code gate. The choice only
   picks which card-bank namespace pqt.js reads/writes (see pqt.js's H.mode and its
   cards_<mode> storage) — the live game itself (teams, scores, rounds, saved games) is
   the same no matter which mode is active. Independent of pqt-gate.js: pqt.js's boot
   waits for both this and the gate before it loads any state.
   Note: Classic's internal mode value is still 'regular' (only the label changed) so
   that hosts' existing card banks (stored as cards_regular) keep working unchanged. */
(function () {
  'use strict';
  if (document.body.dataset.mode !== 'host') { window.PQT_MODE_READY = true; return; }

  var body = document.body, wrap = document.createElement('div'), prevOverflow = '';
  wrap.className = 'pq-gate pq-mode';

  function pick(m) {
    window.PQT_MODE = m;
    wrap.remove();
    body.style.overflow = prevOverflow;
    window.PQT_MODE_READY = true;
    document.dispatchEvent(new Event('pqt:modeready'));
  }

  function renderPicker() {
    wrap.innerHTML = '<div class="card pq-gate__card pq-mode__card">' +
      '<img class="pq-gate__mark" src="/assets/pqt/pqt-mark.png" alt="PQT" width="371" height="400">' +
      '<p class="eyebrow" style="margin-top:22px">Host console</p>' +
      '<h1 class="pq-gate__title">Who\u2019s playing tonight?</h1>' +
      '<p class="hc-note" style="margin:0 0 4px">Each mode has its own set of cards. You can pick a different one next time you host.</p>' +
      '<button class="pbtn pbtn--o pbtn--lg pbtn--block" type="button" data-pqm="regular">Classic</button>' +
      '<button class="pbtn pbtn--lg pbtn--block" type="button" data-pqm="kids">Kids</button>' +
      '<button class="pbtn pbtn--lg pbtn--block" type="button" data-pqm="party">Party</button>' +
      '<button class="pbtn pbtn--lg pbtn--block" type="button" data-pqm="adult">Adult 18+</button>' +
      '<a class="pq-gate__back" href="/pqt/">\u2190 Back to PQT</a></div>';
    wrap.querySelector('[data-pqm="regular"]').addEventListener('click', function () { pick('regular'); });
    wrap.querySelector('[data-pqm="kids"]').addEventListener('click', function () { pick('kids'); });
    wrap.querySelector('[data-pqm="party"]').addEventListener('click', function () { pick('party'); });
    wrap.querySelector('[data-pqm="adult"]').addEventListener('click', renderAdultConfirm);
  }

  function renderAdultConfirm() {
    wrap.innerHTML = '<div class="card pq-gate__card pq-mode__card">' +
      '<p class="eyebrow" style="margin-top:4px">Adult 18+</p>' +
      '<h1 class="pq-gate__title">Mature party content.</h1>' +
      '<p class="hc-note" style="margin:0 0 4px">Flirtier, cheekier cards for a grown-folks crowd \u2014 still nothing explicit. You must be 18 or older to continue.</p>' +
      '<button class="pbtn pbtn--o pbtn--lg pbtn--block" type="button" data-pqm="confirm18">I confirm I\u2019m 18+</button>' +
      '<button class="pbtn pbtn--lg pbtn--block" type="button" data-pqm="back">\u2190 Choose a different mode</button>' +
      '</div>';
    wrap.querySelector('[data-pqm="confirm18"]').addEventListener('click', function () { pick('adult'); });
    wrap.querySelector('[data-pqm="back"]').addEventListener('click', renderPicker);
  }

  function mount() {
    body.appendChild(wrap);
    prevOverflow = body.style.overflow; body.style.overflow = 'hidden';
    renderPicker();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
