/* HUSTLBRK — category grid, calendar, featured experiences and gallery.
   Reads window.HUSTLBRK_CATEGORIES / HUSTLBRK_EVENTS / HUSTLBRK_GALLERY
   from hustlbrk-data.js (clearly-labelled demo data, see that file). */
(function () {
  "use strict";

  var ICONS = {
    parties: '<path d="M12 3v4M12 17v4M4 12h3M17 12h3M6.5 6.5l2 2M15.5 15.5l2 2M17.5 6.5l-2 2M8.5 15.5l-2 2"/>',
    barstool: '<path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3z"/><path d="M7 11a5 5 0 0 0 10 0"/><path d="M12 16v4"/><path d="M9 20h6"/>',
    escapes: '<path d="M3 17h18"/><circle cx="12" cy="10" r="3.4"/><path d="M12 4.2v1.6M6.2 10H4.6M19.4 10h-1.6M7.8 5.8l1.1 1.1M15.1 6.9l1.1-1.1"/>',
    adventures: '<path d="M3 18l6-10 4 6 2-3 6 7H3z"/>',
    chill: '<path d="M15.5 4.5a7.5 7.5 0 1 0 4 13 8.5 8.5 0 0 1-4-13z"/><path d="M19 4.3l.4 1.2 1.2.4-1.2.4-.4 1.2-.4-1.2-1.2-.4 1.2-.4z"/>',
    trifecta: '<circle cx="9" cy="9" r="4.2"/><circle cx="15" cy="9" r="4.2"/><circle cx="12" cy="15" r="4.2"/>',
  };
  function icon(slug) {
    return '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[slug] || "") + "</svg>";
  }

  var CATS = window.HUSTLBRK_CATEGORIES || [];
  var EVENTS = window.HUSTLBRK_EVENTS || [];
  var GALLERY = window.HUSTLBRK_GALLERY || [];

  function money(n) { return n === null ? "To be announced" : (n ? "₦" + Number(n).toLocaleString("en-NG") : "Free"); }
  function catName(slug) { var c = CATS.filter(function (x) { return x.slug === slug; })[0]; return c ? c.name : slug; }
  function statusLabel(s) { return { upcoming: "Open for registration", soldout: "Sold out", cancelled: "Cancelled", completed: "Completed" }[s] || s; }
  function fmtDate(iso) { return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }

  /* share row: X / WhatsApp / copy-link, same pattern used on the blog and
     on the standalone event page — every event's canonical shareable URL
     is its page at /hustlbrk/events/?slug=<slug>, whether opened from here
     (a popup) or there (a real page). */
  var SH = {
    x: ['Share on X', '<path fill="currentColor" stroke="none" transform="translate(2.4 2.4) scale(.8)" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>'],
    whatsapp: ['Share on WhatsApp', '<path d="M3.5 20.5l1.2-4.1a8.6 8.6 0 1 1 3.3 3.1z"/><path d="M9.2 8.6c.2 2.9 2.6 5.3 5.5 5.6l1.1-1.2-1.8-1-.8.7a4.4 4.4 0 0 1-2.4-2.4l.7-.8-1-1.8z"/>'],
    copy: ['Copy link', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>']
  };
  function eventUrl(slug) { return location.origin + "/hustlbrk/events/?slug=" + slug; }
  function shareHtml(url, title) {
    var u = encodeURIComponent(url), t = encodeURIComponent(title);
    var href = { x: "https://x.com/intent/post?text=" + t + "&url=" + u, whatsapp: "https://wa.me/?text=" + t + "%20" + u };
    var out = [];
    Object.keys(SH).forEach(function (k) {
      var lab = SH[k][0], path = SH[k][1];
      var svg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + "</svg>";
      out.push(k === "copy"
        ? '<button class="hb-share__b" type="button" data-copy="' + url.replace(/"/g, "&quot;") + '" aria-label="' + lab + '">' + svg + "</button>"
        : '<a class="hb-share__b" href="' + href[k] + '" target="_blank" rel="noopener" aria-label="' + lab + '">' + svg + "</a>");
    });
    return '<p class="mk-act__k">Share</p><div class="hb-share" aria-label="Share">' + out.join("") + '<span class="hb-share__ok" role="status" hidden>Link copied</span></div>';
  }
  /* registration-deadline countdown — live, ticking every second. The modal
     is reused across openEventModal() calls, so any running interval from a
     previously-opened event is cleared before a new one starts. */
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function fmtDeadline(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) + " · " +
      d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true });
  }
  function countdownHtml(iso) {
    return '<div class="hb-cd" data-cd="' + Date.parse(iso) + '">' +
      '<div><b data-cdv="d">00</b><small>Days</small></div>' +
      '<div><b data-cdv="h">00</b><small>Hrs</small></div>' +
      '<div><b data-cdv="m">00</b><small>Mins</small></div>' +
      '<div><b data-cdv="s">00</b><small>Secs</small></div>' +
    '</div>';
  }
  var activeCd = [];
  function wireCountdown(root) {
    activeCd.forEach(clearInterval); activeCd = [];
    Array.prototype.forEach.call(root.querySelectorAll("[data-cd]"), function (box) {
      var target = Number(box.getAttribute("data-cd"));
      var iv = setInterval(draw, 1000);
      activeCd.push(iv);
      function draw() {
        var t = target - Date.now();
        if (t <= 0) {
          clearInterval(iv);
          box.className = "hb-cd hb-cd--closed";
          box.innerHTML = '<div style="grid-column:1/-1"><b style="font-size:15px;font-weight:600">Registration has closed</b></div>';
          return;
        }
        var s = Math.floor(t / 1000);
        box.querySelector('[data-cdv="d"]').textContent = pad2(Math.floor(s / 86400));
        box.querySelector('[data-cdv="h"]').textContent = pad2(Math.floor(s % 86400 / 3600));
        box.querySelector('[data-cdv="m"]').textContent = pad2(Math.floor(s % 3600 / 60));
        box.querySelector('[data-cdv="s"]').textContent = pad2(s % 60);
      }
      draw();
    });
  }
  function wireShare(root) {
    Array.prototype.forEach.call(root.querySelectorAll("[data-copy]"), function (b) {
      b.addEventListener("click", function () {
        var ok = b.parentNode.querySelector(".hb-share__ok"), url = b.getAttribute("data-copy");
        var done = function () { if (!ok) return; ok.hidden = false; clearTimeout(b._t); b._t = setTimeout(function () { ok.hidden = true; }, 1800); };
        if (navigator.share && matchMedia("(hover:none)").matches) { navigator.share({ title: document.title, url: url }).catch(function () {}); return; }
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, done); else prompt("Copy this link", url);
      });
    });
  }

  /* ---------- event popup (tapping an event opens this instead of a new page) ---------- */
  var evModal = document.getElementById("ev-modal");
  function openEventModal(slug) {
    var e = EVENTS.filter(function (x) { return x.slug === slug; })[0];
    if (!e || !evModal) return;
    document.getElementById("evm-cat").textContent = catName(e.category);
    document.getElementById("evm-title").textContent = e.title;
    var canRegister = e.status === "upcoming" && e.spotsLeft > 0;
    var cta = canRegister
      ? '<a class="mk-live" href="/hustlbrk/checkout/?slug=' + e.slug + '"><span class="mk-live__dot"></span><span class="mk-live__t"><small>' + statusLabel(e.status) + '</small><b>Register now</b></span><span class="mk-live__go"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></a>'
      : '<span class="mk-live mk-live--soon"><span class="mk-live__t"><small>' + statusLabel(e.status) + '</small><b>Registration unavailable</b></span></span>';
    var evmBody = document.getElementById("evm-body");
    evmBody.innerHTML =
      (e.img ? '<span class="hb-evm__img"><img src="' + e.img + '" alt="" loading="lazy"></span>' : '') +
      '<p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#c9c9c9">' + e.description + '</p>' +
      (e.includes && e.includes.length
        ? '<div><p class="mk-act__k" style="margin-top:0">What’s included</p><ul style="margin:10px 0 20px;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-size:14.5px;color:#cfcfcf">' + e.includes.map(function (i) { return '<li>— ' + i + "</li>"; }).join("") + '</ul></div>'
        : '') +
      '<div class="mk-act">' +
        cta +
        '<p class="mk-act__k">Price</p><p style="margin:0;font-size:20px">' + money(e.price) + ' <span style="font-size:13px;color:#8a8a8a">per ticket</span></p>' +
        '<p class="mk-act__k">Date &amp; time</p><p style="margin:0;color:#cfcfcf">' + fmtDate(e.date) + ' · ' + e.time + '</p>' +
        '<p class="mk-act__k">Venue</p><p style="margin:0;color:#cfcfcf">' + e.venue + '</p>' +
        '<p class="mk-act__k">Spots left</p><p style="margin:0;color:#cfcfcf">' + (e.capacity ? e.spotsLeft + " of " + e.capacity : "—") + '</p>' +
        '<p class="mk-act__k">Registration closes</p>' +
        (e.deadline
          ? '<p style="margin:0 0 10px;color:#cfcfcf">' + fmtDeadline(e.deadline) + '</p>' + countdownHtml(e.deadline)
          : '<p style="margin:0;color:#cfcfcf">—</p>') +
        shareHtml(eventUrl(e.slug), e.title + " — HUSTLBRK") +
      '</div>';
    wireShare(evmBody);
    wireCountdown(evmBody);
    evModal.hidden = false;
  }
  function closeEventModal() { evModal.hidden = true; activeCd.forEach(clearInterval); activeCd = []; }
  var evmClose = document.getElementById("evm-close");
  if (evmClose) evmClose.addEventListener("click", closeEventModal);
  if (evModal) evModal.addEventListener("click", function (e) { if (e.target === evModal) closeEventModal(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && evModal && !evModal.hidden) closeEventModal(); });

  /* ---------- category popup (tapping a category shows what it's about and,
     if any, the dates fixed for it) ---------- */
  var catModal = document.getElementById("cat-modal");
  function openCatModal(slug) {
    var c = CATS.filter(function (x) { return x.slug === slug; })[0];
    if (!c || !catModal) return;
    document.getElementById("catm-title").textContent = c.name;
    var upcoming = EVENTS.filter(function (e) { return e.category === slug; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    var datesHtml = upcoming.length
      ? '<p class="mk-act__k" style="margin-top:0">Dates fixed so far</p><ul style="margin:10px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px">' +
        upcoming.map(function (e) {
          return '<li><a href="#" data-ev-slug="' + e.slug + '" style="display:block;color:#fff;text-decoration:none"><b style="font-weight:500">' + e.title + '</b><br><span style="color:#9a9a9a;font-size:13.5px">' + fmtDate(e.date) + '</span></a></li>';
        }).join("") +
        '</ul>'
      : '<p class="mk-act__k" style="margin-top:0">Dates</p><p style="margin:0;color:#8a8a8a">Nothing fixed for this one yet — check back, or see the full calendar below.</p>';
    document.getElementById("catm-body").innerHTML =
      '<p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#c9c9c9">' + c.blurb + '</p>' +
      datesHtml;
    catModal.hidden = false;
    Array.prototype.forEach.call(document.getElementById("catm-body").querySelectorAll("[data-ev-slug]"), function (a) {
      a.addEventListener("click", function (ev) { ev.preventDefault(); catModal.hidden = true; openEventModal(a.getAttribute("data-ev-slug")); });
    });
  }
  var catmClose = document.getElementById("catm-close");
  if (catmClose) catmClose.addEventListener("click", function () { catModal.hidden = true; });
  if (catModal) catModal.addEventListener("click", function (e) { if (e.target === catModal) catModal.hidden = true; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && catModal && !catModal.hidden) catModal.hidden = true; });

  /* ---------- categories ---------- */
  var catGrid = document.getElementById("cat-grid");
  if (catGrid) {
    catGrid.innerHTML = CATS.map(function (c) {
      var media = c.img
        ? '<img src="' + c.img + '" alt="" loading="lazy">' +
          '<span class="hb-cat hb-cat--ph"><span class="hb-cat__icon">' + icon(c.slug) + '</span><span class="hb-cat__name">' + c.name + "</span></span>"
        : '<span class="hb-cat"><span class="hb-cat__icon">' + icon(c.slug) + '</span><span class="hb-cat__name">' + c.name + "</span></span>";
      return (
        '<a class="shop-card" href="#" data-cat-slug="' + c.slug + '">' +
          '<span class="shop-card__img shop-card__img--sq">' + media + "</span>" +
          '<span class="shop-card__meta">' + c.blurb + "</span>" +
        "</a>"
      );
    }).join("");
    Array.prototype.forEach.call(catGrid.querySelectorAll("[data-cat-slug]"), function (a) {
      a.addEventListener("click", function (ev) { ev.preventDefault(); openCatModal(a.getAttribute("data-cat-slug")); });
    });

    /* Auto-advance the category row every 5s, looping back to the start.
       Paused while the person is actively scrolling/touching it, and
       resumed a couple of seconds after they stop. */
    var catAuto = null;
    function catCardStep() {
      var card = catGrid.querySelector(".shop-card");
      if (!card) return 0;
      return card.getBoundingClientRect().width + parseFloat(getComputedStyle(catGrid).gap || 14);
    }
    function catStep() {
      var step = catCardStep();
      if (!step) return;
      var atEnd = catGrid.scrollLeft + catGrid.clientWidth >= catGrid.scrollWidth - 2;
      catGrid.scrollTo({ left: atEnd ? 0 : catGrid.scrollLeft + step, behavior: "smooth" });
    }
    function catStepBack() {
      var step = catCardStep();
      if (!step) return;
      var atStart = catGrid.scrollLeft <= 2;
      catGrid.scrollTo({ left: atStart ? catGrid.scrollWidth : catGrid.scrollLeft - step, behavior: "smooth" });
    }
    function catAutoStart() { catAuto = setInterval(catStep, 5000); }
    function catAutoStop() { clearInterval(catAuto); catAuto = null; }
    var catResumeTimer;
    function catPauseThenResume() {
      catAutoStop();
      clearTimeout(catResumeTimer);
      catResumeTimer = setTimeout(catAutoStart, 4000);
    }
    catGrid.addEventListener("pointerdown", catPauseThenResume);
    catGrid.addEventListener("touchstart", catPauseThenResume, { passive: true });
    catGrid.addEventListener("wheel", catPauseThenResume, { passive: true });
    var catPrevBtn = document.getElementById("cat-prev");
    var catNextBtn = document.getElementById("cat-next");
    if (catPrevBtn) catPrevBtn.addEventListener("click", function () { catPauseThenResume(); catStepBack(); });
    if (catNextBtn) catNextBtn.addEventListener("click", function () { catPauseThenResume(); catStep(); });
    catAutoStart();
  }

  /* ---------- calendar ---------- */
  var calMonthEl = document.getElementById("cal-month");
  var calGridEl = document.getElementById("cal-grid");
  var calSelLabel = document.getElementById("cal-sel-label");
  var calListEl = document.getElementById("cal-list");
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  if (calMonthEl && calGridEl) {
    var today = new Date();
    var todayStr = today.toISOString().slice(0, 10);

    function eventsOn(dateStr) {
      return EVENTS.filter(function (e) { return e.date === dateStr; }).sort(function (a, b) { return (a.time || "").localeCompare(b.time || ""); });
    }

    /* Only ever pre-select a date that actually has something on it: today if
       it has an event, otherwise the nearest upcoming event, otherwise the
       most recent past one. If there are no events at all, nothing is selected. */
    function nearestEventDate() {
      var dates = EVENTS.map(function (e) { return e.date; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
      if (!dates.length) return null;
      var upcoming = dates.filter(function (d) { return d >= todayStr; });
      return upcoming.length ? upcoming[0] : dates[dates.length - 1];
    }

    var selectedDate = eventsOn(todayStr).length ? todayStr : nearestEventDate();
    var initial = selectedDate ? new Date(selectedDate + "T00:00:00") : today;
    var view = { y: initial.getFullYear(), m: initial.getMonth() };

    /* The calendar has nothing before December 2026, so browsing earlier
       months is pointless — floor navigation there. */
    var MIN_Y = 2026, MIN_M = 11;
    if (view.y < MIN_Y || (view.y === MIN_Y && view.m < MIN_M)) { view.y = MIN_Y; view.m = MIN_M; }
    var calPrevBtn = document.getElementById("cal-prev");

    function renderCalendar() {
      calMonthEl.textContent = MONTHS[view.m] + " " + view.y;
      var atMin = view.y === MIN_Y && view.m === MIN_M;
      calPrevBtn.disabled = atMin;
      calPrevBtn.classList.toggle("cal__navbtn--off", atMin);
      var first = new Date(view.y, view.m, 1);
      var startDow = first.getDay();
      var daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
      var cells = "";
      for (var i = 0; i < startDow; i++) cells += '<div class="cal__day cal__day--pad"></div>';
      for (var d = 1; d <= daysInMonth; d++) {
        var dateStr = view.y + "-" + String(view.m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
        var has = eventsOn(dateStr).length > 0;
        var sel = has && dateStr === selectedDate;
        cells += '<div class="cal__day' + (has ? " cal__day--has" : "") + (sel ? " cal__day--sel" : "") + '" data-date="' + dateStr + '">' + d + (has ? '<span class="cal__dot"></span>' : "") + "</div>";
      }
      calGridEl.innerHTML = cells;
      Array.prototype.forEach.call(calGridEl.querySelectorAll(".cal__day--has"), function (el) {
        el.addEventListener("click", function () { selectedDate = el.getAttribute("data-date"); renderCalendar(); renderDayList(); });
      });
      renderDayList();
    }

    function renderDayList() {
      if (!selectedDate) {
        calSelLabel.textContent = "";
        calListEl.innerHTML = '<div class="cal__empty">Nothing scheduled yet. Pick a highlighted date on the calendar.</div>';
        return;
      }
      var d = new Date(selectedDate + "T00:00:00");
      calSelLabel.textContent = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
      var evs = eventsOn(selectedDate);
      if (!evs.length) {
        calListEl.innerHTML = '<div class="cal__empty">Nothing scheduled this day. Pick a highlighted date on the calendar.</div>';
        return;
      }
      calListEl.innerHTML = evs.map(function (e) {
        return (
          '<a class="ev" href="#" data-ev-slug="' + e.slug + '">' +
            '<span class="ev__body"><span class="ev__title">' + e.title + '</span><span class="ev__meta">' + e.time + " · " + catName(e.category) + " · " + money(e.price) + "</span></span>" +
            '<span class="ev__status ev__status--' + e.status + '">' + e.status + "</span>" +
          "</a>"
        );
      }).join("");
      Array.prototype.forEach.call(calListEl.querySelectorAll("[data-ev-slug]"), function (a) {
        a.addEventListener("click", function (ev) { ev.preventDefault(); openEventModal(a.getAttribute("data-ev-slug")); });
      });
    }

    calPrevBtn.addEventListener("click", function () {
      if (view.y === MIN_Y && view.m === MIN_M) return;
      view.m--; if (view.m < 0) { view.m = 11; view.y--; }
      renderCalendar();
    });
    document.getElementById("cal-next").addEventListener("click", function () { view.m++; if (view.m > 11) { view.m = 0; view.y++; } renderCalendar(); });
    renderCalendar();
  }

  /* ---------- featured experiences ---------- */
  var featGrid = document.getElementById("feat-grid");
  if (featGrid) {
    var featured = EVENTS.filter(function (e) { return e.featured; });
    var featSection = document.getElementById("featured");
    if (!featured.length) { if (featSection) featSection.hidden = true; }
    featGrid.style.gridTemplateColumns = "repeat(auto-fit,minmax(280px,1fr))";
    featGrid.innerHTML = featured.map(function (e) {
      var tag = e.category === "barstool" ? "Annual flagship" : "Quarterly signature";
      return (
        '<a class="hb-feat" href="#" data-ev-slug="' + e.slug + '">' +
          '<span class="hb-feat__tag">' + tag + "</span>" +
          "<h3>" + e.title + "</h3>" +
          "<p>" + e.description + "</p>" +
        "</a>"
      );
    }).join("");
    Array.prototype.forEach.call(featGrid.querySelectorAll("[data-ev-slug]"), function (a) {
      a.addEventListener("click", function (ev) { ev.preventDefault(); openEventModal(a.getAttribute("data-ev-slug")); });
    });
  }

  /* ---------- gallery ---------- */
  var galGrid = document.getElementById("gal-grid");
  var galShown = 6;
  function renderGallery() {
    if (!galGrid) return;
    var gallerySection = document.getElementById("gallery");
    if (!GALLERY.length) { if (gallerySection) gallerySection.hidden = true; return; }
    galGrid.innerHTML = GALLERY.slice(0, galShown).map(function (g, i) {
      return (
        '<button class="shop-card" type="button" style="text-align:left;border:0;background:none;padding:0;font:inherit;color:inherit" data-gal="' + i + '">' +
          '<span class="shop-card__img shop-card__img--sq"><span class="hb-cat" style="justify-content:flex-end"><span class="shop-card__meta" style="position:relative;z-index:1">' + g.title + "<br>" + g.date + "</span></span></span>" +
        "</button>"
      );
    }).join("");
    Array.prototype.forEach.call(galGrid.querySelectorAll("[data-gal]"), function (btn) {
      btn.addEventListener("click", function () { openLightbox(GALLERY[Number(btn.getAttribute("data-gal"))]); });
    });
    var moreWrap = document.getElementById("gal-more-wrap");
    if (moreWrap) moreWrap.hidden = galShown >= GALLERY.length;
  }
  var galMoreBtn = document.getElementById("gal-more");
  if (galMoreBtn) galMoreBtn.addEventListener("click", function () { galShown += 6; renderGallery(); });
  renderGallery();

  var lightbox = document.getElementById("lightbox");
  function openLightbox(g) {
    if (!lightbox) return;
    document.getElementById("lightbox-eyebrow").textContent = g.date;
    document.getElementById("lightbox-title").textContent = g.title;
    document.getElementById("lightbox-body").textContent = g.photos + " demo photo placeholder" + (g.photos === 1 ? "" : "s") + " from this event would appear here once real photographs are uploaded.";
    lightbox.hidden = false;
  }
  var lbClose = document.getElementById("lightbox-close");
  if (lbClose) lbClose.addEventListener("click", function () { lightbox.hidden = true; });
  if (lightbox) lightbox.addEventListener("click", function (e) { if (e.target === lightbox) lightbox.hidden = true; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && lightbox && !lightbox.hidden) lightbox.hidden = true; });
})();
