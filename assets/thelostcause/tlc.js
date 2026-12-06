/* The Lost Cause Initiative — application form. Same Web3Forms mechanism used site-wide
   (see assets/js/cx-gate.js), with its own validate/submit/success/error handling so the full
   application (many required fields) gets a clear loading state and a real, data-preserving
   error state rather than the optimistic "always show done" pattern used for simpler forms. */
(function () {
  'use strict';
  var form = document.getElementById('tlc-apply-form');
  if (!form) return;
  var done = document.getElementById('tlc-done');
  var err = form.querySelector('.tlc-form__err');

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (form.botcheck && form.botcheck.checked) return;   // silently drop bot submissions

    // required text/textarea/number/url/email fields must have real (trimmed) content, on top of
    // the browser's own required/type checks — catches whitespace-only input native validation misses
    var textish = [].filter.call(form.elements, function (i) {
      return i.required && (i.tagName === 'TEXTAREA' || (i.tagName === 'INPUT' && ['text', 'email', 'tel', 'number', 'url'].indexOf(i.type) > -1));
    });
    var blank = textish.some(function (i) { return !i.value.trim(); });

    // the 5 programme-confirmation checkboxes: checked explicitly here (not just left to the
    // browser's native `required`) so submission is blocked even if that attribute is ever
    // removed or altered by a future edit — every one of the 5 must be ticked, no exceptions.
    var confirms = [].filter.call(form.elements, function (i) { return i.type === 'checkbox' && i.name.indexOf('confirm_') === 0; });
    var uncheckedConfirms = confirms.filter(function (i) { return !i.checked; });

    if (blank || uncheckedConfirms.length || !form.checkValidity()) {
      if (uncheckedConfirms.length && !blank) {
        err.textContent = 'Please tick all ' + confirms.length + ' confirmations before submitting — ' + uncheckedConfirms.length + (uncheckedConfirms.length === 1 ? ' still needs' : ' still need') + ' to be checked.';
      } else {
        err.textContent = 'Please fill in every required field, including all ' + confirms.length + ' confirmations, before submitting.';
      }
      err.hidden = false;
      var bad = textish.filter(function (i) { return !i.value.trim(); })[0] || uncheckedConfirms[0] || form.querySelector(':invalid');
      if (bad && bad.focus) bad.focus();
      return;
    }
    err.hidden = true;

    var data = {};
    [].forEach.call(form.elements, function (i) {
      if (!i.name || i.name === 'botcheck') return;
      if (i.type === 'checkbox') { if (i.checked) data[i.name] = 'Confirmed'; }
      else if (i.type === 'radio') { if (i.checked) data[i.name] = i.value; }
      else data[i.name] = i.value.trim();
    });
    data.page = location.href;

    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'Sending…'; btn.style.opacity = '.6';

    fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.success) throw 0;
        form.hidden = true;
        done.querySelector('[data-tlc-name]').textContent = (data.full_name || '').split(' ')[0] || 'friend';
        done.hidden = false;
        done.scrollIntoView({ behavior: 'smooth', block: 'center' });
      })
      .catch(function () {
        btn.disabled = false; btn.textContent = 'Submit application'; btn.style.opacity = '';
        err.textContent = 'Couldn’t send your application. Check your connection and try again — nothing you entered has been lost.';
        err.hidden = false;
        err.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
  });
})();
