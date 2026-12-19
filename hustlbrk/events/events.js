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

  /* share row: X / WhatsApp / copy-link, same pattern used on the blog */
  var SH = {
    x: ['Share on X', '<path fill="currentColor" stroke="none" transform="translate(2.4 2.4) scale(.8)" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>'],
    whatsapp: ['Share on WhatsApp', '<path d="M3.5 20.5l1.2-4.1a8.6 8.6 0 1 1 3.3 3.1z"/><path d="M9.2 8.6c.2 2.9 2.6 5.3 5.5 5.6l1.1-1.2-1.8-1-.8.7a4.4 4.4 0 0 1-2.4-2.4l.7-.8-1-1.8z"/>'],
    copy: ['Copy link', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>']
  };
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
  /* registration-deadline countdown — live, ticking every second */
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
  function wireCountdown(root) {
    Array.prototype.forEach.call(root.querySelectorAll("[data-cd]"), function (box) {
      var target = Number(box.getAttribute("data-cd"));
      var iv = setInterval(draw, 1000);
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

  if (!e) {
    document.getElementById("ev-title").textContent = "Event not found";
    root.innerHTML = '<p style="color:#a8a8a8;padding:40px 0">We couldn’t find that event. <a href="/hustlbrk/" style="color:#fff">Back to HUSTLBRK</a>.</p>';
  } else {
    document.getElementById("pg-title").textContent = e.title + " — HUSTLBRK";
    var heroBg = document.getElementById("ev-hero-bg");
    if (e.img) {
      document.getElementById("ev-hero").classList.remove("mk-hero--dim");
      heroBg.classList.remove("mk-hero__bg--type");
      heroBg.innerHTML = '<img src="' + e.img + '" alt="" fetchpriority="high" decoding="async">';
    } else {
      document.getElementById("ev-cat-ghost").textContent = catName(e.category);
    }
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
            '<p class="mk-act__k">Registration closes</p>' +
            (e.deadline
              ? '<p style="margin:0 0 10px;color:#cfcfcf">' + fmtDeadline(e.deadline) + '</p>' + countdownHtml(e.deadline)
              : '<p style="margin:0;color:#cfcfcf">—</p>') +
            shareHtml(location.origin + "/hustlbrk/events/?slug=" + e.slug, e.title + " — HUSTLBRK") +
          '</div>' +
        '</div>' +
      '</div>';
    wireShare(root);
    wireCountdown(root);
  }
})();
