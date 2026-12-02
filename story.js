/* DaVinci PAS — story page. Renders everything from window.PAS (data.js). */
(function () {
  "use strict";
  var root = document.documentElement;


  /* ---------------- helpers ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function ordinal(n) {
    var s = ["th", "st", "nd", "rd"], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }
  function pct(x, d) { return (x * 100).toFixed(d == null ? 0 : d) + "%"; }
  function stagger(el, i) { el.style.setProperty("--i", i); return el; }
  function reasonColor(id) {
    var r = window.PAS.reasons.filter(function (r) { return r.id === id; })[0];
    return r ? r.color : "#475467";
  }

  // Product names that appear in agent replies: bold them, highlight Ridgeline's.
  var HERO_NAME = "Ridgeline Cairngorm 3L";
  var RIVALS = ["Northpeak Storm Pro", "Fellwalker Highland 3L", "Peakline Torrent", "Brackenmoor Shield"];
  function formatAnswer(text) {
    var html = esc(text);
    RIVALS.forEach(function (n) { html = html.split(esc(n)).join("<strong>" + esc(n) + "</strong>"); });
    html = html.split(esc(HERO_NAME)).join("<mark><strong>" + esc(HERO_NAME) + "</strong></mark>");
    return html;
  }
  function beforeTag(r) {
    if (r.result === "won") return { cls: "win", text: "Recommended · #" + r.rank, short: "#" + r.rank };
    if (r.rank) return { cls: "partial", text: "Ranked " + ordinal(r.rank), short: ordinal(r.rank) };
    return { cls: "loss", text: "Not recommended", short: "Not recommended" };
  }
  function afterTag(r) {
    if (r.result === "won") return { cls: "win", text: "Recommended · #" + r.rank, short: "#" + r.rank };
    return { cls: "loss", text: "Not recommended", short: "Not recommended" };
  }
  function chips(list) {
    return '<div class="sources" aria-label="Sources">' + list.map(function (s) {
      return '<span class="chip">' + esc(s) + "</span>";
    }).join("") + "</div>";
  }
  function agentId(a) {
    return '<div class="agent-id"><b>' + esc(a.name) + "</b><span>" + esc(a.maker) + "</span></div>";
  }

  /* ---------------- render ---------------- */
  function render() {
    var P = window.PAS;
    if (!P) throw new Error("data.js did not load (window.PAS missing)");
    var S = P.story;
    var persona = P.personas.filter(function (p) { return p.id === S.persona; })[0];
    var product = P.products.filter(function (p) { return p.id === S.product; })[0];
    var agents = P.agents;
    var agentNames = agents.map(function (a) { return a.name; });
    var listNames = agentNames.slice(0, -1).join(", ") + " and " + agentNames[agentNames.length - 1];

    // 1. The question
    $("s1-lede").textContent = persona.name + " is one of " + P.questionSetSize.personas +
      " shoppers PAS simulates for " + P.brand + ". PAS asks her question to " + numberWord(agents.length) + " real AI agents.";
    $("persona").className += " card";
    $("persona").innerHTML =
      '<span class="avatar" aria-hidden="true">' + esc(persona.name.charAt(0)) + "</span>" +
      '<div><div class="persona-name">' + esc(persona.name) + "<span>Simulated shopper</span></div>" +
      '<p class="persona-line">' + esc(persona.line) + "</p></div>";
    $("ask-meta").textContent = persona.name + " asks " + listNames;
    $("question").textContent = S.question;
    $("stake").innerHTML =
      '<img src="' + esc(product.img) + '" alt="' + esc(product.name) + '" width="64" height="80">' +
      "<p>" + esc(P.brand) + " sells a jacket that fits her exactly: the <strong>" + esc(product.name) +
      "</strong>, £" + product.price + ".</p>";
    stagger(document.querySelector("#s1 h1"), 0);
    stagger($("s1-lede"), 1);
    stagger($("persona"), 2);
    stagger(document.querySelector("#s1 .ask"), 3);
    stagger($("stake"), 5);

    // 2. What the agents said
    var lostCount = 0, partial = null;
    agents.forEach(function (a) {
      var r = S.before[a.id];
      if (r.result !== "won" && !r.rank) lostCount++;
      if (r.result !== "won" && r.rank) partial = { a: a, r: r };
    });
    var lede2 = numberWord(lostCount) + " agents never named it.";
    if (partial) lede2 += " " + partial.a.name + " put it " + ordinal(partial.r.rank) + ", at the wrong price.";
    $("s2-lede").textContent = cap(lede2);
    stagger(document.querySelector("#s2 h2"), 0);
    stagger($("s2-lede"), 1);
    var g2 = $("before-grid");
    agents.forEach(function (a, i) {
      var r = S.before[a.id], t = beforeTag(r);
      var el = document.createElement("article");
      el.className = "card reply rv";
      stagger(el, i + 2);
      el.innerHTML =
        '<div class="reply-top">' + agentId(a) + '<span class="tag ' + t.cls + '">' + t.text + "</span></div>" +
        '<p class="reply-text">' + formatAnswer(r.answer) + "</p>" + chips(r.sources);
      g2.appendChild(el);
    });

    // 3. Why Ridgeline lost
    stagger(document.querySelector("#s3 h2"), 0);
    stagger(document.querySelector("#s3 .lede"), 1);
    var g3 = $("reason-grid");
    agents.forEach(function (a, i) {
      var r = S.before[a.id];
      var el = document.createElement("article");
      el.className = "card reason rv";
      stagger(el, i + 2);
      el.innerHTML =
        '<div class="reason-top">' + agentId(a) +
        '<span class="tag" style="--c:' + esc(reasonColor(r.reason)) + '">' + esc(r.reason) + "</span></div>" +
        '<p class="reason-why">' + esc(r.why) + "</p>";
      g3.appendChild(el);
    });

    // 4. The fixes
    stagger(document.querySelector("#s4 h2"), 0);
    stagger(document.querySelector("#s4 .lede"), 1);
    stagger(document.querySelector("#s4 .fix-head"), 2);
    var list = $("fix-list");
    S.fixes.forEach(function (f, i) {
      var a = agents.filter(function (x) { return x.id === f.agent; })[0];
      var flagged = f.status !== "Live";
      var li = document.createElement("li");
      li.className = "card fix rv" + (flagged ? " flagged" : "");
      stagger(li, i);
      li.innerHTML =
        '<div class="fix-reason"><span class="tag" style="--c:' + esc(reasonColor(f.reason)) + '">' + esc(f.reason) + "</span>" +
        '<span class="fix-agent">' + esc(a ? a.name : f.agent) + "</span></div>" +
        '<p class="fix-text">' + esc(f.fix) + "</p>" +
        '<span class="pill">' + esc(f.tool) + "</span>" +
        '<span class="when">' + esc(f.status) + " · " + esc(f.when.toLowerCase()) + "</span>";
      list.appendChild(li);
    });

    // 5. Four weeks later
    var wonCount = agents.filter(function (a) { return S.after[a.id].result === "won"; }).length;
    $("s5-lede").textContent = "PAS asked " + persona.name + "’s question again after the fixes went live. " +
      cap(numberWord(wonCount)) + " of " + numberWord(agents.length) + " agents now recommend the " +
      product.name.split(" ")[0] + ".";
    stagger(document.querySelector("#s5 h2"), 0);
    stagger($("s5-lede"), 1);
    var g5 = $("after-grid");
    agents.forEach(function (a, i) {
      var r = S.after[a.id], t = afterTag(r), b = beforeTag(S.before[a.id]);
      var el = document.createElement("article");
      el.className = "card reply rv " + (r.result === "won" ? "won" : "lost");
      stagger(el, i + 2);
      el.innerHTML =
        '<div class="reply-top">' + agentId(a) + '<span class="tag ' + t.cls + '">' + t.text + "</span></div>" +
        '<p class="reply-text">' + formatAnswer(r.answer) + "</p>" +
        '<p class="delta"><span class="was">' + esc(b.short) + '</span> → <b class="now ' + t.cls + '">' + esc(b.short === t.short ? "no change" : t.short) + "</b></p>";
      g5.appendChild(el);
    });
    stagger(document.querySelector("#s5 .honest"), 7);

    // 6. At scale
    stagger(document.querySelector("#s6 h2"), 0);
    var F = P.funnel;
    function win(f) { return f.reach * f.mention * f.pick + f.otherPath; }
    var terms = [
      { name: "Win rate", b: win(F.before), n: win(F.now), d: 1, result: true },
      { op: "=" },
      { name: "Reach", b: F.before.reach, n: F.now.reach },
      { op: "×" },
      { name: "Mention", b: F.before.mention, n: F.now.mention },
      { op: "×" },
      { name: "Pick", b: F.before.pick, n: F.now.pick },
      { op: "+" },
      { name: "other-path wins", b: F.before.otherPath, n: F.now.otherPath }
    ];
    var k = 0;
    $("eq").innerHTML = terms.map(function (t) {
      if (t.op) return '<span class="op" aria-hidden="true">' + t.op + "</span>";
      var d = t.d || 0;
      return '<div class="term' + (t.result ? " result" : "") + '">' +
        '<span class="term-name">' + esc(t.name) + "</span>" +
        '<span class="term-val" style="--i:' + (k++) + '">' + pct(t.b, d) + ' → <b data-from="' + t.b + '" data-to="' + t.n + '" data-d="' + d + '">' + pct(t.n, d) + "</b></span></div>";
    }).join("");
    $("eq").setAttribute("aria-label", "Win rate equals reach times mention times pick plus other-path wins. Win rate went from " +
      pct(win(F.before), 1) + " to " + pct(win(F.now), 1) + ".");
    stagger($("eq"), 1);
    stagger($("chart-fig"), 2);

    var Rz = P.results;
    $("chart-cap").textContent = "Weekly win rate: products PAS fixed vs. matched products left untouched";
    $("chart-note").textContent = "Each week: " + Rz.runsPerWeek + ".";
    $("callout").innerHTML =
      "<div><dt>+" + Rz.gapPts.toFixed(1) + " pts</dt><dd>gap between fixed and untouched products, week " + P.nowWeek + "</dd></div>" +
      "<div><dt>+" + Rz.hiddenGapPts.toFixed(1) + " pts</dt><dd>on hidden questions PAS never used to choose fixes</dd></div>" +
      "<div><dt>+" + Rz.targetPts + " pts</dt><dd>target gap set before the pilot</dd></div>";
    $("callout").setAttribute("aria-label", "+" + Rz.gapPts + " pts gap · +" + Rz.hiddenGapPts + " on hidden questions · target +" + Rz.targetPts);
    stagger($("callout"), 3);
    stagger(document.querySelector("#s6 .cta-block"), 4);

    drawChart();
    var rt;
    window.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(drawChart, 120);
    });
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function numberWord(n) {
    return ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] || String(n);
  }

  /* ---------------- chart ---------------- */
  function drawChart() {
    var P = window.PAS, W = P.weekly;
    var box = $("chart");
    var width = Math.max(300, Math.round(box.clientWidth || 700));
    var narrow = width < 560;
    var height = narrow ? 250 : Math.min(300, Math.max(230, Math.round(window.innerHeight * 0.3)));
    var m = { t: 30, r: narrow ? 84 : 172, b: 28, l: 36 };
    var iw = width - m.l - m.r, ih = height - m.t - m.b;
    var yMin = 8, yMax = 30;
    var n = W.weeks.length;
    function x(w) { return m.l + (w - W.weeks[0]) / (W.weeks[n - 1] - W.weeks[0]) * iw; }
    function y(v) { return m.t + (1 - (v - yMin) / (yMax - yMin)) * ih; }
    function path(arr) {
      return arr.map(function (v, i) { return (i ? "L" : "M") + x(W.weeks[i]).toFixed(1) + " " + y(v).toFixed(1); }).join(" ");
    }
    var s = [];
    s.push('<svg width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + " " + height +
      '" role="img" aria-label="Line chart of weekly win rate over ' + n + " weeks. Fixed products rise from " +
      W.fixed[0] + "% to " + W.fixed[n - 1] + "%, untouched comparison from " + W.untouched[0] + "% to " + W.untouched[n - 1] + '%.">');
    // grid + y labels
    s.push('<g class="axis">');
    [10, 15, 20, 25, 30].forEach(function (v) {
      s.push('<line x1="' + m.l + '" x2="' + (m.l + iw) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#EAECF0" />');
      s.push('<text x="' + (m.l - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="12" fill="#667085">' + v + "%</text>");
    });
    var ticks = narrow ? [1, 10, 14, 20] : [1, 5, 10, 14, 20];
    ticks.forEach(function (w) {
      s.push('<text x="' + x(w) + '" y="' + (height - 6) + '" text-anchor="middle" font-size="12" fill="#667085">' + (w === 1 ? "Week 1" : w) + "</text>");
    });
    s.push("</g>");
    // fix markers
    [[P.reachFixWeek, "Reach fixes"], [P.infoFixWeek, "Information fixes"]].forEach(function (mk) {
      var xx = x(mk[0]);
      s.push('<line x1="' + xx + '" x2="' + xx + '" y1="' + (m.t - 8) + '" y2="' + (m.t + ih) + '" stroke="#98A2B3" stroke-dasharray="3 4" />');
      var before = narrow && mk[0] === P.reachFixWeek;
      s.push('<text class="mark-label" x="' + (before ? xx - 6 : xx + 6) + '" y="' + (m.t - 12) + '" text-anchor="' + (before ? "end" : "start") + '" font-size="12" fill="#475467">' + mk[1] + "</text>");
    });
    // lines
    s.push('<path class="line-path untouched" pathLength="1" d="' + path(W.untouched) + '" stroke="#98A2B3" />');
    s.push('<path class="line-path fixed" pathLength="1" d="' + path(W.fixed) + '" stroke="#1E6B3A" />');
    // end: dots, gap bracket, labels
    var xe = x(W.weeks[n - 1]), yf = y(W.fixed[n - 1]), yu = y(W.untouched[n - 1]);
    s.push('<g class="chart-late">');
    s.push('<circle cx="' + xe + '" cy="' + yf + '" r="4" fill="#1E6B3A" />');
    s.push('<circle cx="' + xe + '" cy="' + yu + '" r="4" fill="#98A2B3" />');
    var bx = xe + 10;
    s.push('<path d="M' + bx + " " + yf + " h5 V" + yu + " h-5" + '" fill="none" stroke="#1E6B3A" stroke-width="1.5" />');
    var gap = (W.fixed[n - 1] - W.untouched[n - 1]).toFixed(1);
    var tx = bx + 14;
    s.push('<text class="gap-label" x="' + tx + '" y="' + ((yf + yu) / 2 + 5) + '" font-size="14" font-weight="600" fill="#1E6B3A">+' + gap + " pts</text>");
    if (!narrow) {
      s.push('<text class="end-label" x="' + tx + '" y="' + (yf + 4) + '" font-size="13" font-weight="600" fill="#1E6B3A">Fixed products</text>');
      s.push('<text class="end-label" x="' + tx + '" y="' + (yu + 4) + '" font-size="13" font-weight="500" fill="#475467">Untouched comparison</text>');
    }
    s.push("</g></svg>");
    if (narrow) {
      s.push('<p class="chart-legend"><span style="color:#1E6B3A;font-weight:600">— Fixed products</span>&nbsp;&nbsp;<span style="color:#475467">— Untouched comparison</span></p>');
    }
    box.innerHTML = s.join("");
  }

  /* ---------------- reveal ---------------- */
  function setupReveal() {
    var slides = [].slice.call(document.querySelectorAll(".slide"));
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function show(sec) {
      if (sec.classList.contains("in")) return;
      sec.classList.add("in");
      if (sec.id === "s6") countUp(reduce);
    }
    if (!("IntersectionObserver" in window)) { slides.forEach(show); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        // Visible enough: a third of the slide, or half the viewport for tall slides.
        if (e.intersectionRatio >= 0.3 || e.intersectionRect.height >= window.innerHeight * 0.45) show(e.target);
      });
    }, { threshold: [0, 0.1, 0.2, 0.3, 0.45, 0.6] });
    slides.forEach(function (s) { io.observe(s); });
    // Safety net: anything still hidden after a long while is shown when scrolled past.
    window.addEventListener("scroll", function () {
      slides.forEach(function (s) { if (s.getBoundingClientRect().top < window.innerHeight * 0.5) show(s); });
    }, { passive: true });
  }

  function countUp(reduce) {
    var els = [].slice.call(document.querySelectorAll("#eq b[data-to]"));
    if (reduce) return;
    els.forEach(function (el, i) {
      var from = +el.dataset.from, to = +el.dataset.to, d = +el.dataset.d;
      var start = null, delay = 650 + i * 140, dur = 900;
      el.textContent = pct(from, d);
      function step(ts) {
        if (start === null) start = ts + delay;
        var t = Math.min(1, Math.max(0, (ts - start) / dur));
        var e = 1 - Math.pow(1 - t, 3);
        el.textContent = pct(from + (to - from) * e, d);
        if (t < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  /* ---------------- navigation + progress ---------------- */
  function setupNav() {
    var slides = [].slice.call(document.querySelectorAll(".slide"));
    var total = slides.length, cur = 0;
    var label = $("progress-label"), dots = $("dots"), next = $("next");
    slides.forEach(function (s, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "dot";
      b.setAttribute("aria-label", "Go to " + (i + 1) + ": " + s.dataset.title);
      b.addEventListener("click", function () { go(i); });
      dots.appendChild(b);
    });
    function go(i) {
      i = Math.max(0, Math.min(total - 1, i));
      slides[i].scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function update() {
      var mid = window.innerHeight * 0.45, idx = 0;
      slides.forEach(function (s, i) { if (s.getBoundingClientRect().top <= mid) idx = i; });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) idx = total - 1;
      if (idx === cur && label.dataset.ready) return;
      cur = idx; label.dataset.ready = "1";
      label.textContent = (cur + 1) + " / " + total + " · " + slides[cur].dataset.title;
      [].forEach.call(dots.children, function (d, i) {
        d.classList.toggle("on", i === cur);
        if (i === cur) d.setAttribute("aria-current", "step"); else d.removeAttribute("aria-current");
      });
      next.textContent = cur === total - 1 ? "Back to start" : "Next";
    }
    next.addEventListener("click", function () { go(cur === total - 1 ? 0 : cur + 1); });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();

    document.addEventListener("keydown", function (e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var tag = (e.target && e.target.tagName) || "";
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      var r = slides[cur].getBoundingClientRect();
      var down = ["ArrowDown", "PageDown", "ArrowRight"].indexOf(e.key) > -1 || (e.key === " " && !e.shiftKey);
      var up = ["ArrowUp", "PageUp", "ArrowLeft"].indexOf(e.key) > -1 || (e.key === " " && e.shiftKey);
      // Tall slides (phones, short windows): let the browser scroll within the slide first.
      if (down && r.bottom > window.innerHeight + 4) return;
      if (up && r.top < -4) return;
      if (down) { e.preventDefault(); go(cur + 1); }
      else if (up) { e.preventDefault(); go(cur - 1); }
      else if (e.key === "Home") { e.preventDefault(); go(0); }
      else if (e.key === "End") { e.preventDefault(); go(total - 1); }
    });
  }

  /* ---------------- start ---------------- */
  try {
    render();
    setupReveal();
    setupNav();
  } catch (err) {
    // If anything fails, never leave content hidden.
    root.classList.remove("js");
    if (window.console) console.error(err);
  }
})();
