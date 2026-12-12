/* Work details dialog */
/* ---------- details ---------- */
const FL = [
  "title",
  "author",
  "fandom",
  "ships",
  "chars",
  "tags",
  "series",
  "rating",
  "warnings",
  "category",
  "lang",
  "pub",
  "words",
  "chapters",
  "url",
];
const LBL = {
  ships: "relationships",
  chars: "characters",
  tags: "additional tags",
  warnings: "archive warnings",
  lang: "language",
  pub: "published",
  url: "AO3 link",
};
const focusDlg = (d) => {
  const h = d.querySelector("h2");
  if (h) {
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
};
function dReset() {
  const m = $("#mn");
  m.hidden = true;
  document.body.appendChild(m);
}
function openDet(id) {
  const s = S.find((x) => x.id === id),
    d = $("#dlg");
  dReset();
  d.className = "";
  d.dataset.id = id;
  d.innerHTML = `<h2>Edit work</h2>${FL.map((k) => `<label>${LBL[k] || k}<input data-k="${k}" value="${esc(s[k])}"></label>`).join("")}<label>summary<textarea data-k="summary" rows="4">${esc(s.summary)}</textarea></label><label>notes<textarea data-k="notes" rows="3">${esc(s.notes)}</textarea></label>
       <label>status<select data-k="status">${ST.map((x) => `<option${x === s.status ? " selected" : ""}>${x}</option>`).join("")}</select></label><label>priority (0-3)<select data-k="priority">${[0, 1, 2, 3].map((x) => `<option${x == s.priority ? " selected" : ""}>${x}</option>`).join("")}</select></label><label>archived<select data-k="arch"><option value="">No</option><option value="1"${s.arch ? " selected" : ""}>Yes</option></select></label>
       <label>my rating (0 = none)<select data-k="score">${[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((x) => `<option value="${x}"${(+s.score || 0) === x ? " selected" : ""}>${x || "—"}</option>`).join("")}</select></label><div class="ig" id="colw">${colBlock(s)}</div>${propsEdit(s)}
       <p class="sm mu">Separate several fandoms, relationships, characters or tags with commas.<br>${s.hasEpub ? "EPUB attached" : "No EPUB"} · ${s.bm.length} bookmarks · ${s.hl.length} highlights</p>
       <div class="dz cz" data-dz="att"><p class="sm">Drop an EPUB, AO3 HTML or PDF here</p><div class="bar" style="justify-content:center;margin:10px 0 0"><label class="btn">${s.hasEpub ? "Replace" : "Attach"} EPUB<input type="file" id="att" accept=".epub,.html,.htm,.pdf" hidden></label></div></div><div class="bar" style="margin-top:14px"><button data-act="sv" class="pr">Save</button>${s.hasEpub ? '<button data-act="read" class="pr">Read</button>' : ""}<button data-act="dx" class="dg">Delete</button><button data-act="cl">Close</button></div>`;
  if (!d.open) d.showModal();
  focusDlg(d);
}
const tgBlock = (s) =>
  `<span>My tags</span><div class="tgb"><div class="tgl">${CT(s)
    .map(
      (v) =>
        `<span class="ch ct">${esc(v)}<b data-act="ctx" data-v="${esc(v)}" title="Remove" role="button">✕</b></span>`,
    )
    .join(
      "",
    )}<button type="button" class="gh ad" data-act="ctp" data-dd>${CT(s).length ? "Edit tags" : "Choose tags"}</button></div><div class="tgm"><span class="mu sm">Card shows</span><span class="seg"><button data-act="tm" data-m="work" class="${tgMode(s) === "work" ? "on" : ""}">Work tags</button><button data-act="tm" data-m="custom" class="${tgMode(s) === "custom" ? "on" : ""}">My tags</button></span></div></div>`;
const rTg = (s) => {
  const e = $("#tgw");
  if (e) e.innerHTML = tgBlock(s);
};
const allCT = () => {
  const m = new Map();
  (P.ctDef || []).forEach((t) => {
    const k = String(t).toLowerCase();
    if (!m.has(k)) m.set(k, [t, 0]);
  });
  S.forEach((x) =>
    CT(x).forEach((t) => {
      const k = t.toLowerCase(),
        a = m.get(k);
      if (a) a[1]++;
      else m.set(k, [t, 1]);
    }),
  );
  const pn = (x) => (tgMeta("my", x[0]).pin ? 1 : 0);
  return [...m.values()]
    .sort((a, b) => pn(b) - pn(a) || b[1] - a[1] || a[0].localeCompare(b[0]))
    .map((x) => x[0]);
};
function ctItems(s) {
  const seen = new Set(),
    out = [],
    add = (v, g) => {
      const k = v.toLowerCase();
      if (!v || seen.has(k)) return;
      seen.add(k);
      out.push({ v, l: v, g, dot: g === "My tags" ? tagColor("my", v) || undefined : undefined });
    };
  CT(s).forEach((v) => add(v, "My tags"));
  allCT().forEach((v) => add(v, "My tags"));
  [...L(s.ships), ...L(s.chars), ...L(s.tags)].forEach((v) =>
    add(v, "This work’s tags"),
  );
  return out;
}
function libTags(q, s) {
  const own = new Set(ctItems(s).map((i) => i.l.toLowerCase())),
    m = new Map();
  for (const x of S)
    for (const t of [...L(x.ships), ...L(x.chars), ...L(x.tags)]) {
      const k = t.toLowerCase();
      if (k.includes(q) && !own.has(k) && !m.has(k)) m.set(k, t);
      if (m.size >= 40) break;
    }
  return [...m.values()].map((v) => ({
    v,
    l: v,
    g: "From your library",
  }));
}
function openInfo(id) {
  const s = S.find((x) => x.id === id),
    d = $("#dlg");
  if (!s) return;
  dReset();
  d.className = "inf";
  d.dataset.id = id;
  mid = id;
  const g = (l, h) =>
    h ? `<div class="ig"><span>${l}</span><div>${h}</div></div>` : "";
  const facts = [
    s.words ? s.words.toLocaleString() + " words" : "",
    s.chapters ? s.chapters + " chapters" : "",
    s.complete === true
      ? "Complete"
      : s.complete === false
        ? "In progress"
        : "",
    s.lang,
    s.pub ? "Published " + s.pub : "",
    "Added " + new Date(s.added).toLocaleDateString(),
    s.lastRead
      ? "Last read " + new Date(s.lastRead).toLocaleDateString()
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  d.innerHTML = infTemplate(s, g, facts);
  if (!d.open) d.showModal();
  focusDlg(d);
}
function openBulk() {
  const d = $("#dlg");
  dReset();
  d.className = "";
  d.dataset.id = "";
  d.innerHTML = `<h2>Edit ${pick.size} works</h2><label>Field<select id="bf">${[
    ["status", "Reading status"],
    ["priority", "Priority"],
    ["arch", "Archive"],
    ["fandom", "Fandom (replace)"],
    ["author", "Author (replace)"],
    ["rating", "Rating"],
    ["category", "Category"],
    ["lang", "Language"],
    ["addtag", "Add a work tag"],
    ["rmtag", "Remove a work tag"],
    ["addct", "Add to My tags"],
    ["rmct", "Remove from My tags"],
    ["tagmode", "Card shows"],
    ["score", "Personal rating (0 clears)"],
    ["addcol", "Add to collection"],
    ["rmcol", "Remove from collection"],
  ]
    .map(([v, l]) => `<option value="${v}">${l}</option>`)
    .join(
      "",
    )}</select></label><div id="bvw"></div><div class="bar" style="margin-top:18px"><button data-act="ba" class="pr">Apply to ${pick.size}</button><button data-act="cl">Cancel</button></div>`;
  bfld();
  if (!d.open) d.showModal();
  focusDlg(d);
}
function bfld() {
  const f = $("#bf").value,
    sl = (a) =>
      `<label>Value<select id="bv">${a.map((x) => `<option>${x}</option>`).join("")}</select></label>`;
  $("#bvw").innerHTML =
    f === "score"
      ? sl([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5])
      : f === "addcol" || f === "rmcol"
        ? `<label>Value<input id="bv" list="cll"><datalist id="cll">${allCols().map((x) => `<option value="${esc(x)}">`).join("")}</datalist></label>`
        : f === "status"
      ? sl(ST)
      : f === "priority"
        ? sl([0, 1, 2, 3])
        : f === "arch"
          ? sl(["Archive", "Unarchive"])
          : f === "tagmode"
            ? sl(["Work tags", "My tags"])
            : f === "addct" || f === "rmct"
              ? `<label>Value<input id="bv" list="ctl"><datalist id="ctl">${allCT()
                  .map((x) => `<option value="${esc(x)}">`)
                  .join("")}</datalist></label>`
              : '<label>Value<input id="bv"></label>';
}
async function applyBulk() {
  const f = $("#bf").value,
    v = $("#bv").value.trim(),
    lv = v.toLowerCase();
  for (const id of pick) {
    const s = S.find((x) => x.id === id);
    if (!s) continue;
    if (f === "status") setStatus(s, v);
    else if (f === "priority") s.priority = +v;
    else if (f === "arch") s.arch = v === "Archive";
    else if (f === "addtag") {
      const a = L(s.tags);
      if (v && !a.some((x) => x.toLowerCase() === lv)) a.push(v);
      s.tags = a.join(", ");
    } else if (f === "addct") {
      const a = CT(s).slice();
      if (v && !a.some((x) => x.toLowerCase() === lv))
        a.push(v.replace(/,+/g, " "));
      s.ctags = a;
    } else if (f === "score") s.score = +v || 0;
    else if (f === "addcol") {
      const cv = colNorm(v);
      if (cv && !(s.cols || []).some((x) => x.toLowerCase() === cv.toLowerCase()))
        s.cols = (s.cols || []).concat(cv);
    } else if (f === "rmcol")
      s.cols = (s.cols || []).filter((x) => x.toLowerCase() !== colNorm(v).toLowerCase());
    else if (f === "rmct")
      s.ctags = CT(s).filter((x) => x.toLowerCase() !== lv);
    else if (f === "tagmode")
      s.tagMode = v === "My tags" ? "custom" : "work";
    else if (f === "rmtag") {
      for (const k of ["tags", "ships", "chars"])
        s[k] = L(s[k])
          .filter((x) => x.toLowerCase() !== lv)
          .join(", ");
    } else s[f] = v;
    await save(s);
  }
  $("#dlg").close();
  toast("Updated " + pick.size + " works");
  pick.clear();
  rLib();
}
function openMenu(id, btn) {
  mid = id;
  const s = S.find((x) => x.id === id),
    m = $("#mn");
  if (!s) return;
  m.innerHTML = `<button data-act="inf">View details</button>${s.hasEpub ? '<button data-act="read">Read</button>' : ""}<button data-act="edit">Edit</button><button data-act="fav">${s.fav ? "Remove from favorites" : "Add to favorites"}</button><div class="mst">${ST.map((x) => `<button data-act="mst" data-v="${x}" data-s="${x}" class="pill">${x}</button>`).join("")}</div><button data-act="marc">${s.arch ? "Unarchive" : "Archive"}</button>${s.complete !== true || newCh(s) ? '<button data-act="useen">Mark chapters as seen</button><button data-act="uset">Set AO3 chapters…</button>' : ""}${s.url ? `<a class="mi" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Open on AO3 ↗</a>` : ""}<button data-act="mdel" class="dg">Delete</button>`;
  (btn.closest("dialog") || document.body).appendChild(m);
  m.hidden = false;
  const r = btn.getBoundingClientRect();
  m.style.left =
    Math.max(8, Math.min(innerWidth - 228, r.right - 220)) + "px";
  m.style.top =
    Math.max(
      8,
      Math.min(innerHeight - m.offsetHeight - 8, r.bottom + 4),
    ) + "px";
}
