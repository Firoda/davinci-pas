/* DaVinci PAS dashboard: hash routing, rendering from window.PAS, interactive product tool, 5-step tour.
   Everything is simulated in the browser; derived numbers are computed from data.js (never edited here). */
(function () {
  "use strict";
  var PAS = window.PAS;
  var R = PAS.results;
  var app = document.getElementById("app");
  var AG = PAS.agents.map(function (a) { return a.id; });
  var WEEKS = PAS.weekly.weeks;

  var DEFAULT_F = { agent: "all", shopper: "all", q: "all", from: 9 };
  var state = {
    filters: { category: "All", group: "All" },
    f: copy(DEFAULT_F),
    reach: { overall: "after", product: "after" },
    ui: {}
  };

  /* ---------- helpers ---------- */
  function copy(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }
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
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  var CHEV = '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 3 7.5 6 4.5 9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CLOSE = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 3.5 10.5 10.5M10.5 3.5 3.5 10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';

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

  /* ---------- toast ---------- */
  var toastEl = document.getElementById("toast"), toastT;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.hidden = false;
    requestAnimationFrame(function () { toastEl.classList.add("show"); });
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove("show"); setTimeout(function () { toastEl.hidden = true; }, 200); }, 2600);
  }

  /* ---------- drawer (right side, focus-trapped) ---------- */
  var drawer = document.getElementById("drawer"), backdrop = document.getElementById("drawerBackdrop"), drawerReturn = null;
  function openDrawer(title, bodyHtml, onMount) {
    drawerReturn = document.activeElement;
    drawer.innerHTML = '<div class="drawer-head"><h2 id="drawerTitle">' + title + '</h2><button type="button" class="iconbtn" data-close aria-label="Close">' + CLOSE + '</button></div><div class="drawer-body">' + bodyHtml + "</div>";
    drawer.hidden = false; backdrop.hidden = false;
    requestAnimationFrame(function () { drawer.classList.add("open"); backdrop.classList.add("open"); });
    drawer.querySelector("[data-close]").addEventListener("click", closeDrawer);
    if (onMount) onMount(drawer.querySelector(".drawer-body"));
    drawer.querySelector("[data-close]").focus();
  }
  function closeDrawer() {
    if (drawer.hidden) return;
    drawer.classList.remove("open"); backdrop.classList.remove("open");
    setTimeout(function () { drawer.hidden = true; backdrop.hidden = true; drawer.innerHTML = ""; }, 180);
    if (drawerReturn && document.contains(drawerReturn)) drawerReturn.focus();
  }
  backdrop.addEventListener("click", closeDrawer);
  drawer.addEventListener("click", function (e) { e.stopPropagation(); });
  drawer.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { e.stopPropagation(); closeDrawer(); return; }
    if (e.key !== "Tab") return;
    var f = [].slice.call(drawer.querySelectorAll('button, a[href], input, select, textarea, [tabindex="0"]')).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- small popover ---------- */
  var openPop = null;
  function closePop() { if (openPop) { openPop.remove(); openPop = null; } }
  function popover(anchor, html, onMount) {
    closePop();
    var el = document.createElement("div");
    el.className = "pop"; el.innerHTML = html;
    document.body.appendChild(el);
    var r = anchor.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    var left = clamp(r.left, 12, vw - el.offsetWidth - 12) + window.scrollX;
    el.style.left = left + "px"; el.style.top = (r.bottom + window.scrollY + 8) + "px";
    openPop = el;
    el.addEventListener("click", function (e) { e.stopPropagation(); });
    if (onMount) onMount(el);
    return el;
  }
  document.addEventListener("click", function () { closePop(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePop(); });

  /* ---------- derived data ---------- */
  // Week 9 baseline (illustrative): which agents recommended each product before any fix.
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
  var SHORT = { "munro.claude": "Munro wide-fit guidance", "skye.gemini": "Skye structured data", "skye.muse": "Skye: trip-length facts waiting for review." };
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
    cairngorm: { benefit: "it stays dry through full days of rain and is cut to fit over a fleece", rival: "Northpeak Storm Pro", rp: 170, rival2: "Fellwalker Highland 3L", cheaper: true, reviews: 310 },
    glencoe:   { benefit: "700-fill down with a baffled hood, and it packs into its own pocket", rival: "Brackenmoor Summit Down", rp: 235, rival2: "Peakline Bivouac Down", reviews: 180 },
    torridon:  { benefit: "a light 2.5-layer shell that packs down small", rival: "Northpeak Breeze 2.5L", rp: 95, rival2: "Fellwalker Trail Shell", cheaper: true, reviews: 240 },
    lomond:    { benefit: "100% merino, so it stays warm when damp and doesn't hold odour", rival: "Peakline Merino 200", rp: 65, rival2: "Brackenmoor Core Synthetic", reviews: 420 },
    munro:     { benefit: "a waterproof lining, a deep-lugged sole and a wide-fit option", rival: "Fellwalker Ridge Mid", rp: 165, rival2: "Northpeak Moor Mid", reviews: 260 },
    morvern:   { benefit: "a sticky rubber outsole with 5mm lugs that grips on wet rock", rival: "Peakline Scree TR", rp: 120, rival2: "Northpeak Fell Runner", reviews: 150 },
    skye:      { benefit: "an adjustable back system and side straps that hold a tent securely", rival: "Northpeak Trek 55", rp: 150, rival2: "Fellwalker Expedition 60", cheaper: true, reviews: 390 },
    troutbeck: { benefit: "a ventilated back panel and a rain cover stowed in the base", rival: "Brackenmoor Day 30", rp: 65, rival2: "Northpeak Hillwalker 32", cheaper: true, reviews: 210 }
  };
  // Invented review / support evidence, used to explain "Missing information" losses.
  var EV = {
    cairngorm: ["Kept me dry for 6 hours on the Cuillin", "all-day rain", 140, "fit over a fleece", 38],
    glencoe: ["Warm at −8°C in the Cairngorms, inside the tent", "camping temperatures", 44, "warmth ratings", 19],
    torridon: ["Light enough to forget it's in the bag", "packability", 63, "whether it's fully waterproof", 12],
    lomond: ["Still warm after a soaking on Ben Nevis", "staying warm when damp", 61, "merino vs synthetic", 9],
    munro: ["Finally a boot that fits my wide feet", "wide fit", 33, "width", 22],
    morvern: ["Sticks to wet granite like glue", "grip on wet rock", 48, "grip on wet rock", 7],
    skye: ["Carried my tent and five days of food comfortably", "multi-day loads", 29, "carrying a tent", 11],
    troutbeck: ["Perfect first daypack", "beginner-friendly", 37, "the rain cover", 6]
  };
  var GENERIC_WHY = {
    "Couldn't reach us": "The agent couldn't read Ridgeline's data for this product, so it answered from other sources.",
    "Missing information": "The agent read Ridgeline's data, but nothing in it answers what this shopper asked for.",
    "Wrong information": "The agent repeated an out-of-date fact about the product, which ruled it out.",
    "Better rival": "The agent saw Ridgeline's data and still preferred a rival on price and review volume. Not a data problem."
  };
  // Extra sample questions so each product has a usable explorer (the full set is 60 per category).
  var EXTRA_Q = {
    cairngorm: [["callum", "open", false, "Lightweight shell that packs small for a hut-to-hut trek?"], ["isla", "open", true, "Rain jacket with pit zips for steep climbs?"], ["callum", "brand", false, "Is the Ridgeline Cairngorm worth £185?"], ["isla", "open", false, "Waterproof jacket under £200 that fits over layers?"]],
    glencoe: [["ewan", "open", true, "Down jacket that packs small for winter backpacking?"], ["ewan", "brand", false, "Is the Ridgeline Glencoe warm enough for −10°C?"], ["ewan", "open", false, "Best insulated jacket to wear around camp in winter?"]],
    torridon: [["priya", "open", true, "Lightweight waterproof for summer hillwalking?"], ["isla", "open", false, "Packable rain jacket for changeable Highland weather?"], ["priya", "brand", false, "Is the Ridgeline Torridon fully waterproof?"]],
    lomond: [["callum", "open", false, "Base layer for five days without washing?"], ["sara", "open", true, "Merino top for running in cold rain?"], ["isla", "open", false, "Thin base layer that works under a shell?"]],
    munro: [["tom", "brand", false, "Does the Ridgeline Munro come in a wide fit?"], ["tom", "open", false, "Comfortable hiking boots for the Lake District fells?"], ["tom", "open", true, "Boots for long days on rocky paths?"]],
    morvern: [["priya", "open", false, "Trail shoes for a beginner on wet paths?"], ["sara", "open", true, "Trail running shoe that drains quickly?"], ["tom", "open", false, "Wide trail shoes for fell walking?"]],
    skye: [["ewan", "open", false, "Pack that fits winter camping kit?"], ["callum", "brand", false, "Is the Ridgeline Skye 55L comfortable for a week?"], ["callum", "open", true, "55 litre pack with a good hip belt?"]],
    troutbeck: [["priya", "open", true, "Small rucksack with a rain cover?"], ["priya", "brand", false, "Is the Ridgeline Troutbeck good for beginners?"], ["priya", "open", false, "Comfortable day pack under £100?"]]
  };
  var qCache = {};
  function questionsFor(p) {
    if (qCache[p.id]) return qCache[p.id];
    var qs = PAS.questions.filter(function (q) { return q.product === p.id; }).slice();
    (EXTRA_Q[p.id] || []).forEach(function (x, i) { qs.push({ id: p.id + "-x" + (i + 1), persona: x[0], product: p.id, type: x[1], hidden: x[2], text: x[3] }); });
    return (qCache[p.id] = qs);
  }
  function featuredQuestion(p) {
    var qs = questionsFor(p);
    for (var i = 0; i < qs.length; i++) if (p.id === PAS.story.product && qs[i].text === PAS.story.question) return qs[i];
    return qs.filter(function (q) { return !q.hidden; })[0] || qs[0];
  }

  // Week → which answer state applies. Reach fixes went live in week 10, information fixes in week 14.
  function infoDependent(p, aid) {
    if (p.id === PAS.story.product) return PAS.story.fixes.some(function (f) { return f.agent === aid && f.when === "Week 14"; });
    var le = lossEntry(p.id, aid);
    if (le) return le.tool === "Product Context Memory";
    return p.group === "Fixed" && aid === "claude";
  }
  function phaseFor(p, aid, week) {
    if (week >= PAS.infoFixWeek) return "after";
    if (week < PAS.reachFixWeek) return "before";
    return infoDependent(p, aid) ? "before" : "after";
  }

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

  var OUR_SOURCES = {
    chatgpt: ["Ridgeline product feed", "Ridgeline product context"],
    gemini: ["Google Shopping listing", "ridgeline.com"],
    claude: ["Ridgeline MCP service", "ridgeline.com"],
    muse: ["ridgeline.com/.well-known/poppy.json", "ridgeline.com"]
  };
  var STORY_JUDGE = {
    before: {
      chatgpt: "Not in the top 3: the answer recommends Northpeak Storm Pro and Fellwalker Highland 3L, and Ridgeline isn't mentioned.",
      gemini: "Mentioned at #5, outside the top 3, at last season's price (£240), which is over Isla's budget.",
      claude: "Not in the top 3: Northpeak is picked on price and review count.",
      muse: "Not mentioned: no Ridgeline source was retrieved."
    },
    after: {
      chatgpt: "#1: named first, and it matches both of Isla's needs (all-day rain, fits over a fleece).",
      gemini: "#2 of 3, at the correct price and within Isla's £200 budget.",
      claude: "Not a recommendation: Cairngorm is named only as a fallback after Northpeak.",
      muse: "#2 of 2 options, in Isla's size and budget."
    }
  };

  // product × question × agent × week → { result, rank, answer, sources, reason, why, judge }
  function resultFor(p, q, aid, week) {
    week = week || 20;
    var phase = phaseFor(p, aid, week);
    var S = PAS.story;
    if (p.id === S.product && q.text === S.question) {
      var r = S[phase][aid];
      var out = { result: r.result, rank: r.rank, answer: r.answer, sources: r.sources, reason: r.reason, why: r.why, judge: STORY_JUDGE[phase][aid] };
      if (r.result === "lost" && !r.reason) { out.reason = S.before[aid].reason; out.why = "Still prefers the Northpeak Storm Pro on price and review volume. Not a data problem, so it is flagged to Ridgeline's team rather than fixed."; }
      return out;
    }
    var c = COPY[p.id], name = "Ridgeline " + p.name;
    var won = phase === "before" ? BEFORE[p.id].indexOf(aid) >= 0 : !!p.agentsNow[aid];
    // other questions vary a little around the agent's overall behaviour
    if (q.id !== featuredQuestion(p).id && hash(q.id + aid) % 5 === 0) won = !won;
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
      return { result: "won", rank: rank, answer: text, sources: ours,
        judge: "#" + rank + ": " + (rank === 1 ? "named first" : "listed #" + rank + " of 3") + ", with a reason that matches what " + persona(q.persona).name + " asked." };
    }
    var L = phase === "before" ? beforeLoss(p, aid) : nowLoss(p, aid);
    var rsn = L.reason, v = AG.indexOf(aid), ans, src, judge;
    if (rsn === "Couldn't reach us") {
      ans = [
        "I'd look at the " + c.rival + " (£" + c.rp + ") or the " + c.rival2 + ". Both are well reviewed for this and easy to find in stock.",
        "Good options: 1) " + c.rival + " (£" + c.rp + "), 2) " + c.rival2 + ", 3) a budget pick from a high-street outdoor store.",
        "The " + c.rival + " (£" + c.rp + ") is the safest choice here, with the " + c.rival2 + " as a step up.",
        "Based on what you've browsed, the " + c.rival + " looks like a good fit at £" + c.rp + ". Want me to check stock near you?"
      ][v];
      src = [c.rival + " product page", "review aggregator"];
      judge = "Not mentioned: no Ridgeline source was retrieved.";
    } else if (rsn === "Missing information") {
      ans = [
        "For what you've described, the " + c.rival + " (£" + c.rp + ") and the " + c.rival2 + " both say clearly that they're built for it. I couldn't confirm the same for the " + name + ".",
        "Top picks: 1) " + c.rival + " (£" + c.rp + "), 2) " + c.rival2 + ", 3) Peakline All-Rounder. The " + name + " may also work, but its listing doesn't cover this use.",
        "I'd go with the " + c.rival + " (£" + c.rp + "): its description matches what you need. The " + name + " looks decent, but I can't tell from its details whether it suits this.",
        "Two options I'd look at: the " + c.rival + " and the " + c.rival2 + ". Both are described for exactly this kind of trip."
      ][v];
      src = [ours[0], c.rival + " product page"];
      judge = "Not in the top 3: the answer recommends " + c.rival + " and " + c.rival2 + " first.";
    } else if (rsn === "Wrong information") {
      ans = q.type === "brand"
        ? "The " + name + " is a synthetic layer, so for this I'd lean towards the " + c.rival + " (£" + c.rp + "), which is 100% merino."
        : "I'd go with the " + c.rival + " (£" + c.rp + "). The " + name + " is listed as synthetic, which is less suited to this.";
      src = [ours[0], c.rival + " product page"];
      judge = "Ruled out on a wrong fact: the answer calls it synthetic, and the pick goes to " + c.rival + ".";
    } else {
      ans = [
        (q.type === "brand" ? "The " + name + " is a capable option, but " : "") + "I'd pick the " + c.rival + " (£" + c.rp + ") for this: it's cheaper and has far more reviews. The " + name + " is a reasonable alternative.",
        "Top picks: 1) " + c.rival + " (£" + c.rp + "), 2) " + c.rival2 + ", 3) Peakline All-Rounder. All three are well reviewed and good value.",
        "For value I'd go with the " + c.rival + " (£" + c.rp + "): it has thousands of reviews and a long warranty. The " + name + " (£" + p.price + ") is a fine alternative if you prefer it.",
        "The " + c.rival + " (£" + c.rp + ") is the popular choice here, and it's well within your budget."
      ][v];
      src = [ours[0], c.rival + " product page", "review aggregator"];
      judge = "Not in the top 3: " + c.rival + " is picked on price and reviews.";
    }
    return { result: "lost", rank: null, answer: ans, sources: src, reason: rsn, why: L.why, judge: judge };
  }

  function evidenceFor(p, aid, rsn) {
    var c = COPY[p.id], e = EV[p.id];
    if (rsn === "Missing information") return ["“" + e[0] + "” · review, 5★", e[2] + " reviews mention " + e[1], e[4] + " support tickets ask about " + e[3], "Ridgeline's product data doesn't say this"];
    if (rsn === "Wrong information") {
      if (p.id === "cairngorm") return ["Agent quoted £240, last season's price", "Current price in the feed: £185", "Source: a cached copy of ridgeline.com"];
      return ["Agent said: “100% synthetic”", "Product data says: 100% merino", "Seen in 6 of 9 Muse answers"];
    }
    if (rsn === "Couldn't reach us") {
      if (aid === "muse") return ["robots.txt blocked Meta's agent crawler", "/.well-known/poppy.json returned 404", "0 Ridgeline sources in 36 Muse answers"];
      if (aid === "gemini") return ["Prices and capacity rendered in JavaScript only", "Gemini's crawler saw no price on 8 of 8 product pages"];
      return ["MCP service timed out on 30% of calls", "Median response 4.8 s against a 3 s limit"];
    }
    if (p.id === "cairngorm") return ["Northpeak Storm Pro: £170, 2,100 reviews at 4.7★", "Ridgeline Cairngorm: £185, 310 reviews at 4.6★", "Claude cites price or review count in 9 of 10 answers"];
    return [c.rival + ": £" + c.rp + ", 1,800 reviews at 4.7★", "Ridgeline " + shortName(p) + ": £" + p.price + ", " + c.reviews + " reviews at 4.6★", "Agents cite price or review count in most answers"];
  }

  /* ---------- filtered win rate model ---------- */
  function tOf(p, w) {
    var base = PAS.seriesFor(p)[w - 1];
    return p.winNow === p.winBefore ? 1 : clamp((base - p.winBefore) / (p.winNow - p.winBefore), 0, 1);
  }
  function normK(fn, aid) {
    var vals = AG.map(function (a) { return fn(a) ? 1 : 0.35; });
    var mean = vals.reduce(function (s, v) { return s + v; }, 0) / vals.length;
    return (fn(aid) ? 1 : 0.35) / mean;
  }
  function agentK(p, aid, t) {
    var kn = normK(function (a) { return p.agentsNow[a]; }, aid);
    var kb = normK(function (a) { return BEFORE[p.id].indexOf(a) >= 0; }, aid);
    return lerp(kb, kn, t);
  }
  function qFactor(q, t, p) {
    if (q === "hidden") return lerp(1, p.hiddenWin / p.winNow, t);
    if (q === "open") return lerp(R.openWinBefore / R.brandWinBefore, R.openWinNow / R.brandWinNow, t);
    if (q === "brand") return lerp(R.brandNameWinBefore / R.brandWinBefore, R.brandNameWinNow / R.brandWinNow, t);
    return 1;
  }
  var pfCache = {};
  function personaFactor(p, pid) {
    var key = p.id + "." + pid;
    if (key in pfCache) return pfCache[key];
    var qs = questionsFor(p), all = 0, allW = 0, mine = 0, mineW = 0;
    qs.forEach(function (q) {
      AG.forEach(function (a) {
        var w = resultFor(p, q, a, 20).result === "won" ? 1 : 0;
        all++; allW += w; if (q.persona === pid) { mine++; mineW += w; }
      });
    });
    return (pfCache[key] = (!mine || !allW) ? 1 : clamp((mineW / mine) / (allW / all), 0.6, 1.4));
  }
  function rate(p, w, f) {
    var t = tOf(p, w), v = PAS.seriesFor(p)[w - 1];
    if (f.agent !== "all") v *= agentK(p, f.agent, t);
    v *= qFactor(f.q, t, p);
    if (f.shopper !== "all") v *= personaFactor(p, f.shopper);
    return clamp(v, 0, 95);
  }

  /* ---------- SVG line chart with hover + clickable markers ---------- */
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
    var step = yMax > 60 ? 20 : 10;
    for (var g = 0; g <= yMax; g += step) {
      s += '<line x1="' + padL + '" x2="' + (W - padR + 6) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="#EAECF0"/>';
      s += '<text x="' + (padL - 8) + '" y="' + (y(g) + 4) + '" text-anchor="end" font-size="11" fill="#98A2B3">' + g + "%</text>";
    }
    [1, 5, 10, 15, 20].forEach(function (w) {
      s += '<text x="' + x(w - 1) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="#98A2B3">' + (w === 1 ? "Week 1" : w) + "</text>";
    });
    var ends = [];
    opts.series.forEach(function (se) {
      var d = se.values.map(function (v, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); }).join(" ");
      s += '<path d="' + d + '" fill="none" stroke="' + se.color + '" stroke-width="' + (se.width || 1.75) + '" stroke-linejoin="round" stroke-linecap="round"/>';
      var lv = se.values[n - 1];
      s += '<circle cx="' + x(n - 1) + '" cy="' + y(lv) + '" r="' + (se.width && se.width < 1.5 ? 2.2 : 3) + '" fill="' + se.color + '"/>';
      ends.push({ y: y(lv), se: se, v: lv });
    });
    var gapY = opts.series.length > 3 ? 26 : 30;
    ends.sort(function (a, b) { return a.y - b.y; });
    for (var k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < gapY) ends[k].y = ends[k - 1].y + gapY;
    ends.forEach(function (e) {
      var lx = x(n - 1) + 10;
      s += '<text x="' + lx + '" y="' + (e.y - 2) + '" font-size="12" font-weight="600" fill="' + e.se.labelColor + '">' + esc(narrow && e.se.short ? e.se.short : e.se.label) + "</text>";
      s += '<text x="' + lx + '" y="' + (e.y + 12) + '" font-size="11" fill="#667085">' + Math.round(e.v) + "% now</text>";
    });
    s += '<line class="xhair" x1="0" x2="0" y1="' + padT + '" y2="' + (H - padB) + '" stroke="#98A2B3" visibility="hidden"/>';
    s += '<rect class="hit" x="' + padL + '" y="' + padT + '" width="' + (W - padL - padR) + '" height="' + (H - padT - padB) + '" fill="transparent"/>';
    // markers last, so they sit above the hover layer and stay clickable
    (opts.markers || []).forEach(function (m, i) {
      var mx = x(m.week - 1), lab = narrow && m.short ? m.short : m.label;
      var fits = mx + 5 + lab.length * 6 < W, ty = i === 0 ? 11 : 25;
      s += '<line x1="' + mx + '" x2="' + mx + '" y1="' + (ty + 3) + '" y2="' + (H - padB) + '" stroke="' + (m.muted ? "#D0D5DD" : "#98A2B3") + '" stroke-dasharray="3 3" pointer-events="none"/>';
      s += '<g class="mk" data-week="' + m.week + '" tabindex="0" role="button" aria-label="What went live in week ' + m.week + '"><rect x="' + (fits ? mx : mx - lab.length * 6 - 8) + '" y="' + (ty - 12) + '" width="' + (lab.length * 6 + 12) + '" height="17" rx="3"/>' +
        '<text x="' + (fits ? mx + 5 : mx - 5) + '" y="' + ty + '" font-size="11"' + (fits ? "" : ' text-anchor="end"') + ">" + esc(lab) + "</text></g>";
    });
    el.innerHTML = s + '</svg><div class="tip" hidden></div>';
    var svg = el.querySelector("svg"), tip = el.querySelector(".tip"), xh = el.querySelector(".xhair"), hit = el.querySelector(".hit");
    function move(ev) {
      var r = svg.getBoundingClientRect(), px = ev.clientX - r.left;
      var i = clamp(Math.round((px - padL) / (W - padL - padR) * (n - 1)), 0, n - 1);
      xh.setAttribute("x1", x(i)); xh.setAttribute("x2", x(i)); xh.setAttribute("visibility", "visible");
      tip.innerHTML = '<div class="tip-week">Week ' + (i + 1) + "</div>" + opts.series.map(function (se) {
        return '<div class="tip-row"><i style="background:' + se.color + '"></i><span>' + esc(se.short || se.label) + "</span><b>" + fmt1(se.values[i]) + "%</b></div>";
      }).join("");
      tip.hidden = false;
      var tx = x(i) + 12; if (tx + tip.offsetWidth > W) tx = x(i) - tip.offsetWidth - 12;
      tip.style.left = tx + "px"; tip.style.top = (padT + 4) + "px";
    }
    hit.addEventListener("pointermove", move);
    hit.addEventListener("pointerleave", function () { tip.hidden = true; xh.setAttribute("visibility", "hidden"); });
    el.querySelectorAll(".mk").forEach(function (g) {
      function open(e) { e.stopPropagation(); if (opts.onMarker) opts.onMarker(+g.getAttribute("data-week"), g); }
      g.addEventListener("click", open);
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(e); } });
    });
  }
  var chartJobs = [];
  function drawCharts() { chartJobs.forEach(function (j) { var el = document.getElementById(j.el); if (el) lineChart(el, typeof j.opts === "function" ? j.opts() : j.opts); }); }

  /* ---------- reach grid (shared) ---------- */
  var STATUS_LABEL = { open: "Open", partial: "Partial", closed: "Closed", na: "Not used" };
  var recheck = {};
  function reachGrid(key, host) {
    var G = PAS.reachGrid, ph = state.reach[key], grid = G[ph];
    var h = '<div class="seg-row"><span class="muted">Select a cell to see what we checked.</span>' +
      '<div class="seg" role="group" aria-label="Run"><button type="button" data-ph="before" aria-pressed="' + (ph === "before") + '">Before (week 9)</button><button type="button" data-ph="after" aria-pressed="' + (ph === "after") + '">Now (week 20)</button></div></div>' +
      '<div class="table-scroll"><table class="t reach" style="min-width:600px"><thead><tr><th>Agent</th>' + PAS.doors.map(function (d) { return '<th title="' + esc(d.help) + '">' + d.name + "</th>"; }).join("") + "</tr></thead><tbody>" +
      PAS.agents.map(function (a) {
        return '<tr><td class="w-agent">' + a.name + "</td>" + PAS.doors.map(function (d) {
          var k = a.id + "." + d.id, s = grid[a.id][d.id];
          return '<td><button type="button" class="rcell ' + s + '" data-k="' + k + '"><span class="dot ' + s + '"></span>' + STATUS_LABEL[s] + (G.notes[k] ? '<span class="note-mark" aria-label="has a note">*</span>' : "") + "</button></td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>" +
      '<p class="rnote">Cells marked * have a note. "Not used" means the agent doesn\'t read Ridgeline that way.</p>';
    host.innerHTML = h;
    host.querySelectorAll(".rcell").forEach(function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); reachDrawer(b.getAttribute("data-k")); });
    });
    host.querySelectorAll("[data-ph]").forEach(function (b) {
      b.addEventListener("click", function () { state.reach[key] = b.getAttribute("data-ph"); reachGrid(key, host); });
    });
  }
  function reachDrawer(k) {
    var G = PAS.reachGrid, parts = k.split("."), a = agent(parts[0]), d = byId(PAS.doors, parts[1]);
    var before = G.before[a.id][d.id], now = G.after[a.id][d.id];
    var when = recheck[k] || "Mon 30 Nov, 09:" + (10 + hash(k) % 40);
    var note = G.notes[k] || (now === "na" ? "This agent doesn't read Ridgeline this way, so there's nothing to fix." : now === "open" ? "Working in both runs. No action needed." : "");
    var body = '<dl class="facts">' +
      "<dt>What we check</dt><dd>" + esc(d.help) + "</dd>" +
      '<dt>Result now</dt><dd><span class="rs"><span class="dot ' + now + '"></span>' + STATUS_LABEL[now] + "</span></dd>" +
      '<dt>Week 9</dt><dd><span class="rs"><span class="dot ' + before + '"></span>' + STATUS_LABEL[before] + "</span></dd>" +
      '<dt>Last checked</dt><dd id="rcWhen">' + esc(when) + "</dd>" +
      "<dt>Note</dt><dd>" + esc(note) + "</dd></dl>" +
      (now !== "na" ? '<div class="drawer-actions"><button type="button" class="btn" id="rcBtn">Re-check now</button><span id="rcStatus" class="muted" aria-live="polite"></span></div>' : "");
    openDrawer(esc(a.name) + ", " + esc(d.name.charAt(0).toLowerCase() + d.name.slice(1)), body, function (root) {
      var btn = root.querySelector("#rcBtn");
      if (!btn) return;
      btn.addEventListener("click", function () {
        btn.disabled = true; btn.innerHTML = '<span class="spin" aria-hidden="true"></span>Checking…';
        setTimeout(function () {
          recheck[k] = "Just now";
          btn.disabled = false; btn.textContent = "Re-check now";
          root.querySelector("#rcWhen").textContent = "Just now";
          root.querySelector("#rcStatus").innerHTML = '<span class="win">Checked just now ✓</span> ' + STATUS_LABEL[now] + ", same as before.";
        }, 1000);
      });
    });
  }

  function howWeMeasure() {
    var Q = PAS.questionSetSize;
    return '<details class="how"><summary>' + CHEV + "How we measure</summary><ul>" +
      "<li>Win rate counts every time a Ridgeline product is in an agent's top 3; we break it into reach, mention and pick to find where it drops.</li>" +
      "<li>Each fixed product is matched with a comparison product that is left untouched and doesn't compete for the same questions.</li>" +
      "<li>" + Q.hiddenPerCategory + " of the " + Q.perCategory + " questions per category are hidden and never used to choose fixes.</li>" +
      "<li>An AI judge scores every answer, with " + Math.round(R.judgeAgreement * 100) + "% agreement against a 10% human audit.</li>" +
      "<li>Results are judged on 4–6 week trends, not single weeks.</li></ul></details>";
  }

  /* ---------- Home: tabs ---------- */
  function homeTabs(active) {
    return '<nav class="tabs" aria-label="Views"><a class="tab" id="tab-products" href="#/products"' + (active === "products" ? ' aria-current="page"' : "") + '>Products</a>' +
      '<a class="tab" id="tab-overall" href="#/overall"' + (active === "overall" ? ' aria-current="page"' : "") + ">Overall performance</a></nav>";
  }
  function renderProducts() {
    var f = state.filters;
    var list = PAS.products.filter(function (p) { return (f.category === "All" || p.category === f.category) && (f.group === "All" || p.group === f.group); });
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
    var W = PAS.weekly;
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
        return '<tr><td class="w-agent">' + a.name + ' <span class="muted" style="font-weight:400">' + a.maker + '</span></td><td class="nowrap"><span class="muted">' + countBefore(a.id) + ' →</span> <b style="font-weight:600">' + countNow(a.id) + '</b> <span class="muted">of ' + PAS.products.length + '</span></td><td class="grey">' + esc(AGENT_CHANGE[a.id]) + "</td></tr>";
      }).join("") + "</tbody></table></div></section>";
    h += '<section class="section"><h2>Why products lose</h2><p class="lede">Every loss gets one reason, and each reason has one kind of fix</p><div class="section-body table-scroll"><table class="t" style="min-width:720px"><thead><tr><th>Reason</th><th class="r">Losses</th><th class="r">Fixed</th><th class="r">Pending</th><th class="r">Flagged</th><th style="padding-left:12px">What we do</th></tr></thead><tbody>' +
      PAS.reasons.map(function (r) {
        var rows = PAS.lossQueue.filter(function (l) { return l.reason === r.id; });
        function c(f) { return rows.filter(f).length; }
        return "<tr><td>" + reasonText(r.id) + '</td><td class="r">' + rows.length + '</td><td class="r">' + c(function (l) { return l.status === "Live" || l.status === "Re-tested"; }) + '</td><td class="r">' + c(function (l) { return l.status === "In review"; }) + '</td><td class="r">' + c(function (l) { return l.status === "Flagged"; }) + '</td><td class="grey" style="padding-left:12px">' + esc(r.fix) + "</td></tr>";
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
      markers: [{ week: PAS.reachFixWeek, label: "Reach fixes" }, { week: PAS.infoFixWeek, label: "Information fixes (fixed products only)", short: "Information fixes" }],
      onMarker: function (w, g) { markerPop(null, w, g); }
    } }];
    drawCharts();
  }
  function kv(label, val, sub, id) {
    return '<div class="kv"' + (id ? ' id="' + id + '"' : "") + '><div class="kv-label">' + label + '</div><div class="kv-val">' + val + '</div><div class="kv-sub">' + sub + "</div></div>";
  }

  function markerPop(p, week, anchor) {
    var items = [];
    if (week === PAS.reachFixWeek) {
      items.push("Meta's crawler unblocked and Protocol file published (Muse)", "Prices server-rendered as structured data (Gemini)", "MCP timeouts fixed (ChatGPT)");
      if (p && p.id === PAS.story.product) PAS.story.fixes.forEach(function (f) { if (f.when === "Week 10" && f.tool === "Product feed") items.push(f.fix + " (" + agent(f.agent).name + ")"); });
      items.push("Brand-wide: applies to every product, fixed or comparison");
    } else {
      if (!p) items.push("Use-case and fit facts added to the 4 fixed products via Product Context Memory", "Comparison products held back by design");
      else if (p.group !== "Fixed") items.push("Nothing for " + shortName(p) + ": comparison products are held back by design");
      else {
        if (p.id === PAS.story.product) PAS.story.fixes.forEach(function (f) { if (f.when === "Week 14") items.push(f.fix + " (" + agent(f.agent).name + (f.tool === "Flagged to brand" ? "" : ", " + f.tool) + ")"); });
        else PAS.lossQueue.forEach(function (l) { if (l.product === p.id && l.tool === "Product Context Memory") items.push(l.fix + " (" + agent(l.agent).name + ", " + l.status.toLowerCase() + ")"); });
        if (!items.length) items.push("Use-case facts added via Product Context Memory");
      }
    }
    popover(anchor, '<div class="pop-title">Live in week ' + week + '</div><ul class="pop-list">' + items.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>");
  }

  /* ---------- Product page (interactive) ---------- */
  function ui(p) {
    if (state.ui[p.id]) return state.ui[p.id];
    return (state.ui[p.id] = {
      expanded: {}, audit: {}, edit: null, flagOpen: null,
      chart: { cmp: true, split: false },
      ex: { search: "", chip: "all", sort: "wins", dir: -1 },
      run: { running: false, bonus: 0, last: "Mon 30 Nov, 09:12" },
      alert: null,
      fixes: buildFixes(p)
    });
  }
  function buildFixes(p) {
    var list = [], n = 0;
    function add(o) { o.id = p.id + "-f" + (++n); list.push(o); }
    PAS.lossQueue.forEach(function (l) {
      if (l.product !== p.id) return;
      var sf = null;
      if (p.id === PAS.story.product) PAS.story.fixes.forEach(function (f) { if (f.agent === l.agent) sf = f; });
      var st = { "Re-tested": "retested", "Live": "live", "In review": "suggested", "Flagged": "sent", "Held back": "held" }[l.status];
      var change = sf ? sf.fix.replace(/^No data fix\.\s*/, "") : l.fix.replace(/^No data fix\s*[—-]\s*flagged to brand$/i, "Rival preferred on price and reviews");
      add({ reason: l.reason, agent: l.agent, change: change, evidence: l.evidence, tool: l.tool, kind: l.tool === "Flagged to brand" ? "flag" : "fix", status: st, lift: l.lift });
    });
    var NEW = {
      cairngorm: [
        { reason: "Missing information", agent: "claude", change: "Add fact: “Packs into its own hood pocket”", evidence: "52 reviews mention it; Ridgeline's data doesn't", tool: "Product Context Memory", kind: "fix" },
        { reason: "Wrong information", agent: "muse", change: "Correct weight to 410 g (Muse quotes 520 g from an old size guide)", evidence: "Spec sheet: 410 g · 3 Muse answers quote 520 g", tool: "Product feed", kind: "fix" },
        { reason: "Better rival", agent: "gemini", change: "Fellwalker Highland 3L ranks first on Gemini for rain questions", evidence: "4.8★ from 3,400 reviews vs Cairngorm 4.6★ from 310", tool: "Brand team", kind: "flag" }
      ],
      lomond: [{ reason: "Missing information", agent: "muse", change: "Add fact: “Stays warm when damp”", evidence: "61 reviews mention it", tool: "Product Context Memory", kind: "fix" }],
      munro: [{ reason: "Missing information", agent: "gemini", change: "Add fact: “Resoling service, £45”", evidence: "17 support tickets ask about resoling", tool: "Product Context Memory", kind: "fix" }],
      skye: [{ reason: "Better rival", agent: "gemini", change: "Northpeak Trek 55 is £10 cheaper with 3× the reviews", evidence: "Northpeak: £150, 1,200 reviews · Skye: £160, 390 reviews", tool: "Brand team", kind: "flag" }]
    };
    if (p.group === "Fixed") (NEW[p.id] || []).forEach(function (o) { o.status = "suggested"; add(o); });
    var order = { suggested: 0, live: 1, sent: 2, retested: 3, held: 4 };
    return list.sort(function (a, b) { return order[a.status] - order[b.status]; });
  }

  function readQuery() {
    var q = (location.hash.split("?")[1] || ""), f = copy(DEFAULT_F);
    q.split("&").forEach(function (pair) {
      var parts = pair.split("="), k = decodeURIComponent(parts[0] || ""), v = decodeURIComponent(parts[1] || "");
      if (k === "agent" && AG.indexOf(v) >= 0) f.agent = v;
      if (k === "shopper" && persona(v)) f.shopper = v;
      if (k === "q" && ["open", "brand", "hidden"].indexOf(v) >= 0) f.q = v;
      if (k === "from" && [9, 13, 16, 19].indexOf(+v) >= 0) f.from = +v;
    });
    return f;
  }
  function writeQuery(pid) {
    var f = state.f, parts = [];
    if (f.agent !== "all") parts.push("agent=" + f.agent);
    if (f.shopper !== "all") parts.push("shopper=" + f.shopper);
    if (f.q !== "all") parts.push("q=" + f.q);
    if (f.from !== 9) parts.push("from=" + f.from);
    history.replaceState(null, "", "#/product/" + pid + (parts.length ? "?" + parts.join("&") : ""));
  }
  function matchQ(q, f) {
    if (f.shopper !== "all" && q.persona !== f.shopper) return false;
    if (f.q === "hidden" && !q.hidden) return false;
    if (f.q === "open" && q.type !== "open") return false;
    if (f.q === "brand" && q.type !== "brand") return false;
    return true;
  }
  function selectedQuestion(p) {
    var qs = questionsFor(p).filter(function (q) { return matchQ(q, state.f); });
    var fq = featuredQuestion(p);
    return qs.indexOf(fq) >= 0 ? fq : (qs[0] || null);
  }
  function shownAgents() { return state.f.agent === "all" ? PAS.agents : [agent(state.f.agent)]; }

  function dropStage(p) {
    var f = p.funnelNow;
    var stages = [["reach", f.reach], ["mention", f.mention], ["pick", f.pick]].sort(function (a, b) { return a[1] - b[1]; });
    var low = stages[0][0];
    var pref = { "Better rival": "pick", "Missing information": "mention", "Wrong information": "mention", "Couldn't reach us": "reach" }[p.topLoss];
    stages.forEach(function (s) { if (s[0] === pref && s[1] - stages[0][1] <= 0.015) low = pref; });
    var S = shortName(p), c = COPY[p.id];
    if (low === "pick") return "Most remaining losses happen at the pick stage: agents mention " + S + " but choose " + (c.cheaper ? "a cheaper rival" : "a rival with more reviews") + ".";
    if (low === "mention") return "Most remaining losses happen before " + S + " is even mentioned: agents can read its data, but it doesn't answer what shoppers ask.";
    return "Most remaining losses happen before agents can read " + S + "'s data at all.";
  }

  function renderProduct(pid) {
    var p = product(pid);
    if (!p) { location.replace("#/"); return; }
    var u = ui(p), pair = product(p.pairWith), S = shortName(p), fixed = p.group === "Fixed";
    var gap = p.winNow - pair.winNow, rise = p.winNow - p.winBefore;
    var rel = PAS.personas.filter(function (x) { return questionsFor(p).some(function (q) { return q.persona === x.id; }); });

    var h = '<a class="back" href="#/products">← Products</a>' +
      '<div class="phead">' + tile(p) + '<div class="phead-main"><h1 class="pname">' + esc(p.name) + '</h1><div class="pmeta num">£' + p.price + " · " + p.category + "</div>" +
      '<div class="pgroup sc">' + (fixed ? "Fixed" : 'Comparison · <a href="#/product/' + pair.id + '">compared with ' + esc(pair.name) + "</a>") + "</div></div>" +
      '<div class="pactions"><div class="pactions-row"><button type="button" class="btn ink" id="rerunBtn">Re-run test</button><button type="button" class="btn" id="exportBtn">Export</button><button type="button" class="btn" id="alertBtn">' + (u.alert ? "Alert set" : "Alert me") + '</button></div>' +
      '<div class="lastrun" id="lastRun">Last run: ' + esc(u.run.last) + "</div></div></div>" +
      '<div class="runbar" id="runBar" hidden><div class="runbar-text">Asking 4 agents · ' + questionsFor(p).length + ' questions · 3 runs…</div><div class="runbar-track"><span></span></div></div>';

    h += '<div class="fbar" id="filterBar"><div class="fbar-inner">' +
      '<div class="fb"><span class="flabel">Agent</span><div class="seg" data-f="agent"><button type="button" data-v="all">All</button>' + PAS.agents.map(function (a) { return '<button type="button" data-v="' + a.id + '">' + a.name + "</button>"; }).join("") + "</div></div>" +
      '<div class="fb"><label class="flabel" for="fShopper">Shopper</label><select class="sel" id="fShopper"><option value="all">All</option>' + rel.map(function (x) { return '<option value="' + x.id + '">' + x.name + "</option>"; }).join("") + "</select></div>" +
      '<div class="fb"><span class="flabel">Questions</span><div class="seg" data-f="q"><button type="button" data-v="all">All</button><button type="button" data-v="open">Open</button><button type="button" data-v="brand">Brand-name</button><button type="button" data-v="hidden">Hidden only</button></div></div>' +
      '<div class="fb"><label class="flabel" for="fFrom">Compare</label><select class="sel" id="fFrom">' + [9, 13, 16, 19].map(function (w) { return '<option value="' + w + '">Week ' + w + " → Week 20</option>"; }).join("") + "</select></div>" +
      '</div><div class="fline" id="fLine" hidden></div></div>';

    var sentence = fixed
      ? S + " is now recommended in " + p.winNow + "% of shopper questions, up from " + p.winBefore + "%, " + pts(gap) + " more than its comparison product."
      : S + " is now recommended in " + p.winNow + "% of shopper questions, up from " + p.winBefore + "%.";
    var sub = fixed ? REMAINING[p.id] : "Comparison product, left untouched by design. Up " + pts(rise) + " from reach fixes alone.";
    h += '<section class="answer"><p class="headline">' + esc(sentence) + '</p><p class="answer-sub">' + esc(sub) + '</p><div class="kv-row" id="kvRow"></div></section>';
    h += '<section class="section" id="agentSection"></section>';
    h += '<section class="section" id="fixesSection"></section>';
    h += '<section class="section" id="chartSection"><h2>' + (fixed ? "The gap opened after the information fix in week " + PAS.infoFixWeek : "Reach fixes lifted it; no information fixes applied") + "</h2>" +
      '<div class="chart-controls"><label class="check"><input type="checkbox" id="cCmp"> Show comparison product</label><label class="check"><input type="checkbox" id="cSplit"> Split by agent</label><span class="muted small">Select a week marker to see what went live.</span></div>' +
      '<div class="chart" id="pChart"></div><p class="caption" id="chartCaption"></p></section>';
    h += '<section class="section" id="explorerSection"></section>';
    var museNow = PAS.reachGrid.after.muse;
    h += '<section class="section"><h2>Every agent can now reach ' + esc(S) + "</h2>" +
      '<p class="lede">Reach is brand-wide: the same routes serve every Ridgeline product.' + (museNow.feed === "closed" ? " Meta's catalogue is out of scope for this pilot." : "") + "</p>" +
      '<div class="section-body" id="reachHost"></div>' +
      '<p class="otherpath"><b>Other-path wins:</b> ' + esc(p.otherPathWins) + ". These are recommendations via training data or a retailer listing, not via Ridgeline's own data.</p></section>";
    h += howWeMeasure();
    app.innerHTML = h;

    var bar = document.getElementById("filterBar");
    bar.querySelectorAll(".seg[data-f] button").forEach(function (b) {
      b.addEventListener("click", function () { state.f[b.parentNode.getAttribute("data-f")] = b.getAttribute("data-v"); applyFilters(p); });
    });
    document.getElementById("fShopper").addEventListener("change", function (e) { state.f.shopper = e.target.value; applyFilters(p); });
    document.getElementById("fFrom").addEventListener("change", function (e) { state.f.from = +e.target.value; applyFilters(p); });
    document.getElementById("cCmp").addEventListener("change", function (e) { u.chart.cmp = e.target.checked; renderChart(p); });
    document.getElementById("cSplit").addEventListener("change", function (e) { u.chart.split = e.target.checked; renderChart(p); });
    document.getElementById("rerunBtn").addEventListener("click", function () { rerun(p); });
    document.getElementById("exportBtn").addEventListener("click", function () { exportCsv(p); });
    document.getElementById("alertBtn").addEventListener("click", function (e) { e.stopPropagation(); alertPop(p, e.currentTarget); });

    reachGrid("product", document.getElementById("reachHost"));
    renderFixes(p);
    applyFilters(p, true);
  }

  function applyFilters(p, initial) {
    var f = state.f, bar = document.getElementById("filterBar");
    if (!bar) return;
    if (!initial) writeQuery(p.id);
    bar.querySelectorAll(".seg[data-f]").forEach(function (seg) {
      var k = seg.getAttribute("data-f");
      seg.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-v") === String(f[k]))); });
    });
    document.getElementById("fShopper").value = f.shopper;
    document.getElementById("fFrom").value = String(f.from);
    var parts = [];
    if (f.agent !== "all") parts.push(agent(f.agent).name);
    if (f.shopper !== "all") parts.push(persona(f.shopper).name);
    if (f.q !== "all") parts.push({ open: "Open questions", brand: "Brand-name questions", hidden: "Hidden only" }[f.q]);
    if (f.from !== 9) parts.push("Since week " + f.from);
    var fl = document.getElementById("fLine");
    fl.hidden = !parts.length;
    fl.innerHTML = parts.length ? "Filtered: " + parts.map(esc).join(" · ") + ' <button type="button" class="textlink" id="fClear">Clear</button>' : "";
    var clr = document.getElementById("fClear");
    if (clr) clr.addEventListener("click", function () { state.f = copy(DEFAULT_F); applyFilters(p); });
    renderKV(p); renderAgents(p); renderChart(p); renderExplorer(p);
  }

  function pairFilters(p) {
    var pair = product(p.pairWith), pf = copy(state.f);
    if (pf.shopper !== "all" && !questionsFor(pair).some(function (q) { return q.persona === pf.shopper; })) pf.shopper = "all";
    return pf;
  }
  function renderKV(p) {
    var u = ui(p), f = state.f, pair = product(p.pairWith), fixed = p.group === "Fixed";
    var now = Math.round(rate(p, 20, f)) + u.run.bonus, from = Math.round(rate(p, f.from, f));
    var pairNow = Math.round(rate(pair, 20, pairFilters(p)));
    var gap = now - pairNow;
    var hf = copy(f); hf.q = "hidden";
    var hid = Math.round(rate(p, 20, hf));
    var filtered = f.agent !== "all" || f.shopper !== "all" || f.q !== "all";
    document.getElementById("kvRow").innerHTML =
      kv(filtered ? "Win rate, filtered" : "Win rate", now + "%" + (u.run.bonus ? ' <span class="kv-note win">+1 win since last run</span>' : ""), "from " + from + "% in week " + f.from, "kvWin") +
      (fixed ? kv("vs comparison", '<span class="' + (gap >= 0 ? "win" : "loss") + '">' + signed(gap) + " pts</span>", '<a href="#/product/' + pair.id + '">' + esc(shortName(pair)) + "</a>, " + pairNow + "%")
        : kv("vs its fixed pair", signed(gap) + " pts", '<a href="#/product/' + pair.id + '">' + esc(shortName(pair)) + "</a>, " + pairNow + "%")) +
      kv("Hidden questions", hid + "%", "never used to choose fixes");
  }

  function changeFor(p, aid, before, now) {
    var le = lossEntry(p.id, aid), fix, tool, status;
    if (p.id === PAS.story.product) { PAS.story.fixes.forEach(function (f) { if (f.agent === aid) { fix = f.fix; tool = f.tool; } }); status = le ? le.status : null; }
    else if (le) { fix = le.fix; tool = le.tool; status = le.status; }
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
    if (now.result !== "won") return p.group === "Fixed" ? '<span class="grey">See suggested fixes below</span>' : '<span class="grey">Nothing, by design</span><span class="status-text">Comparison product</span>';
    return '<span class="muted">—</span>';
  }

  function ansBlock(r, label, cls) {
    var verdict = r.result === "won" ? '<span class="ans-verdict win">Recommended #' + r.rank + "</span>"
      : '<span class="ans-verdict loss">' + (r.rank ? "Mentioned #" + r.rank + ", not top 3" : "Not recommended") + "</span>";
    return '<div class="ans' + (cls ? " " + cls : "") + '"><div class="ans-head"><span class="ans-agent">' + label + "</span>" + verdict + "</div>" +
      '<p class="ans-text">' + esc(r.answer) + '</p><p class="ans-src">Sources: ' + r.sources.map(esc).join(" · ") + "</p></div>";
  }

  function renderAgents(p) {
    var u = ui(p), f = state.f, host = document.getElementById("agentSection");
    var q = selectedQuestion(p), S = shortName(p);
    if (!q) { host.innerHTML = '<h2>No questions match these filters</h2><p class="lede">Try another shopper or question type. <button type="button" class="textlink" data-clear>Clear filters</button></p>'; wireClear(host, p); return; }
    var who = persona(q.persona), ags = shownAgents();
    var nowWins = ags.filter(function (a) { return resultFor(p, q, a.id, 20).result === "won"; }).length;
    var head = ags.length === 1
      ? ags[0].name + (nowWins ? " now recommends " + S : " doesn't recommend " + S + " yet")
      : (nowWins === 4 ? "All four agents" : ["No agent", "One of four agents", "Two of four agents", "Three of four agents"][nowWins]) + " now recommend" + (nowWins === 1 ? "s " : " ") + S;
    var h = "<h2>" + esc(head) + "</h2>" +
      '<p class="lede">Agent by agent, on ' + who.name + "'s question “" + esc(q.text) + "”" + (q.hidden ? ' <span class="hid">hidden</span>' : "") + ". Select a row for the full answer and evidence.</p>" +
      '<div class="section-body table-scroll" id="agentTable"><table class="t agents-t" style="min-width:880px"><thead><tr><th class="chev-col"><span class="sr">Expand</span></th><th>Agent</th><th>Week ' + f.from + "</th><th>Week 20</th><th>Why it lost</th><th>What we changed</th></tr></thead>";
    ags.forEach(function (a) {
      var b = resultFor(p, q, a.id, f.from), n = resultFor(p, q, a.id, 20), open = !!u.expanded[a.id];
      var bTxt = b.result === "won" ? "#" + b.rank : (b.rank ? "#" + b.rank + ", outside top 3" : "Not recommended");
      var nTxt = n.result === "won" ? '<span class="win" style="font-weight:600">#' + n.rank + "</span>" : '<span class="loss">Not recommended</span>';
      var why = n.result !== "won" ? reasonText(n.reason) : (b.result !== "won" ? reasonText(b.reason) + '<span class="status-text">in week ' + f.from + "</span>" : '<span class="muted">—</span>');
      var lossR = n.result !== "won" ? n : (b.result !== "won" ? b : null);
      h += '<tbody class="agroup' + (open ? " open" : "") + '" data-agent="' + a.id + '">' +
        '<tr class="arow" tabindex="0" aria-expanded="' + open + '"><td class="chev-col"><span class="chev">' + CHEV + '</span></td><td class="w-agent">' + a.name + '</td><td class="grey nowrap" data-label="Week ' + f.from + '">' + bTxt + '</td><td class="nowrap" data-label="Week 20">' + nTxt + '</td><td data-label="Why it lost">' + why + '</td><td class="chg" data-label="What we changed">' + changeFor(p, a.id, b, n) + "</td></tr>" +
        '<tr class="adetail"><td colspan="6"><div class="collapse"><div class="collapse-inner"><div class="detail">' +
        '<div class="detail-cols">' + ansBlock(b, "Week " + f.from) + ansBlock(n, "Week 20") + "</div>" +
        '<p class="judge-line"><b>Judge:</b> ' + esc(n.judge) + "</p>" +
        (lossR ? '<div class="evidence"><div class="ev-title">' + reasonIcon(lossR.reason) + "<span>Evidence: " + esc(lossR.reason.toLowerCase()) + '</span></div><ul>' + evidenceFor(p, a.id, lossR.reason).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" : "") +
        "</div></div></div></td></tr></tbody>";
    });
    host.innerHTML = h + "</table></div>";
    host.querySelectorAll(".arow").forEach(function (row) {
      function toggle() {
        var g = row.parentNode, aid = g.getAttribute("data-agent");
        u.expanded[aid] = !u.expanded[aid];
        g.classList.toggle("open", u.expanded[aid]);
        row.setAttribute("aria-expanded", String(u.expanded[aid]));
      }
      row.addEventListener("click", function (e) { if (e.target.closest("a")) return; toggle(); });
      row.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    });
  }
  function wireClear(host, p) {
    var b = host.querySelector("[data-clear]");
    if (b) b.addEventListener("click", function () { state.f = copy(DEFAULT_F); applyFilters(p); });
  }

  /* ---------- suggested fixes ---------- */
  var STATUS_TXT = {
    suggested: "Suggested", approved: "Approved", live: '<span class="dot open"></span>Live', scheduled: "Re-test scheduled for week 21",
    retested: "Re-tested", sent: "Sent to Ridgeline merchandising&nbsp;✓", dismissed: "Dismissed", held: "Held back by design"
  };
  function renderFixes(p) {
    var u = ui(p), host = document.getElementById("fixesSection"), fixed = p.group === "Fixed";
    var open = u.fixes.filter(function (x) { return x.status === "suggested"; });
    var head = !fixed ? "No fixes on comparison products, by design"
      : open.length ? open.length + (open.length === 1 ? " suggested change" : " suggested changes") + " ready to review" : "All suggested changes reviewed";
    var lede = !fixed ? "Losses are recorded but not fixed, so " + shortName(p) + " shows what would have happened without DaVinci."
      : "Approve a change and it is published through DaVinci's tools, then re-tested next week.";
    var rows = u.fixes;   // order is fixed at build time so rows don't jump while their status changes
    var h = "<h2>" + esc(head) + '</h2><p class="lede">' + esc(lede) + "</p>";
    h += rows.length ? '<div class="section-body fixlist">' + rows.map(function (x) { return fixRow(p, x); }).join("") + "</div>" : '<p class="section-body muted">No losses recorded for this product.</p>';
    host.innerHTML = h;
    host.querySelectorAll("[data-act]").forEach(function (b) {
      b.addEventListener("click", function (e) { e.stopPropagation(); fixAction(p, b.getAttribute("data-id"), b.getAttribute("data-act")); });
    });
    host.querySelectorAll(".inp").forEach(function (inp) {
      inp.addEventListener("keydown", function (e) {
        var id = inp.id.replace(/^(edit|note)-/, "");
        if (e.key === "Escape") { e.stopPropagation(); fixAction(p, id, inp.id.indexOf("edit") === 0 ? "cancel" : "cancelflag"); }
        if (e.key === "Enter" && inp.tagName === "INPUT") fixAction(p, id, "save");
      });
    });
  }
  function fixRow(p, x) {
    var u = ui(p), a = agent(x.agent), editing = u.edit === x.id, flagging = u.flagOpen === x.id;
    var change = editing ? '<input class="inp" id="edit-' + x.id + '" value="' + esc(x.change) + '" aria-label="Proposed change">' : '<span class="fx-change">' + esc(x.change) + "</span>";
    var actions = "";
    if (x.status === "suggested" && x.kind === "fix") {
      actions = editing ? '<button type="button" class="btn ink" data-act="save" data-id="' + x.id + '">Save</button><button type="button" class="btn" data-act="cancel" data-id="' + x.id + '">Cancel</button>'
        : '<button type="button" class="btn ink" data-act="approve" data-id="' + x.id + '">Approve &amp; publish</button><button type="button" class="btn" data-act="edit" data-id="' + x.id + '">Edit</button><button type="button" class="btn ghost" data-act="dismiss" data-id="' + x.id + '">Dismiss</button>';
    } else if (x.status === "suggested" && x.kind === "flag") {
      actions = flagging ? "" : '<button type="button" class="btn ink" data-act="flag" data-id="' + x.id + '">Flag to brand team</button><button type="button" class="btn ghost" data-act="dismiss" data-id="' + x.id + '">Dismiss</button>';
    } else if (x.status === "dismissed") {
      actions = '<button type="button" class="textlink" data-act="undo" data-id="' + x.id + '">Undo</button>';
    }
    var tool = x.kind === "flag" ? "Ridgeline merchandising" : x.tool;
    var st = STATUS_TXT[x.status] + (x.status === "retested" && /^\+/.test(x.lift || "") ? ", " + esc(x.lift) : "") + (x.status === "live" && /Re-test/.test(x.lift || "") ? ", re-test due week 21" : "");
    var note = flagging ? '<div class="flagnote"><label class="flabel" for="note-' + x.id + '">Note to Ridgeline merchandising</label><textarea class="inp" id="note-' + x.id + '" rows="3">' +
      esc(a.name + ": " + x.change + ". " + x.evidence + ". Not a data problem: worth a look at price, reviews or range.") + '</textarea><div class="btnrow"><button type="button" class="btn ink" data-act="send" data-id="' + x.id + '">Send</button><button type="button" class="btn" data-act="cancelflag" data-id="' + x.id + '">Cancel</button></div></div>' : "";
    return '<div class="fx' + (x.status === "dismissed" ? " is-dismissed" : "") + (x.status === "suggested" ? " is-open" : "") + '" id="' + x.id + '">' +
      '<div class="fx-reason">' + reasonText(x.reason) + '<span class="fx-agent">' + a.name + "</span></div>" +
      '<div class="fx-main">' + change + '<span class="fx-ev">' + esc(x.evidence) + "</span>" + note + (actions ? '<div class="fx-actions">' + actions + "</div>" : "") + "</div>" +
      '<div class="fx-tool">' + (tool === "—" ? '<span class="muted">—</span>' : '<span class="muted">' + (x.kind === "flag" ? "to " : "via ") + "</span>" + esc(tool)) + "</div>" +
      '<div class="fx-status" aria-live="polite">' + st + "</div></div>";
  }
  function fixAction(p, id, act) {
    var u = ui(p), x = u.fixes.filter(function (f) { return f.id === id; })[0];
    if (!x) return;
    function focusRow(sel) { var el = document.querySelector("#" + id + " " + (sel || "button")); if (el) el.focus(); }
    if (act === "approve") {
      x.status = "approved"; renderFixes(p); toast("Sent to " + x.tool);
      setTimeout(function () { if (x.status === "approved") { x.status = "live"; renderFixes(p); } }, 1100);
      setTimeout(function () { if (x.status === "live") { x.status = "scheduled"; renderFixes(p); } }, 2300);
    } else if (act === "edit") { u.edit = id; renderFixes(p); var inp = document.getElementById("edit-" + id); if (inp) { inp.focus(); inp.select(); } }
    else if (act === "save") { var el = document.getElementById("edit-" + id), v = el ? el.value.trim() : ""; if (v) x.change = v; u.edit = null; renderFixes(p); focusRow(); toast("Change updated"); }
    else if (act === "cancel") { u.edit = null; renderFixes(p); focusRow(); }
    else if (act === "dismiss") { x.status = "dismissed"; renderFixes(p); focusRow(".textlink"); }
    else if (act === "undo") { x.status = "suggested"; renderFixes(p); focusRow(); }
    else if (act === "flag") { u.flagOpen = id; renderFixes(p); var ta = document.getElementById("note-" + id); if (ta) ta.focus(); }
    else if (act === "cancelflag") { u.flagOpen = null; renderFixes(p); focusRow(); }
    else if (act === "send") { u.flagOpen = null; x.status = "sent"; renderFixes(p); toast("Sent to Ridgeline merchandising"); }
  }

  /* ---------- chart ---------- */
  var AGENT_COLORS = { chatgpt: "#1F5FAD", gemini: "#0E7C86", claude: "#B54708", muse: "#6B7280" };
  function renderChart(p) {
    var u = ui(p), f = state.f, pair = product(p.pairWith), fixed = p.group === "Fixed";
    var cmp = document.getElementById("cCmp"), split = document.getElementById("cSplit");
    cmp.checked = u.chart.cmp;
    split.checked = u.chart.split && f.agent === "all"; split.disabled = f.agent !== "all";
    split.parentNode.title = f.agent !== "all" ? "Showing one agent; clear the agent filter to split" : "";
    var pf = pairFilters(p);
    function line(prod, ff) { return WEEKS.map(function (w) { return rate(prod, w, ff); }); }
    var series = [];
    if (u.chart.split && f.agent === "all") {
      PAS.agents.forEach(function (a) {
        var ff = copy(f); ff.agent = a.id;
        series.push({ label: a.name, values: line(p, ff), color: AGENT_COLORS[a.id], labelColor: AGENT_COLORS[a.id], width: 1.25 });
      });
    } else {
      series.push({ label: shortName(p) + (f.agent !== "all" ? ", " + agent(f.agent).name : ""), short: shortName(p), values: line(p, f), color: fixed ? "#1E6B3A" : "#344054", labelColor: fixed ? "#1E6B3A" : "#101828", width: 2 });
    }
    if (u.chart.cmp) series.push({ label: shortName(pair) + (fixed ? " (comparison)" : " (fixed)"), short: shortName(pair), values: line(pair, pf), color: fixed ? "#98A2B3" : "#1E6B3A", labelColor: fixed ? "#475467" : "#1E6B3A", width: 1.5 });
    var fx = fixed ? p : pair;
    chartJobs = [{ el: "pChart", opts: function () { return {
      id: "pc", title: "Weekly win rate for " + p.name + (u.chart.cmp ? " and " + pair.name : "") + ", weeks 1 to 20", height: u.chart.split && f.agent === "all" ? 300 : 260,
      series: series,
      markers: [{ week: PAS.reachFixWeek, label: "Reach fixes" }, { week: PAS.infoFixWeek, label: "Information fixes (" + shortName(fx) + " only)", short: "Information fixes" }],
      onMarker: function (w, g) { markerPop(p, w, g); }
    }; } }];
    drawCharts();
    document.getElementById("chartCaption").textContent = dropStage(p);
  }

  /* ---------- question explorer + drawer ---------- */
  function explorerRows(p) {
    var u = ui(p), ags = shownAgents(), ex = u.ex;
    var rows = questionsFor(p).filter(function (q) { return matchQ(q, state.f); }).map(function (q) {
      var marks = ags.map(function (a) { return resultFor(p, q, a.id, 20); });
      return { q: q, marks: marks, wins: marks.filter(function (m) { return m.result === "won"; }).length };
    });
    var s = ex.search.trim().toLowerCase();
    if (s) rows = rows.filter(function (r) { return r.q.text.toLowerCase().indexOf(s) >= 0 || persona(r.q.persona).name.toLowerCase().indexOf(s) >= 0; });
    if (ex.chip === "won") rows = rows.filter(function (r) { return r.wins > 0 && r.wins * 2 >= ags.length; });
    if (ex.chip === "lost") rows = rows.filter(function (r) { return r.wins === 0 || r.wins * 2 < ags.length; });
    if (ex.chip === "hidden") rows = rows.filter(function (r) { return r.q.hidden; });
    var key = { question: function (r) { return r.q.text; }, shopper: function (r) { return persona(r.q.persona).name; }, type: function (r) { return r.q.type; }, wins: function (r) { return r.wins; } }[ex.sort];
    rows.sort(function (a, b) { var x = key(a), y = key(b); return ((x < y ? -1 : x > y ? 1 : 0) * ex.dir) || a.q.id.localeCompare(b.q.id); });
    return rows;
  }
  function renderExplorer(p) {
    var u = ui(p), ex = u.ex, ags = shownAgents(), host = document.getElementById("explorerSection");
    var all = questionsFor(p).filter(function (q) { return matchQ(q, state.f); });
    var winsTotal = all.filter(function (q) { var w = ags.filter(function (a) { return resultFor(p, q, a.id, 20).result === "won"; }).length; return w > 0 && w * 2 >= ags.length; }).length;
    var rows = explorerRows(p), Q = PAS.questionSetSize;
    function th(k, label, cls) {
      var on = ex.sort === k;
      return '<th class="' + (cls || "") + '" aria-sort="' + (on ? (ex.dir > 0 ? "ascending" : "descending") : "none") + '"><button type="button" class="sortbtn" data-sort="' + k + '">' + label + '<span class="sortind" aria-hidden="true">' + (on ? (ex.dir > 0 ? "↑" : "↓") : "") + "</span></button></th>";
    }
    var h = "<h2>" + esc(shortName(p)) + " wins " + winsTotal + " of " + all.length + " sample questions</h2>" +
      '<p class="lede">' + (ags.length === 1 ? "Recommended by " + ags[0].name : "Recommended by at least half the agents") + " in week 20. Select a question to read every answer.</p>" +
      '<div class="ex-tools section-body"><input type="search" class="inp search" id="exSearch" placeholder="Search questions or shoppers" value="' + esc(ex.search) + '" aria-label="Search questions">' +
      '<div class="seg" id="exChips" role="group" aria-label="Show">' + [["all", "All"], ["won", "Won"], ["lost", "Lost"], ["hidden", "Hidden"]].map(function (c) { return '<button type="button" data-chip="' + c[0] + '" aria-pressed="' + (ex.chip === c[0]) + '">' + c[1] + "</button>"; }).join("") + "</div>" +
      '<span class="muted small ex-count">' + rows.length + (rows.length === 1 ? " question" : " questions") + "</span></div>" +
      '<div class="table-scroll"><table class="t ex-t" style="min-width:' + (ags.length === 1 ? 560 : 760) + 'px"><thead><tr>' + th("question", "Question") + th("shopper", "Shopper") + th("type", "Type") +
      ags.map(function (a) { return '<th class="c">' + a.name + "</th>"; }).join("") + th("wins", "Wins", "r") + "</tr></thead><tbody>" +
      (rows.length ? rows.map(function (r) {
        return '<tr class="qrow" tabindex="0" data-q="' + r.q.id + '"><td>' + esc(r.q.text) + (r.q.hidden ? ' <span class="hid">hidden</span>' : "") + "</td><td>" + persona(r.q.persona).name + '</td><td class="grey">' + (r.q.type === "brand" ? "Brand" : "Open") + "</td>" +
          r.marks.map(function (m) { return '<td class="c">' + (m.result === "won" ? '<span class="tick" title="Recommended #' + m.rank + '">✓</span>' : '<span class="cross" title="Not recommended">✕</span>') + "</td>"; }).join("") +
          '<td class="r num">' + r.wins + "/" + ags.length + "</td></tr>";
      }).join("") : '<tr><td colspan="' + (4 + ags.length) + '" class="muted">No questions match. <button type="button" class="textlink" data-reset>Reset search</button></td></tr>') +
      "</tbody></table></div>" +
      '<p class="setnote">A sample of the ' + Q.perCategory + " questions in " + p.category + ", " + Q.hiddenPerCategory + " of which are hidden. Each is asked by " + Q.personas + " personas, " + Q.runsPerQuestion + " runs per agent.</p>";
    host.innerHTML = h;
    var si = document.getElementById("exSearch");
    si.addEventListener("input", function () {
      ex.search = si.value; var pos = si.selectionStart;
      renderExplorer(p); var nEl = document.getElementById("exSearch"); nEl.focus(); nEl.setSelectionRange(pos, pos);
    });
    host.querySelectorAll("[data-chip]").forEach(function (b) { b.addEventListener("click", function () { ex.chip = b.getAttribute("data-chip"); renderExplorer(p); host.querySelector('[data-chip="' + ex.chip + '"]').focus(); }); });
    host.querySelectorAll("[data-sort]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-sort");
        if (ex.sort === k) ex.dir = -ex.dir; else { ex.sort = k; ex.dir = k === "wins" ? -1 : 1; }
        renderExplorer(p); host.querySelector('[data-sort="' + k + '"]').focus();
      });
    });
    var rs = host.querySelector("[data-reset]");
    if (rs) rs.addEventListener("click", function () { ex.search = ""; ex.chip = "all"; renderExplorer(p); });
    host.querySelectorAll(".qrow").forEach(function (tr) {
      function open() { questionDrawer(p, byId(questionsFor(p), tr.getAttribute("data-q"))); }
      tr.addEventListener("click", function (e) { e.stopPropagation(); open(); });
      tr.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); open(); } });
    });
  }
  function questionDrawer(p, q) {
    var u = ui(p), who = persona(q.persona), week = 20;
    function body() {
      return '<p class="dq">“' + esc(q.text) + '”</p><p class="muted">' + who.name + ": " + esc(who.line) + "</p>" +
        '<p class="muted small" style="margin-top:4px">' + (q.type === "brand" ? "Brand-name question" : "Open question") + (q.hidden ? ' · <span class="hid">hidden, never used to choose fixes</span>' : "") + "</p>" +
        '<div class="seg dseg" role="group" aria-label="Run"><button type="button" data-w="' + state.f.from + '" aria-pressed="' + (week !== 20) + '">Week ' + state.f.from + '</button><button type="button" data-w="20" aria-pressed="' + (week === 20) + '">Week 20</button></div>' +
        PAS.agents.map(function (a) {
          var r = resultFor(p, q, a.id, week), k = q.id + "." + a.id + "." + week;
          return '<div class="dans">' + ansBlock(r, a.name, "flat") +
            '<p class="judge-line"><b>Judge:</b> ' + esc(r.judge) + "</p>" +
            (r.result === "lost" ? '<p class="ans-why">' + reasonIcon(r.reason) + "<span>" + esc(r.reason) + ". " + esc(r.why) + "</span></p>" : "") +
            '<p class="audit">' + (u.audit[k] ? '<span class="muted">Flagged for audit ✓</span>' : '<button type="button" class="textlink" data-audit="' + k + '">Judge is wrong? Flag for human audit</button>') + "</p></div>";
        }).join("");
    }
    openDrawer("Question", body(), function wire(root) {
      root.querySelectorAll("[data-w]").forEach(function (b) {
        b.addEventListener("click", function () { week = +b.getAttribute("data-w"); root.innerHTML = body(); wire(root); root.querySelector('[data-w="' + week + '"]').focus(); });
      });
      root.querySelectorAll("[data-audit]").forEach(function (b) {
        b.addEventListener("click", function () {
          u.audit[b.getAttribute("data-audit")] = true;
          var pEl = b.parentNode; pEl.innerHTML = '<span class="muted" tabindex="-1">Flagged for audit ✓</span>'; pEl.firstChild.focus();
          toast("Added to the human audit queue");
        });
      });
    });
  }

  /* ---------- header actions ---------- */
  function rerun(p) {
    var u = ui(p), btn = document.getElementById("rerunBtn"), bar = document.getElementById("runBar");
    if (u.run.running) return;
    u.run.running = true; btn.disabled = true; btn.innerHTML = '<span class="spin light" aria-hidden="true"></span>Running…';
    bar.hidden = false; bar.classList.remove("go"); void bar.offsetWidth; bar.classList.add("go");
    setTimeout(function () {
      u.run.running = false; u.run.bonus = 1; u.run.last = "just now";
      var b = document.getElementById("rerunBtn"); if (!b) return;
      b.disabled = false; b.textContent = "Re-run test";
      document.getElementById("runBar").hidden = true;
      document.getElementById("lastRun").textContent = "Last run: just now";
      renderKV(p); toast("Test finished: 4 agents, " + questionsFor(p).length + " questions, 3 runs");
    }, 2500);
  }
  function exportCsv(p) {
    var ags = shownAgents(), rows = explorerRows(p);
    var lines = [["Question", "Shopper", "Type", "Hidden"].concat(ags.map(function (a) { return a.name; })).concat(["Wins"]).join(",")];
    rows.forEach(function (r) {
      lines.push(['"' + r.q.text.replace(/"/g, '""') + '"', persona(r.q.persona).name, r.q.type, r.q.hidden ? "yes" : "no"]
        .concat(r.marks.map(function (m) { return m.result === "won" ? "#" + m.rank : "lost"; })).concat([r.wins + "/" + ags.length]).join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "ridgeline-" + p.id + "-questions-week20.csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast("Exported " + rows.length + " questions as CSV");
  }
  function alertPop(p, btn) {
    var u = ui(p), val = u.alert || Math.max(5, p.winNow - 5);
    popover(btn, '<label class="pop-title" for="alertVal">Alert when win rate drops below</label><div class="alert-row"><input class="inp num-inp" id="alertVal" type="number" min="1" max="99" value="' + val + '"><span>%</span><button type="button" class="btn ink" id="alertSave">Save</button></div><p class="muted small" id="alertMsg">' + (u.alert ? "Alert set at " + u.alert + "% ✓" : "Checked after every weekly run.") + "</p>", function (el) {
      var inp = el.querySelector("#alertVal"); inp.focus(); inp.select();
      function save() {
        var v = clamp(parseInt(inp.value, 10) || val, 1, 99); u.alert = v;
        el.querySelector("#alertMsg").innerHTML = '<span class="win">Alert set ✓</span> We\'ll email you if ' + esc(shortName(p)) + " drops below " + v + "%.";
        btn.textContent = "Alert set";
      }
      el.querySelector("#alertSave").addEventListener("click", save);
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") save(); });
    });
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
    var hsh = location.hash || "#/", path = hsh.split("?")[0], query = hsh.split("?")[1];
    var m = path.match(/^#\/product\/([^/]+)(\/.*)?$/);
    if (m && m[2]) { location.replace("#/product/" + m[1] + (query ? "?" + query : "")); return; }
    closeDrawer(); closePop();
    var key;
    chartJobs = [];
    if (m) { key = "p:" + m[1]; state.f = readQuery(); setCrumb(product(m[1])); renderProduct(m[1]); }
    else if (/^#\/overall/.test(path)) { key = "overall"; setCrumb(null); renderOverall(); }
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
    var KEY = "pas-tour-done-v3", done = false;
    try { done = localStorage.getItem(KEY) === "1"; } catch (e) { /* storage unavailable */ }
    var steps = [
      { hash: "#/products", target: '.card[data-pid="cairngorm"]', text: "Every product, and how often AI agents recommend it. Open one." },
      { hash: "#/product/cairngorm", target: "#filterBar", text: "Slice by agent, shopper or question type, e.g. Muse only." },
      { hash: "#/product/cairngorm", target: '#agentTable tbody.agroup[data-agent="chatgpt"]', text: "Each agent: what it said, why it lost, and the evidence.", expand: "chatgpt" },
      { hash: "#/product/cairngorm", target: "#fixesSection .fx.is-open", text: "Approve a fix and it goes straight to DaVinci's tools." },
      { hash: "#/product/cairngorm", target: "#rerunBtn", text: "Re-run the shoppers to see if it worked." }
    ];
    var i = -1, rendered = -1;
    var ring = document.getElementById("tourRing"), pop = document.getElementById("tourPop");
    function current() { return location.hash || "#/"; }
    function same(h) { var c = current(); return c === h || (h === "#/products" && (c === "#/" || c === "#")); }
    function start() { state.filters = { category: "All", group: "All" }; go(0); }
    function go(n) {
      i = n;
      var s = steps[i];
      if (s.expand) ui(product("cairngorm")).expanded[s.expand] = true;
      if (!same(s.hash)) { location.hash = s.hash; return; }   // hashchange → route() → reposition
      if (s.expand) {
        var g = document.querySelector('#agentTable tbody.agroup[data-agent="' + s.expand + '"]');
        if (g) { g.classList.add("open"); g.querySelector(".arow").setAttribute("aria-expanded", "true"); }
        setTimeout(function () { Tour.reposition(); }, 260);   // after the expand transition
        return;
      }
      Tour.reposition();
    }
    function end() {
      i = -1; rendered = -1; ring.hidden = true; pop.hidden = true; done = true;
      try { localStorage.setItem(KEY, "1"); } catch (e) { /* ignore */ }
    }
    function place(scroll) {
      if (i < 0) return;
      var s = steps[i], t = document.querySelector(s.target);
      if (!t) { ring.hidden = true; pop.hidden = true; return; }
      var r = t.getBoundingClientRect();
      var vh = window.innerHeight, vw = document.documentElement.clientWidth;
      var topH = (document.querySelector(".topbar") || {}).offsetHeight || 56;
      var fb = document.getElementById("filterBar");
      var cover = topH + (fb && s.target !== "#filterBar" ? fb.offsetHeight : 0);
      if (scroll && (r.top < cover + 12 || r.bottom > vh - 190)) {
        window.scrollTo(0, Math.max(0, window.scrollY + r.top - cover - 24));
        r = t.getBoundingClientRect();
      }
      var pad = 6;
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
      var left = clamp(r.left, 12, vw - pw - 12), top, side;
      if (r.bottom + gap + pad + ph < vh - 8) { top = r.bottom + gap + pad; side = "below"; }
      else if (r.top - gap - pad - ph > cover + 8) { top = r.top - gap - pad - ph; side = "above"; }
      else if (vw - r.right > pw + 28) { left = r.right + 16; top = clamp(r.top, cover + 8, vh - ph - 8); side = "none"; }
      else { top = vh - ph - 16; side = "none"; }
      pop.setAttribute("data-side", side);
      pop.style.left = (left + window.scrollX) + "px";
      pop.style.top = (top + window.scrollY) + "px";
      pop.style.setProperty("--ax", clamp(r.left + Math.min(r.width / 2, 60) - left, 16, pw - 26) + "px");
    }
    pop.addEventListener("click", function (e) {
      var b = e.target.closest("[data-t]"); if (!b) return;
      e.stopPropagation();
      var a = b.getAttribute("data-t");
      if (a === "skip") end();
      else if (a === "back") go(Math.max(0, i - 1));
      else if (i === steps.length - 1) end();
      else go(i + 1);
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && i >= 0 && drawer.hidden) end(); });
    window.addEventListener("scroll", function () { if (i >= 0) place(false); }, { passive: true });
    return {
      start: start,
      reposition: function (s) { if (i >= 0) requestAnimationFrame(function () { place(s !== false); }); },
      maybeAuto: function () { var h = location.hash; if (!done && (h === "" || h === "#/" || h === "#" || h === "#/products")) setTimeout(start, 350); }
    };
  })();
  document.getElementById("restartTour").addEventListener("click", function (e) { e.stopPropagation(); Tour.start(); });

  route();
  Tour.maybeAuto();
})();
