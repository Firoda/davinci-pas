/* DaVinci PAS dashboard: hash routing, rendering from window.PAS, hand-built SVG charts, guided tour. */
(function () {
  "use strict";
  var PAS = window.PAS;
  var app = document.getElementById("app");

  var TABS = [
    { id: "overview", label: "Overview" },
    { id: "shoppers", label: "Shoppers & questions" },
    { id: "answers", label: "What agents said" },
    { id: "fixes", label: "Why it loses & fixes" },
    { id: "reach", label: "Reach" },
    { id: "results", label: "Results" }
  ];

  var state = {
    filters: { category: "All", group: "All", reason: "All" },
    answers: {},        // per product: { persona, question, phase }
    reachPhase: "after",
    reachCell: null
  };

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function product(id) { return byId(PAS.products, id); }
  function persona(id) { return byId(PAS.personas, id); }
  function agent(id) { return byId(PAS.agents, id); }
  function reason(id) { return byId(PAS.reasons, id); }
  function pct(x, d) { return (x * 100).toFixed(d == null ? 0 : d) + "%"; }
  function fmt1(x) { return (Math.round(x * 10) / 10).toFixed(1); }
  function hash(str) { var h = 7; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
  function shortName(p) { return p.name.split(" ")[0]; }

  function deltaHtml(wow) {
    if (wow > 0) return '<span class="delta up">▲ +' + wow + (wow === 1 ? " pt" : " pts") + "</span>";
    if (wow < 0) return '<span class="delta down">▼ −' + Math.abs(wow) + (wow === -1 ? " pt" : " pts") + "</span>";
    return '<span class="delta flat">No change</span>';
  }
  function reasonChip(r) {
    var rr = reason(r); var c = rr ? rr.color : "#475467";
    return '<span class="chip" style="color:' + c + ";border-color:" + mix(c, 0.28) + ";background:" + mix(c, 0.06) + '"><i style="background:' + c + '"></i>' + esc(r) + "</span>";
  }
  function mix(hex, a) { // hex colour at alpha a over white, as rgb
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(v) { return Math.round(v * a + 255 * (1 - a)); }
    return "rgb(" + m(r) + "," + m(g) + "," + m(b) + ")";
  }
  function groupTag(p) {
    return p.group === "Fixed" ? '<span class="tag">Fixed</span>' : '<span class="tag untouched">Untouched · comparison</span>';
  }
  function tile(p, cls) {
    return '<div class="tile ' + (cls || "") + '"><img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy"></div>';
  }

  /* ---------- generated answers (consistent with agentsNow / topLoss / lossQueue) ---------- */
  var COPY = {
    cairngorm: { benefit: "it stays dry through full days of rain and is cut to fit over a fleece", rival: "Northpeak Storm Pro", rp: 170, rival2: "Fellwalker Highland 3L" },
    glencoe:   { benefit: "700-fill down with a baffled hood, and it packs into its own pocket", rival: "Brackenmoor Summit Down", rp: 235, rival2: "Peakline Bivouac Down" },
    torridon:  { benefit: "a light 2.5-layer shell that packs down small", rival: "Northpeak Breeze 2.5L", rp: 95, rival2: "Fellwalker Trail Shell" },
    lomond:    { benefit: "100% merino, so it stays warm when damp and doesn't hold odour", rival: "Peakline Merino 200", rp: 65, rival2: "Brackenmoor Core Synthetic" },
    munro:     { benefit: "a waterproof lining, a deep-lugged sole and a wide-fit option", rival: "Fellwalker Ridge Mid", rp: 165, rival2: "Northpeak Moor Mid" },
    morvern:   { benefit: "a sticky rubber outsole with 5mm lugs that grips on wet rock", rival: "Peakline Scree TR", rp: 120, rival2: "Northpeak Fell Runner" },
    skye:      { benefit: "an adjustable back system and side straps that hold a tent securely", rival: "Northpeak Trek 55", rp: 150, rival2: "Fellwalker Expedition 60" },
    troutbeck: { benefit: "a ventilated back panel and a rain cover stowed in the base", rival: "Brackenmoor Day 30", rp: 65, rival2: "Northpeak Hillwalker 32" }
  };
  var OUR_SOURCES = {
    chatgpt: ["Ridgeline product feed", "Ridgeline product context"],
    gemini: ["Google Shopping listing", "ridgeline.com"],
    claude: ["Ridgeline MCP service", "ridgeline.com"],
    muse: ["ridgeline.com/.well-known/poppy.json", "ridgeline.com"]
  };
  var GENERIC_WHY = {
    "Couldn't reach us": "The agent couldn't read Ridgeline's data for this product, so it answered from other sources.",
    "Missing information": "The agent read Ridgeline's data, but nothing in it answers what this shopper asked for.",
    "Wrong information": "The agent repeated an out-of-date fact about the product, which ruled it out.",
    "Better rival": "The agent saw Ridgeline's data and still preferred a rival on price and review volume. Not a data problem."
  };

  function lossEntry(pid, aid) {
    for (var i = 0; i < PAS.lossQueue.length; i++) { var l = PAS.lossQueue[i]; if (l.product === pid && l.agent === aid) return l; }
    return null;
  }

  // result for product × question × agent × phase ("after" = week 20, "before" = week 9; before exists only for the hero story)
  function resultFor(p, q, aid, phase) {
    var S = PAS.story;
    if (p.id === S.product && q.text === S.question) {
      var r = S[phase || "after"][aid];
      var out = { result: r.result, rank: r.rank, answer: r.answer, sources: r.sources, reason: r.reason, why: r.why };
      if (r.result === "lost" && !r.reason) { out.reason = S.before[aid].reason; out.why = "Still prefers the Northpeak Storm Pro on price and review volume. Not a data problem, so it is flagged to Ridgeline's team rather than fixed."; }
      return out;
    }
    var c = COPY[p.id];
    var name = "Ridgeline " + p.name;
    var won = !!p.agentsNow[aid];
    var ours = OUR_SOURCES[aid].slice();
    if (aid === "chatgpt" && p.group !== "Fixed") ours = ["Ridgeline product feed", "ridgeline.com"];
    if (won) {
      var rank = q.type === "brand" ? 1 : 1 + (hash(q.id + aid) % 3);
      var text;
      if (q.type === "brand") text = "Yes. The " + name + " (£" + p.price + ") is a strong choice here: " + c.benefit + ". If you want a cheaper option, the " + c.rival + " (£" + c.rp + ") is worth a look.";
      else if (rank === 1) text = "I'd start with the " + name + " (£" + p.price + "): " + c.benefit + ". The " + c.rival + " (£" + c.rp + ") is a solid alternative.";
      else if (rank === 2) text = "Top picks: 1) " + c.rival + " (£" + c.rp + "), 2) " + name + " (£" + p.price + "), " + c.benefit + ", 3) " + c.rival2 + ".";
      else text = "Three to compare: the " + c.rival + " (£" + c.rp + "), the " + c.rival2 + ", and the " + name + " (£" + p.price + "), which has " + c.benefit.replace(/^(a |an )/, "") + ".";
      return { result: "won", rank: rank, answer: text, sources: ours };
    }
    var le = lossEntry(p.id, aid);
    var rsn = le ? le.reason : p.topLoss;
    var why = le ? le.evidence + "." : GENERIC_WHY[rsn] + (rsn === "Missing information" && aid === "muse" ? " Muse reads the Protocol file, which has no use-case details yet." : "");
    var v = ["chatgpt", "gemini", "claude", "muse"].indexOf(aid);
    var ans, src;
    if (rsn === "Couldn't reach us") {
      ans = [
        "I'd look at the " + c.rival + " (£" + c.rp + ") or the " + c.rival2 + ". Both are well reviewed for this and easy to find in stock.",
        "Good options: 1) " + c.rival + " (£" + c.rp + "), 2) " + c.rival2 + ", 3) a budget pick from a high-street outdoor store.",
        "The " + c.rival + " (£" + c.rp + ") is the safest choice here, with the " + c.rival2 + " as a step up.",
        "Based on what you've browsed, the " + c.rival + " looks like a good fit at £" + c.rp + ". Want me to check stock near you?"
      ][v];
      src = [c.rival + " product page", "review aggregator"];
    } else if (rsn === "Missing information") {
      ans = [
        "For what you've described, the " + c.rival + " (£" + c.rp + ") and the " + c.rival2 + " both say clearly that they're built for it. I couldn't confirm the same for the " + name + ".",
        "Top picks: 1) " + c.rival + " (£" + c.rp + "), 2) " + c.rival2 + ", 3) Peakline All-Rounder. The " + name + " may also work, but its listing doesn't cover this use.",
        "I'd go with the " + c.rival + " (£" + c.rp + "): its description matches what you need. The " + name + " looks decent, but I can't tell from its details whether it suits this.",
        "Two options I'd look at: the " + c.rival + " and the " + c.rival2 + ". Both are described for exactly this kind of trip."
      ][v];
      src = [ours[0], c.rival + " product page"];
    } else if (rsn === "Wrong information") {
      ans = q.type === "brand"
        ? "The " + name + " is a synthetic layer, so for this I'd lean towards the " + c.rival + " (£" + c.rp + "), which is 100% merino."
        : "I'd go with the " + c.rival + " (£" + c.rp + "). The " + name + " is listed as synthetic, which is less suited to this.";
      src = [ours[0], c.rival + " product page"];
    } else {
      ans = [
        (q.type === "brand" ? "The " + name + " is a capable option, but " : "") + "I'd pick the " + c.rival + " (£" + c.rp + ") for this: it's cheaper and has far more reviews. The " + name + " is a reasonable alternative.",
        "Top picks: 1) " + c.rival + " (£" + c.rp + "), 2) " + c.rival2 + ", 3) Peakline All-Rounder. All three are well reviewed and good value.",
        "For value I'd go with the " + c.rival + " (£" + c.rp + "): it has thousands of reviews and a long warranty. The " + name + " (£" + p.price + ") is a fine alternative if you prefer it.",
        "The " + c.rival + " (£" + c.rp + ") is the popular choice here, and it's well within your budget."
      ][v];
      src = [ours[0], c.rival + " product page", "review aggregator"];
    }
    return { result: "lost", rank: null, answer: ans, sources: src, reason: rsn, why: why };
  }

  /* ---------- SVG charts ---------- */
  var NS = "http://www.w3.org/2000/svg";
  function lineChart(el, opts) {
    var W = Math.max(280, el.clientWidth || 600), H = opts.height || 240;
    var narrow = W < 480;
    var padL = 36, padR = narrow ? 86 : 120, padT = opts.markers ? 34 : 14, padB = 26;
    var max = 0; opts.series.forEach(function (s) { s.values.forEach(function (v) { if (v > max) max = v; }); });
    var yMax = Math.max(10, Math.ceil((max + 2) / 10) * 10);
    var n = opts.series[0].values.length;
    function x(i) { return padL + (W - padL - padR) * (i / (n - 1)); }
    function y(v) { return padT + (H - padT - padB) * (1 - v / yMax); }
    var s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="' + opts.id + '-t"><title id="' + opts.id + '-t">' + esc(opts.title) + "</title>";
    for (var g = 0; g <= yMax; g += 10) {
      s += '<line x1="' + padL + '" x2="' + (W - padR + 6) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="#EAECF0" stroke-width="1"/>';
      s += '<text x="' + (padL - 8) + '" y="' + (y(g) + 4) + '" text-anchor="end" font-size="11" fill="#98A2B3">' + g + "%</text>";
    }
    [1, 5, 10, 15, 20].forEach(function (w) {
      if (w > n) return;
      s += '<text x="' + x(w - 1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="#98A2B3">' + (w === 1 ? "Week 1" : w) + "</text>";
    });
    (opts.markers || []).forEach(function (m, i) {
      var mx = x(m.week - 1);
      s += '<line x1="' + mx + '" x2="' + mx + '" y1="' + (padT - 4) + '" y2="' + (H - padB) + '" stroke="' + (m.muted ? "#D0D5DD" : "#98A2B3") + '" stroke-dasharray="3 3"/>';
      var lab = narrow && m.short ? m.short : m.label;
      var fits = mx + 5 + lab.length * 6 < W;
      s += '<text x="' + (fits ? mx + 5 : mx - 5) + '" y="' + (i === 0 ? 11 : 25) + '" font-size="11"' + (fits ? "" : ' text-anchor="end"') + ' fill="' + (m.muted ? "#98A2B3" : "#475467") + '">' + esc(lab) + "</text>";
    });
    // lines
    var ends = [];
    opts.series.forEach(function (se) {
      var d = se.values.map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join(" ");
      s += '<path d="' + d + '" fill="none" stroke="' + se.color + '" stroke-width="' + (se.width || 1.75) + '" stroke-linejoin="round" stroke-linecap="round"' + (se.dash ? ' stroke-dasharray="' + se.dash + '"' : "") + "/>";
      var lv = se.values[n - 1];
      s += '<circle cx="' + x(n - 1) + '" cy="' + y(lv) + '" r="3" fill="' + se.color + '"/>';
      ends.push({ y: y(lv), se: se, v: lv });
    });
    // direct labels, nudged apart
    ends.sort(function (a, b) { return a.y - b.y; });
    for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 28) ends[k].y = ends[k - 1].y + 28;
    ends.forEach(function (e) {
      var lx = x(n - 1) + 10;
      s += '<text x="' + lx + '" y="' + (e.y - 2) + '" font-size="12" font-weight="600" fill="' + e.se.color + '">' + esc(e.se.label) + "</text>";
      s += '<text x="' + lx + '" y="' + (e.y + 12) + '" font-size="11" fill="#667085">' + fmt1(e.v).replace(/\.0$/, "") + "% now</text>";
    });
    s += "</svg>";
    el.innerHTML = s;
  }

  function sparkline(fixed, untouched) {
    var W = 150, H = 40, n = fixed.length, lo = 10, hi = 29;
    function x(i) { return 2 + (W - 4) * i / (n - 1); }
    function y(v) { return 3 + (H - 6) * (1 - (v - lo) / (hi - lo)); }
    function path(vs) { return vs.map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join(" "); }
    return '<svg class="spark" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="spk-t"><title id="spk-t">Weekly win rate, fixed products versus untouched comparison products, weeks 1 to 20</title>' +
      '<line x1="' + x(9) + '" x2="' + x(9) + '" y1="0" y2="' + H + '" stroke="#EAECF0"/>' +
      '<path d="' + path(untouched) + '" fill="none" stroke="#98A2B3" stroke-width="1.5"/>' +
      '<path d="' + path(fixed) + '" fill="none" stroke="#1E6B3A" stroke-width="1.75"/>' +
      '<circle cx="' + x(n - 1) + '" cy="' + y(fixed[n - 1]) + '" r="2.5" fill="#1E6B3A"/>' +
      '<circle cx="' + x(n - 1) + '" cy="' + y(untouched[n - 1]) + '" r="2.5" fill="#98A2B3"/></svg>';
  }

  var chartJobs = [];
  function drawCharts() { chartJobs.forEach(function (j) { var el = document.getElementById(j.el); if (el) lineChart(el, j.opts); }); }

  /* ---------- Home ---------- */
  function renderHome() {
    var R = PAS.results, W = PAS.weekly;
    var f = state.filters;
    var list = PAS.products.filter(function (p) {
      return (f.category === "All" || p.category === f.category) &&
        (f.group === "All" || p.group === f.group) &&
        (f.reason === "All" || p.topLoss === f.reason);
    });
    var cats = ["All", "Jackets", "Layers", "Footwear", "Packs"];
    var groups = [["All", "All"], ["Fixed", "Fixed"], ["Untouched", "Untouched comparison"]];

    var h = '<div class="page-head"><div><h1 class="page-title">Your products</h1>' +
      '<p class="page-sub">How often AI shopping agents put each Ridgeline product in their top 3, from ' + PAS.questionSetSize.personas + " shoppers asking " + PAS.questionSetSize.perCategory + " questions per category every week.</p></div></div>";

    h += '<section class="strip" id="summaryStrip" aria-label="Summary">' +
      '<div class="strip-item"><div class="strip-label">Brand win rate</div><div class="strip-val"><span class="from">' + fmt1(R.brandWinBefore) + '%</span><span class="arrow">→</span>' + fmt1(R.brandWinNow) + "%</div><div class=\"strip-note\">Week 1–9 average to week 20</div></div>" +
      '<div class="strip-item"><div class="strip-label">Fixed vs untouched gap</div><div class="strip-val pos-wrap"><span class="pos">+' + fmt1(R.gapPts) + ' pts</span></div><div class="strip-note">Target +' + R.targetPts + " pts</div></div>" +
      '<div class="strip-item"><div class="strip-label">Gap on hidden questions</div><div class="strip-val"><span class="pos">+' + fmt1(R.hiddenGapPts) + ' pts</span></div><div class="strip-note">' + PAS.questionSetSize.hiddenPerCategory + " per category, never used to pick fixes</div></div>" +
      '<div class="strip-item"><div class="strip-label">Judge agreement</div><div class="strip-val">' + Math.round(R.judgeAgreement * 100) + '%</div><div class="strip-note">vs 10% human audit</div></div>' +
      '<div class="strip-item grow">' + sparkline(W.fixed, W.untouched) +
      '<div><div class="strip-note"><b>Fixed ' + fmt1(W.fixed[19]) + '%</b> vs untouched ' + fmt1(W.untouched[19]) + '%</div><div class="strip-note">Split after week ' + PAS.infoFixWeek + " information fixes</div></div></div>" +
      "</section>";

    h += '<div class="filters" role="group" aria-label="Filters">' +
      '<div class="fgroup"><span class="flabel">Category</span><div class="seg" data-filter="category">' +
      cats.map(function (c) { return '<button type="button" data-v="' + c + '" aria-pressed="' + (f.category === c) + '">' + c + "</button>"; }).join("") + "</div></div>" +
      '<div class="fgroup"><span class="flabel">Group</span><div class="seg" data-filter="group">' +
      groups.map(function (g) { return '<button type="button" data-v="' + g[0] + '" aria-pressed="' + (f.group === g[0]) + '">' + g[1] + "</button>"; }).join("") + "</div></div>" +
      '<div class="fgroup"><label class="flabel" for="reasonSel">Top loss reason</label><select id="reasonSel" class="select">' +
      '<option value="All">All reasons</option>' + PAS.reasons.map(function (r) { return '<option value="' + esc(r.id) + '"' + (f.reason === r.id ? " selected" : "") + ">" + esc(r.id) + "</option>"; }).join("") +
      "</select></div>" +
      '<span class="count">' + list.length + " of " + PAS.products.length + " products</span></div>";

    if (!list.length) {
      h += '<div class="panel empty"><p class="empty-title">No products match these filters</p><p>Try a different category or loss reason.</p><p style="margin-top:12px"><button type="button" class="btn" id="clearFilters">Clear filters</button></p></div>';
    } else {
      h += '<div class="grid">' + list.map(cardHtml).join("") + "</div>";
    }
    app.innerHTML = h;

    app.querySelectorAll(".seg[data-filter] button").forEach(function (b) {
      b.addEventListener("click", function () { state.filters[b.parentNode.getAttribute("data-filter")] = b.getAttribute("data-v"); renderHome(); });
    });
    document.getElementById("reasonSel").addEventListener("change", function (e) { state.filters.reason = e.target.value; renderHome(); });
    var cf = document.getElementById("clearFilters");
    if (cf) cf.addEventListener("click", function () { state.filters = { category: "All", group: "All", reason: "All" }; renderHome(); });
    chartJobs = [];
  }

  function cardHtml(p) {
    var dots = PAS.agents.map(function (a) {
      var on = p.agentsNow[a.id];
      return '<span class="agent' + (on ? " on" : "") + '" title="' + a.name + (on ? " recommends it now" : " does not recommend it now") + '"><span class="dot' + (on ? " on" : "") + '"></span><span class="agent-name">' + a.name + "</span></span>";
    }).join("");
    return '<a class="card" href="#/product/' + p.id + '/overview" data-pid="' + p.id + '"><div class="tile-wrap">' + tile(p) + '<span class="tile-tag">' + groupTag(p) + "</span></div>" +
      '<div class="card-body"><div class="card-name">' + esc(p.name) + '</div><div class="card-price num">£' + p.price + "</div>" +
      '<div class="card-win"><span class="bignum">' + p.winNow + "<small>%</small></span>" + deltaHtml(p.wow) + "</div>" +
      '<div class="from-line">Win rate, from ' + p.winBefore + "% before</div>" +
      '<div class="agents" aria-label="Agents recommending it now">' + dots + "</div>" +
      '<div class="card-foot"><span class="foot-label">Top loss</span>' + reasonChip(p.topLoss) + "</div></div></a>";
  }

  /* ---------- Product page ---------- */
  function renderProduct(pid, tab) {
    var p = product(pid);
    if (!p) { location.replace("#/"); return; }
    if (!byId(TABS, tab)) tab = "overview";
    var pair = product(p.pairWith);
    var h = '<a class="back" href="#/">← All products</a>' +
      '<div class="phead">' + tile(p) +
      '<div class="phead-main"><h1 class="pname">' + esc(p.name) + "</h1>" +
      '<div class="pmeta"><span class="num">£' + p.price + '</span><span class="sep"></span><span>' + p.category + '</span><span class="sep"></span>' + groupTag(p) +
      (pair ? '<span class="sep"></span><span>Compared with: <a href="#/product/' + pair.id + "/" + tab + '">' + esc(pair.name) + "</a></span>" : "") + "</div></div>" +
      '<div class="pwin"><div class="pwin-label">Win rate now</div><div><span class="bignum">' + p.winNow + "%</span></div>" +
      '<div class="pwin-sub">' + p.winBefore + "% before → " + p.winNow + "% now · " + deltaHtml(p.wow) + "</div></div></div>";
    h += '<nav class="tabs" aria-label="Product sections">' + TABS.map(function (t) {
      return '<a class="tab" id="tab-' + t.id + '" href="#/product/' + p.id + "/" + t.id + '"' + (t.id === tab ? ' aria-current="page"' : "") + ">" + t.label + "</a>";
    }).join("") + "</nav>";
    h += '<div id="tabBody"></div>';
    app.innerHTML = h;
    var nav = app.querySelector(".tabs"), act = document.getElementById("tab-" + tab);
    if (nav && act && act.offsetLeft + act.offsetWidth > nav.clientWidth) nav.scrollLeft = act.offsetLeft - 16;
    chartJobs = [];
    var body = document.getElementById("tabBody");
    ({ overview: tabOverview, shoppers: tabShoppers, answers: tabAnswers, fixes: tabFixes, reach: tabReach, results: tabResults })[tab](p, body);
    drawCharts();
  }

  function tabOverview(p, body) {
    var fn = p.funnelNow, prod = fn.reach * fn.mention * fn.pick;
    var fixed = p.group === "Fixed";
    var h = '<div class="cols"><div class="stack">' +
      '<section class="panel panel-pad"><div class="panel-head"><div><h2 class="panel-title">Win rate by week</h2><p class="panel-sub">Share of test answers with ' + esc(shortName(p)) + " in an agent's top 3, all agents</p></div></div>" +
      '<div class="chart" id="ovChart"></div>' +
      '<p class="chart-foot">' + (fixed ? "Reach fixes in week " + PAS.reachFixWeek + " opened doors for every product. Information fixes in week " + PAS.infoFixWeek + " applied to this product." : "Reach fixes in week " + PAS.reachFixWeek + " opened doors for every product. Information fixes were held back from this comparison product on purpose.") + "</p></section>" +
      '<section class="panel"><div class="panel-pad" style="padding-bottom:12px"><h2 class="panel-title">Agents</h2><p class="panel-sub">Whether each agent recommends ' + esc(shortName(p)) + " in week " + PAS.nowWeek + "</p></div>" +
      '<div class="table-scroll"><table class="t"><thead><tr><th>Agent</th><th>Recommends now</th><th>Reads Ridgeline via</th><th>Access method</th></tr></thead><tbody>' +
      PAS.agents.map(function (a) {
        var g = PAS.reachGrid.after[a.id];
        var via = PAS.doors.filter(function (d) { return g[d.id] === "open"; }).map(function (d) { return d.name; }).join(", ") || "None";
        var on = p.agentsNow[a.id];
        return '<tr><td class="agent-cell">' + a.name + "<span>" + a.maker + "</span></td><td>" + (on ? '<span class="yes">Yes</span>' : '<span class="no">No</span>') + "</td><td>" + via + "</td><td>" + a.access + "</td></tr>";
      }).join("") + "</tbody></table></div></section></div>" +
      '<section class="panel panel-pad"><h2 class="panel-title">Where it wins and drops out</h2><p class="panel-sub" style="margin-bottom:14px">Week ' + PAS.nowWeek + ", all agents</p>" +
      '<p class="equation"><b>Win rate</b> = Reach × Mention × Pick + other-path wins</p>' +
      '<p class="calc num">' + pct(fn.reach) + " × " + pct(fn.mention) + " × " + pct(fn.pick) + " = <b>" + fmt1(prod * 100) + "%</b>, plus other paths = <b>" + p.winNow + "%</b></p>" +
      fbar("Reach", "Agent could get to Ridgeline's data", fn.reach) +
      fbar("Mention", "Product came up in the answer", fn.mention) +
      fbar("Pick", "Ranked in the agent's top 3", fn.pick) +
      '<p class="chart-foot" style="margin-top:18px">Other paths: ' + esc(p.otherPathWins) + ".</p></section></div>";
    body.innerHTML = h;
    chartJobs.push({ el: "ovChart", opts: {
      id: "ov", title: p.name + " weekly win rate, weeks 1 to 20", height: 250,
      series: [{ label: shortName(p), values: PAS.seriesFor(p), color: fixed ? "#1E6B3A" : "#344054", width: 2 }],
      markers: [{ week: PAS.reachFixWeek, label: "Reach fixes" }, { week: PAS.infoFixWeek, label: fixed ? "Information fixes" : "Information fixes (held back)", short: fixed ? null : "Info fixes held back", muted: !fixed }]
    } });
  }
  function fbar(name, help, v) {
    return '<div class="fbar"><div class="fbar-top"><div><span class="fbar-name">' + name + '</span> <span class="fbar-help">' + help + '</span></div><span class="fbar-val">' + pct(v) + '</span></div><div class="track"><span style="width:' + (v * 100) + '%"></span></div></div>';
  }

  function questionsFor(p) { return PAS.questions.filter(function (q) { return q.product === p.id; }); }

  function tabShoppers(p, body) {
    var ps = PAS.personas.filter(function (x) { return x.products.indexOf(p.id) >= 0; });
    var qs = questionsFor(p);
    var Q = PAS.questionSetSize;
    var h = '<h2 class="section-title">Shoppers who would buy this</h2><div class="personas">' + ps.map(function (x) {
      var others = x.products.filter(function (id) { return id !== p.id; }).map(function (id) { return shortName(product(id)); });
      return '<div class="persona"><div class="avatar" aria-hidden="true">' + x.name[0] + '</div><div><div class="persona-name">' + x.name + '</div><div class="persona-line">' + esc(x.line) + "</div>" +
        (others.length ? '<div class="persona-also">Also shops for ' + others.join(", ") + "</div>" : "") + "</div></div>";
    }).join("") + "</div>";
    h += '<h2 class="section-title">Questions they ask</h2><section class="panel"><div class="table-scroll"><table class="t" style="min-width:720px"><thead><tr><th>Question</th><th>Shopper</th>' +
      PAS.agents.map(function (a) { return '<th class="c">' + a.name + "</th>"; }).join("") + "</tr></thead><tbody>" +
      qs.map(function (q) {
        return '<tr><td><div class="q-text">' + esc(q.text) + '</div><div class="q-tags">' + (q.type === "brand" ? '<span class="tag brand-q">Brand</span>' : '<span class="tag brand-q">Open</span>') + (q.hidden ? '<span class="tag hidden-q">Hidden</span>' : "") + "</div></td>" +
          "<td>" + persona(q.persona).name + "</td>" +
          PAS.agents.map(function (a) {
            var r = resultFor(p, q, a.id, "after");
            return '<td class="c">' + (r.result === "won" ? '<span class="mark won" title="' + a.name + ': recommended #' + r.rank + '">#' + r.rank + "</span>" : '<span class="mark lost" title="' + a.name + ': not recommended">✕</span>') + "</td>";
          }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="setnote">Showing ' + qs.length + " of " + Q.perCategory + " questions in " + p.category + ", including " + Q.hiddenPerCategory + " hidden ones that are never used to choose fixes. Each is asked by " + Q.personas + " personas, " + Q.runsPerQuestion + " runs per agent. Marks show week " + PAS.nowWeek + ": #N is the product's rank in the agent's answer, ✕ means it wasn't in the top 3.</p></section>";
    body.innerHTML = h;
  }

  function tabAnswers(p, body) {
    var qs = questionsFor(p);
    var st = state.answers[p.id] || (state.answers[p.id] = { q: qs[0].id, phase: "after" });
    var q = byId(qs, st.q) || qs[0];
    var personaIds = [];
    qs.forEach(function (x) { if (personaIds.indexOf(x.persona) < 0) personaIds.push(x.persona); });
    var pqs = qs.filter(function (x) { return x.persona === q.persona; });
    var isHero = p.id === PAS.story.product && q.text === PAS.story.question;
    var phase = isHero ? st.phase : "after";
    var who = persona(q.persona);

    var h = '<div class="pickers"><div class="picker"><label for="pSel">Shopper</label><select id="pSel" class="select">' +
      personaIds.map(function (id) { return '<option value="' + id + '"' + (id === q.persona ? " selected" : "") + ">" + persona(id).name + "</option>"; }).join("") + "</select></div>" +
      '<div class="picker"><label for="qSel">Question</label><select id="qSel" class="select">' +
      pqs.map(function (x) { return '<option value="' + x.id + '"' + (x.id === q.id ? " selected" : "") + ">" + esc(x.text) + "</option>"; }).join("") + "</select></div>" +
      (isHero ? '<div class="seg" role="group" aria-label="Run"><button type="button" data-phase="before" aria-pressed="' + (phase === "before") + '">Before (week 9)</button><button type="button" data-phase="after" aria-pressed="' + (phase === "after") + '">After (week 20)</button></div>' : '<span class="muted small" style="margin-left:auto">Week ' + PAS.nowWeek + " run</span>") +
      "</div>";
    h += '<div class="asked"><div class="avatar" aria-hidden="true">' + who.name[0] + '</div><div><div class="asked-q">“' + esc(q.text) + '”</div><div class="asked-who">' + who.name + ": " + esc(who.line) + "</div></div></div>";
    h += '<div class="answers" id="agentGrid">' + PAS.agents.map(function (a) {
      var r = resultFor(p, q, a.id, phase);
      var verdict = r.result === "won" ? '<span class="verdict won">Recommended #' + r.rank + "</span>"
        : (r.rank ? '<span class="verdict lost">Mentioned #' + r.rank + ", not top 3</span>" : '<span class="verdict lost">Not recommended</span>');
      var ans = esc(r.answer);
      if (r.result === "won") ans = ans.replace(new RegExp("(Ridgeline " + p.name.split(" ")[0] + "(?: [A-Z0-9][A-Za-z0-9-]*)*)", "g"), "<mark>$1</mark>");
      return '<article class="acard"><div class="acard-head"><div class="acard-agent">' + a.name + "<span>" + a.maker + "</span></div>" + verdict + "</div>" +
        '<div class="bubble">' + ans + "</div>" +
        '<div class="sources"><span class="sources-label">Sources</span>' + r.sources.map(function (s) { return '<span class="src' + (/ridgeline/i.test(s) ? " ours" : "") + '">' + esc(s) + "</span>"; }).join("") + "</div>" +
        (r.result === "lost" ? '<div class="why"><div>' + reasonChip(r.reason) + "</div><p>" + esc(r.why) + "</p></div>" : "") +
        "</article>";
    }).join("") + "</div>";
    h += '<p class="judge">Scored by AI judge · ' + Math.round(PAS.results.judgeAgreement * 100) + "% agreement with human audit</p>";
    body.innerHTML = h;

    document.getElementById("pSel").addEventListener("change", function (e) {
      var first = qs.filter(function (x) { return x.persona === e.target.value; })[0];
      st.q = first.id; tabAnswers(p, body);
    });
    document.getElementById("qSel").addEventListener("change", function (e) { st.q = e.target.value; tabAnswers(p, body); });
    body.querySelectorAll("[data-phase]").forEach(function (b) {
      b.addEventListener("click", function () { st.phase = b.getAttribute("data-phase"); tabAnswers(p, body); });
    });
  }

  var STATUS = {
    "Flagged": "#667085", "In review": "#B54708", "Live": "#7A3FD6", "Re-tested": "#1E6B3A", "Held back": "#D0D5DD"
  };
  function tabFixes(p, body) {
    var rows = PAS.lossQueue.filter(function (l) { return l.product === p.id; });
    var h = "";
    if (p.group !== "Fixed" && rows.length) h += '<p class="notice">Untouched comparison product: losses are recorded but deliberately not fixed, so it shows what would have happened without DaVinci.</p>';
    if (!rows.length) {
      h += '<section class="panel empty">' + (p.group === "Fixed"
        ? '<p class="empty-title">No open losses</p><p>Every loss found for this product has a fix live and re-tested.</p>'
        : '<p class="empty-title">Untouched comparison product: no fixes applied, by design</p><p>It stays as it is so we can measure what the fixes on ' + esc(product(p.pairWith).name) + ' changed.</p><p style="margin-top:12px"><a class="btn" href="#/product/' + p.pairWith + '/fixes">See fixes on ' + esc(shortName(product(p.pairWith))) + "</a></p>") + "</section>";
    } else {
      h += '<section class="panel" id="fixTable"><div class="table-scroll"><table class="t" style="min-width:980px"><thead><tr><th>Agent</th><th>Reason</th><th>Evidence</th><th>Fix</th><th>DaVinci tool</th><th>Status</th><th class="r">Lift</th></tr></thead><tbody>' +
        rows.map(function (l) {
          var tool = l.tool === "—" ? '<span class="muted">—</span>' : '<span class="pill-tool' + (l.tool === "Flagged to brand" ? " neutral" : "") + '">' + esc(l.tool) + "</span>";
          return '<tr><td class="agent-cell">' + agent(l.agent).name + "</td><td>" + reasonChip(l.reason) + '</td><td class="evidence">' + esc(l.evidence) + '</td><td class="fix">' + esc(l.fix) + "</td><td>" + tool + '</td><td><span class="status"><i style="background:' + STATUS[l.status] + '"></i>' + l.status + '</span></td><td class="r ' + (/^\+/.test(l.lift) ? "lift-up" : "muted") + '">' + esc(l.lift) + "</td></tr>";
        }).join("") + "</tbody></table></div></section>";
    }
    h += '<section class="panel legend" aria-label="Loss reasons and what we do">' + PAS.reasons.map(function (r) {
      return '<div class="legend-item">' + reasonChip(r.id) + "<p>" + esc(r.fix) + "</p></div>";
    }).join("") + "</section>";
    body.innerHTML = h;
  }

  var STATUS_LABEL = { open: "Open", partial: "Partial", closed: "Closed", na: "Not used by this agent" };
  function tabReach(p, body) {
    var G = PAS.reachGrid, ph = state.reachPhase, grid = G[ph];
    var sel = state.reachCell;
    var h = '<section class="panel panel-pad"><div class="panel-head"><div><h2 class="panel-title">Can each agent reach Ridgeline?</h2><p class="panel-sub">Brand-level: the same doors serve every product. Select a cell for details.</p></div>' +
      '<div class="seg" role="group" aria-label="Run"><button type="button" data-ph="before" aria-pressed="' + (ph === "before") + '">Before (week 9)</button><button type="button" data-ph="after" aria-pressed="' + (ph === "after") + '">After (week 20)</button></div></div>' +
      '<div class="table-scroll"><table class="reach-grid"><thead><tr><th style="width:120px">Agent</th>' + PAS.doors.map(function (d) { return "<th>" + d.name + "<span>" + esc(d.help) + "</span></th>"; }).join("") + "</tr></thead><tbody>" +
      PAS.agents.map(function (a) {
        return '<tr><th scope="row">' + a.name + "</th>" + PAS.doors.map(function (d) {
          var k = a.id + "." + d.id, s = grid[a.id][d.id], note = G.notes[k];
          return '<td><button type="button" class="rcell ' + s + (note ? " has-note" : "") + '" data-k="' + k + '" aria-pressed="' + (sel === k) + '">' + STATUS_LABEL[s] + "</button></td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="rnote" id="rnote" aria-live="polite"></div></section>';
    h += '<section class="panel panel-pad" style="margin-top:16px"><div class="otherpath"><h2 class="panel-title">Other-path wins</h2><span class="val">' + esc(p.otherPathWins) + '</span></div><p class="panel-sub" style="margin-top:4px">Recommended via training data or a retailer listing, not via Ridgeline\'s own data.</p></section>';
    body.innerHTML = h;
    function showNote(k) {
      var el = document.getElementById("rnote");
      if (!k) { el.innerHTML = '<span class="muted">Cells with a dot have a note on what we found and fixed. Hover over or select a cell to read it.</span>'; return; }
      var parts = k.split("."), a = agent(parts[0]), d = byId(PAS.doors, parts[1]), s = grid[parts[0]][parts[1]];
      el.innerHTML = "<b>" + a.name + ", " + d.name.toLowerCase() + ":</b> " + STATUS_LABEL[s].toLowerCase() + ". " + esc(G.notes[k] || (s === "na" ? "This agent doesn't use this door." : d.help + " " + (s === "open" ? "Yes, in both runs." : "")));
    }
    showNote(sel);
    body.querySelectorAll(".rcell").forEach(function (b) {
      b.addEventListener("mouseenter", function () { showNote(b.getAttribute("data-k")); });
      b.addEventListener("mouseleave", function () { showNote(state.reachCell); });
      b.addEventListener("focus", function () { showNote(b.getAttribute("data-k")); });
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-k"); state.reachCell = state.reachCell === k ? null : k;
        body.querySelectorAll(".rcell").forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-k") === state.reachCell)); });
        showNote(state.reachCell);
      });
    });
    body.querySelectorAll("[data-ph]").forEach(function (b) {
      b.addEventListener("click", function () { state.reachPhase = b.getAttribute("data-ph"); tabReach(p, body); });
    });
  }

  function tabResults(p, body) {
    var q = product(p.pairWith);
    var fx = p.group === "Fixed" ? p : q, un = p.group === "Fixed" ? q : p;
    var gap = fx.winNow - un.winNow, hgap = fx.hiddenWin - un.hiddenWin;
    var R = PAS.results;
    var h = '<div class="cols"><section class="panel panel-pad" id="resultsChart"><div class="panel-head"><div><h2 class="panel-title">' + esc(shortName(fx)) + " (fixed) vs " + esc(shortName(un)) + ' (untouched)</h2><p class="panel-sub">Weekly win rate, matched pair</p></div></div>' +
      '<div class="chart" id="resChart"></div>' +
      '<p class="gapline">Gap at week ' + PAS.nowWeek + ": <b>" + (gap >= 0 ? "+" : "−") + Math.abs(gap) + " pts</b> for the fixed product (" + fx.winNow + "% vs " + un.winNow + "%). Across all pairs: <b>+" + fmt1(R.gapPts) + " pts</b>, target +" + R.targetPts + ".</p></section>" +
      '<div class="stack"><section class="panel"><div class="panel-pad" style="padding-bottom:12px"><h2 class="panel-title">Hidden questions vs all questions</h2><p class="panel-sub">Win rate, week ' + PAS.nowWeek + "</p></div>" +
      '<div class="table-scroll"><table class="t compare-table"><thead><tr><th>Product</th><th class="num">All questions</th><th class="num">Hidden only</th></tr></thead><tbody>' +
      [fx, un].map(function (x) { return "<tr><td><b>" + esc(shortName(x)) + '</b> <span class="muted small">' + (x.group === "Fixed" ? "fixed" : "untouched") + '</span></td><td class="num">' + x.winNow + '%</td><td class="num">' + x.hiddenWin + "%</td></tr>"; }).join("") +
      '<tr><td class="muted">Gap</td><td class="num yes">' + (gap >= 0 ? "+" : "−") + Math.abs(gap) + ' pts</td><td class="num yes">' + (hgap >= 0 ? "+" : "−") + Math.abs(hgap) + " pts</td></tr>" +
      "</tbody></table></div></section>" +
      '<section class="panel panel-pad method"><h2 class="panel-title">How we measure</h2><ul>' +
      "<li>Each fixed product is matched with an untouched comparison product that doesn't compete for the same questions.</li>" +
      "<li>The " + PAS.questionSetSize.hiddenPerCategory + " hidden questions per category are never used to choose fixes, so a gap there is not tuned to the test.</li>" +
      "<li>Results are judged on 4–6 week trends, not single weeks.</li></ul></section></div></div>";
    body.innerHTML = h;
    chartJobs.push({ el: "resChart", opts: {
      id: "res", title: fx.name + " versus " + un.name + ", weekly win rate, weeks 1 to 20", height: 260,
      series: [
        { label: shortName(fx), values: PAS.seriesFor(fx), color: "#1E6B3A", width: 2 },
        { label: shortName(un), values: PAS.seriesFor(un), color: "#98A2B3", width: 1.75 }
      ],
      markers: [{ week: PAS.reachFixWeek, label: "Reach fixes" }, { week: PAS.infoFixWeek, label: "Information fixes (" + shortName(fx) + " only)", short: "Information fixes" }]
    } });
  }

  /* ---------- Router ---------- */
  var lastRoute = "";
  function route() {
    var hsh = location.hash || "#/";
    var m = hsh.match(/^#\/product\/([^/]+)(?:\/([^/]+))?/);
    var key;
    if (m) { key = "p:" + m[1]; renderProduct(m[1], m[2] || "overview"); }
    else { key = "home"; renderHome(); }
    if (key !== lastRoute) window.scrollTo(0, 0);
    lastRoute = key;
    Tour.reposition();
  }
  window.addEventListener("hashchange", route);
  var rz;
  window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { drawCharts(); Tour.reposition(); }, 120); });

  /* ---------- Brand switcher ---------- */
  var bb = document.getElementById("brandBtn"), bm = document.getElementById("brandMenu");
  bb.addEventListener("click", function (e) { e.stopPropagation(); var open = bm.hidden; bm.hidden = !open; bb.setAttribute("aria-expanded", String(open)); });
  document.addEventListener("click", function () { bm.hidden = true; bb.setAttribute("aria-expanded", "false"); });

  /* ---------- Guided tour ---------- */
  var Tour = (function () {
    var KEY = "pas-tour-done";
    var done = false;
    try { done = localStorage.getItem(KEY) === "1"; } catch (e) { /* storage unavailable: keep in memory */ }
    var steps = [
      { hash: "#/", target: "#summaryStrip", title: "Your headline numbers", text: "How Ridgeline is doing across all agents." },
      { hash: "#/", target: '.card[data-pid="cairngorm"]', title: "One card per product", text: "Each product shows its win rate and which agents recommend it." },
      { hash: "#/product/cairngorm/answers", target: ".acard", title: "What agents said", text: "See exactly what each agent told a shopper." },
      { hash: "#/product/cairngorm/fixes", target: "#fixTable", title: "Why it loses & fixes", text: "Every loss gets a reason, and each reason a fix." },
      { hash: "#/product/cairngorm/results", target: "#resultsChart", title: "Results", text: "Fixed products vs untouched ones proves the lift." }
    ];
    var i = -1, rendered = -1;
    var ring = document.getElementById("tourRing"), pop = document.getElementById("tourPop");

    function start() {
      state.filters = { category: "All", group: "All", reason: "All" };
      state.answers.cairngorm = { q: "q01", phase: "after" };
      go(0);
    }
    function go(n) {
      i = n;
      var s = steps[i];
      if ((location.hash || "#/") !== s.hash) {
        location.hash = s.hash; // hashchange → route() → reposition()
      } else {
        if (s.hash === "#/") renderHome();
        reposition(true);
      }
      if ((location.hash || "#/") === s.hash) setTimeout(function () { reposition(true); }, 30);
    }
    function end() {
      i = -1; rendered = -1; ring.hidden = true; pop.hidden = true; done = true;
      try { localStorage.setItem(KEY, "1"); } catch (e) { /* ignore */ }
    }
    function reposition(scroll) {
      if (i < 0) return;
      var s = steps[i];
      var t = document.querySelector(s.target);
      if (!t) { ring.hidden = true; pop.hidden = true; return; }
      var vh = window.innerHeight, vw = document.documentElement.clientWidth;
      var r = t.getBoundingClientRect();
      if (scroll) {
        var desired = Math.max(0, window.scrollY + r.top - 90);
        if (r.top < 70 || r.bottom > vh - 200) window.scrollTo(0, desired);
        r = t.getBoundingClientRect();
      }
      var pad = 6;
      ring.hidden = false;
      ring.style.top = (r.top + window.scrollY - pad) + "px";
      ring.style.left = (r.left + window.scrollX - pad) + "px";
      ring.style.width = (r.width + pad * 2) + "px";
      ring.style.height = (r.height + pad * 2) + "px";

      if (rendered !== i) { rendered = i; pop.innerHTML = '<div class="tour-step">Step ' + (i + 1) + " of " + steps.length + '</div><h2 class="tour-title" id="tourTitle">' + esc(s.title) + '</h2><p class="tour-text">' + esc(s.text) + "</p>" +
        '<div class="tour-actions"><button type="button" class="linkish" data-t="skip">Skip tour</button>' +
        (i > 0 ? '<button type="button" class="btn" data-t="back">Back</button>' : "") +
        '<button type="button" class="btn primary" data-t="next">' + (i === steps.length - 1 ? "Finish" : "Next") + "</button></div>";
        pop.hidden = false;
      }
      pop.hidden = false;
      var pw = pop.offsetWidth, ph = pop.offsetHeight, gap = 14;
      var left = Math.min(Math.max(12, r.left), vw - pw - 12);
      var top, side;
      if (r.bottom + gap + ph < vh - 8) { top = r.bottom + gap + pad; side = "below"; }
      else if (r.top - gap - ph > 60) { top = r.top - gap - ph - pad; side = "above"; }
      else if (vw - r.right > pw + 24) { left = r.right + 16; top = Math.max(70, r.top); side = "none"; }
      else { top = vh - ph - 16; side = "none"; }
      pop.setAttribute("data-side", side);
      pop.style.left = (left + window.scrollX) + "px";
      pop.style.top = (top + window.scrollY) + "px";
      var ax = Math.min(Math.max(16, r.left + Math.min(r.width / 2, 60) - left), pw - 26);
      pop.style.setProperty("--ax", ax + "px");
    }
    pop.addEventListener("click", function (e) {
      var b = e.target.closest("[data-t]"); if (!b) return;
      var a = b.getAttribute("data-t");
      if (a === "skip") end();
      else if (a === "back") go(Math.max(0, i - 1));
      else if (i === steps.length - 1) end();
      else go(i + 1);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && i >= 0) end(); });
    window.addEventListener("scroll", function () { if (i >= 0) reposition(false); }, { passive: true });
    return {
      start: start, reposition: function (s) { if (i >= 0) requestAnimationFrame(function () { reposition(s !== false); }); },
      maybeAuto: function () { if (!done && (location.hash === "" || location.hash === "#/" || location.hash === "#")) setTimeout(start, 350); },
      active: function () { return i >= 0; }
    };
  })();

  document.getElementById("restartTour").addEventListener("click", function () { Tour.start(); });

  route();
  Tour.maybeAuto();
})();
