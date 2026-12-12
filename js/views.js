/* Library views, end-of-reading panel, "Reading now" */
/* ---------- views ---------- */
function go(t) {
  ngClose();
  tab = t;
  if (t !== "lib") {
    selMode = false;
    pick.clear();
    $("#bb").hidden = true;
  }
  document
    .querySelectorAll("#nav button")
    .forEach((b) => b.classList.toggle("on", b.dataset.t === t));
  document.querySelectorAll("#nav [data-g]").forEach((b) => b.classList.toggle("on", NAVG[b.dataset.g].t.includes(t)));
  ({ lib: rLib, au: rAuthors, col: rCols, tg: rTags, dis: rDis, nts: rNotes, his: rHist, sta: rStats, pro: rPro })[t]();
  scrollTo(0, 0);
}
function refresh() {
  if (tab === "lib") rList();
  else if (tab === "nts") nList();
  else if (tab === "col") rCols();
  else if (tab === "tg") rTags();
  else if (tab === "au") rAuthors();
  else if (tab !== "dis") go(tab);
}
/* ---------- end of reading panel ---------- */
const endStars = (v) =>
  `<span class="stars">${[1, 2, 3, 4, 5].map((n) => `<span class="star${v >= n ? " f" : v >= n - 0.5 ? " h" : ""}"><i data-act="erate" data-v="${n - 0.5}"></i><i data-act="erate" data-v="${n}"></i>★</span>`).join("")}</span>`;
const endH = (s) =>
  `<div class="endc"><button class="ib endx" data-act="endx" aria-label="Close">✕</button><p class="sm" style="opacity:.7;margin:0">${s.complete === false ? "You reached the last available chapter" : "You reached the end"}</p><h2>${esc(s.title)}</h2><p style="opacity:.7;margin:0 0 6px">${esc(s.author || "")}</p>
        <div class="endr"><span>Status</span><div><button data-act="endst">${s.status === "Completed" ? "Completed ✓ (undo)" : "Mark as completed"}</button></div></div>
        <div class="endr"><span>Rating</span><div>${endStars(s.score || 0)}${s.score ? ` <span class="sm" style="opacity:.7">${s.score} / 5</span>` : ""}</div></div>
        <div class="endr"><span>Collections</span><div>${(s.cols || []).map((v) => `<span class="ch ct"${colSty(v)}>${esc(colLabel(v))}</span>`).join(" ")} <button data-act="endcol" data-dd>${(s.cols || []).length ? "Edit" : "Add"}</button></div></div>
        <div class="endr"><span>Tags</span><div>${(s.ctags || []).map((v) => `<span class="ch ct">${esc(v)}</span>`).join(" ")} <button data-act="endtg" data-dd>${(s.ctags || []).length ? "Edit" : "Add"}</button></div></div>
        <div class="endr"><span>Note</span><textarea id="endn" rows="3" placeholder="Your thoughts on this work">${esc(s.notes || "")}</textarea></div>
        <div class="bar" style="margin:14px 0 0">${s.url ? `<a class="btn" href="${esc(s.url)}#kudos" target="_blank" rel="noopener noreferrer">Leave kudos on AO3 ↗</a>` : ""}<button class="pr" data-act="endx">Done</button></div></div>`;
function showEnd() {
  if (!cur || $("#endp")) return;
  const o = document.createElement("div");
  o.id = "endp";
  o.dataset.id = cur.id;
  o.innerHTML = endH(cur);
  $("#rd").appendChild(o);
}
const endRe = () => {
  const o = $("#endp");
  if (o && cur) o.innerHTML = endH(cur);
};
/* ---------- Reading now ---------- */
function rRN() {
  const e = $("#rn");
  if (!e) return;
  const l = S.filter((s) => ["Reading", "Re-reading"].includes(s.status) && !s.arch).sort((a, b) => (b.lastRead || 0) - (a.lastRead || 0));
  if (!l.length) {
    e.innerHTML = "";
    e.hidden = true;
    return;
  }
  e.hidden = false;
  const left = (s) => {
    const w = (s.words || 0) * (1 - (s.progress || 0));
    if (!w) return "";
    const m = Math.round(w / (P.wpm || 250));
    return m < 1 ? "under 1 min left" : m < 60 ? m + " min left" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") + " left";
  };
  e.innerHTML = `<div class="rnh"><h3>Reading now</h3><span class="mu sm">${l.filter(s => s.status === "Reading").length} reading · ${l.filter(s => s.status === "Re-reading").length} re-reading</span></div><div class="rng">${l
    .map((s) => {
      const p = Math.round((s.progress || 0) * 100),
        ch = s.hasEpub && s.pos && s.pos.i !== undefined ? "Chapter " + (s.pos.i + 1) + (s.chapters ? " of " + s.chapters : "") : "";
      return `<article class="rnc" data-id="${s.id}"><h4 data-act="inf">${esc(s.title || "Untitled")}</h4><p class="au">${esc(s.author || "")}</p><p class="sm mu"><span class="pill" data-s="${esc(s.status)}">${esc(s.status)}</span> · ${[ch, p + "%", left(s)].filter(Boolean).join(" · ")}</p><div class="rnp"><b style="width:${p}%"></b></div><button class="pr" data-act="${s.hasEpub ? "read" : "inf"}">Continue</button></article>`;
    })
    .join("")}</div>`;
}
function rLib() {
  const o = (v, l, c) =>
    `<option value="${v}"${c === v ? " selected" : ""}>${l}</option>`;
  $("#app").innerHTML =
    `<div class="hero"><div style="display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap"><div><h1>Library</h1><p id="cnt"></p><p class="sm mu" style="margin-top:7px">Track your reading, revisit favorites and keep every story in one place.</p></div><button data-act="impdlg" class="pr" type="button">＋ Import fic</button></div><input type="file" id="bulkHome" accept=".epub,.html,.htm,.zip" multiple hidden></div></div><section id="rn" hidden></section>
       <div class="search"><input data-f="q" placeholder="Search title, author, fandom, tags, summary" value="${esc(F.q)}"><button data-act="flt" class="gh" aria-label="Toggle filters" title="Toggle filters">${ICO.filter} Filters</button><button data-act="qadv" class="gh" title="Advanced search">Advanced</button>${fb("sort").replace('class="selb"','class="selb qs" title="Sort by" aria-label="Sort by"')}<button data-act="sm" class="gh${selMode ? " on" : ""}">Select</button><span class="seg">${["grid", "cards", "list", "compact"].map((v) => `<button data-act="view" data-v="${v}" class="${P.view === v ? "on" : ""}">${v}</button>`).join("")}</span></div>
       <div class="filters" id="fl"${fo ? "" : " hidden"}>${fb("status")}
       <input data-f="tag" placeholder="Contains (comma = all)" value="${esc(F.tag)}"><input data-f="xtag" placeholder="Exclude (comma)" value="${esc(F.xtag)}"><input data-f="min" type="number" placeholder="Min words" value="${F.min}"><input data-f="max" type="number" placeholder="Max words" value="${F.max}">
       ${fb("epub")}${fb("comp")}${fb("score")}${fb("col")}${fb("pk")}${F.pk ? fb("pv") : ""}${fb("upd")}
       ${fb("arch")}${fb("emp")}${fb("una")}
       <button data-act="qsave">Save as smart collection</button><button data-act="clr">Clear filters</button></div><div id="af"></div><div id="list"></div>`;
  rList();
}
function rAF() {
  const f = (k, sg) =>
    F[k]
      .map(
        (v, i) =>
          `<span class="af ${k}"><b data-act="fs" data-k="${k}" data-n="${i}" title="Switch include / exclude">${sg}</b>${esc(v)}<b data-act="fx" data-k="${k}" data-n="${i}" title="Remove">✕</b></span>`,
      )
      .join("");
  $("#af").innerHTML = f("inc", "+") + f("exc", "−") + qBanner();
}
function rList() {
  rRN();
  const a = filt(),
    pend = S.filter((s) =>
      ["To Read", "Potential Reading", "Reading", "Re-reading", "On Hold"].includes(s.status),
    ).reduce((n, s) => n + s.words, 0);
  const nu = S.filter((s) => updMatch(s, "new")).length;
  $("#cnt").innerHTML =
    `${a.length} of ${S.length} works · ${fmt(pend)} words pending · ${S.filter((s) => s.status === "Completed").length} completed · ${S.filter((s) => s.status === "Re-reading").length} re-reading · <button class="linkish" data-act="${nu ? "updf" : "updd"}">${nu ? nu + (nu === 1 ? " update" : " updates") : "Check updates"}</button>${nu ? ' <button class="linkish" data-act="updd">Updates</button>' : ""}`;
  $("#list").className = "list " + P.view;
  $("#list").innerHTML =
    a.map(card).join("") ||
    (S.length
      ? '<div class="empty"><h3>Nothing matches</h3><p>Try removing a filter.</p></div>'
      : '<div class="empty"><h3>Your library is empty</h3><p>Drop an EPUB in Import, or paste AO3 links to create records you can fill in later.</p><button data-act="pi" class="pr">Go to Import</button></div>');
  rAF();
  rBulk();
}
function rBulk() {
  const b = $("#bb"),
    n = pick.size,
    d = n ? "" : " disabled";
  b.hidden = !selMode;
  if (!selMode) return;
  b.innerHTML = `<span><b>${n}</b> selected</span><button data-act="sa">All (${filt().length})</button><button data-act="sn">None</button><button data-act="be" class="pr"${d}>Edit</button><button data-act="bar"${d}>Archive</button><button data-act="bdel" class="dg"${d}>Delete</button><button data-act="sm">Done</button>`;
}
function togglePick(id) {
  pick.has(id) ? pick.delete(id) : pick.add(id);
  const c = document.querySelector('.it[data-id="' + id + '"]');
  if (c) {
    c.classList.toggle("pk", pick.has(id));
    const cb = c.querySelector(".cb");
    if (cb) cb.checked = pick.has(id);
  }
  rBulk();
}
const dPool = () =>
  S.filter((s) => {
    const q = DF.q.toLowerCase(),
      tags = [
        s.title,
        s.author,
        s.fandom,
        s.series,
        s.tags,
        s.ships,
        s.chars,
      ]
        .join(" ")
        .toLowerCase();
    return (
      (!q || tags.includes(q)) &&
      (!DF.tag || tags.includes(DF.tag.toLowerCase())) &&
      (!DF.status || s.status === DF.status)
    );
  });
const pool = () =>
  dPool().filter(
    (s) =>
      $("#inc").checked || !["Completed", "Abandoned", "Lost Interest"].includes(s.status),
  );
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const DIS = {
  rnd: () => [rnd(S.filter((s) => !s.arch))],
  sur: () => [rnd(pool())],
  qk: () => [
    rnd(pool().filter((s) => s.words && s.words <= +$("#ql").value)),
  ],
  lg: () => [rnd(pool().filter((s) => s.words >= +$("#ll").value))],
  con: () =>
    S.filter((s) => s.status === "Reading" && !s.arch).sort(
      (a, b) => b.lastRead - a.lastRead,
    ),
  rec: () =>
    S.filter((s) => !s.arch)
      .sort((a, b) => b.added - a.added)
      .slice(0, 8),
  gem: () => [
    rnd(pool().filter((s) => s.status === "To Read" && !s.progress)),
  ],
};
function showRes(a) {
  a = a.filter(Boolean);
  $("#res").innerHTML = a.length
    ? `<div class="list list">${a.map(card).join("")}</div>`
    : '<p class="mu">Nothing matches.</p>';
}
function openWorkPage(id) {
  const s = S.find((x) => x.id === id);
  if (!s) return;
  $("#app").innerHTML =
    `<div class="hero"><button data-act="backlib" class="gh">← Library</button><h1>${esc(s.title || "Untitled")}</h1><p>${s.author ? `<button class="linkish" data-act="author" data-author="${esc(s.author)}">${esc(s.author)}</button>` : "Unknown author"}</p></div><div class="work-page"><div class="bar"><button data-act="read" data-id="${s.id}" class="pr">${s.progress ? "Continue reading" : "Read work"}</button><button data-act="edit" data-id="${s.id}">Edit details</button></div><p class="sum full">${esc(s.summary || "No summary yet.")}</p><div class="tg">${tagsH(s)}</div><dl class="facts"><dt>Status</dt><dd>${esc(s.status)}</dd><dt>Fandom</dt><dd>${esc(s.fandom || "—")}</dd><dt>Series</dt><dd>${esc(s.series || "Standalone")}</dd><dt>Words</dt><dd>${s.words ? fmt(s.words) : "—"}</dd><dt>Chapters</dt><dd>${s.chapters || "—"}</dd></dl></div>`;
}
const AU = { q: "", sort: "name", open: "" },
  SRS = { name: "", q: "", status: "", view: "grid" },
  serKey = (n) => String(n || "").trim().toLowerCase(),
  serMeta = (n) => (P.sermeta || {})[serKey(n)] || {},
  ao3UserBtn = (n) => {
    let u = String(n || "").split(/\s*[,;|]\s*/)[0].trim();
    const m = u.match(/\(([^()]+)\)\s*$/);
    if (m) u = m[1].trim();
    if (!u || /^anonymous$/i.test(u)) return "";
    return `<div class="bar" style="margin:12px 0 0"><a class="btn" href="https://archiveofourown.org/users/${encodeURIComponent(u)}/profile" target="_blank" rel="noopener noreferrer">AO3 profile ↗</a></div>`;
  };
function auIdx() {
  const m = new Map();
  for (const s of S) {
    const n = String(s.author || "").trim();
    if (!n) continue;
    let e = m.get(n.toLowerCase());
    if (!e) m.set(n.toLowerCase(), (e = { name: n, ws: [], words: 0, done: 0, last: 0 }));
    e.ws.push(s);
    e.words += s.words || 0;
    if (s.status === "Completed") e.done++;
    e.last = Math.max(e.last, s.added || 0);
  }
  return [...m.values()];
}
function rAuthors() {
  if (AU.open) return openAuthorPage(AU.open);
  $("#app").innerHTML = `<div class="hero cmp"><h1>Authors</h1><p id="aucnt"></p></div><div class="search"><input data-aq="q" placeholder="Search authors" value="${esc(AU.q)}"><select data-aq="sort" aria-label="Sort authors">${[["name", "A to Z"], ["works", "Most works"], ["words", "Most words"], ["recent", "Recently added"]].map(([v, l]) => `<option value="${v}"${AU.sort === v ? " selected" : ""}>${l}</option>`).join("")}</select></div><div id="aul"></div>`;
  rAuList();
}
function rAuList() {
  const el = $("#aul");
  if (!el) return;
  const q = AU.q.trim().toLowerCase();
  let a = auIdx();
  const total = a.length;
  a = a.filter((e) => !q || e.name.toLowerCase().includes(q));
  a.sort({ name: (x, y) => x.name.localeCompare(y.name), works: (x, y) => y.ws.length - x.ws.length || x.name.localeCompare(y.name), words: (x, y) => y.words - x.words, recent: (x, y) => y.last - x.last }[AU.sort] || ((x, y) => x.name.localeCompare(y.name)));
  const c = $("#aucnt");
  if (c) c.textContent = plural(total, "author");
  el.innerHTML = a.length
    ? `<div class="kc-grid">${a.slice(0, 400).map((e) => `<div class="kc-card" data-act="author" data-from="au" data-author="${esc(e.name)}" role="button" tabindex="0"><div class="kc-ct"><span class="kc-dot"></span><b>${esc(e.name)}</b></div><div class="mu sm">${plural(e.ws.length, "work")} · ${fmt(e.words)} words</div><span class="kc-bar" style="width:100%;margin-top:6px;display:block"><b style="width:${e.ws.length ? Math.round((e.done * 100) / e.ws.length) : 0}%"></b></span></div>`).join("")}</div>${a.length > 400 ? `<p class="sm mu">Showing 400 of ${a.length}. Search to narrow.</p>` : ""}`
    : '<div class="empty"><h3>No authors found</h3></div>';
}
function openAuthorPage(name) {
  AP.name = name;
  AU.open = AP.from === "au" ? name : "";
  $("#app").innerHTML =
    `<div class="hero">${AP.from === "au" ? '<button data-act="tab" data-t="au" class="gh">← Authors</button>' : '<button data-act="backlib" class="gh">← Library</button>'}<h1>${esc(name)}</h1><p id="author-count"></p>${ao3UserBtn(name)}</div><div class="search"><input data-ap="q" placeholder="Filter this author’s works" value="${esc(AP.q)}"><select data-ap="status"><option value="">All statuses</option>${ST.map((x) => `<option${AP.status === x ? " selected" : ""}>${x}</option>`).join("")}</select><span class="seg">${["grid", "cards", "list", "compact"].map((v) => `<button data-act="author-view" data-v="${v}" class="${AP.view === v ? "on" : ""}">${v}</button>`).join("")}</span></div><div id="author-list"></div>`;
  renderAuthorPage();
}
function openSeriesPage(name) {
  if (serKey(SRS.name) !== serKey(name)) {
    SRS.q = "";
    SRS.status = "";
  }
  SRS.name = name;
  const m = serMeta(name);
  $("#app").innerHTML = `<div class="hero"><button data-act="backlib" class="gh">← Library</button><h1>${esc(name)}</h1><p id="series-count"></p>${m.by ? `<p>by ${esc(m.by)}</p>` : ""}${m.url ? `<div class="bar" style="margin:12px 0 0"><a class="btn" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Series on AO3 ↗</a></div>` : ""}</div>${m.summary ? `<p class="sum full">${esc(m.summary)}</p>` : ""}<div class="search"><input data-sr="q" placeholder="Filter this series" value="${esc(SRS.q)}"><select data-sr="status"><option value="">All statuses</option>${ST.map((x) => `<option${SRS.status === x ? " selected" : ""}>${x}</option>`).join("")}</select><span class="seg">${["grid", "cards", "list", "compact"].map((v) => `<button data-act="series-view" data-v="${v}" class="${SRS.view === v ? "on" : ""}">${v}</button>`).join("")}</span></div><div id="series-list" class="list grid"></div>`;
  renderSeriesPage();
}
function renderSeriesPage() {
  const k = serKey(SRS.name),
    q = SRS.q.toLowerCase(),
    m = serMeta(SRS.name),
    ord = m.order || [],
    all = S.filter((s) => L(s.series).some((v) => serKey(v) === k)),
    pos = (s) => {
      const i = ord.indexOf(wid(s.url));
      return i < 0 ? 1e6 : i;
    },
    w = all
      .filter((s) => (!q || [s.title, s.author, s.fandom, s.tags, s.ships, s.chars].join(" ").toLowerCase().includes(q)) && (!SRS.status || s.status === SRS.status))
      .sort((a, b) => pos(a) - pos(b) || String(a.pub || "").localeCompare(String(b.pub || "")));
  const c = $("#series-count");
  if (c) c.textContent = `${plural(all.length, "work")} in your library${m.total && m.total > all.length ? " of " + m.total + " in the series" : ""}${w.length !== all.length ? " · " + w.length + " shown" : ""}`;
  const l = $("#series-list");
  if (l) {
    l.className = "list " + SRS.view;
    l.innerHTML = w.map(card).join("") || '<div class="empty"><h3>No works found</h3></div>';
  }
}
function renderAuthorPage() {
  const name = AP.name || "";
  const q = AP.q.toLowerCase();
  const works = S.filter(
    (s) =>
      String(s.author || "").toLowerCase() === name.toLowerCase() &&
      (!q ||
        [s.title, s.fandom, s.series, s.tags, s.ships, s.chars]
          .join(" ")
          .toLowerCase()
          .includes(q)) &&
      (!AP.status || s.status === AP.status),
  );
  $("#author-count").textContent =
    `${works.length} ${works.length === 1 ? "work" : "works"} shown`;
  const list = $("#author-list");
  if (list) {
    list.className = "list " + AP.view;
    list.innerHTML =
      works.map(card).join("") ||
      '<div class="empty"><h3>No works match</h3><p>Try changing the author filters.</p></div>';
  }
}
