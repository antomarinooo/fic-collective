/* Reading suggestions and discovery */
/* ---------- suggestions ---------- */
function sugH() {
  const sp_ = (v) => String(v || "").split(/\s*[,;]\s*/).map((x) => x.trim()).filter(Boolean),
    KS = [["author", 3, "Author"], ["fandom", 2, "Fandom"], ["ships", 2.5, "Relationship"], ["chars", 1.5, "Character"], ["tags", 1, "Tag"]],
    feats = (w) => KS.flatMap(([k, , lb]) => (k === "author" ? (w.author ? [[k, String(w.author).toLowerCase(), w.author]] : []) : sp_(w[k]).map((v) => [k, v.toLowerCase(), v]))),
    wt = (w) => {
      const sc = w.score || 0;
      if (sc && sc <= 2.5) return 0;
      return (w.status === "Completed" ? 0.4 : 0) + (w.fav ? 0.6 : 0) + (sc >= 4 ? (sc - 3) * 0.5 : 0);
    },
    seeds = S.filter((w) => wt(w) > 0),
    isSeed = new Set(seeds.map((w) => w.id));
  if (seeds.length < 3) return '<p class="mu sm">Complete, favorite or rate (4★ and up) a few works and suggestions will appear here.</p>';
  const df = new Map(),
    prof = new Map();
  for (const w of S) for (const f of new Set(feats(w).map((x) => x[0] + "|" + x[1]))) df.set(f, (df.get(f) || 0) + 1);
  for (const w of seeds) {
    const x = wt(w);
    for (const [k, v, raw] of feats(w)) {
      const key = k + "|" + v,
        e = prof.get(key) || { w: 0, top: null, tw: 0, n: 0 };
      e.w += x;
      e.n++;
      if (x > e.tw) ((e.tw = x), (e.top = w));
      prof.set(key, e);
    }
  }
  const W = Object.fromEntries(KS.map(([k, w, l]) => [k, [w, l]])),
    N = S.length,
    cand = S.filter((w) => !isSeed.has(w.id) && !w.arch && !["Completed", "Abandoned", "Lost Interest"].includes(w.status))
      .map((w) => {
        const fs = feats(w);
        let tot = 0;
        const hit = [];
        for (const [k, v, raw] of fs) {
          const e = prof.get(k + "|" + v);
          if (!e) continue;
          const c = W[k][0] * Math.log(1 + N / (df.get(k + "|" + v) || 1)) * Math.min(e.w, 3);
          tot += c;
          hit.push({ c, k, raw, e });
        }
        hit.sort((a, b) => b.c - a.c);
        return { w, sc: tot / Math.sqrt(2 + fs.length), hit };
      })
      .filter((x) => x.sc > 0)
      .sort((a, b) => b.sc - a.sc)
      .slice(0, 12);
  if (!cand.length) return '<p class="mu sm">No unfinished works share enough with your favorites yet.</p>';
  const top = cand[0].sc;
  return `<div class="list grid">${cand
    .map(({ w, sc, hit }) => {
      const h = hit.slice(0, 3),
        ref = h[0].e.top,
        why = h.map((x) => `${W[x.k][1].toLowerCase()} ${esc(x.raw)}`).join(", ");
      return `<div>${card(w)}<p class="sm" style="margin:8px 4px 0"><b>${Math.round((sc / top) * 100)}% match</b> · shares ${why}${ref ? ` with “${esc(ref.title)}”${ref.score ? " (★ " + ref.score + ")" : ref.fav ? " (favorite)" : " (completed)"}` : ""}.</p></div>`;
    })
    .join("")}</div>`;
}
function rDis() {
  $("#app").innerHTML =
    `<div class="hero"><h1>Discover</h1></div><p class="mu sm">Choose filters here and Fic Collective will select a work from the matching results.</p><div class="filters"><input data-df="q" placeholder="Title, author, fandom or series" value="${esc(DF.q)}"><input data-df="tag" placeholder="Tag or relationship" value="${esc(DF.tag)}"><select data-df="status"><option value="">Any status</option>${ST.map((x) => `<option${DF.status === x ? " selected" : ""}>${x}</option>`).join("")}</select></div><div class="bar"><label style="margin:0"><input type="checkbox" id="inc"> Include completed and abandoned</label></div>
       <div class="bar"><button data-act="d" data-d="rnd" class="pr">Random</button><button data-act="d" data-d="sur">Surprise me</button><button data-act="rou">Reading roulette</button><button data-act="d" data-d="con">Continue reading</button><button data-act="d" data-d="rec">Recently added</button><button data-act="d" data-d="gem">Hidden gems</button></div>
       <div class="bar"><button data-act="d" data-d="qk">Quick read</button>≤ <input id="ql" type="number" value="5000" style="width:100px"> words <button data-act="d" data-d="lg">Long read</button>≥ <input id="ll" type="number" value="50000" style="width:100px"> words</div><div id="res"></div><h3>Suggested for you</h3><p class="sm mu">Unfinished works that share tags, relationships, characters, fandoms or authors with what you completed, favorited or rated highly.</p>${sugH()}`;
}
const NST = new Map();
function rNotes() {
  const nh = S.reduce((n, s) => n + s.hl.length, 0),
    nb = S.reduce((n, s) => n + s.bm.length, 0),
    nn = S.filter((s) => s.notes).length;
  $("#app").innerHTML =
    `<div class="hero"><h1>Notes</h1><p>Highlights, bookmarks and thoughts from everything you have read.</p></div><div class="nums">${num(nh, "highlights")}${num(nb, "bookmarks")}${num(nn, "works with notes")}</div><div class="seg nkd">${[["all", "All"], ["hl", "Highlights"], ["bm", "Bookmarks"], ["nt", "Work notes"]].map(([v, l]) => `<button data-act="nk" data-v="${v}" class="${NK === v ? "on" : ""}">${l}</button>`).join("")}</div>
       <div class="nbar"><input data-nq placeholder="Search highlights, bookmarks and notes" value="${esc(nq)}"><span id="ncf" class="ncf">${ncfH()}</span><button data-act="nall" class="gh" title="Expand / collapse all">⇅</button><button data-act="nexp" data-dd class="gh">Export</button><button data-act="nzhl" class="gh" title="Turn Notion Comment / Quote properties into highlights">Notion</button></div><div id="nfeat"></div><div id="nl" class="nl"></div>`;
  nFeat();
  nList();
}
const hlNext = (c) => HLC[(HLC.indexOf(c || HLD) + 1) % HLC.length];
let NK = "all";
function nFeat() {
  const e = $("#nfeat");
  if (!e) return;
  const pool = S.flatMap((s) => s.hl.map((h, k) => ({ s, h, k }))).filter((x) => x.h.text && x.h.text.trim().length > 20);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const a = pool.slice(0, 4);
  e.innerHTML = a.length
    ? `<div class="nfh"><h3>Worth revisiting</h3><button class="gh" data-act="nshuf">Shuffle</button></div><div class="nqg">${a
        .map(({ s, h, k }) => `<article class="nq" data-id="${s.id}" style="--c:${h.c || HLD}"><p>${esc(h.text.length > 240 ? h.text.slice(0, 237) + "…" : h.text)}</p>${h.n ? `<small>${esc(h.n)}</small>` : ""}<footer><span>${esc(s.title || "Untitled")}</span>${h.i !== undefined ? `<button class="gh" data-act="rdh" data-i="${h.i}" data-f="0" data-h="${k}">Open ↗</button>` : ""}</footer></article>`)
        .join("")}</div>`
    : "";
}
function nList() {
  {
    const f = $("#nfeat");
    if (f) f.hidden = !!(nq || NC) || !(NK === "all" || NK === "hl");
  }
  const q = nq.toLowerCase(),
    a = S.filter(
      (s) =>
        (NK === "hl" ? s.hl.length : NK === "bm" ? s.bm.length : NK === "nt" ? s.notes : s.hl.length || s.bm.length || s.notes) &&
        (!NC || s.hl.some((h) => (h.c || HLD) === NC)) &&
        (!q ||
          JSON.stringify([s.title, s.author, s.notes, s.hl, s.bm])
            .toLowerCase()
            .includes(q)),
    );
  const row = (s, h, k) =>
    `<div class="nr"><button class="dot" data-act="hlsw" style="background:${h.c || HLD}" title="Change color" aria-label="Change color"></button><div class="nx2"><div class="nsw" hidden>${HLC.map((x) => `<button class="hs${x === (h.c || HLD) ? " on" : ""}" data-act="hlc" data-n="${k}" data-c="${x}" style="background:${x}" aria-label="Color ${x}"></button>`).join("")}</div><p class="hx" data-act="hx" title="Click to expand">${esc(h.text)}</p><input data-hn="${k}" class="nin" placeholder="Add a note…" value="${esc(h.n || "")}"></div><span class="na">${h.i === undefined ? "" : `<button data-act="rdh" data-i="${h.i}" data-f="0" data-h="${k}" title="Open in reader" aria-label="Open in reader">↗</button>`}<button data-act="hdel" data-n="${k}" title="Remove" aria-label="Remove">✕</button></span></div>`,
    bmr = (s, b, k) =>
      `<div class="nr bmr"><span class="bi" title="Bookmark">🔖</span><div class="nx2"><p class="hx">${esc(b.label)}</p><input data-bn="${k}" class="nin" placeholder="Short note" value="${esc(b.n || "")}"></div><span class="na"><button data-act="rdh" data-i="${b.i}" data-f="${b.f}" title="Open in reader" aria-label="Open in reader">↗</button><button data-act="bmdel" data-n="${k}" title="Remove" aria-label="Remove">✕</button></span></div>`;
  $("#nl").innerHTML =
    a
      .map((s) => {
        const hs = NK === "bm" || NK === "nt" ? "" : s.hl.map((h, k) => ((NC && (h.c || HLD) !== NC) ? "" : row(s, h, k))).join(""),
          bs = NC || NK === "hl" || NK === "nt" ? "" : s.bm.map((b, k) => (b.i === undefined ? "" : bmr(s, b, k))).join(""),
          open = NST.has(s.id) ? NST.get(s.id) : !!q || a.length <= 4,
          cnt = [s.hl.length ? s.hl.length + " ✦" : "", s.bm.length ? s.bm.length + " 🔖" : "", s.notes ? "note" : ""].filter(Boolean).join(" · ");
        return `<details class="nt2" data-id="${s.id}"${open ? " open" : ""}><summary><span class="nt-t">${esc(s.title || "Untitled")}</span><span class="nt-a">${esc(s.author || "")}</span><span class="nt-c">${cnt}</span><button data-act="inf" class="ib" title="Open details" aria-label="Open details">ⓘ</button></summary><div class="nbd">${NK === "all" || NK === "nt" ? `<textarea data-sn rows="1" class="ns" placeholder="Note about this work…">${esc(s.notes)}</textarea>` : ""}${hs}${bs}</div></details>`;
      })
      .join("") ||
    '<div class="empty"><h3>No highlights or notes yet</h3><p>Select text in the reader and pick a color, or add notes from a work’s details.</p></div>';
}
function rStats() {
  const by = (x) => S.filter((s) => s.status === x),
    act = ["To Read", "Potential Reading", "Reading", "On Hold"],
    now = new Date();
  const read = S.reduce(
      (n, s) =>
        n + s.words * (s.status === "Completed" ? 1 : s.progress || 0),
      0,
    ),
    pend = S.filter((s) => act.includes(s.status)).reduce(
      (n, s) => n + s.words * (1 - (s.progress || 0)),
      0,
    ),
    tot = S.reduce((n, s) => n + s.words, 0);
  const cnt = (fn) => {
    const m = {};
    S.forEach((s) => fn(s).forEach((v) => (m[v] = (m[v] || 0) + 1)));
    return Object.entries(m)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  };
  const rank = (t, a, lk) =>
    `<div class="sc"><h4>${t}</h4>${a.map(([v, n]) => `<div class="rw">${lk ? chip(v, "lk") : `<span class="nm2">${esc(v)}</span>`}<i><b style="width:${(n / a[0][1]) * 100}%"></b></i><em>${n}</em></div>`).join("") || '<p class="mu sm">Nothing here yet</p>'}</div>`;
  const cols = (v, l) => {
    const m = Math.max(1, ...v);
    return `<div class="cols">${v.map((x, i) => `<div><em>${x || ""}</em><i style="height:${(x / m) * 100}%"></i><span>${l[i]}</span></div>`).join("")}</div>`;
  };
  const w = S.filter((s) => s.words > 0),
    bk = [
      ["Under 5k", 0, 5e3],
      ["5–20k", 5e3, 2e4],
      ["20–50k", 2e4, 5e4],
      ["50–100k", 5e4, 1e5],
      ["100k+", 1e5, 1e12],
    ].map(([l, a, b]) => [
      l,
      w.filter((s) => s.words >= a && s.words < b).length,
    ]);
  const mo = [...Array(12)].map(
      (_, i) => new Date(now.getFullYear(), now.getMonth() - 11 + i, 1),
    ),
    dm = mo.map(
      (d) =>
        S.filter(
          (s) =>
            s.done &&
            new Date(s.done).getFullYear() === d.getFullYear() &&
            new Date(s.done).getMonth() === d.getMonth(),
        ).length,
    );
  const wk = [...Array(12)].map((_, i) => Date.now() - (11 - i) * 6048e5),
    rw = wk.map(
      (t) =>
        S.filter(
          (s) => s.lastRead && s.lastRead > t - 6048e5 && s.lastRead <= t,
        ).length,
    );
  const long = [...w].sort((a, b) => b.words - a.words)[0];
  if (!S.length) {
    $("#app").innerHTML =
      '<div class="hero"><h1>Statistics</h1></div><div class="empty"><h3>Nothing to count yet</h3><p>Import some works and your numbers will appear here.</p></div>';
    return;
  }
  $("#app").innerHTML =
    `<div class="hero"><h1>Statistics</h1><p>Updated live from your library</p></div>
       <div class="nums">${num(S.length, "works")}${num(fmt(tot), "words in library")}${num(fmt(read), "words read")}${num(fmt(pend), "words to go")}${num(Math.round(pend / 250 / 60) + " h", "left at 250 wpm")}${num(by("Completed").length, "completed")}${num(w.length ? fmt(tot / w.length) : 0, "average length")}${num(S.filter((s) => s.fav).length, "favorites")}${num(
   S.reduce((n, s) => n + s.hl.length, 0),
   "highlights",
 )}${num(S.filter((s) => s.arch).length, "archived")}</div>
       <div class="sg"><div class="sc" style="grid-column:1/-1"><h4>Reading status</h4><div class="stack">${ST.map((x) => `<i style="flex:${by(x).length};background:${SC[x]}"></i>`).join("")}</div><div class="lg">${ST.map((x) => `<span><u style="background:${SC[x]}"></u>${x} ${by(x).length}</span>`).join("")}</div></div>
       <div class="sc"><h4>Completed per month</h4>${cols(
   dm,
   mo.map((d) => d.toLocaleString(undefined, { month: "short" })),
 )}</div><div class="sc"><h4>Works read per week</h4>${cols(
   rw,
   wk.map((t) => {
     const d = new Date(t);
     return d.getDate() + "/" + (d.getMonth() + 1);
   }),
 )}</div>
       ${rank(
   "Top fandoms",
   cnt((s) => L(s.fandom)),
   1,
 )}${rank(
   "Top relationships",
   cnt((s) => L(s.ships)),
   1,
 )}${rank(
   "Top characters",
   cnt((s) => L(s.chars)),
   1,
 )}${rank(
   "Top tags",
   cnt((s) => L(s.tags)),
   1,
 )}${rank(
   "Top authors",
   cnt((s) => L(s.author)),
   1,
 )}${rank(
   "Ratings",
   cnt((s) => L(s.rating)),
   1,
 )}${rank(
   "Length",
   bk.filter((x) => x[1]).sort((a, b) => b[1] - a[1]),
 )}
       ${long ? `<div class="sc"><h4>Longest work</h4><p style="margin:0">${esc(long.title)}</p><p class="mu sm">${fmt(long.words)} words</p></div>` : ""}</div>`;
}
function rPro() {
  $("#app").innerHTML =
    `<div class="hero"><h1>Profile</h1><p>Your reading identity, library data and app preferences.</p></div><div class="seg profile-tabs" role="tablist" aria-label="Profile sections">${[
      ["ov", "Overview"],
      ["imp", "Import & data"],
      ["set", "Preferences"],
    ]
      .map(
        ([k, l]) =>
          `<button role="tab" aria-selected="${ptab === k}" data-act="pt" data-k="${k}" class="${ptab === k ? "on" : ""}">${l}</button>`,
      )
      .join("")}</div><div id="pc"></div>`;
  ({ ov: rOv, imp: rImp, set: rSet })[ptab]();
}
function rOv() {
  const yr = new Date().getFullYear(),
    dn = S.filter(
      (s) => s.done && new Date(s.done).getFullYear() === yr,
    ).length,
    last = [...S]
      .filter((s) => s.lastRead)
      .sort((a, b) => b.lastRead - a.lastRead)[0];
  $("#pc").innerHTML =
    `<div class="profile-grid">
       <section class="profile-card"><h3>Your profile</h3><p class="sm mu">Personalize how your library is displayed.</p><label>Display name<input data-p="name" value="${esc(P.name)}"></label></section>
       <section class="profile-card"><h3>Reading at a glance</h3><p class="sm mu">A quick snapshot of your library.</p><div class="nums">${num(S.length, "works")}${num(S.filter((s) => s.hasEpub).length, "EPUB files")}${num(S.filter((s) => s.status === "Reading").length, "reading now")}${num(S.filter((s) => s.status === "Completed").length, "completed")}</div></section>
       <section class="profile-card"><h3>${yr} reading goal</h3><p class="sm mu">${dn} of ${P.goal} works completed this year.</p><div class="stack"><i style="flex:${dn};background:#1f7a45"></i><i style="flex:${Math.max(P.goal - dn, 0)};background:var(--soft2)"></i></div><label>Goal (works this year)<input type="number" min="1" data-p="goal" value="${P.goal}"></label></section>
       ${last ? `<section class="profile-card"><h3>Last read</h3><div class="list list">${card(last)}</div></section>` : ""}
       <section class="profile-card profile-wide"><h3>Collections</h3><p class="sm mu">Group and manage the works in your library.</p>${colMgr()}</section>
       <section class="profile-card profile-wide"><h3>Custom properties</h3><p class="sm mu">Manage the fields used to describe your works.</p>${propMgr()}</section>
       <section class="profile-card profile-wide"><h3>Quick links</h3><div class="bar"><button data-act="pi">Import works</button><button data-act="tab" data-t="nts">Highlights and notes</button><button data-act="tab" data-t="sta">Statistics</button><button data-act="ps">Settings and backup</button></div><p class="sm mu" id="sg"></p></section>
       </div>`;
  if (navigator.storage && navigator.storage.estimate)
    navigator.storage.estimate().then((e) => {
      const x = $("#sg");
      if (x)
        x.textContent =
          "Stored on this device: " +
          (e.usage / 1048576).toFixed(1) +
          " MB · using the library since " +
          new Date(P.since).toLocaleDateString();
    });
}
function rImp() {
  $("#pc").innerHTML =
    `<p class="sm mu" style="margin-top:0">Import, restore and back up everything from here. You can drop files on any dashed area.</p><h3>AO3 links</h3><label>Paste any text: every AO3 work or series link inside it is found automatically (a series link imports all its works and creates a series page)<textarea id="lk" placeholder="https://archiveofourown.org/works/93326091&#10;https://archiveofourown.org/works/36050773"></textarea></label><div class="bar"><button data-act="links" class="pr">Import links</button><button data-act="ex">Use example links</button></div><p class="sm" id="lr"></p><h3>AO3 Companion extension</h3><div class="bar"><button data-act="extgo">Open extension status</button></div>
       <h3>Notion export</h3><p class="sm mu">Choose the ZIP exported from Notion (Markdown &amp; CSV). You see a preview first; nothing is written until you confirm.</p><div class="dz cz" data-dz="nzf"><p class="sm">Drop the Notion ZIP here</p><div class="bar" style="justify-content:center;margin:10px 0 0"><label class="btn">Choose Notion ZIP<input type="file" id="nzf" accept=".zip" hidden></label></div></div><div id="nzr" class="sm"></div>
       <h3>EPUB, AO3 HTML and PDF files</h3><label style="display:flex;gap:8px;align-items:center;margin:0 0 10px"><input type="checkbox" id="rechk" checked> Re-check every file, even ones imported before (adds what is missing, attaches files to works that have none)</label><label>Check metadata before importing<select id="rvm"><option value="incomplete"${(P.rvm || "incomplete") === "incomplete" ? " selected" : ""}>Only files where the title or author could not be found</option><option value="all"${P.rvm === "all" ? " selected" : ""}>Every file</option><option value="off"${P.rvm === "off" ? " selected" : ""}>Never: import directly</option></select></label><div class="bar"><button data-act="miss">Show works without a file</button></div><p class="sm mu">All metadata is imported even when the browser reaches its local storage limit. If binary storage fills up, the report marks those works as “saved without the EPUB file”.</p><div class="dz" id="dz"><p>Drop EPUB, AO3 HTML or PDF files, ZIPs or whole folders here</p><div class="bar" style="justify-content:center;margin:16px 0 0"><label class="btn" id="fdl">Choose folder<input type="file" id="ed" webkitdirectory multiple hidden></label><label class="btn">Choose multiple files<input type="file" id="ef" accept=".epub,.zip,.html,.htm,.pdf" multiple hidden></label></div><p class="sm" style="margin-top:14px">Select dozens or hundreds of EPUBs and AO3 HTML files in one go. They are processed one by one with a progress indicator; ZIPs are unpacked automatically. A folder can hold any number of subfolders.</p></div><progress id="pgb" value="0" max="1" style="width:100%" hidden></progress><p class="sm" id="ir"></p><div id="irp"></div>
       <h3>Public Google Drive folder</h3><p class="sm mu">A published page cannot read a Drive folder directly (browsers block requests to other sites). Open the folder, use Drive’s Download all to get a ZIP, then import the ZIP above. Every EPUB inside is added, and big folders may arrive as several ZIP files: select them together.</p><label>Folder link<input id="dr" placeholder="https://drive.google.com/drive/folders/…"></label><div class="bar"><button data-act="dro">Open folder in Drive</button></div><p class="sm" id="drm"></p>
       <h3>Duplicates</h3><p class="sm mu">Finds works that appear more than once (same AO3 link, same title and author, or the same title with an empty record that has no author) and merges each group into one record, keeping the EPUB, reading progress, bookmarks, highlights, notes, ratings and collections.</p><div class="bar"><button data-act="dupf">Find duplicates</button></div><div id="dupr" class="sm"></div>
        <h3>Backup, restore and export</h3><p class="sm mu">Optional password: encrypts the full backup with AES-256-GCM (PBKDF2-SHA256, 600,000 iterations, unique salt and nonce). If you lose it, that backup cannot be restored. The password is never stored.</p><label>Password<input type="password" id="pw" autocomplete="new-password"></label>
       <div class="bar"><button data-act="bk" class="pr">Export full backup (ZIP)</button><button data-act="bj">Export metadata (JSON)</button><button data-act="bc">Export metadata (CSV)</button><button data-act="bp">Export preferences</button></div>
       <div class="dz cz" data-dz="rs"><p class="sm">Drop a backup (ZIP or JSON) or a preferences file here to restore it. Merges: nothing existing is overwritten or deleted.</p><div class="bar" style="justify-content:center;margin:10px 0 0"><label class="btn">Choose file to restore<input type="file" id="rs" accept=".zip,.json" hidden></label></div></div><div class="bar"><button data-act="reset" class="dg">Temporary reset: delete all local data</button></div><p class="sm" id="rr"></p>`;
  const dz = $("#dz");
  dz.ondragover = (e) => {
    e.preventDefault();
    dz.classList.add("ov");
  };
  dz.ondragleave = () => dz.classList.remove("ov");
  dz.ondrop = async (e) => {
    e.preventDefault();
    dz.classList.remove("ov");
    const ens = [...(e.dataTransfer.items || [])]
      .map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry())
      .filter(Boolean);
    if (ens.length) {
      const out = [];
      for (const en of ens) await walk(en, out);
      doEpubs(out);
    } else doEpubs(e.dataTransfer.files);
  };
}
async function walk(en, out) {
  if (en.isFile) {
    await new Promise((r) =>
      en.file((f) => {
        try {
          Object.defineProperty(f, "_p", {
            value: en.fullPath.replace(/^\//, ""),
          });
        } catch (x) {}
        out.push(f);
        r();
      }, r),
    );
  } else if (en.isDirectory) {
    const rd = en.createReader();
    let b;
    do {
      b = await new Promise((r, j) => rd.readEntries(r, j)).catch(
        () => [],
      );
      for (const c of b) await walk(c, out);
    } while (b.length);
  }
}
function prefsH() {
  const r = (k, l, a, b, st) =>
      `<label>${l}: ${P[k]}<input type="range" data-p="${k}" min="${a}" max="${b}" step="${st}" value="${P[k]}"></label>`,
    o = (k, v, l) =>
      `<option value="${v}"${P[k] === v ? " selected" : ""}>${l}</option>`;
  return `<p class="sm mu" style="margin:0 0 6px">Theme</p>${thH()}<label>Reading mode<select data-p="mode">${o("mode", "scroll", "Scroll")}${o("mode", "pages", "Page by page")}</select></label><label>Font<select data-p="font">${Object.entries(
    FONTS,
  )
    .map(
      ([v, n]) =>
        `<option value="${esc(v)}"${P.font === v ? " selected" : ""}>${n}</option>`,
    )
    .join(
      "",
    )}</select></label><label>Reader background<input type="color" data-p="readerBg" value="${P.readerBg || TH[P.th][0]}"></label><label>Reader text color<input type="color" data-p="readerFg" value="${P.readerFg || TH[P.th][1]}"></label><label>Page swipe animation<select data-p="pageAnimation">${o("pageAnimation", "slide", "Slide")}${o("pageAnimation", "fade", "Fade")}${o("pageAnimation", "none", "None")}</select></label>${r("size", "Text size %", 70, 220, 5)}${r("lh", "Line height", 1.2, 2.4, 0.1)}${r("mg", "Side margins px", 0, 100, 4)}${r("w", "Column width px", 420, 1100, 20)}${r("ps", "Paragraph spacing em", 0, 2, 0.1)}<label>Alignment<select data-p="al">${o("al", "left", "Left")}${o("al", "justify", "Justified")}</select></label><div class="lab">Reading info · page by page</div><button type="button" class="selb" data-act="isel" data-dd data-m="Pg">${infoSum(P.infoPg)}</button><div class="lab">Reading info · scroll</div><button type="button" class="selb" data-act="isel" data-dd data-m="Sc">${infoSum(P.infoSc)}</button>${r("wpm", "Reading speed (words per minute)", 100, 600, 10)}<label class="ck"><input type="checkbox" data-p="fs"${P.fs ? " checked" : ""}> Hide the status bar (full screen) while reading</label>`;
}
const thH = () =>
  `<div class="sw">${Object.entries(TH)
    .map(
      ([k, [bg, fg]]) =>
        `<button type="button" data-act="rth" data-v="${k}" class="${P.th === k ? "on" : ""}" style="background-color:${bg};color:${fg}">Aa<small>${k}</small></button>`,
    )
    .join("")}</div>`;
function rSet() {
  $("#pc").innerHTML =
    `<h3 style="margin-top:0">Reader preferences</h3>${prefsH()}<h3>Appearance</h3><label>App theme<select data-p="app">${[
      ["light", "Light"],
      ["dark", "Dark"],
      ["system", "Match system"],
    ]
      .map(
        ([v, l]) =>
          `<option value="${v}"${P.app === v ? " selected" : ""}>${l}</option>`,
      )
      .join(
        "",
      )}</select></label><label>Web theme<select data-p="appTheme">${Object.keys(
      APP_THEMES,
    )
      .map(
        (v) =>
          `<option value="${v}"${P.appTheme === v ? " selected" : ""}>${v[0].toUpperCase() + v.slice(1)}</option>`,
      )
      .join(
        "",
      )}</select></label><label>Web background<input type="color" data-p="appBg" value="${P.appBg || (isDark() ? "#090909" : "#ffffff")}"></label><label>Web text color<input type="color" data-p="appFg" value="${P.appFg || (isDark() ? "#ececea" : "#1b1b1a")}"></label><label>Web accent<input type="color" data-p="appAccent" value="${P.appAccent || (isDark() ? "#ececea" : "#1b1b1a")}"></label>`;
}
