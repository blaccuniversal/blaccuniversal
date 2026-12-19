(function () {
  "use strict";
  var params = new URLSearchParams(location.search);
  var slug = params.get("slug");
  var event = (window.HUSTLBRK_EVENTS || []).filter(function (x) { return x.slug === slug; })[0];
  var root = document.getElementById("co-root");
  document.getElementById("back-link").href = "/hustlbrk/";

  if (!event) {
    root.innerHTML = '<p style="color:#a8a8a8">We couldn’t find that event. <a href="/hustlbrk/" style="color:#fff">Back to HUSTLBRK</a>.</p>';
    return;
  }

  function money(n) { return n === null ? "To be announced" : (n ? "₦" + Number(n).toLocaleString("en-NG") : "Free"); }
  function qtyPrice(n) { return n === null ? null : n * state.qty; }

  var MAX_DRINKS = 2;
  var step = 1;
  var TOTAL_STEPS = 6;
  var state = {
    qty: 1,
    attendees: [{ name: "", email: "", phone: "", food: event.food && event.food[0] ? event.food[0].id : null, drinks: [], allergies: "" }],
    attErr: {},
    attMsg: "",
  };
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function syncAttendeeCount() {
    while (state.attendees.length < state.qty) {
      state.attendees.push({ name: "", email: "", phone: "", food: event.food && event.food[0] ? event.food[0].id : null, drinks: [], allergies: "" });
    }
    while (state.attendees.length > state.qty) state.attendees.pop();
  }

  function optionById(list, id) {
    return (list || []).filter(function (o) { return o.id === id; })[0] || { price: 0, name: "" };
  }

  function optionsByIds(list, ids) {
    return (ids || []).map(function (id) { return optionById(list, id); });
  }

  function computeTotal() {
    if (event.price === null) return null;
    var total = event.price * state.qty;
    state.attendees.forEach(function (a) {
      total += optionById(event.food, a.food).price || 0;
      optionsByIds(event.drinks, a.drinks).forEach(function (d) { total += d.price || 0; });
    });
    return total;
  }

  function stepsHtml() {
    var cells = "";
    for (var i = 1; i <= TOTAL_STEPS; i++) cells += '<div class="co__step' + (i <= step ? " on" : "") + '"></div>';
    return '<div class="co__steps">' + cells + "</div>";
  }

  function render() {
    var html = stepsHtml();
    if (step === 1) html += renderTickets();
    else if (step === 2) html += renderAttendees();
    else if (step === 3) html += renderFood();
    else if (step === 4) html += renderDrinks();
    else if (step === 5) html += renderSummary();
    else if (step === 6) html += renderConfirmation();
    root.innerHTML = html;
    bind();
  }

  function renderTickets() {
    return (
      '<p class="co__eyebrow">Step 1 of ' + TOTAL_STEPS + '</p>' +
      '<h2 class="co__h">Tickets</h2>' +
      '<div style="color:#a8a8a8;margin-bottom:20px;display:flex;flex-direction:column;gap:4px">' +
        '<span>' + event.title + '</span>' +
        '<span>' + money(event.price) + ' per ticket</span>' +
        '<span>' + (event.capacity ? event.spotsLeft + ' spots left' : 'limited spots') + '</span>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:14px">' +
        '<div class="qty">' +
          '<button type="button" id="qty-dec">−</button>' +
          '<span id="qty-val">' + state.qty + '</span>' +
          '<button type="button" id="qty-inc">+</button>' +
        '</div>' +
        '<span style="color:#a8a8a8;font-size:13px">tickets</span>' +
      '</div>' +
      '<div class="sum-row" style="margin-top:20px"><span>Subtotal</span><span>' + money(qtyPrice(event.price)) + '</span></div>' +
      '<div class="co__nav"><button type="button" class="btn" id="next-1" style="flex:1;justify-content:center">Continue</button></div>'
    );
  }

  function fieldCls(i, f) { return "field" + (state.attErr[i + "-" + f] ? " is-no" : ""); }

  function renderAttendees() {
    syncAttendeeCount();
    var blocks = state.attendees.map(function (a, i) {
      return (
        '<div class="attendee-block">' +
          '<h4>Attendee ' + (i + 1) + '</h4>' +
          '<div class="' + fieldCls(i, "name") + '" style="margin-bottom:12px"><label>Full name</label><input data-a="' + i + '" data-f="name" value="' + a.name + '" placeholder="Full name"></div>' +
          '<div class="' + fieldCls(i, "email") + '" style="margin-bottom:12px"><label>Email address</label><input data-a="' + i + '" data-f="email" value="' + a.email + '" placeholder="you@email.com" type="email"></div>' +
          '<div class="' + fieldCls(i, "phone") + '"><label>Phone number</label><input data-a="' + i + '" data-f="phone" value="' + a.phone + '" placeholder="080..." type="tel"></div>' +
        '</div>'
      );
    }).join("");
    return (
      '<p class="co__eyebrow">Step 2 of ' + TOTAL_STEPS + '</p>' +
      '<h2 class="co__h">Attendee information</h2>' +
      blocks +
      '<p id="co-err2"' + (state.attMsg ? "" : " hidden") + ' style="color:#ff6a5c;font-size:13px;margin:-4px 0 16px">' + (state.attMsg || "") + '</p>' +
      '<div class="co__nav"><button class="btn btn--ghost" id="back-2">Back</button><button type="button" class="btn" id="next-2" style="flex:1;justify-content:center">Continue</button></div>'
    );
  }

  function renderOptionStep(title, stepNum, list, field, backId, nextId) {
    if (!list || !list.length) {
      return (
        '<p class="co__eyebrow">Step ' + stepNum + ' of ' + TOTAL_STEPS + '</p>' +
        '<h2 class="co__h">' + title + '</h2>' +
        '<div class="notice">Nothing to choose for this event &mdash; moving on.</div>' +
        '<div class="co__nav"><button class="btn btn--ghost" id="' + backId + '">Back</button><button type="button" class="btn" id="' + nextId + '" style="flex:1;justify-content:center">Continue</button></div>'
      );
    }
    var blocks = state.attendees.map(function (a, i) {
      var opts = list.map(function (o) {
        var sel = a[field] === o.id;
        var thumb = o.img ? '<img class="opt__img" src="' + o.img + '" alt="" loading="lazy">' : '';
        return (
          '<label class="opt' + (sel ? " sel" : "") + '">' +
            '<span class="opt__l">' + thumb + '<span><input type="radio" name="' + field + i + '" data-a="' + i + '" data-f="' + field + '" value="' + o.id + '" ' + (sel ? "checked" : "") + '> ' + o.name + '</span></span>' +
            '<span>' + money(o.price) + '</span>' +
          '</label>'
        );
      }).join("");
      /* Food step only (renderOptionStep's one caller) — a spot to flag any
         allergy so the kitchen knows what to leave out of this attendee's food. */
      var allergyField = field === "food"
        ? '<div class="field" style="margin-top:14px"><label>Allergies? Let us know what to leave out (optional)</label><input data-a="' + i + '" data-f="allergies" value="' + (a.allergies || "").replace(/"/g, "&quot;") + '" placeholder="e.g. peanuts, shellfish — leave blank if none"></div>'
        : "";
      return '<div class="attendee-block"><h4>' + (a.name || "Attendee " + (i + 1)) + '</h4>' + opts + allergyField + '</div>';
    }).join("");
    return (
      '<p class="co__eyebrow">Step ' + stepNum + ' of ' + TOTAL_STEPS + '</p>' +
      '<h2 class="co__h">' + title + '</h2>' +
      blocks +
      '<div class="co__nav"><button class="btn btn--ghost" id="' + backId + '">Back</button><button type="button" class="btn" id="' + nextId + '" style="flex:1;justify-content:center">Continue</button></div>'
    );
  }

  function renderFood() { return renderOptionStep("Food selection", 3, event.food, "food", "back-3", "next-3"); }

  function renderDrinks() {
    var list = event.drinks;
    if (!list || !list.length) {
      return (
        '<p class="co__eyebrow">Step 4 of ' + TOTAL_STEPS + '</p>' +
        '<h2 class="co__h">Drinks selection</h2>' +
        '<div class="notice">Nothing to choose for this event &mdash; moving on.</div>' +
        '<div class="co__nav"><button class="btn btn--ghost" id="back-4">Back</button><button type="button" class="btn" id="next-4" style="flex:1;justify-content:center">Continue</button></div>'
      );
    }
    var blocks = state.attendees.map(function (a, i) {
      var opts = list.map(function (o) {
        var sel = a.drinks.indexOf(o.id) !== -1;
        var disabled = !sel && a.drinks.length >= MAX_DRINKS;
        var thumb = o.img ? '<img class="opt__img" src="' + o.img + '" alt="" loading="lazy">' : '';
        return (
          '<label class="opt' + (sel ? " sel" : "") + (disabled ? " opt--disabled" : "") + '">' +
            '<span class="opt__l">' + thumb + '<span><input type="checkbox" data-a="' + i + '" data-f="drinks" value="' + o.id + '" ' + (sel ? "checked" : "") + (disabled ? " disabled" : "") + '> ' + o.name + '</span></span>' +
            '<span>' + money(o.price) + '</span>' +
          '</label>'
        );
      }).join("");
      return '<div class="attendee-block"><h4>' + (a.name || "Attendee " + (i + 1)) + '</h4><p style="margin:0 0 10px;font-size:12.5px;color:#8a8a8a">Pick up to ' + MAX_DRINKS + ' (' + a.drinks.length + '/' + MAX_DRINKS + ' selected)</p>' + opts + '</div>';
    }).join("");
    return (
      '<p class="co__eyebrow">Step 4 of ' + TOTAL_STEPS + '</p>' +
      '<h2 class="co__h">Drinks selection</h2>' +
      blocks +
      '<div class="co__nav"><button class="btn btn--ghost" id="back-4">Back</button><button type="button" class="btn" id="next-4" style="flex:1;justify-content:center">Continue</button></div>'
    );
  }

  function renderSummary() {
    var rows = '<div class="sum-row"><span>' + event.title + ' &middot; ' + state.qty + ' ticket' + (state.qty > 1 ? "s" : "") + '</span><span>' + money(qtyPrice(event.price)) + '</span></div>';
    state.attendees.forEach(function (a, i) {
      var f = optionById(event.food, a.food);
      var ds = optionsByIds(event.drinks, a.drinks);
      var drinkNames = ds.length ? ds.map(function (d) { return d.name; }).join(", ") : "no drinks";
      var drinksTotal = ds.reduce(function (sum, d) { return sum + (d.price || 0); }, 0);
      rows += '<div class="sum-row"><span>' + (a.name || "Attendee " + (i + 1)) + ' &mdash; ' + (f.name || "no food") + ', ' + drinkNames + (a.allergies && a.allergies.trim() ? ' &mdash; allergic to ' + a.allergies.trim() : '') + '</span><span>' + money((f.price || 0) + drinksTotal) + '</span></div>';
    });
    return (
      '<p class="co__eyebrow">Step 5 of ' + TOTAL_STEPS + '</p>' +
      '<h2 class="co__h">Order summary</h2>' +
      '<div style="border:1px solid #1a1a1a;border-radius:2px;padding:16px 18px">' +
        rows +
        '<div class="sum-total"><span>Total</span><span>' + money(computeTotal()) + '</span></div>' +
      '</div>' +
      '<p id="co-err" hidden style="color:#ff6a5c;font-size:13px;margin-top:14px"></p>' +
      '<div class="co__nav"><button class="btn btn--ghost" id="back-5">Back</button><button type="button" class="btn" id="next-5" style="flex:1;justify-content:center">Submit registration</button></div>'
    );
  }

  function renderConfirmation() {
    return (
      '<div class="confirm-box">' +
        '<div class="big">Registration received</div>' +
        '<p style="color:#a8a8a8;max-width:420px;margin:0 auto 18px">We’ve got ' + state.qty + ' spot' + (state.qty > 1 ? "s" : "") + ' held for ' + event.title + '. HUSTLBRK will reach out by email or phone shortly to confirm and arrange payment — no charge has been made yet.</p>' +
        '<a class="btn" href="/hustlbrk/">Back to HUSTLBRK</a>' +
      '</div>'
    );
  }

  var W3F_KEY = "c45f617c-f3f2-4caa-93cf-5d49e2cece46";

  function submitRegistration() {
    var btn = document.getElementById("next-5");
    var back = document.getElementById("back-5");
    var err = document.getElementById("co-err");
    err.hidden = true;

    var missing = state.attendees.some(function (a) { return !a.name.trim() || !a.email.trim() || !a.phone.trim(); });
    if (missing) {
      err.textContent = "Every attendee needs a name, email and phone number — go back to step 2 to fill these in.";
      err.hidden = false;
      return;
    }

    btn.textContent = "Sending…";
    btn.style.opacity = ".6";
    back.disabled = true;

    var data = {
      access_key: W3F_KEY,
      subject: "NEW HUSTLBRK REGISTRATION — " + event.title,
      from_name: "HUSTLBRK — blaccuniversal.com/hustlbrk",
      event: event.title,
      event_date: event.date + " " + (event.time || ""),
      venue: event.venue || "",
      tickets: String(state.qty),
      total: money(computeTotal()),
      page: location.href,
    };
    state.attendees.forEach(function (a, i) {
      var f = optionById(event.food, a.food);
      var ds = optionsByIds(event.drinks, a.drinks);
      var n = i + 1;
      data["attendee_" + n + "_name"] = a.name.trim();
      data["attendee_" + n + "_email"] = a.email.trim();
      data["attendee_" + n + "_phone"] = a.phone.trim();
      if (event.food && event.food.length) {
        data["attendee_" + n + "_food"] = f.name || "—";
        data["attendee_" + n + "_allergies"] = (a.allergies || "").trim() || "None stated";
      }
      if (event.drinks && event.drinks.length) data["attendee_" + n + "_drinks"] = ds.length ? ds.map(function (d) { return d.name; }).join(", ") : "—";
    });

    fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data),
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.success) throw 0;
        step = 6;
        render();
        window.scrollTo(0, 0);
      })
      .catch(function () {
        btn.textContent = "Submit registration";
        btn.style.opacity = "";
        back.disabled = false;
        err.textContent = "Couldn’t send your registration. Check your connection and try again — nothing you entered has been lost.";
        err.hidden = false;
      });
  }

  function bind() {
    var qtyDec = document.getElementById("qty-dec");
    var qtyInc = document.getElementById("qty-inc");
    if (qtyDec) qtyDec.addEventListener("click", function () { if (state.qty > 1) { state.qty--; render(); } });
    if (qtyInc) qtyInc.addEventListener("click", function () { if (state.qty < event.spotsLeft) { state.qty++; render(); } });

    Array.prototype.forEach.call(root.querySelectorAll("input[data-a]"), function (inp) {
      inp.addEventListener("input", function () {
        if (inp.type === "radio" || inp.type === "checkbox") return;
        var i = Number(inp.getAttribute("data-a"));
        var f = inp.getAttribute("data-f");
        state.attendees[i][f] = inp.value;
        /* clear that field's red state the moment it looks valid again,
           without a full re-render (keeps the cursor where it was) */
        if (state.attErr[i + "-" + f]) {
          var nowOk = f === "email" ? EMAIL_RE.test(inp.value.trim()) : !!inp.value.trim();
          if (nowOk) {
            delete state.attErr[i + "-" + f];
            inp.closest(".field").classList.remove("is-no");
            if (!Object.keys(state.attErr).length) {
              var m = document.getElementById("co-err2");
              if (m) m.hidden = true;
            }
          }
        }
      });
      inp.addEventListener("change", function () {
        var i = Number(inp.getAttribute("data-a"));
        var f = inp.getAttribute("data-f");
        if (inp.type === "radio") {
          state.attendees[i][f] = inp.value;
          render();
        } else if (inp.type === "checkbox" && f === "drinks") {
          var list = state.attendees[i].drinks;
          var idx = list.indexOf(inp.value);
          if (inp.checked) {
            if (idx === -1 && list.length < MAX_DRINKS) list.push(inp.value);
          } else if (idx !== -1) {
            list.splice(idx, 1);
          }
          render();
        }
      });
    });

    var map = { "next-1": 2, "back-2": 1, "back-3": 2, "next-3": 4, "back-4": 3, "next-4": 5, "back-5": 4 };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("click", function () { step = map[id]; render(); window.scrollTo(0, 0); });
    });

    var next2 = document.getElementById("next-2");
    if (next2) next2.addEventListener("click", function () {
      state.attErr = {};
      state.attendees.forEach(function (a, i) {
        if (!a.name.trim()) state.attErr[i + "-name"] = true;
        if (!a.email.trim() || !EMAIL_RE.test(a.email.trim())) state.attErr[i + "-email"] = true;
        if (!a.phone.trim()) state.attErr[i + "-phone"] = true;
      });
      if (Object.keys(state.attErr).length) {
        state.attMsg = state.attendees.length > 1
          ? "Every attendee needs a full name, a valid email and a phone number before you can continue."
          : "Fill in your full name, a valid email and a phone number before you can continue.";
        render();
        window.scrollTo(0, 0);
        var firstBad = root.querySelector(".field.is-no input");
        if (firstBad) firstBad.focus();
        return;
      }
      state.attMsg = "";
      step = 3; render(); window.scrollTo(0, 0);
    });

    var next5 = document.getElementById("next-5");
    if (next5) next5.addEventListener("click", submitRegistration);
  }

  render();
})();
