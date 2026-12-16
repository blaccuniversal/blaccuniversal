/* HUSTLBRK contract generator — passcode gate, then a form that fills
   the template in contract-data.js. Internal tool: not linked anywhere
   on the site, noindex, own passcode (separate from the investor-facing
   invest page). Nothing here sends anything automatically — Bemshima
   reviews the generated document and prints/saves it himself, then
   sends it from his own email, by design (manual payment confirmation,
   human approval before anything goes to an investor). */
(function () {
  'use strict';
  var CODE_HASH = '35e7f869157f097f60daea2121b5624ee6ede78b09fe625c2799a36a0a51e6ca';
  var K_UNLOCK = 'hb_ct_unlock';

  function hex(buf) { return [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function sha256(s) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(hex); }

  var gate = document.getElementById('ct-gate');
  var tool = document.getElementById('ct-tool');
  var form = document.getElementById('ct-gate-form');
  var codeInput = document.getElementById('ct-code-input');
  var gateErr = document.getElementById('ct-gate-err');

  function reveal() { gate.hidden = true; tool.hidden = false; window.scrollTo(0, 0); }

  try {
    if (sessionStorage.getItem(K_UNLOCK) === CODE_HASH) reveal();
  } catch (e) {}

  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      gateErr.hidden = true;
      var code = codeInput.value.trim();
      if (!code) { gateErr.textContent = 'Please enter the passcode.'; gateErr.hidden = false; return; }
      if (!window.crypto || !crypto.subtle) { gateErr.textContent = 'This browser can’t verify the code.'; gateErr.hidden = false; return; }
      sha256('hustlbrk-contract-tool:' + code.toUpperCase()).then(function (h) {
        if (h === CODE_HASH) {
          try { sessionStorage.setItem(K_UNLOCK, h); } catch (e) {}
          reveal();
        } else {
          gateErr.textContent = 'That passcode isn’t right.';
          gateErr.hidden = false;
          var field = codeInput.closest('.field');
          if (field) { field.classList.add('is-no'); setTimeout(function () { field.classList.remove('is-no'); }, 400); }
        }
      });
    });
  }

  // ---- generator ----
  var genForm = document.getElementById('ct-form');
  var out = document.getElementById('ct-output');
  var dateInput = document.getElementById('ct-date');
  if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);

  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  function fmtDate(d) { return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function addMonths(d, n) {
    var r = new Date(d.getTime());
    var day = r.getDate();
    r.setMonth(r.getMonth() + n);
    if (r.getDate() !== day) r.setDate(0); // handle month-length edge cases
    return r;
  }
  // repayment rule: first day of the month AFTER the six-month mark
  // (e.g. invest 16 Dec 2026 -> six-month mark 16 Jun 2027 -> repay 1 Jul 2027)
  function repayDateFor(investDate) {
    var sixMo = addMonths(investDate, 6);
    return new Date(sixMo.getFullYear(), sixMo.getMonth() + 1, 1);
  }

  if (genForm) {
    genForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var name = document.getElementById('ct-name').value.trim();
      var amount = parseFloat(document.getElementById('ct-amount').value.replace(/[^\d.]/g, ''));
      var investDateVal = dateInput.value;
      if (!name || !amount || amount <= 0 || !investDateVal) {
        document.getElementById('ct-form-err').hidden = false;
        return;
      }
      document.getElementById('ct-form-err').hidden = true;

      var investDate = new Date(investDateVal + 'T00:00:00');
      var repayDate = repayDateFor(investDate);
      var returnAmt = amount * 0.15;
      var totalAmt = amount + returnAmt;

      var html = window.HB_CONTRACT.render({
        investorName: name,
        amount: amount,
        investDate: fmtDate(investDate),
        repayDate: fmtDate(repayDate),
        returnAmt: returnAmt,
        totalAmt: totalAmt,
        generatedAt: fmtDate(new Date())
      });

      out.innerHTML = html;
      out.hidden = false;
      document.getElementById('ct-actions').hidden = false;
      out.scrollIntoView({ behavior: 'smooth' });
    });
  }

  var printBtn = document.getElementById('ct-print');
  if (printBtn) printBtn.addEventListener('click', function () { window.print(); });
})();
