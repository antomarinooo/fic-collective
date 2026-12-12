/* Ratings, migration, notes export, reading history, new-chapter detection */
/* ---------- ratings, collections, migration, version ---------- */
const allCols = () =>
  [...colIdx().m.values()].map((n) => n.path).sort(colCmp);
const starsH = (v) =>
  `<span class="stars" role="group" aria-label="Rating">${[1, 2, 3, 4, 5]
    .map(
      (n) =>
        `<span class="star${v >= n ? " f" : v >= n - 0.5 ? " h" : ""}"><i data-act="rate" data-v="${n - 0.5}" title="${n - 0.5}"></i><i data-act="rate" data-v="${n}" title="${n}"></i>★</span>`,
    )
    .join("")}</span>`;
const colBlock = (s) =>
  `<span>Collections</span><div class="tgb"><div class="tgl">${(s.cols || [])
    .map(
      (v) =>
        `<span class="ch ct"${colSty(v)}>${esc(colLabel(v))}<b data-act="colx" data-v="${esc(v)}" title="Remove" role="button">✕</b></span>`,
    )
    .join(
      "",
    )}<button type="button" class="gh ad" data-act="colp" data-dd>${(s.cols || []).length ? "Edit collections" : "Add to collection"}</button></div></div>`;
const pdef = (k) => (P.pdefs || []).find((d) => d.k === k),
  pArr = (v) => (Array.isArray(v) ? v : v ? [v] : []),
  pOpts = (d) => (d.t === "bool" ? ["Yes", "No"] : [...new Set(d.o || [])]),
  pHas = (s, k, v) => {
    const x = (s.props || {})[k];
    return Array.isArray(x) ? x.includes(v) : x === v;
  },
  pFilled = (s, k) => {
    const v = (s.props || {})[k];
    return Array.isArray(v) ? v.length : v;
  },
  pFmt = (d, v) =>
    d.t === "multi"
      ? pArr(v).map((x) => `<span class="ch">${esc(x)}</span>`).join(" ")
      : d.t === "date" && /^\d{4}-\d\d-\d\d$/.test(v)
        ? esc(new Date(v + "T00:00").toLocaleDateString())
        : esc(v) + (d.t === "number" && d.u ? " " + esc(d.u) : "");
const PMAP = {
  "main moods": ["Main moods", "main"],
  "tropes/au": ["Tropes/AU", "main"],
  length: ["Length", "main"],
  "page count": ["Pages", "main"],
  quote: ["Quote", "main"],
  comment: ["Comment", "main"],
  "start date": ["Started", "main"],
  "date finished": ["Finished", "main"],
  "re-read": ["Re-read", "main"],
  "current page": ["Current page", "main"],
  "archive creation date": ["Added to Notion", "minor"],
  "minutes (total reading time)": ["Reading time (min)", "minor"],
  "total reading time": ["Total reading time", "minor"],
  "pages left": ["Pages left", "minor"],
  "time left": ["Time left", "minor"],
  "in bookshelf since": ["In bookshelf since", "minor"],
  "epub file": ["Epub file", "minor"],
};
const NOTION_COLS = new Set(["fic name","completition status","completition status (data)","url","archive","archive (dated)","archive creation date","author","author (data)","comment","current page","date finished","epub file","in bookshelf since","length","main moods","minutes (total reading time)","page count","page count (data)","pages left","quote","rating","re-read","review","series","series (data)","shelved","start date","status","summary","tags","tags (data)","time left","total reading time","tropes/au","wanna re-read","words"]);
const pg = (d) => d.g || (NOTION_COLS.has(d.k.toLowerCase()) ? "raw" : "main");
function pdLink(ch) {
  P.pdefs = P.pdefs || [];
  const by = (k) => P.pdefs.find((d) => d.k === k);
  for (const [raw, [nn, g]] of Object.entries(PMAP)) {
    const rd = by(raw);
    if (!rd) continue;
    rd.g = "raw";
    let nd = by(nn);
    if (!nd) P.pdefs.push((nd = { ...rd, k: nn, g }));
    else nd.g = g;
    for (const s of S) {
      const v = (s.props || {})[raw];
      if (v !== undefined && s.props[nn] === undefined) {
        s.props[nn] = v;
        if (ch) ch.add(s);
      }
    }
  }
  for (const d of P.pdefs) if (!d.g) d.g = pg(d);
}
function tagsLink(ch) {
  for (const s of S) {
    const nt = pArr((s.props || {}).tags);
    if (!nt.length) continue;
    const cur = String(s.tags || "").split(/\s*,\s*/).filter(Boolean),
      have = cur.map((x) => x.toLowerCase()),
      add = nt.filter((t) => !have.includes(String(t).toLowerCase()));
    if (add.length) {
      s.tags = [...cur, ...add].join(", ");
      if (ch) ch.add(s);
    }
  }
}
async function pdSync() {
  const ch = new Set();
  pdLink(ch);
  tagsLink(ch);
  for (const s of ch) await save(s);
}
const propsBlock = (s) => {
  const rows = (g) =>
    (P.pdefs || [])
      .filter((p) => pg(p) === g && pFilled(s, p.k))
      .map((p) => `<div class="ig"><span>${esc(p.k)}</span><div>${pFmt(p, s.props[p.k])}</div></div>`)
      .join(""),
    mi = rows("minor"),
    rw = rows("raw");
  return (
    rows("main") +
    (mi ? `<details class="pgrp"><summary>More details</summary>${mi}</details>` : "") +
    (rw ? `<details class="pgrp"><summary>Notion raw data</summary>${rw}</details>` : "")
  );
};
const ppmH = (arr) =>
  `<span class="tgl">${arr.map((v) => `<span class="ch ct">${esc(v)}</span>`).join("")}<button type="button" class="gh ad" data-act="ppick" data-dd>${arr.length ? "Edit" : "Select"}</button></span>`;
const propInput = (p, v) => {
  const k = esc(p.k);
  if (p.t === "multi")
    return `<div class="ig" data-ppm="${k}" data-vals="${esc(JSON.stringify(pArr(v)))}"><span>${k}</span><div>${ppmH(pArr(v))}</div></div>`;
  if (p.t === "bool")
    return `<label>${k}<select data-pp="${k}"><option value="">—</option>${["Yes", "No"].map((x) => `<option${v === x ? " selected" : ""}>${x}</option>`).join("")}</select></label>`;
  if (p.t === "select") {
    const id = "pl" + (P.pdefs || []).indexOf(p);
    return `<label>${k}<input data-pp="${k}" list="${id}" value="${esc(v || "")}"><datalist id="${id}">${pOpts(p).map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>`;
  }
  return `<label>${k}${p.t === "number" && p.u ? " (" + esc(p.u) + ")" : ""}<input data-pp="${k}" type="${p.t === "number" ? "number" : p.t === "date" ? "date" : "text"}"${p.t === "number" ? ' step="any"' : ""} value="${esc(v || "")}"></label>`;
};
const propsEdit = (s) => {
  const f = (g) =>
    (P.pdefs || []).filter((p) => pg(p) === g).map((p) => propInput(p, (s.props || {})[p.k])).join("");
  return `<div id="pps" style="display:contents">${f("main")}${f("minor") ? `<details class="pgrp"><summary>More details</summary>${f("minor")}</details>` : ""}${f("raw") ? `<details class="pgrp"><summary>Notion raw data</summary>${f("raw")}</details>` : ""}</div><div class="bar"><button type="button" data-act="padd">Add property</button></div>`;
};
const propMgr = () =>
  `<div>${
    (P.pdefs || [])
      .map(
        (d) =>
          `<div class="bar"><span style="flex:1">${esc(d.k)} <span class="mu sm">· ${pg(d)} · ${d.t === "bool" ? "yes/no" : d.t} · ${S.filter((s) => pFilled(s, d.k)).length}</span></span><button data-act="pror" data-v="${esc(d.k)}">Rename</button><button data-act="prod" data-v="${esc(d.k)}" class="dg">Delete</button></div>`,
      )
      .join("") || '<p class="sm mu">No properties yet. Import from Notion or add one when editing a work.</p>'
  }</div>`;
const rCol = (s) => {
  const e = $("#colw");
  if (e) e.innerHTML = colBlock(s);
};
const colMgr = () =>
  `<p class="sm mu">${plural(allCols().length, "collection")} and ${plural(tgIdx("my").size, "personal tag")}. Collections are nested and have their own pages now.</p><div class="bar"><button class="pr" data-act="tab" data-t="col">Open Collections</button><button data-act="tab" data-t="tg">Manage tags</button></div>`;
const ncfH = () => {
  const u = [...new Set(S.flatMap((s) => s.hl.map((h) => h.c || HLD)))];
  return u.length > 1 || NC
    ? `<span class="sm mu">Color</span><button data-act="ncf" data-c=""${NC ? "" : ' class="on"'}>All</button>` +
        u
          .map(
            (c) =>
              `<button data-act="ncf" data-c="${c}" class="hs${NC === c ? " on" : ""}" style="background:${c}" aria-label="Filter ${c}"></button>`,
          )
          .join("")
    : "";
};
/* ---------- export notes ---------- */
function nSel() {
  const q = nq.toLowerCase();
  return S.filter(
    (s) =>
      (s.hl.length || s.bm.length || s.notes) &&
      (!NC || s.hl.some((h) => (h.c || HLD) === NC)) &&
      (!q || JSON.stringify([s.title, s.author, s.notes, s.hl, s.bm]).toLowerCase().includes(q)),
  );
}
function nExport(fmt) {
  const works = nSel().map((s) => ({
      title: s.title,
      author: s.author,
      url: s.url,
      notes: s.notes || "",
      highlights: s.hl.filter((h) => !NC || (h.c || HLD) === NC).map((h) => ({ chapter: h.i === undefined ? null : h.i + 1, color: h.c || HLD, text: h.text, note: h.n || "" })),
      bookmarks: NC ? [] : s.bm.filter((b) => b.i !== undefined).map((b) => ({ chapter: b.i + 1, label: b.label, note: b.n || "" })),
    })),
    day = new Date().toISOString().slice(0, 10);
  if (!works.length) return toast("Nothing to export");
  let out, name;
  if (fmt === "json") {
    out = JSON.stringify({ exported: day, works }, null, 2);
    name = "fic-collective-notes.json";
  } else if (fmt === "csv") {
    const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"',
      rows = [["work", "author", "type", "chapter", "color", "text", "note", "url"]];
    for (const w of works) {
      if (w.notes) rows.push([w.title, w.author, "note", "", "", w.notes, "", w.url]);
      w.highlights.forEach((h) => rows.push([w.title, w.author, "highlight", h.chapter, h.color, h.text, h.note, w.url]));
      w.bookmarks.forEach((b) => rows.push([w.title, w.author, "bookmark", b.chapter, "", b.label, b.note, w.url]));
    }
    out = rows.map((r) => r.map(q).join(",")).join("\n");
    name = "fic-collective-notes.csv";
  } else {
    out =
      `# Fic Collective: highlights, bookmarks and notes\n\n_Exported ${day}_\n\n` +
      works
        .map(
          (w) =>
            `## ${w.title}\n\nby ${w.author || "unknown"}${w.url ? ` · [AO3](${w.url})` : ""}\n\n` +
            (w.notes ? `**Notes:** ${w.notes.replace(/\n/g, "  \n")}\n\n` : "") +
            (w.highlights.length ? `### Highlights\n\n` + w.highlights.map((h) => `> ${h.text.replace(/\n+/g, "\n> ")}\n>\n> — chapter ${h.chapter}${h.note ? " · note: " + h.note : ""}\n`).join("\n") + "\n" : "") +
            (w.bookmarks.length ? `### Bookmarks\n\n` + w.bookmarks.map((b) => `- ${b.label}${b.note ? " — " + b.note : ""}`).join("\n") + "\n\n" : ""),
        )
        .join("\n");
    name = "fic-collective-notes.md";
  }
  dl(out, name);
}
/* ---------- reading history ---------- */
let HF = { y: "", k: "", q: "" };
function histEv() {
  const m = new Map(),
    iso = (v) => {
      const x = String(v || "").match(/\d{4}-\d\d-\d\d/);
      return x ? Date.parse(x[0] + "T12:00:00") : 0;
    },
    add = (s, k, t, p) => {
      if (!t) return;
      const key = s.id + "|" + k + "|" + new Date(t).toDateString();
      if (!m.has(key)) m.set(key, { s, k, t, p });
      else if (p != null) m.get(key).p = p;
    };
  for (const s of S) {
    const pr = s.props || {};
    for (const [pk, k] of [["Started", "Started"], ["Finished", "Finished"], ["Re-read", "Re-read"]])
      pArr(pr[pk]).forEach((v) => add(s, k, iso(v)));
    if (s.done) add(s, "Finished", s.done);
    (s.hist || []).forEach((h) => add(s, { read: "Read", done: "Finished", start: "Started", reread: "Re-read" }[h.k] || "Read", h.t, h.p));
    if (s.lastRead) add(s, "Read", s.lastRead, Math.round((s.progress || 0) * 100));
  }
  return [...m.values()].sort((a, b) => b.t - a.t);
}
function rHist() {
  const ev = histEv(),
    ys = [...new Set(ev.map((e) => new Date(e.t).getFullYear()))].sort((a, b) => b - a);
  $("#app").innerHTML = `<div class="hero"><h1>Reading history</h1><p>${ev.filter((e) => e.k === "Finished").length} finished · ${ev.length} events</p></div><div class="search"><input data-hf="q" placeholder="Search history" value="${esc(HF.q)}"><select data-hf="y"><option value="">All years</option>${ys.map((y) => `<option${String(HF.y) === String(y) ? " selected" : ""}>${y}</option>`).join("")}</select><span class="seg">${["", "Finished", "Started", "Re-read", "Read"].map((k) => `<button data-act="hfk" data-k="${k}" class="${HF.k === k ? "on" : ""}">${k || "All"}</button>`).join("")}</span></div><div id="hl2"></div>`;
  hList(ev);
}
function hList(ev) {
  ev = (ev || histEv()).filter(
    (e) =>
      (!HF.k || e.k === HF.k) &&
      (!HF.y || new Date(e.t).getFullYear() === +HF.y) &&
      (!HF.q || [e.s.title, e.s.author, e.s.fandom].join(" ").toLowerCase().includes(HF.q.toLowerCase())),
  );
  let h = "",
    last = "";
  for (const e of ev.slice(0, 600)) {
    const d = new Date(e.t),
      mo = d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    if (mo !== last) {
      last = mo;
      h += `<h3>${mo}</h3>`;
    }
    h += `<div class="hr" data-act="inf" data-id="${e.s.id}"><span class="hdt">${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span><span class="hk ${e.k}">${e.k}</span><span><b>${esc(e.s.title || "Untitled")}</b> <span class="mu sm">${esc(e.s.author || "")}${e.p != null && e.k === "Read" ? " · " + e.p + "%" : ""}${e.s.score ? " · ★ " + e.s.score : ""}</span></span></div>`;
  }
  $("#hl2").innerHTML = h || '<div class="empty"><h3>No history yet</h3><p>Reading, finishing and importing works fills this in.</p></div>';
}
async function syncEpubFlags() {
  let keys;
  try {
    keys = new Set(await tx("f", "readonly", (s) => s.getAllKeys()));
  } catch (e) {
    return;
  }
  let n = 0;
  for (const s of S) {
    const real = keys.has(s.id);
    if (!!s.hasEpub !== real) {
      s.hasEpub = real;
      n++;
      try {
        await save(s);
      } catch (e) {}
    }
  }
  if (n) toast("Corrected EPUB status on " + n + " works");
}
async function migrate() {
  if (!Array.isArray(P.cols)) P.cols = [];
  if (!Array.isArray(P.pdefs)) P.pdefs = [];
  for (const s of S) {
    let c = 0;
    if (s.score === undefined) ((s.score = 0), (c = 1));
    if (!s.props || typeof s.props !== "object") ((s.props = {}), (c = 1));
    if (s.seenCh === undefined) ((s.seenCh = s.chapters || 0), (c = 1));
    for (const k of ["cols", "hl", "bm", "hist"])
      if (!Array.isArray(s[k])) ((s[k] = []), (c = 1));
    for (const h of s.hl)
      if (h && h.c === undefined) ((h.c = HLD), (c = 1));
    if (c) {
      try {
        await save(s);
      } catch (e) {}
    }
  }
  if (!(P.schema >= 3)) {
    await pdSync();
    P.schema = 3;
    sp();
  }
}
let VER = null;
async function verInfo() {
  const e = $("#ver");
  if (!e) return;
  let lm = null,
    h = "";
  try {
    const r = await fetch(location.href.split("#")[0], {
        cache: "no-cache",
      }),
      b = await r.arrayBuffer();
    lm = r.headers.get("Last-Modified");
    h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", b)).slice(0, 3)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("");
  } catch (x) {}
  if (!lm && location.protocol === "file:") lm = document.lastModified;
  if (!lm && h) {
    if (P.vh !== h) {
      P.vh = h;
      P.vt = Date.now();
      sp();
    }
    lm = P.vt;
  }
  let d = new Date(lm);
  if (!lm || isNaN(d)) d = new Date(APP_BUILT);
  VER = { h, d };
  verShow();
}
function verShow() {
  const e = $("#ver");
  if (!e || !VER) return;
  e.textContent = `Fic Collective v${APP_VERSION}${VER.h ? " · build " + VER.h : ""} · updated ${VER.d.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}${EXT.ok && EXT.v ? " · AO3 Companion v" + EXT.v : ""}`;
}
/* ---------- new chapter detection ---------- */
const chKnown = (s) => Math.max(s.chapters || 0, s.aoCh || 0),
  newCh = (s) => Math.max(0, chKnown(s) - (s.seenCh ?? (s.chapters || 0))),
  updMatch = (s, m) =>
    m === "new"
      ? newCh(s) > 0 || !!(s.upd && !s.upd.seen) || !!(pendKeys(s).length && !s.pend.seen)
      : m === "wip"
        ? s.complete === false
        : m === "behind"
          ? s.complete === false && s.progress > 0 && chKnown(s) > Math.round(s.progress * (s.chapters || 0))
          : true,
  updBadge = (s) => {
    const n = newCh(s);
    return n
      ? ` · <em class="nw">+${n} new ch</em>`
      : s.upd && !s.upd.seen
        ? ' · <em class="nw">updated</em>'
        : pendKeys(s).length && !s.pend.seen
          ? ' · <em class="nw">metadata changed</em>'
          : "";
  },
  updTxt = (s) => {
    const n = newCh(s),
      k = chKnown(s);
    return n
      ? `+${n} chapter${n === 1 ? "" : "s"} (${k - n} → ${k}${s.chTotal ? " of " + s.chTotal : ""})`
      : s.upd && !s.upd.seen
        ? "metadata or EPUB updated" + (s.upd.done ? ", now complete" : "")
        : pendKeys(s).length && !s.pend.seen
          ? "metadata changed on AO3 (" + pendKeys(s).map((k) => LBL[k] || k).join(", ") + ")"
          : "up to date";
  },
  updRow = (s) =>
    newCh(s) || s.complete !== true || (s.upd && !s.upd.seen)
      ? `<div class="ig"><span>Updates</span><div>${esc(updTxt(s))}${s.aoAt ? ` <span class="mu sm">· checked ${new Date(s.aoAt).toLocaleDateString()}</span>` : ""} <button data-act="useen">Mark seen</button> <button data-act="uset">Set AO3 chapters</button></div></div>`
      : "";
async function updCheck() {
  const tpl = ($("#upx").value || "").trim(),
    out = $("#updr");
  if (!tpl) return void (out.textContent = "Set a proxy URL first.");
  P.proxy = tpl;
  sp();
  const l = S.filter((s) => s.url && wid(s.url) && s.complete !== true && !s.arch);
  let n = 0,
    fail = 0;
  UPDSTOP = false;
  for (const [i, s] of l.entries()) {
    if (!$("#updr")) return;
    out.textContent = `Checking ${i + 1} / ${l.length}: ${s.title}`;
    try {
      const base = "https://archiveofourown.org/works/" + wid(s.url) + "?view_adult=true",
        u = tpl.includes("{url}") ? tpl.replace("{url}", encodeURIComponent(base)) : tpl + encodeURIComponent(base),
        ac = new AbortController(),
        to = setTimeout(() => ac.abort(), 20000),
        r = await fetch(u, { signal: ac.signal });
      clearTimeout(to);
      const d = new DOMParser().parseFromString(await r.text(), "text/html"),
        dd = (c) => ((d.querySelector("dl.stats dd." + c) || {}).textContent || "").trim(),
        c = dd("chapters").match(/(\d+)\s*\/\s*(\S+)/);
      if (!c) throw new Error("no stats");
      const prev = chKnown(s);
      s.aoCh = +c[1];
      s.chTotal = /^\d+$/.test(c[2]) ? +c[2] : 0;
      s.complete = c[1] === c[2];
      const w = +String(dd("words")).replace(/\D/g, "");
      if (w) s.words = Math.max(s.words || 0, w);
      const up = dd("status");
      if (up) s.aoUp = up;
      s.aoAt = Date.now();
      if (s.aoCh > prev) {
        s.upd = { at: Date.now(), from: prev, to: s.aoCh, seen: 0 };
        n++;
      }
      await save(s);
    } catch (e) {
      fail++;
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  out.textContent = `Done. ${n} works with new chapters, ${fail} could not be checked.`;
  refresh();
}
let UPDSTOP = false;
const NAVG = { org: { t: ["col", "au", "nts", "tg"] }, ins: { t: ["his", "sta"] } },
  NAVI = {
    col: ["Collections", '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
    au: ["Authors", '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'],
    nts: ["Notes", '<path d="M5 4h11l3 3v13H5z"/><path d="M9 11h6M9 15h6"/>'],
    tg: ["Tags", '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".6" fill="currentColor"/>'],
    his: ["History", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
    sta: ["Stats", '<path d="M5 20V10M12 20V4M19 20v-7"/>'],
  };
let NGO = "";
function ngClose() {
  const m = $("#ng");
  if (m) m.hidden = true;
  NGO = "";
  document.querySelectorAll("#nav [data-g]").forEach((x) => x.setAttribute("aria-expanded", "false"));
}
function ngToggle(b) {
  const g = b.dataset.g,
    m = $("#ng");
  if (NGO === g) return ngClose();
  NGO = g;
  m.innerHTML = NAVG[g].t
    .map((t) => `<button data-act="tab" data-t="${t}" role="menuitem" class="${t === tab ? "on" : ""}"><svg class="ni" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAVI[t][1]}</svg><span>${NAVI[t][0]}</span></button>`)
    .join("");
  m.hidden = false;
  document.querySelectorAll("#nav [data-g]").forEach((x) => x.setAttribute("aria-expanded", String(x === b)));
  const r = b.getBoundingClientRect(),
    w = m.offsetWidth,
    h = m.offsetHeight;
  m.style.left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), innerWidth - w - 8) + "px";
  m.style.top = (r.top > innerHeight / 2 ? Math.max(8, r.top - h - 8) : r.bottom + 8) + "px";
}
document.addEventListener("click", (e) => {
  if ((NGO && !e.target.closest("#ng,[data-g]")) || e.target.closest("#ng [data-act=tab]")) ngClose();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && NGO) ngClose();
});
addEventListener("resize", ngClose);
