/* Collections, tag manager and their dialogs */
/* ---------- collection index ---------- */
function colIdx() {
  const byId = new Map(S.map((s) => [s.id, s])),
    m = new Map(),
    raw = [];
  (P.cols || []).forEach((c) => raw.push(colNorm(c)));
  S.forEach((s) => (s.cols || []).forEach((c) => raw.push(colNorm(c))));
  const ensure = (p) => {
    const k = p.toLowerCase();
    let n = m.get(k);
    if (!n) {
      n = { path: p, key: k, direct: new Set(), all: new Set(), kids: [] };
      m.set(k, n);
    }
    return n;
  };
  raw
    .filter(Boolean)
    .sort((a, b) => colDepth(a) - colDepth(b))
    .forEach((c) => {
      let acc = "";
      c.split("/").forEach((seg) => {
        acc = acc ? acc + "/" + seg : seg;
        ensure(acc);
      });
    });
  S.forEach((s) =>
    (s.cols || []).forEach((c0) => {
      const c = colNorm(c0);
      if (!c) return;
      const parts = c.split("/");
      let acc = "";
      parts.forEach((seg, i) => {
        acc = acc ? acc + "/" + seg : seg;
        const n = m.get(acc.toLowerCase());
        if (n) {
          n.all.add(s.id);
          if (i === parts.length - 1) n.direct.add(s.id);
        }
      });
    }),
  );
  const roots = [];
  m.forEach((n) => {
    const pk = colParent(n.key),
      p = pk && m.get(pk);
    (p ? p.kids : roots).push(n);
  });
  return { m, byId, roots };
}
const colStat = (n, byId) => {
    let w = 0,
      done = 0;
    n.all.forEach((id) => {
      const s = byId.get(id);
      if (!s) return;
      w += s.words || 0;
      if (s.status === "Completed") done++;
    });
    return { w, done, pct: n.all.size ? Math.round((done / n.all.size) * 100) : 0 };
  },
  colSort = (a, mode) =>
    a.slice().sort((x, y) => {
      const px = colMeta(x.path).pin ? 1 : 0,
        py = colMeta(y.path).pin ? 1 : 0;
      if (px !== py) return py - px;
      if (mode === "size") return y.all.size - x.all.size || colCmp(x.path, y.path);
      if (mode === "new") return (colMeta(y.path).created || 0) - (colMeta(x.path).created || 0) || colCmp(x.path, y.path);
      return colLeaf(x.path).localeCompare(colLeaf(y.path));
    });
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");

/* rewrite every collection path in works, prefs list and metadata */
async function colRewrite(fn) {
  const fix = (arr) => {
    const seen = new Set(),
      out = [];
    for (const c0 of arr || []) {
      const c = colNorm(c0),
        r = c && fn(c);
      if (r) {
        const k = r.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          out.push(r);
        }
      }
    }
    return out;
  };
  for (const s of S) {
    const a = s.cols || [];
    if (!a.length) continue;
    const out = fix(a);
    if (JSON.stringify(out) !== JSON.stringify(a)) {
      s.cols = out;
      try {
        await save(s);
      } catch (e) {}
    }
  }
  P.cols = fix(P.cols);
  const om = P.colMeta || {},
    nm = {};
  Object.keys(om).forEach((k) => {
    const r = fn(k);
    if (r && r.toLowerCase() === k) nm[k] = om[k];
  });
  Object.keys(om).forEach((k) => {
    const r = fn(k);
    if (r && r.toLowerCase() !== k) {
      const nk = r.toLowerCase();
      nm[nk] = { ...om[k], ...(nm[nk] || {}) };
    }
  });
  P.colMeta = nm;
  await sp();
}

/* ---------- collections: overview page ---------- */
function rCols() {
  if (CV.sc) {
    if (scById(CV.sc)) return rScPage();
    CV.sc = "";
  }
  if (CV.path) return rColPage();
  $("#app").innerHTML = `<div class="hero cmp"><div style="display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap"><div><h1>Collections</h1><p id="clcnt"></p><p class="sm mu" style="margin-top:7px">Organize your library in nested shelves, like Fandoms › Marvel › Avengers.</p></div><button class="pr" data-act="kc-new" data-p="" type="button">＋ New collection</button></div></div>
        <div class="search"><input data-cq="q" placeholder="Search collections" value="${esc(CL.q)}"><select data-cq="sort" aria-label="Sort collections">${[
    ["name", "Sort by name"],
    ["size", "Sort by size"],
    ["new", "Newest first"],
  ]
    .map(([v, l]) => `<option value="${v}"${CL.sort === v ? " selected" : ""}>${l}</option>`)
    .join("")}</select><span class="seg"><button data-act="kc-vw" data-v="cards" class="${CL.view === "cards" ? "on" : ""}">Shelves</button><button data-act="kc-vw" data-v="tree" class="${CL.view === "tree" ? "on" : ""}">Tree</button></span>${CL.view === "tree" ? '<span class="seg"><button data-act="kc-exp" data-v="1">Expand</button><button data-act="kc-exp" data-v="0">Collapse</button></span>' : ""}</div><div id="scl"></div><div id="clh"></div><div id="clt"></div>`;
  rSmart();
  rColTree();
}
function rColTree() {
  const c = $("#clt");
  if (!c) return;
  const { m, byId, roots } = colIdx(),
    q = CL.q.trim().toLowerCase();
  const cnt = $("#clcnt");
  if (cnt)
    cnt.textContent = `${plural(m.size, "collection")} · ${S.filter((s) => (s.cols || []).length).length} of ${plural(S.length, "work")} organized`;
  const un = S.filter((s) => !(s.cols || []).length && !s.arch).length,
    hb = $("#clh");
  if (hb)
    hb.innerHTML = `<div class="kc-hint"><div><b>${un ? plural(un, "work") + " not in any collection" : "Everything is organized"}</b><span class="mu sm">${un ? "Sort them by tag in a few taps. You choose which works move." : "Use a tag to file new works in one go."}</span></div><button class="pr" data-act="kc-tag" data-p="">Sort by tag</button></div>`;
  let vis = null;
  if (q) {
    vis = new Set();
    m.forEach((n) => {
      if (n.path.toLowerCase().includes(q) || (colMeta(n.path).desc || "").toLowerCase().includes(q)) {
        let acc = "";
        n.path.split("/").forEach((seg) => {
          acc = acc ? acc + "/" + seg : seg;
          vis.add(acc.toLowerCase());
        });
      }
    });
  }
  if (CL.view === "cards") {
    const nodes = q
        ? [...m.values()].filter((n) => n.path.toLowerCase().includes(q) || (colMeta(n.path).desc || "").toLowerCase().includes(q))
        : roots,
      shelf = (n) => {
        const st = colStat(n, byId),
          mt = colMeta(n.path),
          kids = colSort(n.kids, CL.sort),
          samp = [...n.all].slice(0, 3).map((id) => S.find((x) => x.id === id)).filter(Boolean);
        return `<div class="kc-shelf" style="--c:${mt.color || "var(--ln2)"}" data-act="kc-open" data-p="${esc(n.path)}" role="button" tabindex="0"><div class="kc-sh">${mt.icon ? esc(mt.icon) : ""}${mt.pin ? " 📌" : ""}</div><b>${esc(q ? colLabel(n.path) : colLeaf(n.path))}</b><span class="mu sm">${plural(n.all.size, "work")}${kids.length ? " · " + kids.length + " sub" : ""}</span>${
          samp.length
            ? `<ul class="kc-sm">${samp.map((x) => `<li>${esc(x.title || "Untitled")}</li>`).join("")}</ul>`
            : '<span class="mu sm" style="margin:4px 0 6px">Empty. Add works or sort by tag.</span>'
        }<span class="kc-bar" style="width:100%;display:block" title="${st.pct}% completed"><b style="width:${st.pct}%"></b></span>${
          kids.length ? `<div class="kc-subs">${kids.slice(0, 4).map((k) => `<span class="ch">${esc(colLeaf(k.path))}</span>`).join("")}${kids.length > 4 ? `<span class="mu sm">+${kids.length - 4}</span>` : ""}</div>` : ""
        }</div>`;
      };
    c.innerHTML = nodes.length
      ? `<div class="kc-shelves">${colSort(nodes, CL.sort).map(shelf).join("")}</div>`
      : q
        ? '<div class="empty"><h3>Nothing found</h3><p>No collection matches your search.</p></div>'
        : '<div class="empty"><h3>No collections yet</h3><p>Create a collection, then nest subcollections inside it. Every collection gets its own page.</p><button class="pr" data-act="kc-new" data-p="">＋ New collection</button></div>';
    return;
  }
  const row = (n, d) => {
    if (vis && !vis.has(n.key)) return "";
    const kids = colSort(n.kids, CL.sort),
      st = colStat(n, byId),
      meta = colMeta(n.path),
      isOpen = vis ? true : CL.open.has(n.key),
      p = esc(n.path);
    let h = `<div class="kc-row" style="--d:${d}" data-p="${p}">${
      kids.length
        ? `<button class="kc-tg${isOpen ? " open" : ""}" data-act="kc-tog" data-p="${p}" aria-label="Expand or collapse">›</button>`
        : '<span class="kc-tg nop"></span>'
    }${
      meta.icon
        ? `<span class="kc-em">${esc(meta.icon)}</span>`
        : `<span class="kc-dot"${meta.color ? ` style="background:${meta.color}"` : ""}></span>`
    }<button class="kc-nm" data-act="kc-open" data-p="${p}">${esc(colLeaf(n.path))}</button>${
      meta.pin ? '<span class="mu sm" title="Pinned">📌</span>' : ""
    }<span class="mu sm">${plural(n.all.size, "work")}${kids.length ? " · " + kids.length + " sub" : ""}</span><span class="sp"></span><span class="kc-bar" title="${st.pct}% completed"><b style="width:${st.pct}%"></b></span><span class="kc-acts"><button class="gh" data-act="kc-new" data-p="${p}" title="New subcollection">＋ Sub</button><button class="gh" data-act="kc-edit" data-p="${p}">Edit</button></span>${
      meta.desc ? `<span class="kc-ds mu sm">${esc(meta.desc)}</span>` : ""
    }</div>`;
    if (isOpen) h += kids.map((k) => row(k, d + 1)).join("");
    return h;
  };
  const out = colSort(roots, CL.sort)
    .map((n) => row(n, 0))
    .join("");
  c.innerHTML =
    out ||
    (q
      ? '<div class="empty"><h3>Nothing found</h3><p>No collection matches your search.</p></div>'
      : '<div class="empty"><h3>No collections yet</h3><p>Create a collection, then nest subcollections inside it. Every collection gets its own page.</p><button class="pr" data-act="kc-new" data-p="">＋ New collection</button></div>');
}

/* ---------- collections: detail page ---------- */
function rColPage() {
  const { m, byId } = colIdx(),
    n = m.get(CV.path.toLowerCase());
  if (!n) {
    CV.path = "";
    return rCols();
  }
  const path = n.path,
    meta = colMeta(path),
    st = colStat(n, byId),
    kids = colSort(n.kids, "name"),
    parts = path.split("/"),
    p = esc(path),
    descN = [...m.values()].filter((x) => x.key.startsWith(n.key + "/")).length;
  let acc = "";
  const crumbs = [`<button class="linkish" data-act="kc-open" data-p="">Collections</button>`]
    .concat(
      parts.slice(0, -1).map((seg) => {
        acc = acc ? acc + "/" + seg : seg;
        return `<button class="linkish" data-act="kc-open" data-p="${esc(acc)}">${esc(seg)}</button>`;
      }),
    )
    .join(" › ");
  const so = [
    ["added", "Sort by date added"],
    ["title", "Sort by title"],
    ["author", "Sort by author"],
    ["words", "Sort by words"],
    ["read", "Sort by last read"],
    ["score", "Sort by rating"],
    ["priority", "Sort by priority"],
  ];
  $("#app").innerHTML = `<div class="kc-crumb">${crumbs} › <span style="color:var(--fg)">${esc(colLeaf(path))}</span></div>
        <div class="hero cmp"><div style="display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap"><div style="min-width:0"><h1>${
    meta.icon ? esc(meta.icon) + " " : ""
  }${esc(colLeaf(path))}</h1>${meta.desc ? `<p>${esc(meta.desc)}</p>` : ""}</div><div class="bar" style="margin:0"><button class="pr" data-act="kc-addw" data-p="${p}">＋ Add works</button><button data-act="kc-tag" data-p="${p}">Add by tag</button><button data-act="kc-new" data-p="${p}">＋ Subcollection</button><button data-act="kc-edit" data-p="${p}">Edit</button></div></div></div>
        <div class="nums cmp">${num(n.direct.size, "directly inside")}${num(n.all.size, "works incl. subcollections")}${num(fmt(st.w), "words")}${num(st.pct + "%", "completed (" + st.done + ")")}${num(kids.length, "subcollections" + (descN > kids.length ? " · " + descN + " nested" : ""))}</div>
        ${
    kids.length
      ? `<h3>Subcollections</h3><div class="kc-grid">${kids
          .map((k) => {
            const ks = colStat(k, byId),
              km = colMeta(k.path);
            return `<div class="kc-card" data-act="kc-open" data-p="${esc(k.path)}" role="button" tabindex="0"><div class="kc-ct"><span class="kc-dot"${km.color ? ` style="background:${km.color}"` : ""}></span><b>${km.icon ? esc(km.icon) + " " : ""}${esc(colLeaf(k.path))}</b></div><div class="mu sm">${plural(k.all.size, "work")}${k.kids.length ? " · " + k.kids.length + " sub" : ""}</div>${
              km.desc ? `<div class="mu sm kc-cd">${esc(km.desc)}</div>` : ""
            }<span class="kc-bar" style="width:100%;margin-top:10px;display:block"><b style="width:${ks.pct}%"></b></span></div>`;
          })
          .join("")}</div>`
      : ""
  }
        <h3>Works <span class="mu sm" id="kcn2"></span></h3>
        <div class="search"><input data-cv="q" placeholder="Search in this collection" value="${esc(CV.q)}"><select data-cv="sort" aria-label="Sort works">${so
    .map(([v, l]) => `<option value="${v}"${CV.sort === v ? " selected" : ""}>${l}</option>`)
    .join("")}</select>${
    kids.length
      ? `<label class="kc-chk"><input type="checkbox" data-cv="sub"${CV.sub ? " checked" : ""}> Include subcollections</label>`
      : ""
  }<span class="seg">${["grid", "cards", "list", "compact"]
    .map((v) => `<button data-act="kc-view" data-v="${v}" class="${P.view === v ? "on" : ""}">${v}</button>`)
    .join("")}</span></div>
        <div id="kcw"></div>
        <div class="bar" style="margin-top:22px"><button data-act="kc-lib" data-p="${p}">Open in Library ↗</button><button data-act="kc-rand" data-p="${p}">Pick something to read</button></div>`;
  rColWorks();
}
function rColWorks() {
  const el = $("#kcw");
  if (!el) return;
  if (CV.sc) {
    const c = scById(CV.sc);
    if (!c) return;
    const q = CV.q.trim().toLowerCase(),
      a = scWorks(c)
        .filter((s) => !q || [s.title, s.author, s.fandom, s.ships, s.chars, s.tags, CT(s).join(" ")].join(" ").toLowerCase().includes(q))
        .sort(SO[CV.sort] || SO.added),
      cn = $("#kcn2");
    if (cn) cn.textContent = "· " + a.length;
    el.className = "list " + P.view;
    el.innerHTML = a.map(card).join("") || `<div class="empty"><h3>${q ? "Nothing matches" : "No works match these rules yet"}</h3><p>${q ? "Try a different search." : "Edit the rules to change what lands here."}</p></div>`;
    return;
  }
  const { m } = colIdx(),
    n = m.get(CV.path.toLowerCase());
  if (!n) return;
  const path = n.path,
    ids = CV.sub || !n.kids.length ? n.all : n.direct,
    q = CV.q.trim().toLowerCase(),
    a = S.filter(
      (s) =>
        ids.has(s.id) &&
        (!q ||
          [s.title, s.author, s.fandom, s.ships, s.chars, s.tags, CT(s).join(" ")]
            .join(" ")
            .toLowerCase()
            .includes(q)),
    ).sort(SO[CV.sort] || SO.added);
  const cn = $("#kcn2");
  if (cn) cn.textContent = "· " + a.length;
  el.className = "list " + P.view;
  el.innerHTML =
    a
      .map((s) => {
        const dir = n.direct.has(s.id),
          subs = (s.cols || []).map(colNorm).filter((c) => colIn(c, path) && c.toLowerCase() !== path.toLowerCase()),
          extra = `<div class="kc-rem">${
            dir ? `<button class="gh" data-act="kc-rm" data-p="${esc(path)}">✕ Remove from collection</button>` : ""
          }${subs
            .map(
              (c) =>
                `<button class="ch ct" data-act="kc-open" data-p="${esc(c)}">${esc(colLabel(c.slice(path.length + 1)))}</button>`,
            )
            .join("")}</div>`;
        return card(s).replace(/<\/article>\s*$/, () => extra + "</article>");
      })
      .join("") ||
    `<div class="empty"><h3>${q ? "Nothing matches" : "No works here yet"}</h3><p>${
      q ? "Try a different search." : "Add works from your library to this collection."
    }</p>${q ? "" : `<button class="pr" data-act="kc-addw" data-p="${esc(path)}">＋ Add works</button>`}</div>`;
}

/* ---------- collections: dialogs ---------- */
function colDlg(path, parent) {
  const ex = !!path,
    d = $("#dlg"),
    meta = ex ? colMeta(path) : {},
    { m } = colIdx(),
    cur = ex ? colParent(path) : colNorm(parent || "");
  const opts = [...m.values()]
    .map((n) => n.path)
    .filter((x) => !ex || !colIn(x, path))
    .sort(colCmp)
    .map(
      (x) =>
        `<option value="${esc(x)}"${x.toLowerCase() === cur.toLowerCase() ? " selected" : ""}>${esc("— ".repeat(colDepth(x)) + colLeaf(x))}</option>`,
    )
    .join("");
  dReset();
  d.className = "kcd";
  d.dataset.p = path || "";
  d.dataset.kc = meta.color || "";
  d.innerHTML = `<h2>${ex ? "Edit collection" : cur ? "New subcollection" : "New collection"}</h2>
        ${!ex && cur ? `<p class="sm mu">Inside ${esc(colLabel(cur))}</p>` : ""}
        <label>Name<input id="kcn" maxlength="60" value="${esc(ex ? colLeaf(path) : "")}" placeholder="Collection name" autocomplete="off"></label>
        <label>Parent collection<select id="kcp"><option value="">None (top level)</option>${opts}</select></label>
        <label>Description<textarea id="kcd" rows="3" placeholder="What belongs here? (optional)">${esc(meta.desc || "")}</textarea></label>
        <label>Icon (one emoji, optional)<input id="kci" maxlength="4" value="${esc(meta.icon || "")}" style="max-width:120px"></label>
        <label>Color</label>${kcSw(meta.color || "")}
        <label class="kc-chk" style="margin-top:16px"><input type="checkbox" id="kcpin"${meta.pin ? " checked" : ""}> Pin to the top of its level</label>
        <div class="bar" style="margin-top:18px"><button class="pr" data-act="kc-save">Save</button>${
    ex ? `<button class="dg" data-act="kc-del" data-p="${esc(path)}">Delete…</button>` : ""
  }<button data-act="cl">Cancel</button></div>`;
  d.showModal();
  focusDlg(d);
}
async function colSaveDlg() {
  const d = $("#dlg"),
    old = d.dataset.p || "",
    name = colNorm($("#kcn").value),
    par = $("#kcp").value;
  if (!name) {
    toast("Give the collection a name");
    return;
  }
  const np = colNorm((par ? par + "/" : "") + name),
    { m } = colIdx();
  if (old) {
    if (colIn(np, old) && np.toLowerCase() !== old.toLowerCase()) {
      toast("A collection can’t be moved inside itself");
      return;
    }
    if (np !== old) {
      const exists = np.toLowerCase() !== old.toLowerCase() && m.has(np.toLowerCase());
      if (exists && !confirm("“" + colLabel(np) + "” already exists. Merge “" + colLabel(old) + "” into it?")) return;
      await colRewrite((c) => (colIn(c, old) ? np + c.slice(old.length) : c));
    }
  } else if (m.has(np.toLowerCase())) {
    toast("That collection already exists");
  } else {
    P.cols = [...(P.cols || []), np];
  }
  const k = np.toLowerCase();
  P.colMeta = P.colMeta || {};
  const meta = {
    ...(P.colMeta[k] || {}),
    desc: $("#kcd").value.trim(),
    icon: $("#kci").value.trim(),
    color: d.dataset.kc || "",
    pin: $("#kcpin").checked,
  };
  if (!old && !meta.created) meta.created = Date.now();
  Object.keys(meta).forEach((x) => (meta[x] === "" || meta[x] === false) && delete meta[x]);
  if (Object.keys(meta).length) P.colMeta[k] = meta;
  else delete P.colMeta[k];
  await sp();
  d.close();
  if (CV.path && old && colIn(CV.path, old)) CV.path = np + CV.path.slice(old.length);
  let acc = "";
  colParent(np)
    .split("/")
    .filter(Boolean)
    .forEach((seg) => {
      acc = acc ? acc + "/" + seg : seg;
      CL.open.add(acc.toLowerCase());
    });
  if (tab === "col") rCols();
  toast(old ? "Collection updated" : "Collection created");
}
function colDelDlg(path) {
  const { m } = colIdx(),
    n = m.get(path.toLowerCase());
  if (!n) return;
  const subs = [...m.values()].filter((x) => x.key.startsWith(n.key + "/")).length,
    d = $("#dlg");
  dReset();
  d.className = "kcd";
  d.innerHTML = `<h2>Delete collection</h2><p>“${esc(colLabel(path))}” has ${plural(n.direct.size, "work")}${
    subs ? " and " + plural(subs, "nested subcollection") : ""
  }. Your works are never deleted, only their place in the collection.</p><div class="bar" style="margin-top:16px">${
    subs
      ? `<button class="dg" data-act="kc-delgo" data-p="${esc(path)}" data-v="keep">Delete only this one (subcollections move up)</button><button class="dg" data-act="kc-delgo" data-p="${esc(path)}" data-v="all">Delete with all subcollections</button>`
      : `<button class="dg" data-act="kc-delgo" data-p="${esc(path)}" data-v="all">Delete collection</button>`
  }<button data-act="cl">Cancel</button></div>`;
  if (!d.open) d.showModal();
  focusDlg(d);
}
async function colDelete(path, mode) {
  const par = colParent(path);
  await colRewrite(
    mode === "keep"
      ? (c) => {
          if (!colIn(c, path)) return c;
          if (c.length === path.length) return par;
          const rest = c.slice(path.length + 1);
          return par ? par + "/" + rest : rest;
        }
      : (c) => (colIn(c, path) ? "" : c),
  );
  $("#dlg").close();
  if (CV.path && colIn(CV.path, path)) CV.path = par;
  if (tab === "col") rCols();
  toast("Collection deleted");
}
function colAddDlg(path) {
  KW = { path, q: "", sel: new Set() };
  const d = $("#dlg");
  dReset();
  d.className = "kcd";
  d.innerHTML = `<h2>Add works</h2><p class="sm mu">to ${esc(colLabel(path))}</p><input data-kwq placeholder="Search your library" autocomplete="off" style="width:100%"><div id="kwl" class="kc-pick"></div><div class="bar" style="margin-top:14px"><button class="pr" data-act="kc-addgo">Add selected (<span id="kwn">0</span>)</button><button data-act="cl">Cancel</button></div>`;
  d.showModal();
  focusDlg(d);
  rKwl();
}
function rKwl() {
  const e = $("#kwl");
  if (!e || !KW) return;
  const q = KW.q.trim().toLowerCase(),
    pl = KW.path.toLowerCase(),
    all = S.filter(
      (s) =>
        !(s.cols || []).some((c) => colNorm(c).toLowerCase() === pl) &&
        (!q || [s.title, s.author, s.fandom, s.series].join(" ").toLowerCase().includes(q)),
    ).sort(SO.added),
    a = all.slice(0, 80);
  e.innerHTML =
    a
      .map(
        (s) =>
          `<label class="kc-pr"><input type="checkbox" data-kw="${s.id}"${KW.sel.has(s.id) ? " checked" : ""}><span><b>${esc(s.title || "Untitled")}</b><br><span class="mu sm">${esc(s.author || "Unknown author")}${s.words ? " · " + fmt(s.words) + " words" : ""}</span></span></label>`,
      )
      .join("") +
    (all.length > a.length ? `<p class="sm mu" style="padding:8px 6px;margin:0">Showing ${a.length} of ${all.length}. Search to narrow down.</p>` : "") ||
    '<p class="sm mu" style="padding:8px 6px;margin:0">No works to add.</p>';
}

/* ---------- sort works into a collection by tag ---------- */
let KS = null;
const ktsMatch = () => {
  if (!KS || !KS.tag) return [];
  const t = KS.tag.toLowerCase(),
    K = TK[KS.kind];
  return S.filter((s) => !s.arch && K.get(s).some((x) => String(x).trim().toLowerCase() === t));
};
function ktsCount() {
  const n = KS ? KS.sel.size : 0,
    mv = $("#ktmv") && $("#ktmv").checked,
    b = $("#ktgo"),
    c = $("#ktn");
  if (b) {
    b.textContent = n ? (mv ? "Move " : "Add ") + plural(n, "work") : mv ? "Move works" : "Add works";
    b.disabled = !n;
  }
  if (c) c.textContent = `${ktsMatch().length} with this tag · ${n} selected`;
}
function rKts(reset) {
  const e = $("#ktw");
  if (!e || !KS) return;
  const pl = KS.path.toLowerCase(),
    a = ktsMatch(),
    inC = (s) => (s.cols || []).some((c) => colNorm(c).toLowerCase() === pl);
  if (reset) KS.sel = new Set(a.filter((s) => !inC(s)).map((s) => s.id));
  e.innerHTML =
    a
      .map((s) => {
        const has = inC(s);
        return `<label class="kc-pr"><input type="checkbox" data-ks="${s.id}"${has ? " disabled" : KS.sel.has(s.id) ? " checked" : ""}><span><b>${esc(s.title || "Untitled")}</b><br><span class="mu sm">${esc(s.author || "Unknown author")}${has ? " · already in this collection" : ""}</span></span></label>`;
      })
      .join("") ||
    `<p class="sm mu" style="padding:8px 6px;margin:0">${KS.tag ? "No works have this tag." : "Choose a tag to see the matching works."}</p>`;
  ktsCount();
}
function ktsDlg(path, kind, tag) {
  const { m } = colIdx();
  if (!m.size) return toast("Create a collection first");
  KS = { path: path || "", kind: TK[kind] ? kind : "my", tag: tag || "", sel: new Set() };
  const d = $("#dlg"),
    paths = [...m.values()].map((n) => n.path).sort(colCmp);
  if (!KS.path) KS.path = paths[0];
  dReset();
  d.className = "kcd";
  d.innerHTML = `<h2>Sort works by tag</h2><p class="sm mu">Pick a tag and a collection. Every work with that tag is selected; untick the ones you want to leave out.</p>
        <label>Collection<select id="ktc">${paths.map((x) => `<option value="${esc(x)}"${x.toLowerCase() === KS.path.toLowerCase() ? " selected" : ""}>${esc("— ".repeat(colDepth(x)) + colLeaf(x))}</option>`).join("")}</select></label>
        <label>Tag type<select id="ktk">${Object.keys(TK).map((k) => `<option value="${k}"${k === KS.kind ? " selected" : ""}>${TK[k].l}</option>`).join("")}</select></label>
        <label>Tag<input id="ktv" list="ktl" value="${esc(KS.tag)}" placeholder="Start typing a tag" autocomplete="off"><datalist id="ktl"></datalist></label>
        <div class="bar" style="margin:14px 0 6px"><span class="sm mu" id="ktn"></span><span style="flex:1"></span><button class="gh" data-act="kc-tall">Select all</button><button class="gh" data-act="kc-tnone">None</button></div>
        <div id="ktw" class="kc-pick"></div>
        <label class="kc-chk" style="margin-top:12px"><input type="checkbox" id="ktmv"> Move instead of add (remove them from their other collections)</label>
        <div class="bar" style="margin-top:14px"><button class="pr" id="ktgo" data-act="kc-tgo">Add works</button><button data-act="cl">Cancel</button></div>`;
  const fillTags = () => {
    const idx = [...tgIdx(KS.kind).values()].sort((a, b) => b.ids.size - a.ids.size).slice(0, 300);
    $("#ktl").innerHTML = idx.map((e) => `<option value="${esc(e.name)}"></option>`).join("");
  };
  $("#ktc").onchange = () => {
    KS.path = $("#ktc").value;
    rKts(true);
  };
  $("#ktk").onchange = () => {
    KS.kind = $("#ktk").value;
    fillTags();
    rKts(true);
  };
  $("#ktv").oninput = () => {
    KS.tag = $("#ktv").value.trim();
    rKts(true);
  };
  $("#ktmv").onchange = ktsCount;
  $("#ktw").onchange = (e) => {
    const id = e.target.dataset.ks;
    if (!id) return;
    e.target.checked ? KS.sel.add(id) : KS.sel.delete(id);
    ktsCount();
  };
  d.showModal();
  focusDlg(d);
  fillTags();
  rKts(true);
}

/* ---------- tag manager ---------- */
const TK = {
  my: { l: "My tags", get: (s) => CT(s), set: (s, a) => (s.ctags = a) },
  tags: { l: "Work tags", get: (s) => L(s.tags), set: (s, a) => (s.tags = a.join(", ")) },
  ships: { l: "Relationships", get: (s) => L(s.ships), set: (s, a) => (s.ships = a.join(", ")) },
  chars: { l: "Characters", get: (s) => L(s.chars), set: (s, a) => (s.chars = a.join(", ")) },
  fandom: { l: "Fandoms", get: (s) => L(s.fandom), set: (s, a) => (s.fandom = a.join(", ")) },
};
const tgClean = (v) => String(v || "").replace(/,+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80),
  tgMeta = (k, n) => (P.tagMeta || {})[k + "|" + String(n).toLowerCase()] || {},
  tagColor = (k, n) => tgMeta(k, n).color || "";
function tgIdx(kind) {
  const m = new Map(),
    K = TK[kind];
  const add = (n, id) => {
    const t = String(n).trim();
    if (!t) return;
    const k = t.toLowerCase();
    let e = m.get(k);
    if (!e) m.set(k, (e = { name: t, key: k, ids: new Set() }));
    if (id) e.ids.add(id);
  };
  if (kind === "my") (P.ctDef || []).forEach((t) => add(t));
  S.forEach((s) => K.get(s).forEach((t) => add(t, s.id)));
  return m;
}
async function tgRewrite(kind, fn) {
  const K = TK[kind];
  let n = 0;
  const fix = (arr) => {
    const seen = new Set(),
      out = [];
    for (const t of arr || []) {
      const r = fn(t);
      if (r) {
        const k = r.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          out.push(r);
        }
      }
    }
    return out;
  };
  for (const s of S) {
    const a = K.get(s);
    if (!a.length) continue;
    const out = fix(a);
    if (JSON.stringify(out) !== JSON.stringify(a)) {
      K.set(s, out);
      try {
        await save(s);
      } catch (e) {}
      n++;
    }
  }
  if (kind === "my") P.ctDef = fix(P.ctDef);
  const mp = P.tagMeta || {},
    nm = {},
    pre = kind + "|",
    mine = Object.keys(mp).filter((k) => k.startsWith(pre));
  Object.keys(mp).forEach((k) => {
    if (!k.startsWith(pre)) nm[k] = mp[k];
  });
  mine.forEach((k) => {
    const t = k.slice(pre.length),
      r = fn(t);
    if (r && r.toLowerCase() === t) nm[k] = mp[k];
  });
  mine.forEach((k) => {
    const t = k.slice(pre.length),
      r = fn(t);
    if (r && r.toLowerCase() !== t) {
      const nk = pre + r.toLowerCase();
      nm[nk] = { ...mp[k], ...(nm[nk] || {}) };
    }
  });
  P.tagMeta = nm;
  await sp();
  return n;
}
async function tgCopyMy(kind, names) {
  const set = new Set(names.map((x) => x.toLowerCase()));
  let n = 0;
  for (const s of S) {
    const hit = TK[kind].get(s).filter((t) => set.has(t.toLowerCase()));
    if (!hit.length) continue;
    const cur = CT(s),
      have = new Set(cur.map((x) => x.toLowerCase())),
      add = hit.filter((t) => !have.has(t.toLowerCase()));
    if (add.length) {
      s.ctags = cur.concat(add);
      await save(s);
      n++;
    }
  }
  toast(n ? "Copied to My tags on " + plural(n, "work") : "Those tags are already in My tags");
}
const tgSort = (a, mode) => {
  const pin = (e) => (tgMeta(TG.kind, e.name).pin ? 1 : 0);
  return a.slice().sort((x, y) => {
    if (pin(x) !== pin(y)) return pin(y) - pin(x);
    if (mode === "most") return y.ids.size - x.ids.size || x.name.localeCompare(y.name);
    if (mode === "least") return x.ids.size - y.ids.size || x.name.localeCompare(y.name);
    return x.name.localeCompare(y.name);
  });
};
function rTags() {
  $("#app").innerHTML = `<div class="hero cmp"><h1>Tags</h1></div>
        <div class="seg tgk-seg">${Object.keys(TK).map((k) => `<button data-act="kt-kind" data-v="${k}" class="${TG.kind === k ? "on" : ""}">${TK[k].l}</button>`).join("")}</div>
        <div class="tgbar"><input data-tq="q" placeholder="Search tags" value="${esc(TG.q)}"><select data-tq="sort" aria-label="Sort tags">${[["name", "A to Z"], ["most", "Most used"], ["least", "Least used"]].map(([v, l]) => `<option value="${v}"${TG.sort === v ? " selected" : ""}>${l}</option>`).join("")}</select><select data-tq="only" aria-label="Filter tags">${[["", "All"], ["unused", "Unused"], ["once", "Used once"], ["pinned", "Pinned"], ["grouped", "In a group"], ["colored", "With a color"]].map(([v, l]) => `<option value="${v}"${TG.only === v ? " selected" : ""}>${l}</option>`).join("")}</select><button type="button" class="${TG.pick ? "pr" : ""}" data-act="kt-pick">${TG.pick ? "Done" : "Select"}</button></div>
        <div class="tgsub"><span class="sm mu" id="tgn"></span><span class="sp"></span><label class="kc-chk sm"><input type="checkbox" data-tq="grp"${TG.grp ? " checked" : ""}> Group</label>${TG.kind === "my" ? '<input id="tgnew" class="tgnew" placeholder="＋ New tag" maxlength="80" autocomplete="off"><button class="gh" data-act="kt-new">Add</button>' : ""}</div>
        <div id="tgb"></div><div id="tgl"></div><div id="tgc"></div>`;
  rTagList(true);
}
function rTagBulk() {
  const b = $("#tgb");
  if (!b) return;
  if (!TG.pick) {
    b.innerHTML = "";
    return;
  }
  const n = TG.sel.size,
    d = n ? "" : " disabled";
  b.innerHTML = `<div class="bar kt-bulk"><span class="sm">${n ? `<b>${n}</b> selected` : "Tap tags to select them"}</span><button data-act="kt-selall">All shown</button><button data-act="kt-bulk" data-v="merge"${n < 2 ? " disabled" : ""}>Merge</button><button data-act="kt-bulk" data-v="group"${d}>Group</button><button data-act="kt-bulk" data-v="color"${d}>Color</button>${TG.kind !== "my" ? `<button data-act="kt-bulk" data-v="copy"${d}>To My tags</button>` : ""}<button data-act="kt-bulk" data-v="del" class="dg"${d}>Delete</button></div>`;
}
function rTagList(full) {
  const kind = TG.kind,
    idx = tgIdx(kind),
    q = TG.q.trim().toLowerCase();
  let a = [...idx.values()];
  const uses = a.reduce((n, e) => n + e.ids.size, 0);
  $("#tgn").textContent = `${plural(a.length, "tag")} · ${fmt(uses)} uses`;
  const tc = $("#tgcnt");
  if (tc) tc.textContent = `${TK[kind].l} · ${plural(a.length, "tag")}`;
  a = a.filter((e) => {
    const mt = tgMeta(kind, e.name);
    if (q && !(e.name.toLowerCase().includes(q) || (mt.group || "").toLowerCase().includes(q) || (mt.desc || "").toLowerCase().includes(q)))
      return false;
    if (TG.only === "unused") return !e.ids.size;
    if (TG.only === "once") return e.ids.size === 1;
    if (TG.only === "pinned") return !!mt.pin;
    if (TG.only === "grouped") return !!mt.group;
    if (TG.only === "colored") return !!mt.color;
    return true;
  });
  a = tgSort(a, TG.sort);
  const total = a.length,
    vis = a.slice(0, TG.lim);
  TG.shown = vis.map((e) => e.key);
  const row = (e) => {
    const mt = tgMeta(kind, e.name),
      on = TG.sel.has(e.key);
    return `<button type="button" class="tgp${on ? " sel" : ""}${mt.pin ? " pin" : ""}" data-kd="${kind}" data-v="${esc(e.name)}" data-act="${TG.pick ? "kt-tog" : "kt-edit"}"${mt.desc ? ` title="${esc(mt.desc)}"` : ""}${TG.pick ? ` role="checkbox" aria-checked="${on}"` : ""}>${TG.pick ? '<span class="tgk"></span>' : ""}${mt.color ? `<span class="kc-dot" style="background:${mt.color}"></span>` : ""}<span class="tgp-n">${esc(e.name)}</span>${e.ids.size > 1 ? `<span class="tgp-c">${e.ids.size}</span>` : ""}</button>`;
  };
  let h = "";
  if (TG.grp) {
    const g = new Map();
    vis.forEach((e) => {
      const k = tgMeta(kind, e.name).group || "";
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(e);
    });
    const keys = [...g.keys()].sort((x, y) => (!x - !y) * -1 || x.localeCompare(y));
    const named = keys.filter(Boolean),
      multi = named.length > 0;
    h = (multi ? named.concat(g.has("") ? [""] : []) : keys)
      .map(
        (k) =>
          (multi ? `<h4 class="kt-gh">${esc(k || "Ungrouped")} <span class="mu sm">${g.get(k).length}</span></h4>` : "") +
          '<div class="tgw">' + g.get(k).map(row).join("") + "</div>",
      )
      .join("");
  } else h = '<div class="tgw">' + vis.map(row).join("") + "</div>";
  $("#tgl").innerHTML =
    (h ||
      `<div class="empty"><h3>${q || TG.only ? "No tags match" : "No tags yet"}</h3><p>${
        q || TG.only
          ? "Try a different search or filter."
          : kind === "my"
            ? "Create a tag above, or add My tags to a work from its details."
            : "Tags appear here as you import or add works."
      }</p></div>`) +
    (total > vis.length ? `<div class="bar" style="margin-top:12px"><button data-act="kt-more">Show more (${total - vis.length} left)</button></div>` : "");
  rTagBulk();
  if (full) rTagClean(idx);
}
function rTagClean(idx) {
  const e = $("#tgc");
  if (!e) return;
  idx = idx || tgIdx(TG.kind);
  const g = new Map();
  idx.forEach((t) => {
    const k = nrm(t.name);
    if (!k) return;
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(t);
  });
  TG.sim = [...g.values()].filter((x) => x.length > 1).map((x) => x.sort((a, b) => b.ids.size - a.ids.size));
  const unused = TG.kind === "my" ? [...idx.values()].filter((t) => !t.ids.size) : [];
  if (!TG.sim.length && !unused.length) {
    e.innerHTML = "";
    return;
  }
  e.innerHTML = `<h3>Cleanup</h3>${
    TG.sim.length
      ? `<p class="sm mu">These tags look like the same thing written differently (case, spaces or punctuation).</p>${TG.sim
          .map(
            (x, i) =>
              `<div class="kt-row"><span class="kt-nm">${x.map((t) => `<span class="ch">${esc(t.name)} · ${t.ids.size}</span>`).join(" ")}</span><span class="sp"></span><button class="gh" data-act="kt-sim" data-v="${i}">Merge into “${esc(x[0].name)}”</button></div>`,
          )
          .join("")}`
      : ""
  }${
    unused.length
      ? `<div class="kt-row"><span class="kt-nm">${plural(unused.length, "unused tag")}</span><span class="sp"></span><button class="gh dg" data-act="kt-purge">Delete unused</button></div>`
      : ""
  }`;
}
function tgDlg(kind, name) {
  const e = tgIdx(kind).get(name.toLowerCase()),
    mt = tgMeta(kind, name),
    d = $("#dlg"),
    groups = [...new Set(Object.values(P.tagMeta || {}).map((x) => x.group).filter(Boolean))].sort();
  dReset();
  d.className = "kcd";
  d.dataset.k = kind;
  d.dataset.n = name;
  d.dataset.kc = mt.color || "";
  d.innerHTML = `<h2>Edit tag</h2><p class="sm mu">${TK[kind].l} · used in ${plural(e ? e.ids.size : 0, "work")}</p>
        <label>Name<input id="ktn" maxlength="80" value="${esc(name)}"></label>
        <label>Group<input id="ktg" list="ktgl" value="${esc(mt.group || "")}" placeholder="e.g. Tropes, Moods"><datalist id="ktgl">${groups.map((g) => `<option value="${esc(g)}">`).join("")}</datalist></label>
        <label>Note<textarea id="ktd" rows="2" placeholder="What does this tag mean to you? (optional)">${esc(mt.desc || "")}</textarea></label>
        <label>Color</label>${kcSw(mt.color || "")}
        <label class="kc-chk" style="margin-top:16px"><input type="checkbox" id="ktp"${mt.pin ? " checked" : ""}> Pin to the top</label>
        <p class="sm mu">Renaming to a tag that already exists merges the two.</p>
        <div class="bar" style="margin-top:14px"><button class="pr" data-act="kt-save">Save</button><button data-act="kt-view">View works</button><button data-act="kt-tocol">To collection</button>${
    kind !== "my" ? '<button data-act="kt-copy">Copy to My tags</button>' : ""
  }<button class="dg" data-act="kt-del">Delete</button><button data-act="cl">Cancel</button></div>`;
  d.showModal();
  focusDlg(d);
}
function tgBulkDlg(op) {
  const idx = tgIdx(TG.kind),
    items = [...TG.sel].map((k) => idx.get(k)).filter(Boolean).sort((a, b) => b.ids.size - a.ids.size),
    d = $("#dlg"),
    groups = [...new Set(Object.values(P.tagMeta || {}).map((x) => x.group).filter(Boolean))].sort();
  dReset();
  d.className = "kcd";
  d.dataset.op = op;
  d.dataset.kc = "";
  d.innerHTML =
    op === "merge"
      ? `<h2>Merge tags</h2><p class="sm mu">${items.length} tags become one. Each work keeps a single copy.</p><label>Merge into<input id="ktm" list="ktml" value="${esc(items[0] ? items[0].name : "")}"><datalist id="ktml">${items.map((t) => `<option value="${esc(t.name)}">`).join("")}</datalist></label><div class="bar" style="margin-top:16px"><button class="pr" data-act="kt-bulkgo">Merge</button><button data-act="cl">Cancel</button></div>`
      : op === "group"
        ? `<h2>Set group</h2><p class="sm mu">${items.length} tags. Leave empty to remove the group.</p><label>Group<input id="ktg" list="ktgl" placeholder="e.g. Tropes"><datalist id="ktgl">${groups.map((g) => `<option value="${esc(g)}">`).join("")}</datalist></label><div class="bar" style="margin-top:16px"><button class="pr" data-act="kt-bulkgo">Apply</button><button data-act="cl">Cancel</button></div>`
        : `<h2>Set color</h2><p class="sm mu">${items.length} tags.</p>${kcSw("")}<div class="bar" style="margin-top:16px"><button class="pr" data-act="kt-bulkgo">Apply</button><button data-act="cl">Cancel</button></div>`;
  d.showModal();
  focusDlg(d);
}
async function tgSetMeta(kind, names, patch) {
  P.tagMeta = P.tagMeta || {};
  names.forEach((n) => {
    const k = kind + "|" + n.toLowerCase(),
      mt = { ...(P.tagMeta[k] || {}), ...patch };
    Object.keys(mt).forEach((x) => (mt[x] === "" || mt[x] === false) && delete mt[x]);
    if (Object.keys(mt).length) P.tagMeta[k] = mt;
    else delete P.tagMeta[k];
  });
  await sp();
}

/* ---------- actions for both pages ---------- */
async function kAct(a, b) {
  const p = b.dataset.p || "",
    v = b.dataset.v || "",
    dg = $("#dlg"),
    rw = b.closest("[data-kd]"),
    kind = rw ? rw.dataset.kd : dg.dataset.k || TG.kind,
    name = rw ? rw.dataset.v : dg.dataset.n || "";
  switch (a) {
    case "kc-vw":
      CL.view = v;
      rCols();
      break;
    case "kc-tag":
      ktsDlg(p, rw ? kind : "my", rw ? name : "");
      break;
    case "kc-tall":
      if (KS) rKts(true);
      break;
    case "kc-tnone":
      if (KS) {
        KS.sel.clear();
        rKts();
      }
      break;
    case "kc-tgo": {
      if (!KS || !KS.sel.size) break;
      const mv = $("#ktmv").checked,
        pl = KS.path.toLowerCase(),
        nm = colLabel(KS.path);
      let n = 0;
      for (const id of KS.sel) {
        const s = S.find((x) => x.id === id);
        if (!s) continue;
        s.cols = mv ? [KS.path] : [...(s.cols || []).filter((c) => colNorm(c).toLowerCase() !== pl), KS.path];
        await save(s);
        n++;
      }
      dg.close();
      KS = null;
      if (tab === "col") rCols();
      else if (tab === "tg") rTags();
      toast(`${mv ? "Moved" : "Added"} ${plural(n, "work")} to ${nm}`);
      break;
    }
    case "kc-open":
      CV.sc = "";
      CV.path = p;
      CV.q = "";
      CV.sort = CV.sort || "added";
      if (tab !== "col") go("col");
      else rCols();
      scrollTo(0, 0);
      break;
    case "kc-tog": {
      const k = p.toLowerCase();
      CL.open.has(k) ? CL.open.delete(k) : CL.open.add(k);
      rColTree();
      break;
    }
    case "kc-exp":
      if (v === "1") colIdx().m.forEach((n) => n.kids.length && CL.open.add(n.key));
      else CL.open.clear();
      rColTree();
      break;
    case "kc-new":
      colDlg("", p);
      break;
    case "kc-edit":
      colDlg(p);
      break;
    case "kc-sw":
      dg.dataset.kc = v;
      dg.querySelectorAll(".kc-sw button").forEach((x) => x.classList.toggle("on", x.dataset.v === v));
      break;
    case "kc-save":
      await colSaveDlg();
      break;
    case "kc-del":
      colDelDlg(p);
      break;
    case "kc-delgo":
      await colDelete(p, v);
      break;
    case "kc-lib":
      F = newF();
      F.col = p;
      go("lib");
      break;
    case "kc-view":
      P.view = v;
      P.viewSet = 1;
      sp();
      CV.sc ? rScPage() : rColPage();
      break;
    case "kc-addw":
      colAddDlg(p);
      break;
    case "kc-addgo": {
      if (!KW) break;
      let n = 0;
      for (const id of KW.sel) {
        const s = S.find((x) => x.id === id);
        if (!s) continue;
        s.cols = [...(s.cols || []), KW.path];
        await save(s);
        n++;
      }
      dg.close();
      KW = null;
      if (tab === "col") rCols();
      toast(n ? "Added " + plural(n, "work") : "Nothing selected");
      break;
    }
    case "kc-rm": {
      const s = S.find((x) => x.id === (b.closest("[data-id]") || {}).dataset?.id);
      if (!s) break;
      s.cols = (s.cols || []).filter((c) => colNorm(c).toLowerCase() !== p.toLowerCase());
      await save(s);
      rColPage();
      break;
    }
    case "kc-rand": {
      const n = colIdx().m.get(p.toLowerCase()),
        pool = n ? S.filter((s) => n.all.has(s.id) && ["To Read", "Potential Reading"].includes(s.status) && !s.arch) : [];
      if (!pool.length) toast("Nothing unread in this collection");
      else openInfo(pool[Math.floor(Math.random() * pool.length)].id);
      break;
    }
    /* ---- tags ---- */
    case "kt-kind":
      TG.kind = v;
      TG.sel.clear();
      TG.lim = 150;
      rTags();
      break;
    case "kt-more":
      TG.lim += 150;
      rTagList();
      break;
    case "kt-new": {
      const el = $("#tgnew"),
        t = tgClean(el && el.value);
      if (!t) break;
      if (tgIdx("my").has(t.toLowerCase())) toast("That tag already exists");
      else {
        P.ctDef = [...(P.ctDef || []), t];
        await sp();
        toast("Tag created");
      }
      rTags();
      const e2 = $("#tgnew");
      if (e2) e2.focus();
      break;
    }
    case "kt-view":
      F = newF();
      F.inc = [name];
      if (dg.open) dg.close();
      go("lib");
      break;
    case "kt-edit":
      tgDlg(kind, name);
      break;
    case "kt-pick":
      TG.pick = !TG.pick;
      if (!TG.pick) TG.sel.clear();
      rTags();
      break;
    case "kt-tog": {
      const key = name.toLowerCase();
      TG.sel.has(key) ? TG.sel.delete(key) : TG.sel.add(key);
      b.classList.toggle("sel", TG.sel.has(key));
      b.setAttribute("aria-checked", TG.sel.has(key));
      rTagBulk();
      break;
    }
    case "kt-tocol": {
      const k = dg.dataset.k,
        n = dg.dataset.n;
      if (dg.open) dg.close();
      ktsDlg("", k, n);
      break;
    }
    case "kt-save": {
      const old = dg.dataset.n,
        k = dg.dataset.k,
        nw = tgClean($("#ktn").value) || old;
      if (nw !== old) {
        const ex = nw.toLowerCase() !== old.toLowerCase() && tgIdx(k).has(nw.toLowerCase());
        if (ex && !confirm("“" + nw + "” already exists. Merge “" + old + "” into it?")) break;
        await tgRewrite(k, (t) => (t.toLowerCase() === old.toLowerCase() ? nw : t));
      }
      await tgSetMeta(k, [nw], {
        group: $("#ktg").value.trim(),
        desc: $("#ktd").value.trim(),
        color: dg.dataset.kc || "",
        pin: $("#ktp").checked,
      });
      dg.close();
      TG.sel.clear();
      if (tab === "tg") rTags();
      toast("Tag updated");
      break;
    }
    case "kt-del": {
      const e = tgIdx(kind).get(name.toLowerCase()),
        n = e ? e.ids.size : 0;
      if (!confirm("Delete the tag “" + name + "”" + (n ? " from " + plural(n, "work") : "") + "? The works are kept.")) break;
      await tgRewrite(kind, (t) => (t.toLowerCase() === name.toLowerCase() ? "" : t));
      if (dg.open) dg.close();
      TG.sel.delete(name.toLowerCase());
      if (tab === "tg") rTags();
      toast("Tag deleted");
      break;
    }
    case "kt-copy":
      await tgCopyMy(kind, [name]);
      if (dg.open) dg.close();
      break;
    case "kt-selall":
      TG.shown.forEach((k) => TG.sel.add(k));
      rTagList();
      break;
    case "kt-selnone":
      TG.sel.clear();
      rTagList();
      break;
    case "kt-bulk": {
      if (!TG.sel.size) break;
      if (v === "copy") {
        const idx = tgIdx(TG.kind);
        await tgCopyMy(TG.kind, [...TG.sel].map((k) => (idx.get(k) || {}).name).filter(Boolean));
      } else if (v === "del") {
        if (!confirm("Delete " + plural(TG.sel.size, "tag") + " from every work? The works are kept.")) break;
        const set = new Set(TG.sel);
        await tgRewrite(TG.kind, (t) => (set.has(t.toLowerCase()) ? "" : t));
        TG.sel.clear();
        rTags();
        toast("Tags deleted");
      } else tgBulkDlg(v);
      break;
    }
    case "kt-bulkgo": {
      const op = dg.dataset.op,
        idx = tgIdx(TG.kind),
        names = [...TG.sel].map((k) => (idx.get(k) || {}).name).filter(Boolean);
      if (op === "merge") {
        const tg = tgClean($("#ktm").value);
        if (!tg) {
          toast("Choose a name to merge into");
          break;
        }
        const set = new Set(names.map((x) => x.toLowerCase()));
        await tgRewrite(TG.kind, (t) => (set.has(t.toLowerCase()) ? tg : t));
        toast("Merged into “" + tg + "”");
      } else if (op === "group") {
        await tgSetMeta(TG.kind, names, { group: $("#ktg").value.trim() });
        toast("Group updated");
      } else {
        await tgSetMeta(TG.kind, names, { color: dg.dataset.kc || "" });
        toast("Color updated");
      }
      dg.close();
      TG.sel.clear();
      rTags();
      break;
    }
    case "kt-sim": {
      const g = TG.sim[+v];
      if (!g) break;
      const set = new Set(g.map((t) => t.key)),
        target = g[0].name;
      await tgRewrite(TG.kind, (t) => (set.has(t.toLowerCase()) ? target : t));
      rTags();
      toast("Merged into “" + target + "”");
      break;
    }
    case "kt-purge": {
      const idx = tgIdx("my"),
        un = new Set([...idx.values()].filter((t) => !t.ids.size).map((t) => t.key));
      if (!un.size || !confirm("Delete " + plural(un.size, "unused tag") + "?")) break;
      await tgRewrite("my", (t) => (un.has(t.toLowerCase()) ? "" : t));
      rTags();
      toast("Unused tags deleted");
      break;
    }
  }
}
document.addEventListener("input", (e) => {
  const t = e.target,
    d = t.dataset || {};
  if (d.cq !== undefined) {
    CL[d.cq] = t.value;
    rColTree();
  } else if (d.cv !== undefined) {
    CV[d.cv] = t.type === "checkbox" ? t.checked : t.value;
    rColWorks();
  } else if (d.kwq !== undefined && KW) {
    KW.q = t.value;
    rKwl();
  } else if (d.kw !== undefined && KW) {
    t.checked ? KW.sel.add(d.kw) : KW.sel.delete(d.kw);
    const n = $("#kwn");
    if (n) n.textContent = KW.sel.size;
  } else if (d.tq !== undefined) {
    TG[d.tq] = t.type === "checkbox" ? t.checked : t.value;
    TG.lim = 150;
    rTagList();
  } else if (d.tsel !== undefined) {
    t.checked ? TG.sel.add(d.tsel) : TG.sel.delete(d.tsel);
    const r = t.closest(".kt-row");
    if (r) r.classList.toggle("sel", t.checked);
    rTagBulk();
  }
});
document.addEventListener("keydown", (e) => {
  const t = e.target;
  if (e.key === "Enter" && t.id === "tgnew") {
    e.preventDefault();
    kAct("kt-new", t);
  } else if (e.key === "Enter" && t.id === "kcn") {
    e.preventDefault();
    kAct("kc-save", t);
  } else if ((e.key === "Enter" || e.key === " ") && t.classList && t.classList.contains("kc-card")) {
    e.preventDefault();
    t.click();
  }
});
