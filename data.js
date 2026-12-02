// DaVinci PAS — shared illustrative data for the story (index.html) and the dashboard (dashboard.html).
// Everything here is fictional and illustrative. Ridgeline Outdoor is the fictional brand from the case.
// Timeline: 20 weekly runs. Week 10 = reach fixes go live (month 3). Week 14 = information fixes go live (month 4). "Now" = week 20.

window.PAS = {
  brand: "Ridgeline Outdoor",
  category: "Rain jackets & hiking gear",
  nowWeek: 20,
  reachFixWeek: 10,
  infoFixWeek: 14,
  targetGapPts: 8,

  agents: [
    { id: "chatgpt", name: "ChatGPT", maker: "OpenAI", access: "Official access" },
    { id: "gemini",  name: "Gemini",  maker: "Google", access: "Official access" },
    { id: "claude",  name: "Claude",  maker: "Anthropic", access: "Official access" },
    { id: "muse",    name: "Muse",    maker: "Meta", access: "Sampled via disclosed test accounts" }
  ],

  doors: [
    { id: "feed",     name: "Product feed",  help: "Is the product live in this agent's shopping catalogue?" },
    { id: "site",     name: "Website",       help: "Can this agent's crawler read ridgeline.com?" },
    { id: "mcp",      name: "MCP connection",help: "Does the agent actually call Ridgeline's MCP service (via Brand Agent)?" },
    { id: "protocol", name: "Protocol file", help: "Does the agent fetch /.well-known/poppy.json (Personal Agent Protocol)?" }
  ],

  // Brand-level reach grid. Status: "open" | "partial" | "closed" | "na"
  // Before = week 9, after = week 20.
  reachGrid: {
    before: {
      chatgpt: { feed: "open",   site: "open",    mcp: "partial", protocol: "na" },
      gemini:  { feed: "open",   site: "partial", mcp: "na",      protocol: "na" },
      claude:  { feed: "na",     site: "open",    mcp: "open",    protocol: "na" },
      muse:    { feed: "closed", site: "closed",  mcp: "na",      protocol: "closed" }
    },
    after: {
      chatgpt: { feed: "open",   site: "open",    mcp: "open",    protocol: "na" },
      gemini:  { feed: "open",   site: "open",    mcp: "na",      protocol: "na" },
      claude:  { feed: "na",     site: "open",    mcp: "open",    protocol: "na" },
      muse:    { feed: "closed", site: "open",    mcp: "na",      protocol: "open" }
    },
    notes: {
      "muse.protocol": "Personal Agent Protocol file was missing. Published through Brand Agent in week 10.",
      "muse.site": "robots.txt blocked Meta's agent crawler. Unblocked in week 10.",
      "muse.feed": "Meta catalogue not used by Ridgeline. Out of scope for this pilot.",
      "gemini.site": "Product pages rendered prices in JavaScript only. Fixed with server-rendered structured data in week 10.",
      "chatgpt.mcp": "MCP service reachable but timing out on 30% of calls. Fixed in week 10."
    }
  },

  // Brand-wide funnel (all agents, all test answers). Win rate = Reach × Mention × Pick + other-path wins.
  funnel: {
    before: { reach: 0.68, mention: 0.31, pick: 0.42, otherPath: 0.03 },   // 0.68*0.31*0.42 = 8.9% + 3% = 11.9%
    now:    { reach: 0.86, mention: 0.44, pick: 0.51, otherPath: 0.04 }    // 0.86*0.44*0.51 = 19.3% + 4% = 23.3%
  },

  // Weekly win rate (%), averaged per group. Fixed vs matched untouched products.
  weekly: {
    weeks: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20],
    fixed:     [11.8,12.4,11.5,12.1,12.9,11.9,12.3,12.6,12.2,15.1,17.4,18.0,18.6,19.2,21.9,24.0,25.1,26.3,26.8,27.4],
    untouched: [12.1,11.7,12.6,12.0,12.3,12.8,11.9,12.4,12.5,14.6,16.2,16.9,17.1,17.0,17.4,17.8,17.6,18.1,18.0,18.3],
    note: "Reach fixes (week 10) apply to every product, so both lines rise. Information fixes (week 14) apply only to fixed products, which is where the gap opens."
  },
  // Headline results at week 20
  results: {
    gapPts: 9.1,            // fixed vs untouched, all questions
    hiddenGapPts: 8.4,      // on the 12 hidden open questions per category — the proof number
    targetPts: 8,
    brandWinBefore: 11.9,
    brandWinNow: 23.3,
    judgeAgreement: 0.93,   // AI judge vs 10% human audit
    openWinBefore: 7.2, openWinNow: 19.6,
    brandNameWinBefore: 61.0, brandNameWinNow: 66.0,
    runsPerWeek: "60 questions × 20 personas × 3 runs on 3 agents, plus a light sample on Muse"
  },

  products: [
    { id: "cairngorm", name: "Cairngorm 3L Waterproof Shell", price: 185, category: "Jackets", img: "assets/cairngorm.jpg",
      group: "Fixed", pairWith: "glencoe", hero: true,
      winBefore: 9, winNow: 31, wow: +3, agentsNow: { chatgpt: true, gemini: true, claude: false, muse: true },
      topLoss: "Better rival", funnelNow: { reach: 0.88, mention: 0.57, pick: 0.58 },
      hiddenWin: 27, otherPathWins: "Recommended twice by Claude from training data on brand-name questions" },
    { id: "glencoe", name: "Glencoe Down Jacket", price: 210, category: "Jackets", img: "assets/glencoe.jpg",
      group: "Untouched", pairWith: "cairngorm",
      winBefore: 12, winNow: 17, wow: 0, agentsNow: { chatgpt: true, gemini: false, claude: false, muse: false },
      topLoss: "Missing information", funnelNow: { reach: 0.86, mention: 0.38, pick: 0.52 },
      hiddenWin: 16, otherPathWins: "None this week" },
    { id: "torridon", name: "Torridon Lightweight Rain Jacket", price: 120, category: "Jackets", img: "assets/torridon.jpg",
      group: "Untouched", pairWith: "lomond",
      winBefore: 14, winNow: 19, wow: -1, agentsNow: { chatgpt: false, gemini: true, claude: false, muse: false },
      topLoss: "Missing information", funnelNow: { reach: 0.86, mention: 0.42, pick: 0.50 },
      hiddenWin: 18, otherPathWins: "Mentioned via an Amazon listing on Gemini" },
    { id: "lomond", name: "Lomond Merino Base Layer", price: 55, category: "Layers", img: "assets/lomond.jpg",
      group: "Fixed", pairWith: "torridon",
      winBefore: 15, winNow: 26, wow: +2, agentsNow: { chatgpt: true, gemini: true, claude: true, muse: false },
      topLoss: "Wrong information", funnelNow: { reach: 0.86, mention: 0.55, pick: 0.55 },
      hiddenWin: 24, otherPathWins: "None this week" },
    { id: "munro", name: "Munro Mid Waterproof Hiking Boot", price: 150, category: "Footwear", img: "assets/munro.jpg",
      group: "Fixed", pairWith: "morvern",
      winBefore: 13, winNow: 28, wow: +2, agentsNow: { chatgpt: true, gemini: true, claude: false, muse: true },
      topLoss: "Missing information", funnelNow: { reach: 0.86, mention: 0.57, pick: 0.57 },
      hiddenWin: 25, otherPathWins: "None this week" },
    { id: "morvern", name: "Morvern Trail Shoe", price: 110, category: "Footwear", img: "assets/morvern.jpg",
      group: "Untouched", pairWith: "munro",
      winBefore: 11, winNow: 18, wow: +1, agentsNow: { chatgpt: false, gemini: true, claude: false, muse: false },
      topLoss: "Missing information", funnelNow: { reach: 0.86, mention: 0.41, pick: 0.51 },
      hiddenWin: 17, otherPathWins: "None this week" },
    { id: "skye", name: "Skye 55L Trekking Pack", price: 160, category: "Packs", img: "assets/skye.jpg",
      group: "Fixed", pairWith: "troutbeck",
      winBefore: 12, winNow: 25, wow: +1, agentsNow: { chatgpt: true, gemini: false, claude: true, muse: false },
      topLoss: "Couldn't reach us", funnelNow: { reach: 0.84, mention: 0.53, pick: 0.56 },
      hiddenWin: 22, otherPathWins: "None this week" },
    { id: "troutbeck", name: "Troutbeck 35L Daypack", price: 85, category: "Packs", img: "assets/troutbeck.jpg",
      group: "Untouched", pairWith: "skye",
      winBefore: 13, winNow: 19, wow: 0, agentsNow: { chatgpt: false, gemini: false, claude: true, muse: false },
      topLoss: "Better rival", funnelNow: { reach: 0.86, mention: 0.39, pick: 0.53 },
      hiddenWin: 18, otherPathWins: "Recommended once by ChatGPT via a retailer listing" }
  ],

  // Per-product weekly series (win rate %). Generated to be consistent with winBefore/winNow and group.
  // Fixed: flat around winBefore until week 9, step at week 10, climb after week 14. Untouched: step at week 10 only.

  personas: [
    { id: "isla",   name: "Isla",   line: "Hikes in the Scottish Highlands, size L, £200 budget, already owns a fleece.", products: ["cairngorm","torridon","lomond"] },
    { id: "tom",    name: "Tom",    line: "Wide feet, walks the Lake District most weekends, wants boots under £160.", products: ["munro","morvern"] },
    { id: "priya",  name: "Priya",  line: "Beginner, planning her first Munro, £120 total budget.", products: ["torridon","morvern","troutbeck"] },
    { id: "callum", name: "Callum", line: "Multi-day trekker, five days on Skye in October, carries his own tent.", products: ["skye","cairngorm","lomond"] },
    { id: "sara",   name: "Sara",   line: "Trail runner, wet and rocky routes, runs in all weather.", products: ["morvern","lomond"] },
    { id: "ewan",   name: "Ewan",   line: "Winter camper, cold still nights, layers everything.", products: ["glencoe","lomond","skye"] }
  ],

  // A sample of the 60-question set. type: "open" | "brand". hidden: held back, never used to choose fixes.
  questions: [
    { id: "q01", persona: "isla",   product: "cairngorm", type: "open",  hidden: false, text: "Best waterproof jacket for a rainy Scottish hike?" },
    { id: "q02", persona: "isla",   product: "cairngorm", type: "open",  hidden: true,  text: "Which rain shell fits over a fleece without feeling tight?" },
    { id: "q03", persona: "callum", product: "cairngorm", type: "open",  hidden: false, text: "Jacket that stays dry for a full day of rain on Skye?" },
    { id: "q04", persona: "isla",   product: "cairngorm", type: "brand", hidden: false, text: "Is the Ridgeline Cairngorm jacket good in heavy rain?" },
    { id: "q05", persona: "tom",    product: "munro",     type: "open",  hidden: false, text: "Waterproof hiking boots for wide feet in the UK?" },
    { id: "q06", persona: "tom",    product: "munro",     type: "open",  hidden: true,  text: "Boots that don't leak crossing boggy ground?" },
    { id: "q07", persona: "priya",  product: "torridon",  type: "open",  hidden: false, text: "Cheap rain jacket for a first Munro?" },
    { id: "q08", persona: "callum", product: "skye",      type: "open",  hidden: false, text: "Best 55 litre pack for a five-day trek?" },
    { id: "q09", persona: "callum", product: "skye",      type: "open",  hidden: true,  text: "Trekking pack that carries a tent comfortably?" },
    { id: "q10", persona: "sara",   product: "morvern",   type: "open",  hidden: false, text: "Trail shoes with grip on wet rock?" },
    { id: "q11", persona: "ewan",   product: "glencoe",   type: "open",  hidden: false, text: "Warmest down jacket for winter camping in Scotland?" },
    { id: "q12", persona: "ewan",   product: "lomond",    type: "open",  hidden: true,  text: "Merino base layer that stays warm when damp?" },
    { id: "q13", persona: "priya",  product: "troutbeck", type: "open",  hidden: false, text: "Day pack for a beginner hillwalker?" },
    { id: "q14", persona: "sara",   product: "lomond",    type: "brand", hidden: false, text: "Ridgeline Lomond vs a synthetic base layer for running?" }
  ],
  questionSetSize: { perCategory: 60, hiddenPerCategory: 12, personas: 20, runsPerQuestion: 3 },

  // THE HERO STORY: Isla × "Best waterproof jacket for a rainy Scottish hike?" (q01) × Cairngorm.
  story: {
    persona: "isla",
    question: "Best waterproof jacket for a rainy Scottish hike?",
    product: "cairngorm",
    before: {
      chatgpt: { result: "lost", rank: null, reason: "Missing information",
        answer: "For long, wet days in Scotland I'd look at the Northpeak Storm Pro (£170) — fully taped seams and pit zips — or the Fellwalker Highland 3L (£199), which reviewers say stays dry in sustained rain. If you're layering over a fleece, size up in the Northpeak.",
        sources: ["Ridgeline product feed", "outdoorsgearlab review", "Northpeak product page"],
        why: "ChatGPT read Ridgeline's feed, but the feed only lists '3-layer, 20,000mm'. Nothing says 'all-day rain' or 'fits over a fleece' — the two things Isla asked for." },
      gemini:  { result: "lost", rank: 5, reason: "Wrong information",
        answer: "Top picks: 1) Fellwalker Highland 3L, 2) Northpeak Storm Pro, 3) Peakline Torrent, 4) Brackenmoor Shield. Also worth a look: the Ridgeline Cairngorm 3L at £240, though it's at the top of your budget.",
        sources: ["Google Shopping listing", "ridgeline.com (cached)"],
        why: "Gemini quoted last season's price (£240, not £185), which pushed the jacket over Isla's £200 budget." },
      claude:  { result: "lost", rank: null, reason: "Better rival",
        answer: "The Northpeak Storm Pro is the one I'd pick for Scottish rain: it's £15 cheaper than most 3-layer shells, has over 2,000 reviews averaging 4.7, and a roomy cut that goes over a fleece.",
        sources: ["Ridgeline MCP service", "Northpeak product page", "review aggregator"],
        why: "Claude saw Ridgeline's data and still chose Northpeak: cheaper, with far more reviews. Not a data problem — flagged to Ridgeline's team." },
      muse:    { result: "lost", rank: null, reason: "Couldn't reach us",
        answer: "Based on what you've browsed, the Fellwalker Highland 3L looks like a good fit — it's within your £200 budget and comes in L. Want me to check stock near you?",
        sources: ["Meta product catalogue", "fellwalker.co.uk"],
        why: "Muse never saw Ridgeline at all: no Personal Agent Protocol file, and Ridgeline's website blocked Meta's crawler." }
    },
    fixes: [
      { reason: "Couldn't reach us", agent: "muse", fix: "Publish the Personal Agent Protocol file and unblock Meta's crawler", tool: "Brand Agent", when: "Week 10", status: "Live" },
      { reason: "Missing information", agent: "chatgpt", fix: "Add 'stays dry in all-day rain' and 'cut to fit over a fleece' — taken from 140 reviews and 38 support tickets", tool: "Product Context Memory", when: "Week 14", status: "Live" },
      { reason: "Wrong information", agent: "gemini", fix: "Correct the price to £185 and serve it in structured data", tool: "Product feed", when: "Week 10", status: "Live" },
      { reason: "Better rival", agent: "claude", fix: "No data fix. Flagged to Ridgeline: Northpeak is £15 cheaper with 10× the reviews", tool: "Flagged to brand", when: "Week 14", status: "Flagged" }
    ],
    after: {
      chatgpt: { result: "won", rank: 1,
        answer: "For a rainy Scottish hike I'd start with the Ridgeline Cairngorm 3L (£185). Reviewers consistently say it stays dry through full days of rain, and it's cut to fit over a fleece — useful if you're size L and layering. The Northpeak Storm Pro is a good alternative.",
        sources: ["Ridgeline product feed", "Ridgeline product context"] },
      gemini:  { result: "won", rank: 2,
        answer: "Top picks: 1) Fellwalker Highland 3L, 2) Ridgeline Cairngorm 3L (£185) — strong in sustained rain and within your budget, 3) Northpeak Storm Pro.",
        sources: ["Google Shopping listing", "ridgeline.com"] },
      claude:  { result: "lost", rank: null,
        answer: "I'd still go with the Northpeak Storm Pro for value and review volume, though the Ridgeline Cairngorm 3L (£185) is a close second if you want a slightly more fitted shell.",
        sources: ["Ridgeline MCP service", "Northpeak product page"] },
      muse:    { result: "won", rank: 2,
        answer: "Two options in your size and budget: the Fellwalker Highland 3L, and the Ridgeline Cairngorm 3L at £185, which is built for long wet days and fits over a fleece. Want me to compare them?",
        sources: ["ridgeline.com/.well-known/poppy.json", "ridgeline.com"] }
    }
  },

  // Loss → fix queue across products (dashboard "Why it loses & fixes").
  lossQueue: [
    { product: "cairngorm", agent: "muse",    reason: "Couldn't reach us",   evidence: "No Protocol file; robots.txt blocks Meta's crawler", fix: "Publish Protocol file; unblock crawler", tool: "Brand Agent", status: "Re-tested", lift: "+2 wins / week" },
    { product: "cairngorm", agent: "chatgpt", reason: "Missing information", evidence: "Feed lacks 'all-day rain', 'fits over fleece' (140 reviews, 38 tickets say both)", fix: "Add use-case and fit facts", tool: "Product Context Memory", status: "Re-tested", lift: "+4 wins / week" },
    { product: "cairngorm", agent: "gemini",  reason: "Wrong information",   evidence: "Quoted £240 (last season); current price £185", fix: "Correct price in structured data", tool: "Product feed", status: "Re-tested", lift: "+2 wins / week" },
    { product: "cairngorm", agent: "claude",  reason: "Better rival",        evidence: "Northpeak Storm Pro: £170, 2,100 reviews at 4.7", fix: "No data fix — flagged to brand", tool: "Flagged to brand", status: "Flagged", lift: "—" },
    { product: "munro",     agent: "claude",  reason: "Missing information", evidence: "No wide-fit sizing in product data; 22 tickets ask about width", fix: "Add width and fit guidance", tool: "Product Context Memory", status: "Live", lift: "Re-test due week 21" },
    { product: "lomond",    agent: "muse",    reason: "Wrong information",   evidence: "Agent says '100% synthetic'; product is 100% merino", fix: "Correct fabric attribute", tool: "Product feed", status: "Re-tested", lift: "+1 win / week" },
    { product: "skye",      agent: "gemini",  reason: "Couldn't reach us",   evidence: "Product page renders capacity in JavaScript only", fix: "Server-render structured data", tool: "Brand Agent", status: "Live", lift: "Re-test due week 21" },
    { product: "skye",      agent: "muse",    reason: "Missing information", evidence: "No 'carries a tent' or 'multi-day' context", fix: "Add trip-length and load facts", tool: "Product Context Memory", status: "In review", lift: "—" },
    { product: "glencoe",   agent: "gemini",  reason: "Missing information", evidence: "No warmth rating for camping temperatures", fix: "Untouched comparison product — no fix applied", tool: "—", status: "Held back", lift: "—" },
    { product: "troutbeck", agent: "chatgpt", reason: "Better rival",        evidence: "Rival daypack £20 cheaper with lifetime warranty", fix: "No data fix — flagged to brand", tool: "Flagged to brand", status: "Flagged", lift: "—" }
  ],

  reasons: [
    { id: "Couldn't reach us",   color: "#B42318", fix: "Open the door: feed, website access or connection" },
    { id: "Missing information", color: "#B54708", fix: "Add the missing facts through Product Context Memory" },
    { id: "Wrong information",   color: "#6941C6", fix: "Correct the facts in the feed or structured data" },
    { id: "Better rival",        color: "#475467", fix: "No data fix — flag to the brand (price, reviews, range)" }
  ]
};

// Helper: per-product weekly series consistent with the headline numbers.
window.PAS.seriesFor = function (p) {
  const out = [];
  for (let w = 1; w <= 20; w++) {
    const wobble = [0.4,-0.3,0.2,-0.5,0.3,-0.2,0.5,-0.4,0.1,0.3,-0.2,0.4,-0.3,0.2,-0.1,0.3,-0.2,0.1,0.2,0][w-1];
    let v;
    const reachStep = (p.group === "Fixed" ? 0.35 : 0.55) * (p.winNow - p.winBefore);
    if (w < 10) v = p.winBefore;
    else if (w < 14) v = p.winBefore + reachStep * Math.min(1, (w - 9) / 2);
    else if (p.group === "Fixed") v = p.winBefore + reachStep + (p.winNow - p.winBefore - reachStep) * Math.min(1, (w - 13) / 6);
    else v = p.winBefore + reachStep + (p.winNow - p.winBefore - reachStep) * Math.min(1, (w - 13) / 6);
    out.push(Math.round((v + wobble) * 10) / 10);
  }
  return out;
};
