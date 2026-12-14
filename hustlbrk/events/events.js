(function () {
  "use strict";
  var params = new URLSearchParams(location.search);
  var slug = params.get("slug");
  var e = (window.HUSTLBRK_EVENTS || []).filter(function (x) { return x.slug === slug; })[0];
  var cats = window.HUSTLBRK_CATEGORIES || [];
  var root = document.getElementById("ev-root");

  function money(n) { return n === null ? "To be announced" : (n ? "₦" + Number(n).toLocaleString("en-NG") : "Free"); }
  function statusLabel(s) { return { upcoming: "Open for registration", soldout: "Sold out", cancelled: "Cancelled", completed: "Completed" }[s] || s; }
  function fmtDate(iso) { return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); }
  function catName(slug) { var c = cats.filter(function (x) { return x.slug === slug; })[0]; return c ? c.name : slug; }

  if (!e) {
    document.getElementById("ev-title").textContent = "Event not found";
    root.innerHTML = '<p style="color:#a8a8a8;padding:40px 0">We couldn’t find that event. <a href="/hustlbrk/" style="color:#fff">Back to HUSTLBRK</a>.</p>';
  } else {
    document.getElementById("pg-title").textContent = e.title + " — HUSTLBRK";
    document.getElementById("ev-cat-ghost").textContent = catName(e.category);
    document.getElementById("ev-cat-crumb").textContent = catName(e.category);
    document.getElementById("ev-title").textContent = e.title;

    var canRegister = e.status === "upcoming" && e.spotsLeft > 0;
    var cta = canRegister
      ? '<a class="mk-live" href="/hustlbrk/checkout/?slug=' + e.slug + '"><span class="mk-live__dot"></span><span class="mk-live__t"><small>' + statusLabel(e.status) + '</small><b>Register now</b></span><span class="mk-live__go"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></a>'
      : '<span class="mk-live mk-live--soon"><span class="mk-live__t"><small>' + statusLabel(e.status) + '</small><b>Registration unavailable</b></span></span>';

    root.innerHTML =
      '<div class="mk-info__in" style="padding-top:0">' +
        '<div class="mk-info__l">' +
          '<p class="mk-teaser" style="-webkit-line-clamp:unset">' + e.description + '</p>' +
          (e.includes && e.includes.length
            ? '<div><p class="mk-act__k" style="margin-top:0">What’s included</p><ul style="margin:10px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px;font-size:14.5px;color:#cfcfcf">' + e.includes.map(function (i) { return '<li>— ' + i + "</li>"; }).join("") + '</ul></div>'
            : '') +
        '</div>' +
        '<div class="mk-info__r">' +
          '<div class="mk-act">' +
            cta +
            '<p class="mk-act__k">Price</p><p style="margin:0;font-size:20px">' + money(e.price) + ' <span style="font-size:13px;color:#8a8a8a">per ticket</span></p>' +
            '<p class="mk-act__k">Date &amp; time</p><p style="margin:0;color:#cfcfcf">' + fmtDate(e.date) + ' · ' + e.time + '</p>' +
            '<p class="mk-act__k">Venue</p><p style="margin:0;color:#cfcfcf">' + e.venue + '</p>' +
            '<p class="mk-act__k">Spots left</p><p style="margin:0;color:#cfcfcf">' + (e.capacity ? e.spotsLeft + " of " + e.capacity : "—") + '</p>' +
            '<p class="mk-act__k">Registration closes</p><p style="margin:0;color:#cfcfcf">' + (e.deadline ? fmtDate(e.deadline) : "—") + '</p>' +
          '</div>' +
        '</div>' +
      '</div>';
  }
})();
