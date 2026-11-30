(function () {
  'use strict';

  function money(n) {
    return '₦' + Math.round(n).toLocaleString('en-NG');
  }

  function firstName(full) {
    return (full || 'friend').trim().split(' ')[0] || 'friend';
  }

  /* ---------- Generic Web3Forms submit for any .build__form ---------- */
  function wireForm(form, opts) {
    if (!form) return;
    opts = opts || {};
    var panel = form.closest('.build') || form.closest('section');
    var errorEl = panel ? panel.querySelector('.build__error') : null;
    var doneEl = panel ? panel.querySelector('.build__done') : null;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (errorEl) errorEl.hidden = true;

      var bot = form.querySelector('input[name="botcheck"]');
      if (bot && bot.checked) return;

      if (opts.validate && !opts.validate(form)) {
        if (errorEl) errorEl.hidden = false;
        return;
      }
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var data = Object.fromEntries(new FormData(form).entries());
      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data)
      })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (res) {
          if (res && res.success === false) throw new Error('submit failed');
          form.hidden = true;
          if (doneEl) {
            var nameEl = doneEl.querySelector('[data-build-name],[data-host-name]');
            if (nameEl) nameEl.textContent = firstName(data.name);
            doneEl.hidden = false;
          }
        })
        .catch(function () {
          if (errorEl) errorEl.hidden = false;
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ---------- Host-your-event quote form (store listing page) ---------- */
  var hostForm = document.querySelector('[data-host-form]');
  if (hostForm) wireForm(hostForm);

  /* ---------- Product page ---------- */
  var item = document.querySelector('[data-item]');
  if (item) {
    var flipStage = item.querySelector('[data-flip-stage]');
    if (flipStage) {
      var tapHint = item.querySelector('.pq-prod__taphint');
      function toggleFlip() {
        var flipped = flipStage.classList.toggle('is-flipped');
        flipStage.setAttribute('aria-pressed', flipped ? 'true' : 'false');
        flipStage.setAttribute('aria-label', flipped ? 'Tap to see the front' : 'Tap to see the back');
        if (tapHint) tapHint.textContent = flipped ? 'Tap the photo to see the front' : 'Tap the photo to see the back';
      }
      flipStage.addEventListener('click', toggleFlip);
      flipStage.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleFlip();
        }
      });
    }

    var qtyIn = item.querySelector('[data-qty-input]');
    var priceMain = item.querySelector('[data-price-main]');
    var totalEl = item.querySelector('[data-total]');
    var PRICE = parseInt(item.getAttribute('data-base-price'), 10) || 0;

    function curTier() {
      var sel = item.querySelector('input[name="tier"]:checked');
      return sel ? sel.value : '';
    }
    function curSize() {
      var sel = item.querySelector('input[name="size"]:checked');
      return sel ? sel.value : '';
    }
    function refresh() {
      var sel = item.querySelector('input[name="tier"]:checked') || item.querySelector('input[name="tier"]');
      if (sel) PRICE = parseInt(sel.getAttribute('data-price'), 10) || PRICE;
      var qty = Math.max(1, parseInt((qtyIn && qtyIn.value) || '1', 10) || 1);
      if (priceMain) priceMain.textContent = money(PRICE);
      if (totalEl) totalEl.textContent = money(PRICE * qty);
    }

    item.querySelectorAll('input[name="tier"]').forEach(function (r) {
      r.addEventListener('change', refresh);
    });
    item.querySelectorAll('input[name="size"]').forEach(function (r) {
      r.addEventListener('change', refresh);
    });
    if (qtyIn) {
      qtyIn.addEventListener('input', refresh);
      qtyIn.addEventListener('change', function () {
        var v = Math.max(1, Math.min(10, parseInt(qtyIn.value, 10) || 1));
        qtyIn.value = v;
        refresh();
      });
    }
    item.querySelectorAll('[data-qty]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!qtyIn) return;
        var v = (parseInt(qtyIn.value, 10) || 1) + parseInt(b.getAttribute('data-qty'), 10);
        qtyIn.value = Math.max(1, Math.min(10, v));
        refresh();
      });
    });
    refresh();

    /* ---------- Order modal ---------- */
    var orderPanel = document.getElementById('order');
    var productName = (item.querySelector('h1') || {}).textContent || 'PQT Tee';
    var countryField = orderPanel ? orderPanel.querySelector('[data-country]') : null;
    var intlNote = orderPanel ? orderPanel.querySelector('[data-order-intl]') : null;

    function syncRegion() {
      if (!orderPanel) return;
      var sel = orderPanel.querySelector('input[name="region"]:checked');
      var isIntl = sel && sel.value === 'Outside Nigeria';
      if (countryField) {
        countryField.hidden = !isIntl;
        var inp = countryField.querySelector('input');
        if (inp) inp.required = !!isIntl;
      }
      if (intlNote) intlNote.hidden = !isIntl;
    }

    function openOrder() {
      if (!orderPanel) return;
      var qty = Math.max(1, parseInt((qtyIn && qtyIn.value) || '1', 10) || 1);
      var tier = curTier(), size = curSize();
      var total = money(PRICE * qty);
      var f = orderPanel.querySelector('form[data-order]');
      if (f) {
        f.hidden = false;
        f.reset();
        f.querySelector('input[name="product"]').value = productName;
        f.querySelector('input[name="tier"]').value = tier;
        f.querySelector('input[name="size"]').value = size;
        f.querySelector('input[name="quantity"]').value = qty;
        f.querySelector('input[name="total"]').value = total;
      }
      syncRegion();
      var summary = orderPanel.querySelector('[data-order-summary]');
      if (summary) summary.textContent = productName + ' · ' + tier + ' · Size ' + size + ' · Qty ' + qty + ' · ' + total;
      var done = orderPanel.querySelector('.build__done');
      if (done) done.hidden = true;
      var err = orderPanel.querySelector('.build__error');
      if (err) err.hidden = true;
      orderPanel.hidden = false;
      document.body.classList.add('build-open');
      var first = orderPanel.querySelector('input[name="name"]');
      if (first) first.focus();
    }
    function closePanel(panel) {
      panel.hidden = true;
      document.body.classList.remove('build-open');
    }

    item.querySelectorAll('[data-order-open]').forEach(function (b) {
      b.addEventListener('click', openOrder);
    });
    if (orderPanel) {
      orderPanel.querySelectorAll('[data-build-close]').forEach(function (b) {
        b.addEventListener('click', function () { closePanel(orderPanel); });
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !orderPanel.hidden) closePanel(orderPanel);
      });

      orderPanel.querySelectorAll('input[name="region"]').forEach(function (r) {
        r.addEventListener('change', syncRegion);
      });
      syncRegion();

      wireForm(orderPanel.querySelector('form[data-order]'));
    }
  }
})();
