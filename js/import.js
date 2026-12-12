/* Import actions, Notion import, AO3 HTML to EPUB */
/* ---------- import actions ---------- */

/* ---------- Notion import ---------- */
const NZM = "— Imported from Notion —";
const nzHl = (props) => {
  const g = (re) => {
    const k = Object.keys(props || {}).find((k) => re.test(k.trim())),
      v = k ? props[k] : "";
    return (Array.isArray(v) ? v.join("\n") : String(v == null ? "" : v)).trim();
  };
  const q = g(/^quotes?$/i),
    c = g(/^comments?$/i);
  return q || c ? [{ text: q || c, n: q && c ? c : "", c: HLD, nz: 1 }] : [];
};
const addNzHl = (s) => {
  const have = new Set((s.hl || []).map((h) => h.text));
  let n = 0;
  for (const h of nzHl(s.props))
    if (!have.has(h.text)) {
      (s.hl = s.hl || []).push(h);
      n++;
    }
  return n;
};
let NZ = null;
const nzNorm = (t) => String(t || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""),
  nzClean = (t) => String(t || "").replace(/\s*\(https?:\/\/[^)]*\)/g, "").trim(),
  nzList = (t) => nzClean(t).split(",").map((x) => x.trim()).filter(Boolean);
function parseCSV(t) {
  t = t.replace(/^\uFEFF/, "");
  const rows = [];
  let r = [], f = "", q = 0;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') {
        if (t[i + 1] === '"') ((f += '"'), i++);
        else q = 0;
      } else f += c;
    } else if (c === '"') q = 1;
    else if (c === ",") (r.push(f), (f = ""));
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      r.push(f);
      f = "";
      rows.push(r);
      r = [];
    } else f += c;
  }
  if (f || r.length) (r.push(f), rows.push(r));
  const h = rows.shift() || [];
  return rows.filter((x) => x.length > 1).map((x) => Object.fromEntries(h.map((k, i) => [k, x[i] || ""])));
}
const NZST = {
  read: "Completed",
  "to be read": "To Read",
  reading: "Reading",
  "potential reading": "Potential Reading",
  "lost interest": "Lost Interest",
};
function nzRow(x) {
  const rv = (x.review || "").trim(),
    L = [],
    add = (k, v) => {
      v = nzClean(v);
      if (v) L.push(k + ": " + v);
    };
  let score = 0;
  if (/★/.test(rv)) score = Math.min(5, (rv.match(/★/g) || []).length + (/\.5/.test(rv) ? 0.5 : 0));
  const props = {};
  for (const k in x) {
    const kk = k.replace(/\s+/g, " ").trim(),
      v = nzClean(x[k]).replace(/\s*\n\s*/g, "\n").trim();
    if (v && !["fic name", "URL", "summary", "words"].includes(kk)) props[kk] = v;
  }
  if (rv && rv !== "N/A" && !/★/.test(rv)) L.length = 0;
  const sd = x["series (data)"] || "",
    sm = sd.match(/Part \d+ of (.+?)(?:\s*(?:Next Work|Previous Work).*)?$/),
    rt = (x.rating || "").trim(),
    cs = x["Completition status"] || "";
  return {
    title: (x["fic name"] || "").trim(),
    url: (x.URL || "").trim(),
    id: wid(x.URL),
    author: nzClean(x.author) || nzClean(x["author (data)"]),
    series: nzClean(x.series) || (sm ? sm[1].trim() : ""),
    summary: (x.summary || "").trim(),
    words: parseInt(String(x.words || "").replace(/\D/g, "")) || 0,
    tags: nzList(x.tags).join(", "),
    rating: rt === "N/A" ? "" : rt,
    complete: /completed/i.test(cs) ? true : /ongoing/i.test(cs) ? false : null,
    status: NZST[(x.status || "").trim().toLowerCase()] || "",
    score,
    ctags: [...new Set([...nzList(x["tropes/au"]), ...nzList(x["main moods"]), ...(x.length && x.length !== "No word count" ? [x.length.trim()] : [])])],
    cols: [...(x.shelved === "Yes" ? ["Shelved"] : []), ...(x["wanna re-read"] === "Yes" ? ["Wanna re-read"] : [])],
    notes: [],
    props,
    added: Date.parse(x["archive creation date"]) || 0,
  };
}
function nzMerge(a, b) {
  const n = (r) => Object.values(r).filter((v) => (Array.isArray(v) ? v.length : v)).length,
    [m, o] = n(a) >= n(b) ? [a, b] : [b, a],
    r = { ...m };
  for (const k in o) if (!(Array.isArray(r[k]) ? r[k].length : r[k]) && o[k] !== null) r[k] = o[k];
  r.complete = m.complete ?? o.complete;
  r.score = Math.max(a.score, b.score);
  for (const k of ["ctags", "cols", "notes"]) r[k] = [...new Set([...m[k], ...o[k]])];
  r.props = { ...o.props, ...m.props };
  return r;
}
function nzType(vals) {
  const N = vals.length;
  if (vals.every((v) => /^(Yes|No)$/.test(v))) return { t: "bool" };
  if (vals.every((v) => /^[A-Z][a-z]+ \d{1,2}, \d{4}/.test(v) && !isNaN(Date.parse(v)))) return { t: "date" };
  const nm = vals.map((v) => v.match(/^(-?\d+(?:\.\d+)?)(?:\s+([A-Za-z]+))?$/));
  if (nm.every(Boolean)) {
    const u = [...new Set(nm.map((m) => m[2] || ""))];
    if (u.length === 1) return { t: "number", u: u[0] };
    if (u.length === 2 && u.includes("")) return { t: "number", u: u.find(Boolean) };
  }
  if (vals.some((v) => / ago$/.test(v) || /\n/.test(v))) return { t: "text" };
  const toks = vals.flatMap((v) => v.split(/,\s*/).map((x) => x.trim()).filter(Boolean)),
    D = new Set(toks).size,
    hasC = vals.filter((v) => /,\s/.test(v)).length;
  if (hasC >= Math.max(2, N * 0.05) && toks.length / D >= 1.8 && toks.every((t) => t.length <= 40))
    return { t: "multi", o: [...new Set(toks)].sort() };
  const dv = new Set(vals).size;
  if ((dv <= 12 || (dv <= 200 && N / dv >= 1.5 && vals.filter((v) => /\d/.test(v)).length < N * 0.5)) && vals.every((v) => v.length <= 80))
    return { t: "select", o: [...new Set(vals)].sort() };
  return { t: "text" };
}
function nzConv(d, v) {
  if (!d || Array.isArray(v) || v == null || v === "") return v;
  if (d.t === "multi") return String(v).split(/,\s*/).map((x) => x.trim()).filter(Boolean);
  if (d.t === "number") {
    const m = String(v).match(/^(-?\d+(?:\.\d+)?)/);
    return m ? m[1] : v;
  }
  if (d.t === "date" && /^[A-Z]/.test(v)) {
    const t = Date.parse(v);
    if (isNaN(t)) return v;
    const x = new Date(t);
    return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
  }
  return v;
}
async function nzPlan(f) {
  const out = $("#nzr");
  if (!f) return;
  out.textContent = "Reading export…";
  try {
    let z = await JSZip.loadAsync(f),
      names = () => Object.keys(z.files).filter((n) => /\.csv$/i.test(n) && !z.files[n].dir);
    if (!names().length) {
      const inner = Object.keys(z.files).find((n) => /\.zip$/i.test(n));
      if (inner) z = await JSZip.loadAsync(await z.file(inner).async("arraybuffer"));
    }
    const nm = names().find((n) => /_all\.csv$/i.test(n)) || names()[0];
    if (!nm) return void (out.textContent = "No CSV found. Export the database as “Markdown & CSV”.");
    const raw = parseCSV(await z.file(nm).async("string")),
      hdr = Object.keys(raw[0] || {}).map((k) => k.replace(/\s+/g, " ").trim()).filter((k) => !["fic name", "URL", "summary", "words"].includes(k)),
      rows = raw.map(nzRow),
      g = new Map();
    let skipped = 0;
    for (const r of rows) {
      if (!r.title && !r.url) {
        skipped++;
        continue;
      }
      const k = r.id ? "w" + r.id : "t" + nzNorm(r.title) + "|" + nzNorm(r.author);
      g.set(k, g.has(k) ? nzMerge(g.get(k), r) : r);
    }
    const byId = new Map(),
      byT = new Map();
    S.forEach((s) => {
      const i = wid(s.url);
      if (i) byId.set(i, s);
      const t = nzNorm(s.title);
      byT.set(t, [...(byT.get(t) || []), s]);
    });
    const items = [...g.values()].map((r) => {
      let s = (r.id && byId.get(r.id)) || null;
      if (!s) {
        const c = (byT.get(nzNorm(r.title)) || []).filter(
          (x) => (!wid(x.url) || wid(x.url) === r.id) && (!r.author || !x.author || nzNorm(x.author) === nzNorm(r.author)),
        );
        if (c.length === 1) s = c[0];
      }
      return { r, s };
    });
    const defs = [];
    for (const { r } of items)
      for (const k in r.props) {
        let d = defs.find((x) => x.k === k);
        if (!d) defs.push((d = { k, v: [] }));
        d.v.push(r.props[k]);
      }
    defs.forEach((d) => {
      Object.assign(d, nzType(d.v));
      delete d.v;
    });
    hdr.forEach((k) => {
      if (!defs.some((d) => d.k === k)) defs.push({ k, t: "text" });
    });
    defs.forEach((d) => (d.g = "raw"));
    for (const [raw, [nn, g]] of Object.entries(PMAP)) {
      const d = defs.find((x) => x.k === raw);
      if (d) defs.push({ ...d, k: nn, g });
    }
    const go_ = { main: 0, minor: 1, raw: 2 };
    defs.sort((a, b) => go_[a.g] - go_[b.g] || hdr.indexOf(a.k) - hdr.indexOf(b.k));
    for (const { r } of items) {
      for (const k in r.props) r.props[k] = nzConv(defs.find((d) => d.k === k), r.props[k]);
      for (const [raw, [nn]] of Object.entries(PMAP)) if (r.props[raw] !== undefined) r.props[nn] = r.props[raw];
    }
    NZ = { items, defs };
    const m = items.filter((i) => i.s).length,
      st = {};
    items.filter((i) => !i.s).forEach((i) => (st[i.r.status || "To Read"] = (st[i.r.status || "To Read"] || 0) + 1));
    out.innerHTML = `<p><b>${rows.length}</b> rows read · <b>${items.length}</b> unique works (${rows.length - skipped - items.length} duplicates merged, ${skipped} empty rows skipped).<br><b>${m}</b> match works already in your library (only empty fields are filled; nothing is overwritten).<br><b>${NZ.defs.length}</b> Properties: main ones get a clean name, minor ones are grouped, raw Notion columns stay hidden; author, series, tags, rating, status and review are linked to the native fields (${["main", "minor", "raw"].map((g) => NZ.defs.filter((d) => d.g === g).length + " " + g).join(", ")}); ${NZ.defs.filter((d) => !(P.pdefs || []).some((p) => p.k === d.k)).length} are new.<br><b>${items.length - m}</b> are new, saved as link-only entries (${Object.entries(st).map(([k, v]) => v + " " + k).join(", ") || "none"}).<br>${items.filter((i) => !i.r.id).length} have no AO3 link and were matched or created by title.</p><div class="bar"><button class="pr" data-act="nzgo">Import now</button><button data-act="nzno">Cancel</button></div><p class="mu">A safety backup of your current data is offered for download first (accept the save prompt).</p>`;
  } catch (e) {
    out.textContent = "Could not read that ZIP: " + e.message;
  }
}
async function nzApply() {
  if (!NZ) return;
  const out = $("#nzr"),
    items = NZ.items,
    NZ_DEFS = NZ.defs;
  NZ = null;
  out.textContent = "Saving a safety backup…";
  const bz = new JSZip();
  bz.file("data.json", JSON.stringify({ schema_version: 2, exported: Date.now(), stories: S, prefs: P }));
  const bk = await dl(await bz.generateAsync({ type: "uint8array" }), "ao3-library-before-notion.zip");
  if (!bk && !confirm("The safety backup was not saved. Import anyway? Existing data is never overwritten, only empty fields are filled.")) {
    out.textContent = "Import cancelled.";
    return;
  }
  P.pdefs = P.pdefs || [];
  for (const d of NZ_DEFS) {
    const ex = P.pdefs.find((p) => p.k === d.k);
    if (!ex) P.pdefs.push({ ...d });
    else Object.assign(ex, d, { o: [...new Set([...(ex.o || []), ...(d.o || [])])].sort() });
  }
  sp();
  for (const x of S) {
    let ch = 0;
    for (const k in x.props || {}) {
      const nv = nzConv(pdef(k), x.props[k]);
      if (JSON.stringify(nv) !== JSON.stringify(x.props[k])) ((x.props[k] = nv), (ch = 1));
    }
    if (ch) await save(x);
  }
  const e = (v) => v === "" || v == null || v === 0 || (Array.isArray(v) && !v.length),
    note = (r) => (r.notes.length ? NZM + "\n" + r.notes.join("\n") : "");
  let up = 0,
    nw = 0;
  for (const [n, { r, s: ex }] of items.entries()) {
    if (n % 20 === 0) out.textContent = `Importing ${n} / ${items.length}…`;
    let s = ex;
    if (s) {
      for (const k of ["author", "series", "summary", "rating", "url", "words"]) if (e(s[k]) && r[k]) s[k] = r[k];
      if (s.complete == null && r.complete != null) s.complete = r.complete;
      if (!s.score && r.score) s.score = r.score;
      if (!s.lastRead && !s.progress && r.status) s.status = r.status;
      s.ctags = [...new Set([...(s.ctags || []), ...r.ctags])];
      s.cols = [...new Set([...(s.cols || []), ...r.cols])];
      s.props = { ...r.props, ...(s.props || {}) };
      addNzHl(s);
      const nt = note(r);
      if (nt && !(s.notes || "").includes(NZM)) s.notes = (s.notes ? s.notes + "\n\n" : "") + nt;
      up++;
    } else {
      s = mk({
        title: r.title || "Work " + r.id,
        url: r.url,
        author: r.author,
        series: r.series,
        summary: r.summary,
        tags: r.tags,
        rating: r.rating,
        words: r.words,
        complete: r.complete,
        status: r.status || "To Read",
        score: r.score,
        ctags: r.ctags,
        cols: r.cols,
        notes: note(r),
        props: r.props,
        ...(r.added ? { added: r.added } : {}),
      });
      addNzHl(s);
      S.push(s);
      nw++;
    }
    const fin = (r.props || {})["Finished"];
    if (s.status === "Completed" && !s.done && /^\d{4}-\d\d-\d\d/.test(fin || "")) s.done = Date.parse(fin + "T12:00:00");
    await save(s);
  }
  await pdSync();
  out.innerHTML = `<p><b>Done.</b> ${up} existing works updated, ${nw} new link-only works added. The library counters are up to date.</p>`;
  if (tab === "lib") rList();
}
async function doLinks(src = "lk", dst = "lr") {
  const txt = $("#" + src).value,
    out = $("#" + dst),
    H = "(?:https?:\\/\\/)?(?:www\\.)?(?:archiveofourown\\.(?:org|com|net)|ao3\\.org)\\/",
    wids = [...new Set([...txt.matchAll(new RegExp(H + "(?:collections\\/[^\\/\\s]+\\/)?works\\/(\\d+)", "gi"))].map((m) => m[1]))],
    sids = [...new Set([...txt.matchAll(new RegExp(H + "series\\/(\\d+)", "gi"))].map((m) => m[1]))];
  if (!wids.length && !sids.length) {
    out.textContent = "No AO3 work or series links found in that text.";
    return;
  }
  let ok = 0,
    dup = 0,
    ser = 0;
  const fresh = [],
    notes = [],
    addW = async (id, sname) => {
      let s = S.find((x) => wid(x.url) === id);
      if (s) dup++;
      else {
        s = mk({ url: "https://archiveofourown.org/works/" + id, title: "Work " + id });
        S.push(s);
        ok++;
        fresh.push(s.id);
      }
      if (sname && !L(s.series).some((v) => serKey(v) === serKey(sname))) s.series = L(s.series).concat(sname).join(", ");
      await save(s);
    };
  out.textContent = "Importing…";
  const extOk = (await extPing()) && EXT.caps.includes("meta");
  for (const id of wids) await addW(id);
  for (const sid of sids) {
    const r = EXT.ok && EXT.caps.includes("series") ? await extReq("EXT_FETCH_SERIES", { sid }, 90000) : null;
    if (!r || !r.ok || !r.html) {
      notes.push(`series ${sid}: the companion extension has to support series import (not detected), so it was skipped`);
      continue;
    }
    const d = new DOMParser().parseFromString(r.html, "text/html"),
      name = mdLine((d.querySelector("h2.heading") || {}).textContent),
      ids = [...new Set([...d.querySelectorAll('li.blurb h4.heading a[href*="/works/"]')].map((a) => (a.getAttribute("href").match(/works\/(\d+)/) || [])[1]).filter(Boolean))];
    if (!name || !ids.length) {
      notes.push(`series ${sid}: page not recognised`);
      continue;
    }
    const sm = d.querySelector("dl.series.meta blockquote");
    P.sermeta = P.sermeta || {};
    P.sermeta[serKey(name)] = { id: sid, url: "https://archiveofourown.org/series/" + sid, by: mdList([...d.querySelectorAll("dl.series.meta a[rel='author']")].map((a) => mdLine(a.textContent))), summary: sm ? mdBlock(sm) : "", total: ids.length, order: ids };
    for (const id of ids) await addW(id, name);
    ser++;
  }
  if (sids.length) await sp();
  if (fresh.length && extOk) {
    out.textContent = `Imported ${ok} works, reading their metadata from AO3…`;
    await updCheckExt({ ids: fresh, quiet: true });
  }
  $("#" + src).value = "";
  out.textContent = `Imported ${ok} new works (${dup} already in library)${ser ? " · " + plural(ser, "series") + " added as series pages" : ""}${fresh.length && !extOk ? " · metadata will be filled in when the extension is available" : ""}${notes.length ? " · " + notes.join("; ") : ""}.`;
  refresh();
}
const EXT_LATEST = "1.4.0",
  vNew = (a, b) => {
    const x = String(a).split(".").map(Number),
      y = String(b).split(".").map(Number);
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
    return false;
  };
function openImp() {
  const d = $("#dlg"),
    opt = (ti, ds, ac) => `<div class="io"><div><b>${ti}</b><span class="sm mu">${ds}</span></div>${ac}</div>`;
  dReset();
  d.className = "imp";
  d.innerHTML = `<div class="bar" style="justify-content:space-between;margin-bottom:4px"><h2 style="margin:0">Import fic</h2><button data-act="cl" aria-label="Close">✕</button></div><p class="sm mu" style="margin-top:0">Choose how you want to add fics to your library.</p>
        ${opt("From files", "EPUB, AO3 HTML, PDF or ZIP files. Select as many as you like.", '<label class="btn pr">Choose files<input type="file" id="impf" accept=".epub,.html,.htm,.zip,.pdf" multiple hidden></label>')}
        ${opt("From a folder", "Imports everything inside it, including subfolders.", '<label class="btn">Choose folder<input type="file" id="impd" webkitdirectory multiple hidden></label>')}
        <div class="io col"><div><b>From AO3 links</b><span class="sm mu">Paste one or many work or series links. A series link imports all its works and creates a series page.</span></div><textarea id="impl" rows="3" placeholder="https://archiveofourown.org/works/…"></textarea><div class="bar" style="margin:0"><button class="pr" data-act="impll">Import links</button></div><p class="sm" id="impr" style="margin:0"></p></div>
        ${opt("Notion export", "Import a Notion ZIP (Markdown &amp; CSV), with a preview first.", '<button data-act="impgo">Open</button>')}
        ${opt("Restore a backup", "Restore a Fic Collective backup or preferences file.", '<button data-act="impgo">Open</button>')}
        ${opt("More options", "Google Drive ZIPs, duplicates and exports.", '<button data-act="impgo">Import page</button>')}`;
  d.showModal();
}
let EXA = null;
function openExt() {
  const d = $("#dlg");
  dReset();
  d.className = "ext";
  d.innerHTML = '<div class="bar" style="justify-content:space-between;margin-bottom:4px"><h2 style="margin:0">AO3 Companion</h2><button data-act="cl" aria-label="Close">✕</button></div><div id="exs"></div>';
  d.showModal();
  EXA = null;
  extFill(true);
}
async function extFill(live, quiet) {
  const box = () => ($("#dlg").className === "ext" ? $("#exs") : null);
  if (!box()) return;
  if (!quiet) box().innerHTML = '<p class="sm mu">Looking for the extension…</p>';
  const ok = await extPing();
  if (!box()) return;
  if (!ok) {
    box().innerHTML = `<p><span class="exd no"></span> <b>Not detected</b></p><p class="sm mu">The page cannot reach the extension. Check that:</p><ul class="sm mu exl2"><li>the AO3 Companion extension is installed and enabled in this browser;</li><li>this page's address is allowed in the extension (the Vercel site, localhost or 127.0.0.1);</li><li>you reloaded this page after installing it.</li></ul><div class="bar"><button class="pr" data-act="extchk">Check again</button><button data-act="cl">Close</button></div>`;
    return;
  }
  const c = EXT.caps || [];
  const r = (await extReq("EXT_STATUS", { live: !!live }, live ? 40000 : 3000)) || {};
  if (!box()) return;
  if (r.ao3) EXA = r.ao3;
  const st = r.stats || {},
    ao = EXA,
    row = (l, v) => `<div class="exr"><span>${l}</span><b>${v}</b></div>`,
    yn = (v) => (v ? '<i class="y">✓ Yes</i>' : '<i class="n">✗ No</i>'),
    ago = (x) => (x ? new Date(x).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "never"),
    sec = (h, body) => `<h4 class="exh">${h}</h4><div class="exg">${body}</div>`,
    old = EXT.v && vNew(EXT.v, EXT_LATEST),
    lk = S.filter((s) => s.url && wid(s.url) && !s.arch),
    day = Date.now() - 864e5,
    fresh = lk.filter((s) => s.aoAt > day).length,
    never = lk.filter((s) => !s.aoAt).length,
    wNew = lk.filter((s) => newCh(s) > 0).length,
    wPend = lk.filter((s) => s.pend).length;
  box().innerHTML = `<p><span class="exd ok"></span> <b>Connected</b>${old ? ` · <span class="n">update available (v${EXT_LATEST})</span>` : EXT.v ? ' · <span class="y">up to date</span>' : ""}</p>
        ${sec("Extension", row("Version", esc(EXT.v || "unknown")) + row("Last version", EXT_LATEST) + row("Check AO3 metadata", yn(c.includes("meta"))) + row("Download from AO3", yn(c.includes("download"))) + row("Import series", yn(c.includes("series"))) + row("Detailed status", yn(c.includes("status"))))}
        ${sec("AO3 connection", ao ? row("AO3 reachable", ao.reachable ? (ao.status === 429 ? "Yes · rate limited right now" : yn(true)) : yn(false) + (ao.status ? " (HTTP " + ao.status + ")" : "")) + row("Logged in to AO3", ao.loggedIn ? yn(true) + (ao.user ? " as " + esc(ao.user) : "") : yn(false) + ' <span class="mu sm">locked works need a login</span>') : row("Connection", live ? "No answer from AO3" : '<span class="mu sm">not tested yet</span>'))}
        ${sec("Activity", row("Metadata reads", (st.metaOk || 0) + " ok · " + (st.metaFail || 0) + " failed") + row("Series read", st.seriesOk || 0) + row("Files downloaded", st.downloads || 0) + row("Last successful read", ago(st.lastOk)) + row("Last AO3 rate limit", ago(st.lastRate)) + (st.lastError ? row("Last error", esc(String(st.lastError).slice(0, 90))) : ""))}
        ${sec("Your library", row("Works with an AO3 link", lk.length) + row("Checked in the last 24 h", fresh) + row("Never checked", never) + row("With new chapters", wNew) + row("With metadata changes waiting", wPend) + row("Automatic checks", P.updAuto === false ? "Off" : "On (every 6 h)") + row("Last automatic check", ago(P.updAt)))}
        ${sec("This page", row("Address", esc(location.origin === "null" ? "local file" : location.origin)))}
        ${r.version === undefined && !c.includes("status") ? '<p class="sm n">This extension version cannot report activity or login details: install v1.4.</p>' : ""}
        <div class="bar" style="margin-top:14px"><button class="pr" data-act="extlive">Test AO3 connection</button><button data-act="extlib">Check my library now</button><button data-act="extchk">Refresh</button><button data-act="cl">Close</button></div>`;
}
/* ---------- AO3 HTML → EPUB ---------- */
async function htmlToEpub(html, name) {
  const d = new DOMParser().parseFromString(html, "text/html");
  const md = mdFromHtmlDoc(d, html, name); /* read metadata before the cleanup removes <meta> tags */
  d.querySelectorAll("script,style,link,meta,base,iframe,object,embed,form").forEach((e) => e.remove());
  const pre = d.querySelector("#preface"),
    chs = d.querySelector("#chapters"),
    aft = d.querySelector("#afterword"),
    fname = String(name || "").replace(/^.*[\\/]/, "").replace(/\.html?$/i, "").trim();
  if (!md.title && fname) {
    md.title = fname;
    md._src.title = "filename";
  }
  const title = md.title || "Untitled",
    kids = [...(chs || d.body).children],
    list = [];
  let c = null;
  for (const e of kids) {
    const hd = e.matches(".meta.group,h2.heading") || e.querySelector("h2.heading");
    if (hd || !c) {
      const h2 = e.matches("h2") ? e : e.querySelector("h2");
      c = { t: (h2 && h2.textContent.trim()) || "Chapter " + (list.length + 1), h: "" };
      list.push(c);
    }
    c.h += e.outerHTML;
  }
  if (!list.length) list.push({ t: title, h: d.body.innerHTML });
  if (aft) list[list.length - 1].h += aft.outerHTML;
  const files = (pre ? [{ t: "Work details", h: pre.outerHTML }] : []).concat(list),
    z = new JSZip();
  z.file("mimetype", "application/epub+zip");
  z.file(
    "META-INF/container.xml",
    '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  files.forEach((f, k) => z.file(`OEBPS/c${k}.xhtml`, `<html><body>${f.h}</body></html>`));
  z.file("OEBPS/nav.xhtml", `<html><body><nav><ol>${files.map((f, k) => `<li><a href="c${k}.xhtml">${esc(f.t)}</a></li>`).join("")}</ol></nav></body></html>`);
  z.file("OEBPS/content.opf", mdOpf(md, files));
  return z.generateAsync({ type: "arraybuffer" });
}
let PDFJS = null;
async function loadPdfJs() {
  if (PDFJS) return PDFJS;
  const base = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/",
    ld = (src) =>
      new Promise((res, rej) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = res;
        s.onerror = () =>
          rej(new Error("Could not load the PDF reader (internet needed the first time)"));
        document.head.appendChild(s);
      });
  if (!window.pdfjsLib) await ld(base + "pdf.min.js");
  /* load the worker code as a normal script: pdf.js then runs it on the main thread
     ("fake worker" warning in the console is harmless) instead of failing to start a Worker */
  if (!window.pdfjsWorker) await ld(base + "pdf.worker.min.js");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.js";
  return (PDFJS = window.pdfjsLib);
}
async function pdfPageParas(page) {
  const tc = await page.getTextContent(),
    lines = [];
  let cur = null;
  for (const it of tc.items) {
    if (!it.str && !it.hasEOL) continue;
    const y = it.transform[5],
      h = Math.abs(it.height) || Math.abs(it.transform[3]) || 10;
    if (!cur || Math.abs(y - cur.y) > h * 0.5) {
      cur = { y, h, s: "" };
      lines.push(cur);
    }
    cur.s += it.str;
  }
  const ls = lines
    .map((l) => ({ ...l, s: l.s.replace(/\s+/g, " ").trim() }))
    .filter((l) => l.s && !/^\d{1,4}$/.test(l.s));
  const gaps = ls.slice(1).map((l, i) => Math.abs(ls[i].y - l.y)).sort((a, b) => a - b),
    med = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0,
    out = [];
  let p = "";
  ls.forEach((l, i) => {
    const gap = i ? Math.abs(ls[i - 1].y - l.y) : 0;
    if (i && med && gap > med * 1.45) {
      if (p) out.push(p);
      p = "";
    }
    p = /[A-Za-z\u00C0-\u024F]-$/.test(p) ? p.slice(0, -1) + l.s : p ? p + " " + l.s : l.s;
  });
  if (p) out.push(p);
  return out;
}
async function pdfHeadLines(page) {
  const tc = await page.getTextContent(),
    lines = [];
  let cur = null;
  for (const it of tc.items) {
    if (!it.str && !it.hasEOL) continue;
    const y = it.transform[5],
      h = Math.abs(it.height) || Math.abs(it.transform[3]) || 10;
    if (!cur || Math.abs(y - cur.y) > h * 0.5) {
      cur = { y, h, s: "" };
      lines.push(cur);
    }
    cur.s += it.str;
    cur.h = Math.max(cur.h, h);
  }
  return lines.map((l) => ({ ...l, s: mdLine(l.s) })).filter((l) => l.s).slice(0, 40);
}
/* title = the block of largest text before "by Author" (or the largest block when there is no byline) */
function mdPdfHead(lines) {
  const o = {},
    head = lines.slice(0, 14),
    byI = head.findIndex((l, i) => i > 0 && /^by\s+\S/i.test(l.s) && l.s.length < 120);
  let pool = head;
  if (byI > 0) {
    o.author = mdList(head[byI].s.replace(/^by\s+/i, ""));
    pool = head.slice(0, byI);
  }
  if (!pool.length) return o;
  const mx = Math.max(...pool.map((l) => l.h)),
    sorted = pool.map((l) => l.h).sort((a, b) => a - b),
    med = sorted[Math.floor(sorted.length / 2)];
  if (byI > 0 || mx > med * 1.15) {
    const start = pool.findIndex((l) => l.h >= mx * 0.85);
    let end = start;
    while (end + 1 < pool.length && pool[end + 1].h >= mx * 0.85) end++;
    const t = pool.slice(start, end + 1).map((l) => l.s).join(" ");
    if (!mdJunkTitle(t) && t.length < 200) o.title = t;
  }
  return o;
}
async function pdfToEpub(buf, name) {
  const u8 = new Uint8Array(buf),
    kb = Math.round(u8.length / 1024) + " KB",
    hd = new TextDecoder("latin1").decode(u8.subarray(0, 1024));
  if (!hd.includes("%PDF-"))
    throw new Error(
      "Not a real PDF (" + kb + ", starts with “" + hd.slice(0, 12).replace(/[^\x20-\x7e]/g, "·") + "”). It may be DRM-protected or another format with a .pdf name",
    );
  const lib = await loadPdfJs();
  let pdf;
  try {
    pdf = await lib.getDocument({ data: u8, verbosity: 0, isEvalSupported: false, useSystemFonts: true, disableFontFace: true }).promise;
  } catch (e) {
    throw new Error(
      (e && e.name === "PasswordException" ? "Password-protected or DRM-encrypted PDF" : "Damaged or unreadable PDF") + " (" + kb + "): " + ((e && (e.message || e.name)) || e),
    );
  }
  const n = pdf.numPages,
    pages = [];
  let bad = 0,
    headLines = [];
  for (let i = 1; i <= n; i++) {
    try {
      const pg = await pdf.getPage(i);
      pages.push(await pdfPageParas(pg));
      if (i === 1)
        try {
          headLines = await pdfHeadLines(pg);
        } catch (e) {}
    } catch (e) {
      bad++;
      pages.push([]);
    }
  }
  if (bad && bad === n) throw new Error("No page of this PDF could be read (" + kb + ")");
  if (!pages.some((p) => p.length)) throw new Error("This PDF has no selectable text (it may be a scanned image)");
  let info = {};
  try {
    info = (await pdf.getMetadata()).info || {};
  } catch (e) {}
  let starts = [],
    fromOutline = false;
  try {
    const ol = await pdf.getOutline();
    if (ol && ol.length)
      for (const o of ol) {
        let d = o.dest;
        if (typeof d === "string") d = await pdf.getDestination(d);
        if (Array.isArray(d)) {
          const ix = typeof d[0] === "object" ? await pdf.getPageIndex(d[0]) : d[0];
          starts.push({ i: ix, t: o.title });
        }
      }
  } catch (e) {
    starts = [];
  }
  starts = starts.filter((s, k, a) => Number.isInteger(s.i) && a.findIndex((x) => x.i === s.i) === k).sort((a, b) => a.i - b.i);
  if (starts.length < 2) {
    starts = [];
    for (let i = 0; i < n; i += 10) starts.push({ i, t: "Pages " + (i + 1) + "–" + Math.min(n, i + 10) });
  } else {
    fromOutline = true;
    if (starts[0].i > 0) starts.unshift({ i: 0, t: "Start", synthetic: true });
  }
  /* ---- metadata: labelled text on the first pages, first-page layout, PDF properties ---- */
  const fname = String(name || "").replace(/^.*[\\/]/, "").replace(/\.pdf$/i, "").trim(),
    headText = pages.slice(0, 3).map((p) => p.join("\n")).join("\n"),
    lab = mdPairsToMeta(mdLabeled(headText)),
    hl = mdPdfHead(headLines),
    iTitle = mdJunkTitle(info.Title) ? "" : mdLine(info.Title),
    iAuthor = mdJunkAuthor(info.Author) ? "" : mdList(info.Author),
    iSubj = mdLine(info.Subject).length >= 30 ? mdSp(info.Subject) : "",
    um = pages.slice(0, 2).flat().join(" ").match(AO3_URL),
    md = mdMerge([
      [lab, "file text"],
      [{ author: hl.author }, "first page"],
      [{ title: iTitle, author: iAuthor, summary: iSubj }, "pdf properties"],
      [{ title: hl.title }, "first page"],
      [{ tags: mdList(info.Keywords || "") }, "pdf keywords"],
      [um ? { url: "https://archiveofourown.org/works/" + um[1] } : {}, "file text"],
    ]);
  if (!md.title && fname) {
    md.title = fname;
    md._src.title = "filename";
  }
  if (!md.chapters && fromOutline && starts.filter((s) => !s.synthetic).length >= 2) {
    md.chapters = starts.filter((s) => !s.synthetic).length;
    md._src.chapters = "pdf outline";
  }
  if (!md.words) {
    const w = mdCount(pages.flat().join(" "));
    if (w) {
      md.words = w;
      md._src.words = "counted from the file";
    }
  }
  const chs = starts.map((s, k) => {
    const end = k + 1 < starts.length ? starts[k + 1].i : n,
      paras = pages.slice(s.i, end).flat();
    return { t: s.t || "Part " + (k + 1), h: `<h2>${esc(s.t || "Part " + (k + 1))}</h2>` + paras.map((p) => `<p>${esc(p)}</p>`).join("") };
  });
  const z = new JSZip();
  z.file("mimetype", "application/epub+zip");
  z.file(
    "META-INF/container.xml",
    '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  chs.forEach((c, k) => z.file(`OEBPS/c${k}.xhtml`, `<html><body>${c.h}</body></html>`));
  z.file("OEBPS/nav.xhtml", `<html><body><nav><ol>${chs.map((c, k) => `<li><a href="c${k}.xhtml">${esc(c.t)}</a></li>`).join("")}</ol></nav></body></html>`);
  z.file("OEBPS/content.opf", mdOpf(md, chs));
  return z.generateAsync({ type: "arraybuffer" });
}
const toBuf = async (f, n) =>
  /\.pdf$/i.test(n || f.name)
    ? pdfToEpub(await f.arrayBuffer(), n || f.name)
    : /\.html?$/i.test(n || f.name)
      ? htmlToEpub(await f.text(), n || f.name)
      : f.arrayBuffer();
const fpath = (f) => f._p || f.webkitRelativePath || f.name,
  junk = (p) => /(^|\/)(__MACOSX\/|\._|\.DS_Store$|Thumbs\.db$)/i.test(p);
let RVMODE = "incomplete",
  RECHK = false,
  IK = new Map(),
  RETRY = [],
  SCAN = "";
function scanInfo(files, fromFolder) {
  const a = [...files],
    ext = {},
    dirs = new Set();
  let hid = 0,
    rel = 0;
  for (const f of a) {
    const p = fpath(f);
    if (f.webkitRelativePath) rel++;
    const i = p.lastIndexOf("/");
    if (i > 0) dirs.add(p.slice(0, i));
    if (junk(p)) {
      hid++;
      continue;
    }
    const m = p.match(/\.([^./]+)$/),
      k = m ? "." + m[1].toLowerCase() : "(no extension)";
    ext[k] = (ext[k] || 0) + 1;
  }
  const top = Object.entries(ext)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 6)
    .map(([k, v]) => fmt(v) + " " + k)
    .join(", ");
  let t = `The browser handed over ${fmt(a.length)} files in ${fmt(dirs.size)} folders${top ? ": " + top : ""}${hid ? "; " + fmt(hid) + " hidden or system files skipped" : ""}.`;
  if (fromFolder && a.length && !rel)
    t +=
      " This browser ignored the folder picker and acted like a plain file picker, so subfolders were not read. Use Choose files and select many at once, or import a ZIP.";
  return t;
}
const saveIK = () => put("k", "ik", [...IK]).catch(() => {});
async function collect(files, note) {
  const tasks = [];
  for (const f of [...files]) {
    const p = fpath(f);
    if (junk(p)) continue;
    if (/\.(epub|html?|pdf)$/i.test(p))
      tasks.push({
        name: p,
        key: p + "|" + f.size + "|" + f.lastModified,
        size: f.size,
        arrayBuffer: () => toBuf(f, p),
      });
    else if (/\.zip$/i.test(p)) {
      try {
        const z = await JSZip.loadAsync(f);
        z.forEach((q, e) => {
          if (!e.dir && /\.(epub|html?|pdf)$/i.test(q) && !junk(q))
            tasks.push({
              name: p + " › " + q,
              arrayBuffer: () =>
                /\.pdf$/i.test(q)
                  ? e.async("arraybuffer").then((b) => pdfToEpub(b, q))
                  : /\.html?$/i.test(q)
                    ? e.async("string").then((t) => htmlToEpub(t, q))
                    : e.async("arraybuffer"),
            });
        });
      } catch (x) {
        note(p + " — could not open this ZIP");
      }
    }
  }
  return tasks;
}
const rpL = (a, t) =>
  a.length
    ? `<details><summary>${t} (${a.length})</summary><ul class="pl">${a
        .slice(0, 400)
        .map(
          (x) => `<li>${esc(Array.isArray(x) ? x.join(" — ") : x)}</li>`,
        )
        .join(
          "",
        )}${a.length > 400 ? `<li>…and ${a.length - 400} more</li>` : ""}</ul></details>`
    : "";
function impReport(r, total) {
  const scan = SCAN ? `<p class="sm mu">${esc(SCAN)}</p>` : "";
  const row = (n, l, c = "") =>
    n
      ? `<div class="rw2 ${c}"><b>${fmt(n)}</b><span>${l}</span></div>`
      : "";
  return (
    scan +
    `<div class="rep"><div class="rw2"><b>${fmt(total)}</b><span>EPUB files found</span></div>${row(r.added.length, "new works added", "g")}${row(r.dup.length, "repeated: same work as a file already imported")}${row(r.upd.length, "attached to existing records")}${row(r.skip, "skipped: already imported before")}${row(r.rv, "imported after your review", "g")}${row((r.rvskip || []).length, "skipped during review", "w")}${row(r.nofile.length, "saved without the EPUB file (storage full)", "w")}${row(r.fail.length, "failed", "e")}</div>
       ${r.fail.length ? `<div class="bar"><button data-act="retry" class="pr">Retry ${r.fail.length} failed</button></div>` : ""}${r.nofile.length ? '<p class="sm">The browser has no room left for more EPUB files. Those works are in your library as “link only” (title, tags and so on were kept). Delete works you no longer need, then attach their EPUBs again.</p>' : ""}
       ${rpL(S.filter((s) => !s.hasEpub && !isEmp(s)).map((s) => [s.title || "Untitled", s.author || "", s.url || "no link"].filter(Boolean)), "Library works still without a file")}${rpL(r.fail, "Failed files")}${rpL(r.rvskip || [], "Skipped during review")}${rpL(r.nofile, "Saved without file")}${rpL(r.dup, "Repeated files")}${rpL(r.upd, "Attached to existing records")}`
  );
}
async function runTasks(tasks) {
  const pb = $("#pgb"),
    sm = $("#ir"),
    rp = $("#irp");
  if (!pb) return;
  const r = {
    added: [],
    dup: [],
    upd: [],
    nofile: [],
    fail: [],
    skip: 0,
    rv: 0,
    rvskip: [],
  };
  const RV = [],
    tally = (t, x) => {
      if (!x.linked) r.added.push(t.name);
      else if (x.dup) r.dup.push([t.name, "same as “" + x.title + "”"]);
      else r.upd.push([t.name, x.title]);
      if (x.stored) {
        if (t.key) IK.set(t.key, x.id);
      } else r.nofile.push([t.name, x.why]);
    };
  RETRY = [];
  pb.hidden = false;
  pb.value = 0;
  pb.max = tasks.length;
  rp.innerHTML = "";
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate(),
        need = tasks.reduce((n, t) => n + (t.size || 0), 0),
        free = e.quota - e.usage;
      if (need > free * 0.9)
        sm.textContent = `Heads up: these files add up to ${(need / 1048576).toFixed(0)} MB and the browser only has about ${Math.max(0, free / 1048576).toFixed(0)} MB free. Works that do not fit are still added to the library without their EPUB file.`;
    }
  } catch (e) {}
  let n = 0,
    wait = sm.textContent;
  for (const t of tasks) {
    n++;
    try {
      const k = IK.get(t.key);
      if (!RECHK && t.key && k && S.some((x) => x.id === k && x.hasEpub)) {
        r.skip++;
      } else {
        const x = await addEpub(t, { review: { mode: RVMODE, queue: RV } });
        if (!x.queued) tally(t, x);
      }
    } catch (e) {
      r.fail.push([t.name, errMsg(e)]);
      RETRY.push(t);
    }
    pb.value = n;
    sm.textContent =
      `${n} of ${tasks.length} · ${r.added.length} new · ${r.dup.length + r.upd.length + r.skip} already there · ${r.fail.length} failed${n === tasks.length ? "" : "…"}` +
      (wait && n < tasks.length ? "\n" + wait : "");
    if (n % 20 === 0) {
      await saveIK();
    }
    if (n % 5 === 0) await new Promise((q) => setTimeout(q));
  }
  if (RV.length) {
    let rest = false;
    for (const [i, it] of RV.entries()) {
      sm.textContent = `Reviewing ${i + 1} of ${RV.length}…`;
      if (!rest) {
        const a = await mdReview(it, i, RV.length);
        if (a.act === "skip") {
          r.rvskip.push([it.name, "skipped in review"]);
          continue;
        }
        mdApplyEdits(it.m, a.meta, a.orig);
        if (a.act === "all") rest = true;
      }
      try {
        const x = await commitEpub(it.buf, it.m);
        tally(it, x);
        r.rv++;
      } catch (e) {
        r.fail.push([it.name, errMsg(e)]);
      }
    }
    RV.length = 0;
  }
  await saveIK();
  pb.hidden = true;
  sm.textContent = wait || "";
  rp.innerHTML = impReport(r, tasks.length);
  toast(
    `Import finished · ${r.added.length} new · ${r.fail.length} failed`,
  );
}
async function doEpubs(files, fromFolder) {
  const sm = $("#ir");
  if (!sm) return;
  const ck = $("#rechk");
  RECHK = !!(ck && ck.checked);
  const rm = $("#rvm");
  RVMODE = rm ? rm.value : P.rvm || "incomplete";
  if (P.rvm !== RVMODE) {
    P.rvm = RVMODE;
    sp();
  }
  sm.textContent = "Reading folders…";
  $("#irp").innerHTML = "";
  SCAN = scanInfo(files, fromFolder);
  const notes = [],
    tasks = await collect(files, (t) => notes.push(t));
  if (!tasks.length) {
    sm.textContent = SCAN + " " + notes.join(" · ");
    return toast("No EPUB, HTML or PDF files found");
  }
  sm.textContent = "";
  await runTasks(tasks);
}
