(function () {
  "use strict";
  var CATS = window.HUSTLBRK_CATEGORIES || [];
  var EVENTS = window.HUSTLBRK_EVENTS || [];
  var GALLERY = window.HUSTLBRK_GALLERY || [];
  var catBy = {};
  CATS.forEach(function (c) { catBy[c.slug] = c; });

  function money(n) {
    if (!n) return "Free";
    return "₦" + Number(n).toLocaleString("en-NG");
  }
  function catColor(slug) {
    return "var(--cat-" + slug + ")";
  }
  function fmtDate(iso) {
    var d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  // ---- Categories grid ----
  var catGrid = document.getElementById("cat-grid");
  if (catGrid) {
    catGrid.innerHTML = CATS.map(function (c) {
      return (
        '<a class="cat" style="--cat-c:' + catColor(c.slug) + '" href="#events" data-cat="' + c.slug + '">' +
        '<svg class="cat__go" width="18" height="18"><use href="#i-arrow"/></svg>' +
        '<span class="cat__dot"></span>' +
        '<span class="cat__name">' + c.name + '</span>' +
        '<span class="cat__blurb">' + c.blurb + '</span>' +
        "</a>"
      );
    }).join("");
  }

  // footer categories
  var ftCats = document.getElementById("ft-cats");
  if (ftCats) {
    ftCats.innerHTML = CATS.map(function (c) {
      return '<li><a href="#experiences">' + c.name + "</a></li>";
    }).join("");
  }

  // ---- Calendar ----
  var today = new Date();
  var viewYear = today.getFullYear();
  var viewMonth = today.getMonth();
  var selectedDate = today.toISOString().slice(0, 10);

  var eventsByDate = {};
  EVENTS.forEach(function (e) {
    (eventsByDate[e.date] = eventsByDate[e.date] || []).push(e);
  });

  var monthLabel = document.getElementById("cal-month");
  var calGrid = document.getElementById("cal-grid");
  var selLabel = document.getElementById("cal-sel-label");
  var calList = document.getElementById("cal-list");

  function pad(iso) { return iso; }

  function renderCalendar() {
    var first = new Date(viewYear, viewMonth, 1);
    var startDow = first.getDay();
    var daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    monthLabel.textContent = first.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

    var cells = [];
    for (var i = 0; i < startDow; i++) cells.push('<div class="cal__day cal__day--pad">-</div>');
    for (var d = 1; d <= daysInMonth; d++) {
      var mm = String(viewMonth + 1).padStart(2, "0");
      var dd = String(d).padStart(2, "0");
      var iso = viewYear + "-" + mm + "-" + dd;
      var has = !!eventsByDate[iso];
      var sel = iso === selectedDate;
      cells.push(
        '<button type="button" class="cal__day' + (has ? " cal__day--has" : "") + (sel ? " cal__day--sel" : "") + '" data-date="' + iso + '">' +
        d + (has ? '<span class="cal__dot"></span>' : "") +
        "</button>"
      );
    }
    calGrid.innerHTML = cells.join("");
    Array.prototype.forEach.call(calGrid.querySelectorAll(".cal__day--has"), function (btn) {
      btn.addEventListener("click", function () {
        selectedDate = btn.getAttribute("data-date");
        renderCalendar();
        renderDayList();
      });
    });
  }

  function statusLabel(s) {
    return { upcoming: "Upcoming", soldout: "Sold out", cancelled: "Cancelled", completed: "Completed" }[s] || s;
  }

  function renderDayList() {
    selLabel.textContent = new Date(selectedDate + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
    var list = (eventsByDate[selectedDate] || []).slice().sort(function (a, b) { return a.time.localeCompare(b.time); });
    if (!list.length) {
      calList.innerHTML = '<div class="cal__empty">Nothing scheduled this day. Pick a highlighted date on the calendar.</div>';
      return;
    }
    calList.innerHTML = list.map(function (e) {
      var cat = catBy[e.category] || {};
      return (
        '<a class="ev" href="/hustlbrk/events/?slug=' + e.slug + '">' +
        '<span class="ev__thumb" style="--cat-c:' + catColor(e.category) + '"></span>' +
        '<span class="ev__body">' +
        '<span class="ev__title">' + e.title + "</span>" +
        '<span class="ev__meta">' + e.time + " &middot; " + e.venue + " &middot; " + money(e.price) + "</span>" +
        "</span>" +
        '<span class="ev__status ev__status--' + e.status + '">' + statusLabel(e.status) + "</span>" +
        "</a>"
      );
    }).join("");
  }

  var prevBtn = document.getElementById("cal-prev");
  var nextBtn = document.getElementById("cal-next");
  if (prevBtn) prevBtn.addEventListener("click", function () {
    viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    renderCalendar();
  });
  if (nextBtn) nextBtn.addEventListener("click", function () {
    viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    renderCalendar();
  });
  if (monthLabel) { renderCalendar(); renderDayList(); }

  // ---- Featured ----
  var featGrid = document.getElementById("feat-grid");
  if (featGrid) {
    var featured = EVENTS.filter(function (e) { return e.featured; });
    featGrid.innerHTML = featured.map(function (e) {
      var cls = e.category === "barstool" ? "feat feat--barstool" : "feat feat--trifecta";
      return (
        '<a class="' + cls + '" href="/hustlbrk/events/?slug=' + e.slug + '">' +
        '<span class="feat__tag">' + (e.category === "barstool" ? "Annual flagship" : "Quarterly signature") + "</span>" +
        '<h3 class="feat__t">' + e.title + "</h3>" +
        '<p class="feat__p">' + e.description + "</p>" +
        '<span class="pill pill--flare" style="width:max-content">See details <svg width="14" height="14"><use href="#i-arrow"/></svg></span>' +
        "</a>"
      );
    }).join("");
  }

  // ---- Gallery ----
  var galGrid = document.getElementById("gal-grid");
  var galShown = 4;
  function renderGallery() {
    galGrid.innerHTML = GALLERY.slice(0, galShown).map(function (a) {
      return (
        '<div class="gal-tile" data-event="' + a.event + '" style="--cat-c:var(--flare)">' +
        "<span>" + a.title + " &middot; " + fmtDate(a.date) + "</span>" +
        "</div>"
      );
    }).join("");
    Array.prototype.forEach.call(galGrid.querySelectorAll(".gal-tile"), function (tile) {
      tile.addEventListener("click", function () { openLightbox(tile.getAttribute("data-event")); });
    });
  }
  if (galGrid) renderGallery();
  var galMoreBtn = document.getElementById("gal-more-btn");
  if (galMoreBtn) galMoreBtn.addEventListener("click", function (ev) {
    ev.preventDefault();
    galShown += 4;
    renderGallery();
    if (galShown >= GALLERY.length) galMoreBtn.style.display = "none";
  });

  // ---- Lightbox ----
  var lightbox = document.getElementById("lightbox");
  var lightboxBody = document.getElementById("lightbox-body");
  var lightboxClose = document.getElementById("lightbox-close");
  function openLightbox(eventSlug) {
    var a = GALLERY.filter(function (g) { return g.event === eventSlug; })[0];
    if (!a) return;
    lightboxBody.innerHTML =
      '<p class="eyebrow">' + fmtDate(a.date) + "</p>" +
      '<h3 class="h2" style="font-size:28px">' + a.title + "</h3>" +
      '<p class="lead">' + a.photos + " demo photo placeholder" + (a.photos === 1 ? "" : "s") + " from this event would appear here once real photographs are uploaded through the admin dashboard.</p>";
    lightbox.hidden = false;
  }
  if (lightboxClose) lightboxClose.addEventListener("click", function () { lightbox.hidden = true; });
  if (lightbox) lightbox.addEventListener("click", function (e) { if (e.target === lightbox) lightbox.hidden = true; });

  // ---- Misc ----
  var yr = document.getElementById("yr");
  if (yr) yr.textContent = new Date().getFullYear();

  // reveal-on-scroll (mirrors the site's existing pattern)
  var io = ("IntersectionObserver" in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) en.target.classList.add("in"); });
  }, { threshold: 0.15 }) : null;
  Array.prototype.forEach.call(document.querySelectorAll(".sec"), function (s) {
    s.classList.add("reveal");
    if (io) io.observe(s); else s.classList.add("in");
  });
})();
