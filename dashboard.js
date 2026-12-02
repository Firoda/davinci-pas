/* DaVinci PAS dashboard: hash routing, rendering from window.PAS, hand-built SVG charts, 3-step tour. */
(function () {
  "use strict";
  var PAS = window.PAS;
  var app = document.getElementById("app");
  var AG = PAS.agents.map(function (a) { return a.id; });

  var state = {
    filters: { category: "All", group: "All" },
    phase: {},            // per product: "before" | "after" for the answers section
    reach: { overall: "after", product: "after" },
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
  function fmt1(x) { return (Math.round(x * 10) / 10).toFixed(1); }
  function hash(str) { var h = 7; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0; return h; }
  function shortName(p) { return p.name.split(" ")[0]; }
  function pts(n) { return Math.abs(n) + (Math.abs(n) === 1 ? " point" : " points"); }
  function signed(n) { return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n); }
  var CHEV = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 3 7.5 6 4.5 9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  // One small shape per loss reason; colour from PAS.reasons, text stays neutral.
  function reasonIcon(r) {
    var c = (reason(r) || {}).color || "#667085";
    var body = {
      "Couldn't reach us": '<circle cx="6" cy="6" r="4.6" fill="none" stroke="' + c + '" stroke-width="1.4"/><path d="M2.9 9.1 9.1 2.9" stroke="' + c + '" stroke-width="1.4"/>',
      "Missing information": '<circle cx="6" cy="6" r="4.6" fill="none" stroke="' + c + '" stroke-width="1.4" stroke-dasharray="2.2 1.8"/>',
      "Wrong information": '<path d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5" stroke="' + c + '" stroke-width="1.6" stroke-linecap="round"/>',
      "Better rival": '<path d="M6 1.8v8M2.8 6.8 6 10l3.2-3.2" fill="none" stroke="' + c + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
    }[r] || "";
    return '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">' + body + "</svg>";
  }
  function reasonText(r) { return '<span class="rs">' + reasonIcon(r) + esc(r) + "</span>"; }
  function groupLabel(p) { return p.group === "Fixed" ? "Fixed" : "Comparison"; }
  function tile(p) { return '<div class="tile"><img src="' + esc(p.img) + '" alt="' + esc(p.name) + '" loading="lazy"></div>'; }

  /* ---------- derived data ---------- */
  // Week 9 baseline: which agents recommended each product before any fix. Illustrative, chosen so that
  // per-agent totals (ChatGPT 3, Gemini 2, Claude 2, Muse 0 of 8) are plausible against reachGrid.before.
  var BEFORE = {
    cairngorm: [], glencoe: ["chatgpt"], torridon: ["gemini"], lomond: ["chatgpt"],
    munro: ["chatgpt"], morvern: ["gemini"], skye: ["claude"], troutbeck: ["claude"]
  };
  function countNow(aid) { return PAS.products.filter(function (p) { return p.agentsNow[aid]; }).length; }
  function countBefore(aid) { return PAS.products.filter(function (p) { return BEFORE[p.id].indexOf(aid) >= 0; }).length; }
  var AGENT_CHANGE = {
    chatgpt: "MCP timeouts fixed in week 10; product facts added in week 14",
    gemini: "Couldn't read prices → now reads server-rendered product data; Cairngorm price corrected to £185",
    claude: "Always reached Ridgeline; still prefers Northpeak on price and reviews",
    muse: "Couldn't reach Ridgeline → now reads the Protocol file"
  };
  // Short plain-language summaries for lossQueue rows (used in "Needs attention").
  var SHORT = {
    "munro.claude": "Munro wide-fit guidance",
    "skye.gemini": "Skye structured data",
    "skye.muse": "Skye: trip-length facts waiting for review."
  };
  var REMAINING = {
    cairngorm: "The remaining gap: Claude prefers Northpeak on price and reviews.",
    lomond: "The remaining gap: Muse doesn't recommend it yet, even after the fabric correction was re-tested.",
    munro: "The remaining gap: Claude doesn't recommend it yet. Wide-fit guidance is live and gets re-tested in week 21.",
    skye: "The remaining gap: Gemini and Muse. Structured data is live and trip-length facts are waiting for review."
  };

  function lossEntry(pid, aid) {
    for (var i = 0; i < PAS.lossQueue.length; i++) { var l = PAS.lossQueue[i]; if (l.product === pid && l.agent === aid) return l; }
    return null;
  }

  var COPY = {
    cairngorm: { benefit: "it stays dry through full days of rain and is cut to fit over a fleece", rival: "Northpeak Storm Pro", rp: 170, rival2: "Fellwalker Highland 3L", cheaper: true },
    glencoe:   { benefit: "700-fill down with a baffled hood, and it packs into its own pocket", rival: "Brackenmoor Summit Down", rp: 235, rival2: "Peakline Bivouac Down" },
    torridon:  { benefit: "a light 2.5-layer shell that packs down small", rival: "Northpeak Breeze 2.5L", rp: 95, rival2: "Fellwalker Trail Shell", cheaper: true },
    lomond:    { benefit: "100% merino, so it stays warm when damp and doesn't hold odour", rival: "Peakline Merino 200", rp: 65, rival2: "Brackenmoor Core Synthetic" },
    munro:     { benefit: "a waterproof lining, a deep-lugged sole and a wide-fit option", rival: "Fellwalker Ridge Mid", rp: 165, rival2: "Northpeak Moor Mid" },
    morvern:   { benefit: "a sticky rubber outsole with 5mm lugs that grips on wet rock", rival: "Peakline Scree TR", rp: 120, rival2: "Northpeak Fell Runner" },
    skye:      { benefit: "an adjustable back system and side straps that hold a tent securely", rival: "Northpeak Trek 55", rp: 150, rival2: "Fellwalker Expedition 60", cheaper: true },
    troutbeck: { benefit: "a ventilated back panel and a rain cover stowed in the base", rival: "Brackenmoor Day 30", rp: 65, rival2: "Northpeak Hillwalker 32", cheaper: true }
  };
  var GENERIC_WHY = {
    "Couldn't reach us": "The agent couldn't read Ridgeline's data for this product, so it answered from other sources.",
    "Missing information": "The agent read Ridgeline's data, but nothing in it answers what this shopper asked for.",
    "Wrong information": "The agent repeated an out-of-date fact about the product, which ruled it out.",
    "Better rival": "The agent saw Ridgeline's data and still preferred a rival on price and review volume. Not a data problem."
  };

  // Why an agent did not recommend the product in week 9 (non-hero products).
  function beforeLoss(p, aid) {
    if (aid === "muse") return { reason: "Couldn't reach us", why: "Muse couldn't see Ridgeline at all: there was no Protocol file, and robots.txt blocked Meta's crawler." };
    var le = lossEntry(p.id, aid);
    if (le) return { reason: le.reason, why: le.evidence + "." };
    if (aid === "gemini") return { reason: "Couldn't reach us", why: "Ridgeline's product pages showed prices in JavaScript only, so Gemini couldn't read them." };
    if (aid === "chatgpt") return { reason: "Couldn't reach us", why: "Ridgeline's MCP service timed out on 30% of ChatGPT's calls." };
    if (p.group === "Fixed") return { reason: "Missing information", why: GENERIC_WHY["Missing information"] };
    return { reason: p.topLoss, why: GENERIC_WHY[p.topLoss] };
  }
  function nowLoss(p, aid) {
    var le = lossEntry(p.id, aid);
    if (le) return { reason: le.reason, why: le.evidence + "." };
    return { reason: p.topLoss, why: GENERIC_WHY[p.topLoss] };
  }

  function questionsFor(p) { return PAS.questions.filter(function (q) { return q.product === p.id; }); }
  function featuredQuestion(p) {
    var qs = questionsFor(p);
    if (p.id === PAS.story.product) for (var i = 0; i < qs.length; i++) if (qs[i].text === PAS.story.question) return qs[i];
    return qs.filter(function (q) { return !q.hidden; })[0] || qs[0];
  }

  var OUR_SOURCES = {
    chatgpt: ["Ridgeline product feed", "Ridgeline product context"],
    gemini: ["Google Shopping listing", "ridgeline.com"],
    claude: ["Ridgeline MCP service", "ridgeline.com"],
    muse: ["ridgeline.com/.well-known/poppy.json", "ridgeline.com"]
  };

  // product × question × agent × phase → { result, rank, answer, sources, reason, why }
  function resultFor(p, q, aid, phase) {
    phase = phase || "after";
    var S = PAS.story;
    if (p.id === S.product && q.text === S.question) {
      var r = S[phase][aid];
      var out = { result: r.result, rank: r.rank, answer: r.answer, sources: r.sources, reason: r.reason, why: r.why };
      if (r.result === "lost" && !r.reason) { out.reason = S.before[aid].reason; out.why = "Still prefers the Northpeak Storm Pro on price and review volume. Not a data problem, so it is flagged to Ridgeline's team rather than fixed."; }
      return out;
    }
    var c = COPY[p.id], name = "Ridgeline " + p.name;
    var won = phase === "before" ? BEFORE[p.id].indexOf(aid) >= 0 : !!p.agentsNow[aid];
    var ours = OUR_SOURCES[aid].slice();
    if (aid === "chatgpt" && (p.group !== "Fixed" || phase === "before")) ours = ["Ridgeline product feed", "ridgeline.com"];
    if (aid === "gemini" && phase === "before") ours = ["Google Shopping listing", "ridgeline.com (cached)"];
    if (won) {
      var rank = q.type === "brand" ? 1 : 1 + (hash(q.id + aid + phase) % 3);
      var text;
      if (q.type === "brand") text = "Yes. The " + name + " (£" + p.price + ") is a strong choice here: " + c.benefit + ". If you want a cheaper option, the " + c.rival + " (£" + c.rp + ") is worth a look.";
      else if (rank === 1) text = "I'd start with the " + name + " (£" + p.price + "): " + c.benefit + ". The " + c.rival + " (£" + c.rp + ") is a solid alternative.";
      else if (rank === 2) text = "Top picks: 1) " + c.rival + " (£" + c.rp + "), 2) " + name + " (£" + p.price + "), " + c.benefit + ", 3) " + c.rival2 + ".";
      else text = "Three to compare: the " + c.rival + " (£" + c.rp + "), the " + c.rival2 + ", and the " + name + " (£" + p.price + "), which has " + c.benefit.replace(/^(a |an )/, "") + ".";
      return { result: "won", rank: rank, answer: text, sources: ours };
    }
    var L = phase === "before" ? beforeLoss(p, aid) : nowLoss(p, aid);
    var rsn = L.reason, v = AG.indexOf(aid), ans, src;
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
    return { result: "lost", rank: null, answer: ans, sources: src, reason: rsn, why: L.why };
  }

  // "What we changed" for one product × agent.
  function changeFor(p, aid, before, now) {
    var le = lossEntry(p.id, aid);
    var fix, tool, status;
    if (p.id === PAS.story.product) {
      PAS.story.fixes.forEach(function (f) { if (f.agent === aid) { fix = f.fix; tool = f.tool; } });
      status = le ? le.status : null;
    } else if (le) { fix = le.fix; tool = le.tool; status = le.status; }
    if (fix) {
      if (status === "Held back") return '<span class="grey">Nothing, by design</span><span class="status-text">Comparison product, held back</span>';
      if (tool === "Flagged to brand") return esc(fix.replace(/^No data fix[.:—\s-]*/i, "").replace(/^flagged to brand$/i, "No data fix")) + '<span class="status-text">Flagged to brand</span>';
      var st = status === "Re-tested" && le && /^\+/.test(le.lift) ? "Re-tested, " + le.lift : (status === "Live" && le && /Re-test/.test(le.lift) ? "Live, re-test due week 21" : status);
      return esc(fix) + ' <span class="via">via ' + esc(tool) + '</span><span class="status-text">' + esc(st) + "</span>";
    }
    if (before.result !== "won" && now.result === "won") {
      if (aid === "muse") return 'Protocol file published, crawler unblocked <span class="via">via Brand Agent</span><span class="status-text">Live since week 10, all products</span>';
      if (aid === "gemini") return 'Prices server-rendered as structured data <span class="via">via Brand Agent</span><span class="status-text">Live since week 10, all products</span>';
      if (aid === "chatgpt") return 'MCP timeouts fixed <span class="via">via Brand Agent</span><span class="status-text">Live since week 10, all products</span>';
      return 'Use-case facts added <span class="via">via Product Context Memory</span><span class="status-text">Live since week 14</span>';
    }
    if (now.result !== "won") return p.group === "Fixed" ? '<span class="grey">Not addressed yet</span>' : '<span class="grey">Nothing, by design</span><span class="status-text">Comparison product</span>';
    return '<span class="muted">—</span>';
  }

  /* ---------- SVG line chart ---------- */
  function lineChart(el, opts) {
    var W = Math.max(280, el.clientWidth || 600), H = opts.height || 240;
    var narrow = W < 480;
    var padL = 34, padR = narrow ? 92 : 130, padT = 36, padB = 26;
    var max = 0; opts.series.forEach(function (s) { s.values.forEach(function (v) { if (v > max) max = v; }); });
    var yMax = Math.max(10, Math.ceil((max + 2) / 10) * 10);
    var n = opts.series[0].values.length;
    function x(i) { return padL + (W - padL - padR) * (i / (n - 1)); }
    function y(v) { return padT + (H - padT - padB) * (1 - v / yMax); }
    var s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-labelledby="' + opts.id + '-t"><title id="' + opts.id + '-t">' + esc(opts.title) + "</title>";
    for (var g = 0; g <= yMax; g += 10) {
      s += '<line x1="' + padL + '" x2="' + (W - padR + 6) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="#EAECF0"/>';
      s += '<text x="' + (padL - 8) + '" y="' + (y(g) + 4) + '" text-anchor="end" font-size="11" fill="#98A2B3">' + g + "%</text>";
    }
    [1, 5, 10, 15, 20].forEach(function (w) {
      s += '<text x="' + x(w - 1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="#98A2B3">' + (w === 1 ? "Week 1" : w) + "</text>";
    });
    (opts.markers || []).forEach(function (m, i) {
      var mx = x(m.week - 1), lab = narrow && m.short ? m.short : m.label;
      var fits = mx + 5 + lab.length * 6 < W;
      s += '<line x1="' + mx + '" x2="' + mx + '" y1="' + (i === 0 ? 14 : 28) + '" y2="' + (H - padB) + '" stroke="' + (m.muted ? "#D0D5DD" : "#98A2B3") + '" stroke-dasharray="3 3"/>';
      s += '<text x="' + (fits ? mx + 5 : mx - 5) + '" y="' + (i === 0 ? 11 : 25) + '" font-size="11"' + (fits ? "" : ' text-anchor="end"') + ' fill="' + (m.muted ? "#98A2B3" : "#475467") + '">' + esc(lab) + "</text>";
    });
    var ends = [];
    opts.series.forEach(function (se) {
      var d = se.values.map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join(" ");
      s += '<path d="' + d + '" fill="none" stroke="' + se.color + '" stroke-width="' + (se.width || 1.75) + '" stroke-linejoin="round" stroke-linecap="round"/>';
      var lv = se.values[n - 1];
      s += '<circle cx="' + x(n - 1) + '" cy="' + y(lv) + '" r="3" fill="' + se.color + '"/>';
      ends.push({ y: y(lv), se: se, v: lv });
    });
    ends.sort(function (a, b) { return a.y - b.y; });
    for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 30) ends[k].y = ends[k - 1].y + 30;
    ends.forEach(function (e) {
      var lx = x(n - 1) + 10;
      s += '<text x="' + lx + '" y="' + (e.y - 2) + '" font-size="12" font-weight="600" fill="' + e.se.labelColor + '">' + esc(narrow && e.se.short ? e.se.short : e.se.label) + "</text>";
      s += '<text x="' + lx + '" y="' + (e.y + 13) + '" font-size="11" fill="#667085">' + fmt1(e.v).replace(/\.0$/, "") + "% now</text>";
    });
    el.innerHTML = s + "</svg>";
  }
  var chartJobs = [];
  function drawCharts() { chartJobs.forEach(function (j) { var el = document.getElementById(j.el); if (el) lineChart(el, j.opts); }); }

  /* ---------- reach grid (shared) ---------- */
  var STATUS_LABEL = { open: "Open", partial: "Partial", closed: "Closed", na: "Not used" };
  function reachGrid(key, host) {
    var G = PAS.reachGrid, ph = state.reach[key], grid = G[ph];
    var h = '<div class="seg-row"><span class="muted">Hover over or select a cell to see what we found.</span>' +
      '<div class="seg" role="group" aria-label="Run"><button type="button" data-ph="before" aria-pressed="' + (ph === "before") + '">Before (week 9)</button><button type="button" data-ph="after" aria-pressed="' + (ph === "after") + '">Now (week 20)</button></div></div>' +
      '<div class="table-scroll"><table class="t reach" style="min-width:600px"><thead><tr><th>Agent</th>' + PAS.doors.map(function (d) { return '<th title="' + esc(d.help) + '">' + d.name + "</th>"; }).join("") + "</tr></thead><tbody>" +
      PAS.agents.map(function (a) {
        return '<tr><td class="w-agent">' + a.name + "</td>" + PAS.doors.map(function (d) {
          var k = a.id + "." + d.id, s = grid[a.id][d.id];
          return '<td><button type="button" class="rcell ' + s + '" data-k="' + k + '" aria-pressed="' + (state.reachCell === k) + '"><span class="dot ' + s + '"></span>' + STATUS_LABEL[s] + (G.notes[k] ? '<span class="note-mark" aria-label="has a note">*</span>' : "") + "</button></td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="rnote" aria-live="polite"></p>';
    host.innerHTML = h;
    var note = host.querySelector(".rnote");
    function show(k) {
      if (!k) { note.innerHTML = 'Cells marked * have a note. "Not used" means the agent doesn\'t read Ridgeline that way.'; return; }
      var parts = k.split("."), a = agent(parts[0]), d = byId(PAS.doors, parts[1]), s = grid[parts[0]][parts[1]];
      var txt = G.notes[k] || (s === "na" ? "This agent doesn't use this route." : d.help + (s === "open" ? " Yes." : ""));
      note.innerHTML = "<b>" + a.name + ", " + d.name.charAt(0).toLowerCase() + d.name.slice(1) + ":</b> " + STATUS_LABEL[s].toLowerCase() + ". " + esc(txt);
    }
    show(state.reachCell);
    host.querySelectorAll(".rcell").forEach(function (b) {
      var k = b.getAttribute("data-k");
      b.addEventListener("mouseenter", function () { show(k); });
      b.addEventListener("mouseleave", function () { show(state.reachCell); });
      b.addEventListener("focus", function () { show(k); });
      b.addEventListener("click", function () {
        state.reachCell = state.reachCell === k ? null : k;
        host.querySelectorAll(".rcell").forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-k") === state.reachCell)); });
        show(state.reachCell);
      });
    });
    host.querySelectorAll("[data-ph]").forEach(function (b) {
      b.addEventListener("click", function () { state.reach[key] = b.getAttribute("data-ph"); reachGrid(key, host); });
    });
  }

  function howWeMeasure() {
    var Q = PAS.questionSetSize;
    return '<details class="how"><summary>' + CHEV + "How we measure</summary><ul>" +
      "<li>Win rate counts every time a Ridgeline product is in an agent's top 3; we break it into reach, mention and pick to find where it drops.</li>" +
      "<li>Each fixed product is matched with a comparison product that is left untouched and doesn't compete for the same questions.</li>" +
      "<li>" + Q.hiddenPerCategory + " of the " + Q.perCategory + " questions per category are hidden and never used to choose fixes.</li>" +
      "<li>An AI judge scores every answer, with " + Math.round(PAS.results.judgeAgreement * 100) + "% agreement against a 10% human audit.</li>" +
      "<li>Results are judged on 4–6 week trends, not single weeks.</li></ul></details>";
  }

  /* ---------- Home: tabs ---------- */
  function homeTabs(active) {
    return '<nav class="tabs" aria-label="Views"><a class="tab" id="tab-products" href="#/products"' + (active === "products" ? ' aria-current="page"' : "") + '>Products</a>' +
      '<a class="tab" id="tab-overall" href="#/overall"' + (active === "overall" ? ' aria-current="page"' : "") + ">Overall performance</a></nav>";
  }

  function renderProducts() {
    var f = state.filters;
    var list = PAS.products.filter(function (p) {
      return (f.category === "All" || p.category === f.category) && (f.group === "All" || p.group === f.group);
    });
    var cats = ["All", "Jackets", "Layers", "Footwear", "Packs"];
    var groups = [["All", "All"], ["Fixed", "Fixed"], ["Untouched", "Comparison"]];
    var h = homeTabs("products") +
      '<h1 class="title">Products</h1><p class="subtitle">How often AI shopping agents recommend each product · ' + list.length + (list.length === 1 ? " product" : " products") + "</p>" +
      '<div class="filters"><div class="fgroup"><span class="flabel">Category</span><div class="seg" data-filter="category">' +
      cats.map(function (c) { return '<button type="button" data-v="' + c + '" aria-pressed="' + (f.category === c) + '">' + c + "</button>"; }).join("") + "</div></div>" +
      '<div class="fgroup"><span class="flabel">Group</span><div class="seg" data-filter="group">' +
      groups.map(function (g) { return '<button type="button" data-v="' + g[0] + '" aria-pressed="' + (f.group === g[0]) + '">' + g[1] + "</button>"; }).join("") + "</div></div></div>";
    h += list.length ? '<div class="grid" id="productGrid">' + list.map(cardHtml).join("") + "</div>"
      : '<p class="empty">No products match these filters. <button type="button" class="textlink" id="clearFilters">Show all products</button></p>';
    app.innerHTML = h;
    app.querySelectorAll(".seg[data-filter] button").forEach(function (b) {
      b.addEventListener("click", function () { state.filters[b.parentNode.getAttribute("data-filter")] = b.getAttribute("data-v"); renderProducts(); });
    });
    var cf = document.getElementById("clearFilters");
    if (cf) cf.addEventListener("click", function () { state.filters = { category: "All", group: "All" }; renderProducts(); });
  }

  function cardHtml(p) {
    var d = p.winNow - p.winBefore;
    var change = d > 0 ? "Up " + d + " pts since week 9" : d < 0 ? "Down " + Math.abs(d) + " pts since week 9" : "No change since week 9";
    return '<a class="card" href="#/product/' + p.id + '" data-pid="' + p.id + '"><div class="tile-wrap">' + tile(p) + '<span class="tile-label sc">' + groupLabel(p) + "</span></div>" +
      '<div class="card-name">' + esc(p.name) + '</div><div class="card-price num">£' + p.price + "</div>" +
      '<div class="card-win">' + p.winNow + '%</div><div class="card-line">' + change + " · " + esc(p.topLoss) + "</div></a>";
  }

  /* ---------- Overall performance ---------- */
  function renderOverall() {
    var R = PAS.results, W = PAS.weekly;
    var h = homeTabs("overall");
    h += '<h1 class="headline" id="headline">Ridgeline is recommended in ' + Math.round(R.brandWinNow) + "% of shopper questions, up from " + Math.round(R.brandWinBefore) + "%. Fixed products gained " + Math.round(R.gapPts) + " points more than untouched ones.</h1>";
    h += '<div class="kv-row">' +
      kv("Brand win rate", fmt1(R.brandWinNow) + "%", "from " + fmt1(R.brandWinBefore) + "%") +
      kv("Fixed vs comparison", "+" + fmt1(R.gapPts) + " pts", "target +" + R.targetPts) +
      kv("Hidden questions", "+" + fmt1(R.hiddenGapPts) + " pts", PAS.questionSetSize.hiddenPerCategory + " per category, never used for fixes") +
      kv("Judge agreement", Math.round(R.judgeAgreement * 100) + "%", "vs 10% human audit") + "</div>";

    h += '<section class="section"><h2>The gap opened after information fixes in week ' + PAS.infoFixWeek + '</h2><div class="section-body"><div class="chart" id="ovChart"></div>' +
      '<p class="caption">Reach fixes in week ' + PAS.reachFixWeek + " lifted every product; only fixed products got information fixes, and they pulled ahead from week " + PAS.infoFixWeek + ".</p></div></section>";

    h += '<section class="section"><h2>By agent</h2><p class="lede">Products each agent recommends, out of ' + PAS.products.length + '</p><div class="section-body table-scroll"><table class="t" style="min-width:620px"><thead><tr><th>Agent</th><th>Recommends Ridgeline</th><th>What changed</th></tr></thead><tbody>' +
      PAS.agents.map(function (a) {
        var b = countBefore(a.id), n = countNow(a.id);
        return '<tr><td class="w-agent">' + a.name + ' <span class="muted" style="font-weight:400">' + a.maker + '</span></td><td class="nowrap"><span class="muted">' + b + " →</span> <b style=\"font-weight:600\">" + n + '</b> <span class="muted">of ' + PAS.products.length + '</span></td><td class="grey">' + esc(AGENT_CHANGE[a.id]) + "</td></tr>";
      }).join("") + "</tbody></table></div></section>";

    h += '<section class="section"><h2>Why products lose</h2><p class="lede">Every loss gets one reason, and each reason has one kind of fix</p><div class="section-body table-scroll"><table class="t" style="min-width:720px"><thead><tr><th>Reason</th><th class="r">Losses</th><th class="r">Fixed</th><th class="r">Pending</th><th class="r">Flagged</th><th style="padding-left:12px">What we do</th></tr></thead><tbody>' +
      PAS.reasons.map(function (r) {
        var rows = PAS.lossQueue.filter(function (l) { return l.reason === r.id; });
        function c(f) { return rows.filter(f).length; }
        var fixed = c(function (l) { return l.status === "Live" || l.status === "Re-tested"; });
        var pending = c(function (l) { return l.status === "In review"; });
        var flagged = c(function (l) { return l.status === "Flagged"; });
        return "<tr><td>" + reasonText(r.id) + '</td><td class="r">' + rows.length + '</td><td class="r">' + fixed + '</td><td class="r">' + pending + '</td><td class="r">' + flagged + '</td><td class="grey" style="padding-left:12px">' + esc(r.fix) + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="caption muted">' + PAS.lossQueue.filter(function (l) { return l.status === "Held back"; }).length + " loss on a comparison product is held back by design, so it isn't counted as fixed or pending.</p></section>";

    h += '<section class="section"><h2>Every agent can now reach Ridgeline, except Meta\'s catalogue</h2><div class="section-body" id="reachHost"></div></section>';

    var flagged = PAS.lossQueue.filter(function (l) { return l.status === "Flagged"; });
    var live = PAS.lossQueue.filter(function (l) { return l.status === "Live"; });
    var review = PAS.lossQueue.filter(function (l) { return l.status === "In review"; });
    var ICON_FLAG = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 12.5V2m0 .5h7.5L9 5.25 10.5 8H3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>';
    var ICON_CLOCK = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5.3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M7 4v3.2l2 1.3" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
    var ICON_REVIEW = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="1.8" width="9" height="10.4" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M4.8 5h4.4M4.8 7.5h4.4M4.8 10h2.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
    var lines = [];
    if (flagged.length) lines.push([ICON_FLAG, "Claude prefers Northpeak on price and reviews: a pricing question, not a data fix. " + (flagged.length > 1 ? "On Troutbeck, ChatGPT prefers a rival daypack that is £20 cheaper with a lifetime warranty." : "")]);
    if (live.length) lines.push([ICON_CLOCK, live.length + " fixes are re-tested next week: " + live.map(function (l) { return SHORT[l.product + "." + l.agent] || shortName(product(l.product)); }).join(", ") + "."]);
    review.forEach(function (l) { lines.push([ICON_REVIEW, SHORT[l.product + "." + l.agent] || shortName(product(l.product)) + ": fix waiting for review."]); });
    h += '<section class="section"><h2>Needs attention</h2><ul class="attn section-body">' + lines.map(function (l) { return "<li>" + l[0] + "<span>" + esc(l[1]) + "</span></li>"; }).join("") + "</ul></section>";

    h += howWeMeasure();
    app.innerHTML = h;
    reachGrid("overall", document.getElementById("reachHost"));
    chartJobs = [{ el: "ovChart", opts: {
      id: "ov", title: "Weekly win rate, fixed products versus comparison products, weeks 1 to 20", height: 260,
      series: [
        { label: "Fixed products", short: "Fixed", values: W.fixed, color: "#1E6B3A", labelColor: "#1E6B3A", width: 2 },
        { label: "Comparison", values: W.untouched, color: "#98A2B3", labelColor: "#475467" }
      ],
      markers: [{ week: PAS.reachFixWeek, label: "Reach fixes" }, { week: PAS.infoFixWeek, label: "Information fixes (fixed products only)", short: "Information fixes" }]
    } }];
    drawCharts();
  }
  function kv(label, val, sub) {
    return '<div class="kv"><div class="kv-label">' + label + '</div><div class="kv-val">' + val + '</div><div class="kv-sub">' + sub + "</div></div>";
  }

  /* ---------- Product page ---------- */
  function dropStage(p) {
    var f = p.funnelNow;
    var stages = [["reach", f.reach], ["mention", f.mention], ["pick", f.pick]].sort(function (a, b) { return a[1] - b[1]; });
    var low = stages[0][0];
    var pref = { "Better rival": "pick", "Missing information": "mention", "Wrong information": "mention", "Couldn't reach us": "reach" }[p.topLoss];
    // near-ties are settled by the product's main loss reason
    stages.forEach(function (s) { if (s[0] === pref && s[1] - stages[0][1] <= 0.015) low = pref; });
    var S = shortName(p), c = COPY[p.id];
    if (low === "pick") return "Most remaining losses happen at the pick stage: agents mention " + S + " but choose " + (c.cheaper ? "a cheaper rival" : "a rival with more reviews") + ".";
    if (low === "mention") return "Most remaining losses happen before " + S + " is even mentioned: agents can read its data, but it doesn't answer what shoppers ask.";
    return "Most remaining losses happen before agents can read " + S + "'s data at all.";
  }

  function renderProduct(pid) {
    var p = product(pid);
    if (!p) { location.replace("#/"); return; }
    var pair = product(p.pairWith), S = shortName(p), fixed = p.group === "Fixed";
    var gap = p.winNow - pair.winNow, rise = p.winNow - p.winBefore;
    var q = featuredQuestion(p), who = persona(q.persona);

    var h = '<a class="back" href="#/products">← Products</a>' +
      '<div class="phead">' + tile(p) + '<div><h1 class="pname">' + esc(p.name) + '</h1><div class="pmeta num">£' + p.price + " · " + p.category + "</div>" +
      '<div class="pgroup sc">' + (fixed ? "Fixed" : 'Comparison · <a href="#/product/' + pair.id + '">compared with ' + esc(pair.name) + "</a>") + "</div></div></div>";

    // Level 1: the answer
    var sentence = fixed
      ? S + " is now recommended in " + p.winNow + "% of shopper questions, up from " + p.winBefore + "%, " + pts(gap) + " more than its comparison product."
      : S + " is now recommended in " + p.winNow + "% of shopper questions, up from " + p.winBefore + "%.";
    var sub = fixed ? REMAINING[p.id] : "Comparison product, left untouched by design. Up " + pts(rise) + " from reach fixes alone.";
    h += '<section class="answer"><p class="headline">' + esc(sentence) + '</p><p class="answer-sub">' + esc(sub) + "</p>" +
      '<div class="kv-row">' + kv("Win rate", p.winNow + "%", "from " + p.winBefore + "%") +
      (fixed ? kv("vs comparison", '<span class="' + (gap >= 0 ? "win" : "loss") + '">' + signed(gap) + " pts</span>", '<a href="#/product/' + pair.id + '">' + esc(shortName(pair)) + "</a>, " + pair.winNow + "%")
        : kv("vs its fixed pair", signed(gap) + " pts", '<a href="#/product/' + pair.id + '">' + esc(shortName(pair)) + "</a>, " + pair.winNow + "%")) +
      kv("Hidden questions", p.hiddenWin + "%", "never used to choose fixes") + "</div></section>";

    // Level 2: agent by agent
    var nowCount = AG.filter(function (a) { return p.agentsNow[a]; }).length;
    h += '<section class="section" id="agentSection"><h2>' + (nowCount === 4 ? "All four agents" : ["No agent", "One of four agents", "Two of four agents", "Three of four agents"][nowCount]) + " now recommend" + (nowCount === 1 ? "s " : " ") + esc(S) + "</h2>" +
      '<p class="lede">Agent by agent, on ' + who.name + "'s question “" + esc(q.text) + "”</p>" +
      '<div class="section-body table-scroll" id="agentTable"><table class="t" style="min-width:860px"><thead><tr><th>Agent</th><th>Before (week 9)</th><th>Now (week 20)</th><th>Why it lost</th><th>What we changed</th></tr></thead><tbody>' +
      PAS.agents.map(function (a) {
        var b = resultFor(p, q, a.id, "before"), n = resultFor(p, q, a.id, "after");
        var bTxt = b.result === "won" ? "#" + b.rank : (b.rank ? "#" + b.rank + ", outside top 3" : "Not recommended");
        var nTxt = n.result === "won" ? '<span class="win" style="font-weight:600">#' + n.rank + "</span>" : '<span class="loss">Not recommended</span>';
        var why = n.result !== "won" ? reasonText(n.reason) : (b.result !== "won" ? reasonText(b.reason) + '<span class="status-text">in week 9</span>' : '<span class="muted">—</span>');
        return '<tr><td class="w-agent">' + a.name + '</td><td class="grey nowrap">' + bTxt + '</td><td class="nowrap">' + nTxt + "</td><td>" + why + '</td><td style="min-width:260px">' + changeFor(p, a.id, b, n) + "</td></tr>";
      }).join("") + "</tbody></table></div></section>";

    // Level 3a: chart
    h += '<section class="section"><h2>' + (fixed ? "The gap opened after the information fix in week " + PAS.infoFixWeek : "Reach fixes lifted it; no information fixes applied") + "</h2>" +
      '<div class="section-body"><div class="chart" id="pChart"></div><p class="caption">' + esc(dropStage(p)) + "</p></div></section>";

    // Level 3b: answers
    var isHero = p.id === PAS.story.product && q.text === PAS.story.question;
    h += '<section class="section" id="answersSection"><h2>What ' + who.name + " heard, before and after</h2>" +
      '<div class="qhead"><div><div class="asked-q">“' + esc(q.text) + '”</div><div class="asked-who">' + who.name + ": " + esc(who.line) + "</div></div>" +
      '<div class="seg" role="group" aria-label="Run"><button type="button" data-phase="before">Before (week 9)</button><button type="button" data-phase="after">After (week 20)</button></div></div>' +
      '<div id="answersHost"></div>';
    var qs = questionsFor(p), Q = PAS.questionSetSize;
    h += '<details class="qs"><summary>' + CHEV + "Show all questions (" + qs.length + ")</summary>" +
      '<div class="table-scroll"><table class="t" style="min-width:660px"><thead><tr><th>Shopper</th><th>Question</th><th>Type</th>' + PAS.agents.map(function (a) { return '<th class="c">' + a.name + "</th>"; }).join("") + "</tr></thead><tbody>" +
      qs.map(function (x) {
        return "<tr><td>" + persona(x.persona).name + "</td><td>" + esc(x.text) + (x.hidden ? ' <span class="hid">hidden</span>' : "") + '</td><td class="grey">' + (x.type === "brand" ? "Brand" : "Open") + "</td>" +
          PAS.agents.map(function (a) {
            var r = resultFor(p, x, a.id, "after");
            return '<td class="c">' + (r.result === "won" ? '<span class="tick" title="Recommended #' + r.rank + '">✓</span>' : '<span class="cross" title="Not recommended">✕</span>') + "</td>";
          }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="setnote">A sample of the ' + Q.perCategory + " questions in " + p.category + ", " + Q.hiddenPerCategory + " of which are hidden. Each is asked by " + Q.personas + " personas, " + Q.runsPerQuestion + " runs per agent. ✓ means the product was in the agent's top 3 in week " + PAS.nowWeek + ".</p></details>" +
      '<p class="judge">Scored by AI judge · ' + Math.round(PAS.results.judgeAgreement * 100) + "% agreement with human audit</p></section>";

    // Level 3c: reach
    var museNow = PAS.reachGrid.after.muse;
    h += '<section class="section"><h2>Every agent can now reach ' + esc(S) + "</h2>" +
      '<p class="lede">Reach is brand-wide: the same routes serve every Ridgeline product.' + (museNow.feed === "closed" ? " Meta's catalogue is out of scope for this pilot." : "") + "</p>" +
      '<div class="section-body" id="reachHost"></div>' +
      '<p class="otherpath"><b>Other-path wins:</b> ' + esc(p.otherPathWins) + ". These are recommendations via training data or a retailer listing, not via Ridgeline's own data.</p></section>";

    h += howWeMeasure();
    app.innerHTML = h;

    var phase = state.phase[p.id] || (state.phase[p.id] = "after");
    var host = document.getElementById("answersHost");
    function drawAnswers() {
      var ph = state.phase[p.id];
      app.querySelectorAll("[data-phase]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-phase") === ph)); });
      host.innerHTML = '<div class="answers">' + PAS.agents.map(function (a) {
        var r = resultFor(p, q, a.id, ph);
        var verdict = r.result === "won" ? '<span class="ans-verdict win">Recommended #' + r.rank + "</span>"
          : '<span class="ans-verdict loss">' + (r.rank ? "Mentioned #" + r.rank + ", not top 3" : "Not recommended") + "</span>";
        return '<article class="ans"><div class="ans-head"><span class="ans-agent">' + a.name + "</span>" + verdict + "</div>" +
          '<p class="ans-text">' + esc(r.answer) + "</p>" +
          '<p class="ans-src">Sources: ' + r.sources.map(esc).join(" · ") + "</p>" +
          (r.result === "lost" ? '<p class="ans-why">' + reasonIcon(r.reason) + "<span><b style=\"font-weight:500;color:#344054\">" + esc(r.reason) + ".</b> " + esc(r.why) + "</span></p>" : "") +
          "</article>";
      }).join("") + "</div>";
    }
    drawAnswers();
    app.querySelectorAll("[data-phase]").forEach(function (b) {
      b.addEventListener("click", function () { state.phase[p.id] = b.getAttribute("data-phase"); drawAnswers(); });
    });
    reachGrid("product", document.getElementById("reachHost"));

    var fx = fixed ? p : pair, un = fixed ? pair : p;
    chartJobs = [{ el: "pChart", opts: {
      id: "pc", title: fx.name + " versus " + un.name + ", weekly win rate, weeks 1 to 20", height: 250,
      series: [
        { label: shortName(fx) + (fixed ? "" : " (fixed)"), short: shortName(fx), values: PAS.seriesFor(fx), color: "#1E6B3A", labelColor: "#1E6B3A", width: fixed ? 2 : 1.5 },
        { label: shortName(un) + (fixed ? " (comparison)" : ""), short: shortName(un), values: PAS.seriesFor(un), color: fixed ? "#98A2B3" : "#344054", labelColor: fixed ? "#475467" : "#101828", width: fixed ? 1.5 : 2 }
      ],
      markers: [{ week: PAS.reachFixWeek, label: "Reach fixes" }, { week: PAS.infoFixWeek, label: "Information fixes (" + shortName(fx) + " only)", short: "Information fixes" }]
    } }];
    drawCharts();
  }

  /* ---------- breadcrumb ---------- */
  function setCrumb(p) {
    var el = document.getElementById("crumbProduct");
    el.innerHTML = p ? '<span class="slash" aria-hidden="true">/</span><a class="crumb current" href="#/product/' + p.id + '" aria-current="page">' + esc(p.name) + "</a>" : "";
    document.querySelector(".crumb-pas").classList.toggle("current", !p);
    document.body.classList.toggle("has-product", !!p);
  }

  /* ---------- router ---------- */
  var lastRoute = "";
  function route() {
    var hsh = location.hash || "#/";
    var m = hsh.match(/^#\/product\/([^/]+)(\/.*)?$/);
    if (m && m[2]) { location.replace("#/product/" + m[1]); return; }   // old #/product/:id/:tab links
    var key;
    chartJobs = [];
    if (m) { key = "p:" + m[1]; setCrumb(product(m[1])); renderProduct(m[1]); }
    else if (/^#\/overall/.test(hsh)) { key = "overall"; setCrumb(null); renderOverall(); }
    else { key = "products"; setCrumb(null); renderProducts(); }
    if (key !== lastRoute) window.scrollTo(0, 0);
    lastRoute = key;
    Tour.reposition();
  }
  window.addEventListener("hashchange", route);
  var rz;
  window.addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(function () { drawCharts(); Tour.reposition(false); }, 120); });

  var bb = document.getElementById("brandBtn"), bm = document.getElementById("brandMenu");
  bb.addEventListener("click", function (e) { e.stopPropagation(); var open = bm.hidden; bm.hidden = !open; bb.setAttribute("aria-expanded", String(open)); });
  document.addEventListener("click", function () { bm.hidden = true; bb.setAttribute("aria-expanded", "false"); });

  /* ---------- tour ---------- */
  var Tour = (function () {
    var KEY = "pas-tour-done-v2", done = false;
    try { done = localStorage.getItem(KEY) === "1"; } catch (e) { /* storage unavailable */ }
    function firstRow() {
      var cards = [].slice.call(document.querySelectorAll("#productGrid .card"));
      if (!cards.length) return null;
      var top = cards[0].getBoundingClientRect().top;
      var row = cards.filter(function (c) { return Math.abs(c.getBoundingClientRect().top - top) < 2; });
      var a = row[0].getBoundingClientRect(), z = row[row.length - 1].getBoundingClientRect();
      return { top: a.top, left: a.left, right: z.right, bottom: Math.max(a.bottom, z.bottom), width: z.right - a.left, height: Math.max(a.bottom, z.bottom) - a.top };
    }
    var steps = [
      { hash: "#/products", rect: firstRow, text: "Every product, and how often agents recommend it." },
      { hash: "#/product/cairngorm", target: "#agentSection", text: "Each agent, what it said, why it lost and what we changed." },
      { hash: "#/overall", target: "#headline", text: "How Ridgeline is doing across all products." }
    ];
    var i = -1, rendered = -1;
    var ring = document.getElementById("tourRing"), pop = document.getElementById("tourPop");
    function same(h) { var c = location.hash || "#/"; return c === h || (h === "#/products" && (c === "#/" || c === "#")); }
    function start() { state.filters = { category: "All", group: "All" }; go(0); }
    function go(n) {
      i = n;
      var s = steps[i];
      if (!same(s.hash)) location.hash = s.hash;     // hashchange → route() → reposition
      else { route(); }
    }
    function end() {
      i = -1; rendered = -1; ring.hidden = true; pop.hidden = true; done = true;
      try { localStorage.setItem(KEY, "1"); } catch (e) { /* ignore */ }
    }
    function rectOf(s) {
      if (s.rect) return s.rect();
      var t = document.querySelector(s.target);
      return t ? t.getBoundingClientRect() : null;
    }
    function place(scroll) {
      if (i < 0) return;
      var s = steps[i], r = rectOf(s);
      if (!r) { ring.hidden = true; pop.hidden = true; return; }
      var vh = window.innerHeight, vw = document.documentElement.clientWidth;
      if (scroll && (r.top < 70 || r.bottom > vh - 200)) { window.scrollTo(0, Math.max(0, window.scrollY + r.top - 90)); r = rectOf(s); }
      var pad = 8;
      ring.hidden = false;
      ring.style.top = (r.top + window.scrollY - pad) + "px";
      ring.style.left = (r.left + window.scrollX - pad) + "px";
      ring.style.width = (r.width + pad * 2) + "px";
      ring.style.height = (r.height + pad * 2) + "px";
      if (rendered !== i) {
        rendered = i;
        pop.innerHTML = '<div class="tour-step">Step ' + (i + 1) + " of " + steps.length + '</div><p class="tour-text" id="tourTitle">' + esc(s.text) + "</p>" +
          '<div class="tour-actions"><button type="button" class="textlink" data-t="skip">Skip</button>' +
          (i > 0 ? '<button type="button" class="btn" data-t="back">Back</button>' : "") +
          '<button type="button" class="btn primary" data-t="next">' + (i === steps.length - 1 ? "Done" : "Next") + "</button></div>";
      }
      pop.hidden = false;
      var pw = pop.offsetWidth, ph = pop.offsetHeight, gap = 14;
      var left = Math.min(Math.max(12, r.left), vw - pw - 12), top, side;
      if (r.bottom + gap + pad + ph < vh - 8) { top = r.bottom + gap + pad; side = "below"; }
      else if (r.top - gap - pad - ph > 64) { top = r.top - gap - pad - ph; side = "above"; }
      else { top = vh - ph - 16; side = "none"; }
      pop.setAttribute("data-side", side);
      pop.style.left = (left + window.scrollX) + "px";
      pop.style.top = (top + window.scrollY) + "px";
      pop.style.setProperty("--ax", Math.min(Math.max(16, r.left + Math.min(r.width / 2, 60) - left), pw - 26) + "px");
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
    window.addEventListener("scroll", function () { if (i >= 0) place(false); }, { passive: true });
    return {
      start: start,
      reposition: function (s) { if (i >= 0) requestAnimationFrame(function () { place(s !== false); }); },
      maybeAuto: function () { var h = location.hash; if (!done && (h === "" || h === "#/" || h === "#" || h === "#/products")) setTimeout(start, 350); }
    };
  })();
  document.getElementById("restartTour").addEventListener("click", function () { Tour.start(); });

  route();
  Tour.maybeAuto();
})();
