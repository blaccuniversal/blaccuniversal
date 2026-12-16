/* HUSTLBRK investor gate — name + access code, then a personalized proposal
   and a Web3Forms-backed expression-of-interest form. Self-contained, no
   shared cx-gate.js: this is a single page, not a construct, and needs a
   name step the construct gate doesn't have. Code is never stored in
   plaintext — only a SHA-256 hash of a salted string is compared. */
(function () {
  'use strict';
  var CODE_HASH = 'bc47d3e3be4f930a5586ae7295343be6cb5ed5e3c4daff4ddf7b269b6bb9dd53';
  var W3F_KEY = 'c45f617c-f3f2-4caa-93cf-5d49e2cece46';
  var K_UNLOCK = 'hb_inv_unlock';

  function hex(buf) { return [].map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function sha256(s) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)).then(hex); }
  function firstName(n) { return (n || '').trim().split(/\s+/)[0] || 'there'; }

  var gate = document.getElementById('inv-gate');
  var doc = document.getElementById('inv-doc');
  var form = document.getElementById('inv-form');
  var nameInput = document.getElementById('inv-name-input');
  var codeInput = document.getElementById('inv-code-input');
  var err = document.getElementById('inv-err');

  function reveal(name) {
    gate.hidden = true;
    doc.hidden = false;
    document.getElementById('inv-name-out').textContent = firstName(name);
    var inline = document.querySelectorAll('.inv-name-inline');
    for (var i = 0; i < inline.length; i++) inline[i].textContent = firstName(name);
    var ii = document.getElementById('ii-name');
    if (ii && !ii.value) ii.value = name.trim();
    window.scrollTo(0, 0);
  }

  // already unlocked this session?
  try {
    var saved = JSON.parse(sessionStorage.getItem(K_UNLOCK) || 'null');
    if (saved && saved.name && saved.h === CODE_HASH) reveal(saved.name);
  } catch (e) {}

  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      err.hidden = true;
      var name = nameInput.value.trim();
      var code = codeInput.value.trim();
      if (!name || !code) { err.textContent = 'Please enter your name and the access code.'; err.hidden = false; return; }
      if (!window.crypto || !crypto.subtle) { err.textContent = 'This browser can’t verify the code. Try a different browser.'; err.hidden = false; return; }
      sha256('hustlbrk-invest:' + code.toUpperCase()).then(function (h) {
        if (h === CODE_HASH) {
          try { sessionStorage.setItem(K_UNLOCK, JSON.stringify({ name: name, h: h })); } catch (e) {}
          reveal(name);
        } else {
          err.hidden = false;
          var codeField = codeInput.closest('.field');
          if (codeField) { codeField.classList.add('is-no'); setTimeout(function () { codeField.classList.remove('is-no'); }, 400); }
        }
      });
    });
  }

  // live return estimate — matches the 15% / six-month terms in section 01
  var RETURN_RATE = 0.15;
  var amountInput = document.getElementById('ii-amount');
  var returnHint = document.getElementById('ii-return-hint');
  function fmtNaira(n) { return '₦' + Math.round(n).toLocaleString('en-NG'); }
  if (amountInput && returnHint) {
    amountInput.addEventListener('input', function () {
      var digits = amountInput.value.replace(/[^\d.]/g, '');
      var amount = parseFloat(digits);
      if (!amount || amount <= 0) { returnHint.hidden = true; return; }
      var gain = amount * RETURN_RATE;
      var total = amount + gain;
      returnHint.innerHTML = 'At the 15% / six-month terms, that’s <strong>' + fmtNaira(gain) + '</strong> in returns — <strong>' + fmtNaira(total) + '</strong> back in total.';
      returnHint.hidden = false;
    });
  }

  var iform = document.getElementById('inv-interest-form');
  if (iform) {
    iform.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var ierr = document.getElementById('ii-err');
      var name = document.getElementById('ii-name').value.trim();
      var email = document.getElementById('ii-email').value.trim();
      var phone = document.getElementById('ii-phone').value.trim();
      var amount = document.getElementById('ii-amount').value.trim();
      ierr.hidden = true;
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone || !amount) {
        ierr.textContent = 'Please fill in your name, a valid email, your phone number and the amount you’re considering.';
        ierr.hidden = false;
        return;
      }
      var btn = iform.querySelector('button[type="submit"]');
      var btnText = btn.textContent;
      btn.disabled = true; btn.textContent = 'Sending…';
      var payload = {
        access_key: W3F_KEY,
        subject: 'HUSTLBRK investor interest — ' + name,
        from_name: 'HUSTLBRK Investor Page',
        name: name,
        email: email,
        phone: document.getElementById('ii-phone').value.trim(),
        amount_considering: document.getElementById('ii-amount').value.trim(),
        message: document.getElementById('ii-message').value.trim(),
        page: location.href
      };
      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (r) { return r.json(); }).then(function (data) {
        if (data && data.success) {
          iform.hidden = true;
          document.getElementById('inv-interest-name-out').textContent = firstName(name);
          document.getElementById('inv-interest-done').hidden = false;
        } else {
          btn.disabled = false; btn.textContent = btnText;
          ierr.textContent = 'Couldn’t send that — nothing was lost, please try again.';
          ierr.hidden = false;
        }
      }).catch(function () {
        btn.disabled = false; btn.textContent = btnText;
        ierr.textContent = 'Couldn’t send that — nothing was lost, please try again.';
        ierr.hidden = false;
      });
    });
  }

  // sample agreement popup — generic wording, no investor data
  var agreementOpenBtn = document.getElementById('inv-agreement-open');
  var agreementModal = document.getElementById('agreement-modal');
  var agreementBody = document.getElementById('agreementm-body');
  var agreementCloseBtn = document.getElementById('agreementm-close');
  if (agreementOpenBtn && agreementModal) {
    agreementOpenBtn.addEventListener('click', function () {
      if (window.HB_CONTRACT && !agreementBody.innerHTML) {
        agreementBody.innerHTML = window.HB_CONTRACT.renderSample();
      }
      agreementModal.hidden = false;
      document.body.style.overflow = 'hidden';
    });
    function closeAgreement() {
      agreementModal.hidden = true;
      document.body.style.overflow = '';
    }
    agreementCloseBtn.addEventListener('click', closeAgreement);
    agreementModal.addEventListener('click', function (ev) { if (ev.target === agreementModal) closeAgreement(); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !agreementModal.hidden) closeAgreement(); });
  }
})();
