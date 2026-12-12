/* Library filtering and smart collections */
/* ---------- filtering ---------- */
const incRec = (s) => !s.author && (!s.title || /^Work \d+$/.test(s.title)),
  SO = {
  title: (a, b) => (a.title || "").localeCompare(b.title || ""),
  author: (a, b) => (!a.author - !b.author) || (a.author || "").localeCompare(b.author || ""),
  complete: (a, b) => (incRec(a) - incRec(b)) || (!a.author - !b.author) || b.added - a.added,
  words: (a, b) => b.words - a.words,
  added: (a, b) => (incRec(a) - incRec(b)) || b.added - a.added,
  read: (a, b) => b.lastRead - a.lastRead,
  priority: (a, b) => b.priority - a.priority,
  score: (a, b) => (b.score || 0) - (a.score || 0),
  updated: (a, b) => ((b.upd || {}).at || 0) - ((a.upd || {}).at || 0),
  property: (a, b) => {
    const g = (s) => {
        const v = (s.props || {})[F.pk];
        return Array.isArray(v) ? v.join(", ") : (v ?? "");
      },
      x = g(a),
      y = g(b);
    if (!x && !y) return 0;
    if (!x) return 1;
    if (!y) return -1;
    return !isNaN(x) && !isNaN(y) ? x - y : String(x).localeCompare(y);
  },
};
const FO = {
  status: [["", "All status"]].concat(
    ST.map((x) => [x, x]),
    [["Favorites", "Favorites"]],
  ),
  epub: [
    ["", "Any EPUB"],
    ["y", "With EPUB"],
    ["n", "Without EPUB"],
  ],
  comp: [
    ["", "Complete or not"],
    ["y", "Complete"],
    ["n", "In progress"],
  ],
  una: [
    ["", "Hide unknown author"],
    ["show", "Include unknown author"],
    ["only", "Only unknown author"],
  ],
  emp: [
    ["", "Hide empty records"],
    ["show", "Include empty records"],
    ["only", "Only empty records"],
  ],
  arch: [
    ["", "Hide archived"],
    ["show", "Include archived"],
    ["only", "Only archived"],
  ],
  sort: Object.keys(SO).map((k) => [k, k === "complete" ? "Complete records first" : "Sort by " + k]),
  score: [
    ["", "Any rating"],
    ["none", "Unrated"],
    ...[1, 2, 3, 4, 5].map((n) => [String(n), "★ " + n + "+"]),
  ],
  upd: [
    ["", "Any updates"],
    ["new", "New chapters / updated"],
    ["wip", "Incomplete (in progress)"],
    ["behind", "Chapters waiting (started)"],
  ],
  get pk() {
    return [["", "Any property"]].concat((P.pdefs || []).filter((d) => pg(d) !== "raw").map((d) => [d.k, d.k]));
  },
  get pv() {
    const d = pdef(F.pk);
    return [["", "Any value"]].concat(d ? pOpts(d).map((v) => [v, v]) : []);
  },
  get col() {
    return [["", "All collections"]].concat(
      allCols().map((n) => [n, colLabel(n)]),
      scList().map((c) => ["sc:" + c.id, "★ " + c.name]),
    );
  },
};
const isEmp = (s) =>
  !s.author &&
  !s.summary &&
  !s.fandom &&
  !s.tags &&
  !s.ships &&
  !s.chars &&
  !s.words &&
  !s.hasEpub &&
  !s.progress &&
  !s.fav &&
  !s.score &&
  !s.notes &&
  !(s.bm || []).length &&
  !(s.hl || []).length &&
  !(s.cols || []).length &&
  s.status === "To Read";
const fb = (k) =>
  `<button type="button" class="selb" data-act="fsel" data-dd data-fk="${k}">${esc((FO[k].find((x) => x[0] === F[k]) || FO[k][0])[1])}</button>`;
const L = (v) =>
  String(v || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
const CT = (s) => (Array.isArray(s.ctags) ? s.ctags : []),
  tgMode = (s) => (s.tagMode === "custom" ? "custom" : "work");
const items = (s) =>
  [
    s.fandom,
    s.series,
    s.ships,
    s.chars,
    s.tags,
    CT(s).join(","),
    s.author,
    s.rating,
    s.warnings,
    s.category,
  ]
    .flatMap(L)
    .map((x) => x.toLowerCase());
function filt() {
  const f = F,
    q = f.q.toLowerCase(),
    ts = L(f.tag.toLowerCase()),
    xs = L(f.xtag.toLowerCase()),
    sc = f.col && f.col.startsWith("sc:") ? scById(f.col.slice(3)) : null,
    adv = f.adv && !qEmpty(f.adv) ? f.adv : null;
  return S.filter((s) => {
    const h = [
        s.fandom,
        s.ships,
        s.chars,
        s.tags,
        CT(s).join(","),
        s.author,
      ]
        .join(",")
        .toLowerCase(),
      it = items(s);
    return (
      (!q ||
        [
          s.title,
          s.author,
          s.fandom,
          s.ships,
          s.chars,
          s.tags,
          CT(s).join(" "),
          s.summary,
          Object.values(s.props || {}).join(" "),
        ]
          .join(" ")
          .toLowerCase()
          .includes(q)) &&
      (f.arch === "only" ? s.arch : f.arch === "show" || !s.arch) &&
      (f.emp === "only" ? isEmp(s) : f.emp === "show" || !isEmp(s)) &&
      (f.una === "only" ? !s.author : f.una === "show" || !!s.author) &&
      (!f.status ||
        (f.status === "Favorites" ? s.fav : s.status === f.status)) &&
      ts.every((t) => h.includes(t)) &&
      !xs.some((t) => h.includes(t)) &&
      f.inc.every((v) => it.includes(v.toLowerCase())) &&
      !f.exc.some((v) => it.includes(v.toLowerCase())) &&
      (!f.min || s.words >= +f.min) &&
      (!f.max || s.words <= +f.max) &&
      (!f.epub || (f.epub === "y") === s.hasEpub) &&
      (!f.comp || (f.comp === "y") === !!s.complete) &&
      (!f.score ||
        (f.score === "none" ? !s.score : (s.score || 0) >= +f.score)) &&
      (!f.col || (sc ? qMatch(s, sc.q) : (s.cols || []).some((c) => colIn(c, f.col)))) &&
      (!adv || qMatch(s, adv)) &&
      (!f.pk || !f.pv || pHas(s, f.pk, f.pv)) &&
      (!f.upd || updMatch(s, f.upd))
    );
  }).sort(SO[f.sort]);
}
/* ===== Rules engine: advanced search and smart collections =====
   One rule model serves both: { m: "all"|"any", rules: [ {f, op, v, v2, k} | {g:1, m, rules} ] }.
   Everything is evaluated live against the library, so smart collections update by themselves. */
const QC = new Map(),
  qL = (v) => {
    v = String(v || "");
    let a = QC.get(v);
    if (!a) {
      a = L(v).map((x) => x.toLowerCase());
      if (QC.size > 60000) QC.clear();
      QC.set(v, a);
    }
    return a;
  },
  qDay = 86400000,
  qTs = (v) => {
    if (!v) return 0;
    if (typeof v === "number") return v;
    const m = String(v).match(/^(\d{4})-(\d\d)-(\d\d)/);
    if (m) return Date.parse(m[0] + "T12:00:00") || 0;
    const t = Date.parse(v);
    return isNaN(t) ? 0 : t;
  },
  qDS = (t) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
const QF = {
  text: { l: "Anything (title, author, tags, summary, notes)", t: "text", g: (s) => [s.title, s.author, s.fandom, s.ships, s.chars, s.tags, CT(s).join(" "), s.summary, s.series, s.notes].join(" ") },
  title: { l: "Title", t: "text", g: (s) => s.title },
  author: { l: "Author", t: "text", g: (s) => s.author, sg: 1 },
  summary: { l: "Summary", t: "text", g: (s) => s.summary },
  notes: { l: "My notes", t: "text", g: (s) => s.notes },
  anytag: { l: "Fandom / ships / characters / tags / author (text)", t: "text", g: (s) => [s.fandom, s.ships, s.chars, s.tags, CT(s).join(","), s.author].join(",") },
  fandom: { l: "Fandom", t: "list", g: (s) => s.fandom, sg: 1 },
  ships: { l: "Relationships", t: "list", g: (s) => s.ships, sg: 1 },
  chars: { l: "Characters", t: "list", g: (s) => s.chars, sg: 1 },
  tags: { l: "Work tags", t: "list", g: (s) => s.tags, sg: 1 },
  ctags: { l: "My tags", t: "list", g: (s) => CT(s).join(","), sg: 1 },
  series: { l: "Series", t: "list", g: (s) => s.series, sg: 1 },
  warnings: { l: "Archive warnings", t: "list", g: (s) => s.warnings, sg: 1 },
  category: { l: "Category", t: "list", g: (s) => s.category, sg: 1 },
  rating: { l: "Content rating", t: "list", g: (s) => s.rating, sg: 1 },
  lang: { l: "Language", t: "list", g: (s) => s.lang, sg: 1 },
  item: { l: "Any tag or name (exact)", t: "list", g: (s) => [s.fandom, s.series, s.ships, s.chars, s.tags, CT(s).join(","), s.author, s.rating, s.warnings, s.category].join(","), sg: 1 },
  status: { l: "Reading status", t: "enum", o: ST, g: (s) => s.status },
  words: { l: "Words", t: "num", g: (s) => s.words || 0 },
  chapters: { l: "Chapters", t: "num", g: (s) => s.chapters || 0 },
  score: { l: "My rating (stars)", t: "num", g: (s) => s.score || 0 },
  progress: { l: "Progress (%)", t: "num", g: (s) => Math.round((s.progress || 0) * 100) },
  pub: { l: "Published on AO3", t: "date", g: (s) => qTs(s.pub) },
  aoUp: { l: "Last updated on AO3", t: "date", g: (s) => qTs(s.aoUp) },
  added: { l: "Added to my library", t: "date", g: (s) => s.added || 0 },
  lastRead: { l: "Last read", t: "date", g: (s) => s.lastRead || 0 },
  done: { l: "Finished reading", t: "date", g: (s) => s.done || 0 },
  complete: { l: "Complete on AO3", t: "bool", g: (s) => s.complete === true },
  wip: { l: "Work in progress", t: "bool", g: (s) => s.complete === false },
  newch: { l: "Has updates to look at", t: "bool", g: (s) => updMatch(s, "new") },
  behind: { l: "Started, with chapters waiting", t: "bool", g: (s) => updMatch(s, "behind") },
  hasEpub: { l: "Has a file", t: "bool", g: (s) => !!s.hasEpub },
  fav: { l: "Favorite", t: "bool", g: (s) => !!s.fav },
  arch: { l: "Archived", t: "bool", g: (s) => !!s.arch },
  col: { l: "Collection", t: "col" },
  prop: { l: "Property", t: "prop" },
};
const QO = {
  text: [["contains", "contains"], ["ncontains", "does not contain"], ["is", "is exactly"], ["nis", "is not"], ["empty", "is empty"], ["nempty", "is not empty"]],
  list: [["any", "has any of"], ["all", "has all of"], ["none", "has none of"], ["contains", "contains text"], ["ncontains", "does not contain text"], ["empty", "is empty"], ["nempty", "is not empty"]],
  enum: [["any", "is"], ["none", "is not"]],
  num: [["ge", "at least"], ["le", "at most"], ["eq", "equals"], ["ne", "is not"], ["between", "between"], ["empty", "is unknown / none"], ["nempty", "is set"]],
  date: [["after", "is after"], ["before", "is before"], ["on", "is on"], ["between", "is between"], ["last", "is within the last (days)"], ["empty", "is not set"], ["nempty", "is set"]],
  bool: [["yes", "yes"], ["no", "no"]],
  col: [["any", "is in any of"], ["none", "is in none of"], ["empty", "is in no collection"], ["nempty", "is in some collection"]],
  prop: [["is", "is"], ["nis", "is not"], ["contains", "contains"], ["empty", "is empty"], ["nempty", "is set"]],
};
const qNew = () => ({ m: "all", rules: [] }),
  qClone = (q) => JSON.parse(JSON.stringify(q || qNew())),
  qInc = (r) => {
    const t = (QF[r.f] || {}).t;
    if (!t || t === "bool" || r.op === "empty" || r.op === "nempty") return !t;
    if (t === "prop") return !r.k || !String(r.v ?? "").trim();
    return !String(r.v ?? "").trim();
  },
  qEmpty = (g) => !(g && (g.rules || []).some((r) => (r.g ? !qEmpty(r) : !qInc(r)))),
  qUses = (g, f) => (g.rules || []).some((r) => (r.g ? qUses(r, f) : r.f === f));
function qRule(s, r) {
  const D = QF[r.f];
  if (!D) return true;
  const t = D.t,
    op = r.op,
    v = String(r.v ?? "").trim();
  if (t === "bool") return op === "no" ? !D.g(s) : !!D.g(s);
  if (t === "col") {
    const cs = s.cols || [];
    if (op === "empty") return !cs.length;
    if (op === "nempty") return !!cs.length;
    const hit = L(v).some((p) => cs.some((c) => colIn(c, p)));
    return op === "none" ? !hit : hit;
  }
  if (t === "prop") {
    const arr = pArr((s.props || {})[r.k]).map(String);
    if (op === "empty") return !arr.length;
    if (op === "nempty") return !!arr.length;
    const lv = v.toLowerCase(),
      has = arr.some((a) => (op === "contains" ? a.toLowerCase().includes(lv) : a.toLowerCase() === lv));
    return op === "nis" ? !has : has;
  }
  if (t === "num") {
    const x = +D.g(s) || 0,
      a = parseFloat(v),
      b = parseFloat(r.v2);
    if (op === "empty") return !x;
    if (op === "nempty") return !!x;
    if (isNaN(a)) return true;
    return op === "ge" ? x >= a : op === "le" ? x <= a : op === "eq" ? x === a : op === "ne" ? x !== a : isNaN(b) ? x >= a : x >= Math.min(a, b) && x <= Math.max(a, b);
  }
  if (t === "date") {
    const x = D.g(s);
    if (op === "empty") return !x;
    if (op === "nempty") return !!x;
    if (!x) return false;
    if (op === "last") {
      const n = parseFloat(v);
      return isNaN(n) ? true : x >= Date.now() - n * qDay;
    }
    const a = qTs(v),
      b = qTs(r.v2),
      xd = qDS(x);
    if (!a) return true;
    return op === "after" ? xd > qDS(a) : op === "before" ? xd < qDS(a) : op === "on" ? xd === qDS(a) : b ? xd >= Math.min(qDS(a), qDS(b)) && xd <= Math.max(qDS(a), qDS(b)) : xd >= qDS(a);
  }
  const raw = String(D.g(s) ?? "");
  if (op === "empty") return !raw.trim();
  if (op === "nempty") return !!raw.trim();
  if (t === "text") {
    const lr = raw.toLowerCase(),
      lv = v.toLowerCase();
    return op === "contains" ? lr.includes(lv) : op === "ncontains" ? !lr.includes(lv) : op === "is" ? lr.trim() === lv : lr.trim() !== lv;
  }
  const items = t === "enum" ? [raw.toLowerCase()] : qL(raw),
    vs = qL(v);
  return op === "any"
    ? vs.some((x) => items.includes(x))
    : op === "all"
      ? vs.every((x) => items.includes(x))
      : op === "none"
        ? !vs.some((x) => items.includes(x))
        : op === "contains"
          ? vs.some((x) => items.some((i) => i.includes(x)))
          : !vs.some((x) => items.some((i) => i.includes(x)));
}
function qMatch(s, g) {
  const rs = (g.rules || []).filter((r) => (r.g ? !qEmpty(r) : !qInc(r)));
  if (!rs.length) return true;
  const f = (r) => (r.g ? qMatch(s, r) : qRule(s, r));
  return g.m === "any" ? rs.some(f) : rs.every(f);
}
const opLbl = (r) => {
    const D = QF[r.f] || QF.text,
      o = (QO[D.t] || []).find((x) => x[0] === r.op);
    return o ? o[1] : r.op;
  },
  qText = (g, top = true) => {
    const parts = (g.rules || [])
      .filter((r) => (r.g ? !qEmpty(r) : !qInc(r)))
      .map((r) => {
        if (r.g) return "(" + qText(r, false) + ")";
        const D = QF[r.f],
          v = D.t === "bool" ? "" : ["empty", "nempty"].includes(r.op) ? "" : " " + (r.op === "between" && r.v2 ? r.v + " – " + r.v2 : r.v);
        return (D.t === "prop" ? "Property " + r.k : D.l.replace(/ \(.*\)$/, "")) + " " + (D.t === "bool" ? (r.op === "no" ? "is not" : "is") + " " + D.l.toLowerCase() : opLbl(r)) + v;
      });
    return parts.join(g.m === "any" ? " OR " : " AND ");
  };
/* simple library filters -> rules (used to save a search as a smart collection) */
function fToRules(f) {
  const r = [],
    add = (x) => r.push(x);
  if (f.q) add({ f: "text", op: "contains", v: f.q });
  L(f.tag).forEach((v) => add({ f: "anytag", op: "contains", v }));
  L(f.xtag).forEach((v) => add({ f: "anytag", op: "ncontains", v }));
  (f.inc || []).forEach((v) => add({ f: "item", op: "any", v }));
  (f.exc || []).forEach((v) => add({ f: "item", op: "none", v }));
  if (f.status === "Favorites") add({ f: "fav", op: "yes" });
  else if (f.status) add({ f: "status", op: "any", v: f.status });
  if (f.min) add({ f: "words", op: "ge", v: String(f.min) });
  if (f.max) add({ f: "words", op: "le", v: String(f.max) });
  if (f.epub) add({ f: "hasEpub", op: f.epub === "y" ? "yes" : "no" });
  if (f.comp) add({ f: "complete", op: f.comp === "y" ? "yes" : "no" });
  if (f.score) f.score === "none" ? add({ f: "score", op: "empty" }) : add({ f: "score", op: "ge", v: f.score });
  if (f.col && f.col.startsWith("sc:")) {
    const c = scById(f.col.slice(3));
    if (c && !qEmpty(c.q)) add({ g: 1, m: c.q.m, rules: qClone(c.q).rules });
  } else if (f.col) add({ f: "col", op: "any", v: f.col });
  if (f.pk && f.pv) add({ f: "prop", k: f.pk, op: "is", v: f.pv });
  else if (f.pk) add({ f: "prop", k: f.pk, op: "nempty" });
  if (f.upd) add({ f: f.upd === "new" ? "newch" : f.upd === "wip" ? "wip" : "behind", op: "yes" });
  if (f.arch === "only") add({ f: "arch", op: "yes" });
  if (f.adv && !qEmpty(f.adv)) {
    if (f.adv.m === "any" && f.adv.rules.length > 1) add({ g: 1, m: "any", rules: qClone(f.adv).rules });
    else qClone(f.adv).rules.forEach(add);
  }
  return r;
}
/* ---------- smart collections ---------- */
const scList = () => P.smart || [],
  scById = (id) => scList().find((c) => c.id === id),
  scWorks = (c) => {
    const ua = qUses(c.q, "arch");
    return S.filter((s) => (ua || !s.arch) && qMatch(s, c.q));
  };
function scOpen(id) {
  const c = scById(id);
  if (!c) return;
  if ($("#dlg").open) $("#dlg").close();
  CV.sc = id;
  CV.path = "";
  CV.q = "";
  go("col");
}
function rScPage() {
  const c = scById(CV.sc);
  if (!c) {
    CV.sc = "";
    return rCols();
  }
  const ws = scWorks(c),
    words = ws.reduce((n, s) => n + (s.words || 0), 0),
    done = ws.filter((s) => s.status === "Completed").length,
    so = [["added", "Date added"], ["title", "Title"], ["author", "Author"], ["words", "Words"], ["read", "Last read"], ["score", "Rating"], ["priority", "Priority"]];
  $("#app").innerHTML = `<div class="kc-crumb"><button class="linkish" data-act="kc-open" data-p="">Collections</button> › <span style="color:var(--fg)">★ ${esc(c.name)}</span></div>
        <div class="hero cmp" data-sc="${esc(c.id)}"><div style="display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap"><div style="min-width:0"><h1>★ ${esc(c.name)}</h1><p>${esc(qText(c.q) || "No conditions yet")}</p></div><div class="bar" style="margin:0"><button data-act="scedit">Edit rules</button><button data-act="scdup">Duplicate</button><button class="dg" data-act="scdel">Delete</button></div></div></div>
        <div class="nums cmp">${num(ws.length, "works")}${num(fmt(words), "words")}${num((ws.length ? Math.round((done * 100) / ws.length) : 0) + "%", "completed (" + done + ")")}</div>
        <h3>Works <span class="mu sm" id="kcn2"></span></h3>
        <div class="search"><input data-cv="q" placeholder="Search in this smart collection" value="${esc(CV.q)}"><select data-cv="sort" aria-label="Sort works">${so.map(([v, l]) => `<option value="${v}"${CV.sort === v ? " selected" : ""}>Sort by ${l.toLowerCase()}</option>`).join("")}</select><span class="seg">${["grid", "cards", "list", "compact"].map((v) => `<button data-act="kc-view" data-v="${v}" class="${P.view === v ? "on" : ""}">${v}</button>`).join("")}</span></div>
        <div id="kcw"></div>
        <div class="bar" style="margin-top:22px"><button data-act="sclib" data-sc="${esc(c.id)}">Open in Library ↗</button></div>`;
  rColWorks();
}
async function scSave(name, q, id) {
  P.smart = P.smart || [];
  name = String(name || "").trim();
  let c = id && scById(id);
  const used = (n) => P.smart.some((x) => x.id !== (c && c.id) && x.name.toLowerCase() === n.toLowerCase());
  let nm = name,
    k = 2;
  while (used(nm)) nm = name + " (" + k++ + ")";
  if (c) {
    c.name = nm;
    c.q = qClone(q);
  } else {
    c = { id: crypto.randomUUID(), name: nm, q: qClone(q), at: Date.now() };
    P.smart.push(c);
  }
  await sp();
  return c;
}
function scFromSearch() {
  const rules = fToRules(F);
  if (!rules.length) return toast("Nothing to save yet: set some filters or search first");
  openQB({ q: { m: "all", rules }, title: "Save as smart collection", save: true });
}
const SC_PRE = [
  ["Unread and complete", { m: "all", rules: [{ f: "status", op: "any", v: "To Read" }, { f: "complete", op: "yes" }] }],
  ["Long fics in progress", { m: "all", rules: [{ f: "wip", op: "yes" }, { f: "words", op: "ge", v: "50000" }] }],
  ["Recently updated on AO3", { m: "all", rules: [{ f: "aoUp", op: "last", v: "30" }] }],
];
function rSmart() {
  const box = $("#scl");
  if (!box) return;
  const q = (CL.q || "").trim().toLowerCase(),
    l = scList().filter((c) => !q || c.name.toLowerCase().includes(q));
  box.innerHTML = `<section class="sc-box"><div class="rnh"><h3>Smart collections</h3><button type="button" data-act="qnew">＋ New smart collection</button></div>${
    l.length
      ? `<div class="sc-list">${l
          .map((c) => {
            const n = scWorks(c).length;
            return `<article class="sc-card" data-sc="${esc(c.id)}" data-act="scopen" role="button" tabindex="0" title="${esc(qText(c.q) || "")}"><b>★ ${esc(c.name)}</b><span class="mu sm">${plural(n, "work")}</span><span class="sp"></span><span class="kc-acts"><button class="gh" data-act="scedit">Edit</button><button class="gh" data-act="scdup">Duplicate</button><button class="gh dg" data-act="scdel">Delete</button></span><span class="mu sm sc-r">${esc(qText(c.q) || "No conditions yet")}</span></article>`;
          })
          .join("")}</div>`
      : `<p class="sm mu">Collections that fill themselves from rules (fandom, author, ships, characters, tags, status, words, chapters, dates, collections…). They update as your library changes.</p><div class="bar">${SC_PRE.map((p, i) => `<button type="button" data-act="scpre" data-n="${i}">${esc(p[0])}</button>`).join("")}</div>`
  }</section>`;
}
