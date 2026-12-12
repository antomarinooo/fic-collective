/* Metadata engine (EPUB / AO3 HTML / PDF) and EPUB parsing */
/* ---------- epub metadata ---------- */
/* ---------- metadata engine (EPUB / AO3 HTML / PDF) ----------
   Reads only what the file really says. Every value remembers where it came from (_src);
   nothing is guessed, and personal data is never touched by an import. */
const AO3_URL = /(?:archiveofourown\.(?:org|com|net)|ao3\.org)\/(?:collections\/[^\/\s"'<>]+\/)?works\/(\d+)/i;
const MD_LIST = ["fandom", "ships", "chars", "tags", "warnings", "category"];
const MD_FILL = ["author", "fandom", "ships", "chars", "tags", "series", "rating", "warnings", "category", "lang", "pub", "summary", "aoUp", "url"];
const MD_LBL = [
  ["title", /^(work )?title$/],
  ["author", /^(authors?|by|creators?|writers?)$/],
  ["summary", /^(summary|description|synopsis|blurb)$/],
  ["fandom", /^(fandoms?|fandom tags?)$/],
  ["category", /^categor(y|ies)$/],
  ["ships", /^(relationships?|relationship tags?|ships?|pairings?)$/],
  ["chars", /^(characters?|character tags?)$/],
  ["tags", /^(additional tags?|freeform tags?|free-?form|tags?|genres?|keywords?)$/],
  ["rating", /^ratings?$/],
  ["warnings", /^((archive|content) )?warnings?$/],
  ["lang", /^language$/],
  ["series", /^(series|part of series)$/],
  ["stats", /^stats?$/],
  ["words", /^(words?|word count)$/],
  ["chapters", /^chapters?$/],
  ["pub", /^(published|publication date|date published)$/],
  ["updated", /^(updated|last updated|completed|date updated)$/],
  ["status", /^status$/],
  ["url", /^(url|source|link|ao3 link|original (link|url))$/],
];
const MD_TXT = /(?:^|[\s>])(Rating|Archive Warnings?|Content Warnings?|Warnings?|Categor(?:y|ies)|Fandoms?|Relationships?|Characters?|Additional Tags|Freeform Tags|Language|Stats|Series|Summary|Published|Updated|Completed|Words|Chapters|Notes|Collections|Work Text|Status|Genres?|Tags)\s*:\s*/gi;
const mdLine = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const mdSp = (s) => String(s ?? "").replace(/\u00a0/g, " ").replace(/[ \t\f\v]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const mdKey = (l) => {
  const k = mdLine(l).replace(/:$/, "").toLowerCase(),
    h = MD_LBL.find(([, re]) => re.test(k));
  return h ? h[0] : "";
};
const mdList = (v) => {
  const seen = new Set(),
    out = [];
  for (const x of Array.isArray(v) ? v : String(v ?? "").split(/\s*[,;\n]\s*/)) {
    const t = mdLine(x).replace(/^[•·]\s*/, "");
    if (t && !seen.has(t.toLowerCase())) {
      seen.add(t.toLowerCase());
      out.push(t);
    }
  }
  return out.slice(0, 300).join(", ");
};
const mdDate = (v) => {
  const s = String(v || ""),
    m = s.match(/(\d{4})-(\d\d)-(\d\d)/);
  if (m) return m[0];
  const t = Date.parse(s);
  return t && /\d{4}/.test(s) ? new Date(t).toISOString().slice(0, 10) : "";
};
const mdJunkTitle = (t) => {
  t = mdLine(t);
  return (
    !t ||
    /^(untitled|unknown|document\d*|new document|index|title|cover|title page|preface|work details|table of contents|contents|microsoft word.*)$/i.test(t) ||
    /\.(docx?|pdf|html?|epub|txt|rtf|odt)$/i.test(t) ||
    /[\\/]/.test(t)
  );
};
const mdJunkAuthor = (a) => !mdLine(a) || /^(unknown|admin(istrator)?|user|owner|pc|calibre|root)$/i.test(mdLine(a)) || /^microsoft/i.test(mdLine(a));
function mdBlock(el) {
  const c = el.cloneNode(true);
  c.querySelectorAll("br").forEach((b) => b.replaceWith("\n"));
  const ps = [...c.querySelectorAll("p")];
  return ps.length ? ps.map((p) => mdSp(p.textContent)).filter(Boolean).join("\n\n") : mdSp(c.textContent);
}
function mdStats(s, o) {
  const w = s.match(/words?\s*:?\s*(\d[\d.,\s]*\d|\d)/i);
  if (w) {
    const n = +w[1].replace(/\D/g, "");
    if (n && !o.words) o.words = n;
  }
  const c = s.match(/chapters?\s*:?\s*(\d+)\s*\/\s*(\d+|\?)/i);
  if (c) {
    if (!o.chapters) o.chapters = +c[1];
    if (c[2] !== "?") {
      o.chTotal = +c[2];
      o.complete = +c[1] >= +c[2];
    } else o.complete = false;
  } else {
    const c1 = s.match(/chapters?\s*:?\s*(\d+)\b/i);
    if (c1 && !o.chapters) o.chapters = +c1[1];
  }
  const p = s.match(/published\s*:?\s*(\d{4}-\d\d-\d\d)/i);
  if (p && !o.pub) o.pub = p[1];
  const u = s.match(/(updated|completed)\s*:?\s*(\d{4}-\d\d-\d\d)/i);
  if (u) {
    if (!o.aoUp) o.aoUp = u[2];
    if (/completed/i.test(u[1])) o.complete = true;
  }
}
/* [label, value] pairs -> metadata fields */
function mdPairsToMeta(pairs) {
  const o = {},
    put = (k, v) => {
      if (v === "" || v == null) return;
      if (!o[k]) o[k] = v;
      else if (MD_LIST.includes(k)) o[k] = mdList(o[k] + ", " + v);
    };
  for (const [label, raw] of pairs) {
    const k = mdKey(label),
      v = mdLine(raw);
    if (!k || (!v && k !== "summary")) continue;
    if (k === "stats") mdStats(v, o);
    else if (k === "words") mdStats("Words: " + v, o);
    else if (k === "chapters") mdStats("Chapters: " + v, o);
    else if (k === "category") {
      const parts = mdList(v).split(", "),
        cats = parts.filter((x) => /^(f\/f|f\/m|m\/m|gen|multi|other|no category)$/i.test(x)),
        rest = parts.filter((x) => !cats.includes(x));
      if (cats.length) put("category", cats.join(", "));
      if (rest.length) put("fandom", rest.join(", "));
    } else if (k === "pub") {
      const d = mdDate(v);
      if (d && !o.pub) o.pub = d;
    } else if (k === "updated") {
      const d = mdDate(v);
      if (d) {
        if (!o.aoUp) o.aoUp = d;
        if (/^completed/i.test(mdLine(label))) o.complete = true;
      }
    } else if (k === "status") {
      if (/in[- ]progress|incomplete|ongoing|wip/i.test(v)) o.complete = false;
      else if (/complete/i.test(v)) o.complete = true;
    } else if (k === "series") put("series", v.replace(/^part\s+\d+\s+of\s+/i, ""));
    else if (k === "summary") put("summary", mdSp(raw));
    else if (k === "url") {
      const m = v.match(AO3_URL);
      if (m) put("url", "https://archiveofourown.org/works/" + m[1]);
    } else if (k === "author") put("author", mdList(v.replace(/^by\s+/i, "")));
    else if (MD_LIST.includes(k)) put(k, mdList(v));
    else put(k, v);
  }
  return o;
}
/* "Key: value Key: value ..." running text (PDF pages, plain exports) */
function mdLabeled(text) {
  const t = String(text || "").slice(0, 9000),
    re = new RegExp(MD_TXT.source, "gi"),
    hits = [];
  let m;
  while ((m = re.exec(t))) hits.push({ label: m[1], at: m.index + m[0].length, start: m.index + m[0].length - m[0].trimStart().length });
  const pairs = [];
  hits.forEach((h, i) => {
    if (/^(notes|collections|work text)$/i.test(h.label)) return;
    let end = i + 1 < hits.length ? hits[i + 1].start : t.length,
      v = t.slice(h.at, end);
    const cap = /^summary$/i.test(h.label) ? 2500 : 700;
    v = v.slice(0, cap).split(/\n\s*(?:Chapter \d+|\*\*\*|Work Text)/i)[0];
    pairs.push([h.label, /^summary$/i.test(h.label) ? v : v.replace(/\n/g, " ")]);
  });
  return pairs;
}
/* structured pairs from a parsed document: dt/dd, tables, <b>Label:</b> value */
function mdPairsFromDoc(doc) {
  const pairs = [],
    val = (el) => {
      const a = [...el.querySelectorAll("a")].map((x) => mdLine(x.textContent)).filter(Boolean);
      return a.length ? a.join(", ") : mdLine(el.textContent);
    };
  doc.querySelectorAll("dt").forEach((dt) => {
    const dd = dt.nextElementSibling;
    if (dd && dd.tagName === "DD") pairs.push([dt.textContent, val(dd)]);
  });
  doc.querySelectorAll("tr").forEach((tr) => {
    if (tr.children.length === 2 && mdKey(tr.children[0].textContent)) pairs.push([tr.children[0].textContent, val(tr.children[1])]);
  });
  doc.querySelectorAll("b,strong").forEach((b) => {
    const l = mdLine(b.textContent);
    if (!/:$/.test(l) || l.length > 30 || !mdKey(l)) return;
    let v = "",
      n = b.nextSibling;
    while (n && !(n.nodeType === 1 && /^(B|STRONG|BR|P|DIV)$/i.test(n.tagName))) {
      v += n.textContent;
      n = n.nextSibling;
    }
    pairs.push([l, v]);
  });
  return pairs;
}
function mdSummaryDoc(doc) {
  let el = doc.querySelector(".summary blockquote");
  if (!el)
    for (const p of doc.querySelectorAll("p,h2,h3,strong,b")) {
      if (/^summary:?$/i.test(mdLine(p.textContent))) {
        const n = p.nextElementSibling;
        if (n && n.matches("blockquote,div,p")) {
          el = n;
          break;
        }
      }
    }
  return el ? mdBlock(el) : "";
}
function mdTitleAuthorDoc(doc) {
  const h1 = doc.querySelector("#preface h1, .meta h1, h1"),
    by = doc.querySelector(".byline"),
    o = {};
  if (h1) o.title = mdLine(h1.textContent);
  if (by) {
    const a = [...by.querySelectorAll("a")].map((x) => mdLine(x.textContent)).filter(Boolean);
    o.author = a.join(", ") || mdLine(by.textContent).replace(/^by\s+/i, "");
  }
  return o;
}
function mdMerge(list) {
  const m = {},
    src = {};
  for (const [o, why] of list)
    for (const k in o) {
      const v = o[k];
      if (k === "_src" || v === "" || v == null || v === 0 || (typeof v === "number" && isNaN(v))) continue;
      if (m[k] === undefined) {
        m[k] = v;
        src[k] = why;
      }
    }
  m._src = src;
  return m;
}
/* user/extension values on top of an extracted result; empty values never erase */
function mdOverlay(m, o, why) {
  m._src = m._src || {};
  for (const k in o || {}) {
    let v = o[k];
    if (v === "" || v == null || k === "_src") continue;
    if (MD_LIST.includes(k)) v = mdList(v);
    if (k === "words" || k === "chapters" || k === "chTotal") v = +v || 0;
    if (!v && v !== false) continue;
    m[k] = v;
    m._src[k] = why;
  }
  return m;
}
const mdCount = (txt) => (String(txt || "").match(/\S+/g) || []).length;
function mdFromHtmlDoc(d, html, name) {
  const scope = d.querySelector("#preface") || d.body || d,
    pm = mdPairsToMeta(mdPairsFromDoc(scope)),
    ta = mdTitleAuthorDoc(d),
    meta = (n) => {
      const e = d.querySelector(`meta[name="${n}" i],meta[property="${n}" i]`);
      return e ? mdLine(e.getAttribute("content")) : "";
    },
    list = [];
  const structured = Object.keys(pm).length >= 2;
  list.push([{ ...pm, summary: mdSummaryDoc(d) || pm.summary }, "file"]);
  if (structured || d.querySelector("#preface,.byline")) list.push([ta, "file"]);
  if (!structured) {
    const txt = mdLabeled((scope.textContent || "").replace(/[ \t]+/g, " "));
    if (txt.length >= 2) list.push([mdPairsToMeta(txt), "file text"]);
  }
  const jt = meta("og:title") || meta("twitter:title"),
    ttl = mdLine((d.querySelector("title") || {}).textContent).replace(/\s*[|\-–—]\s*(Archive of Our Own|AO3|FanFiction\.Net|Wattpad|Royal Road|Scribble Hub)\b.*$/i, "");
  const byMeta = meta("author") || meta("article:author") || meta("dc.creator"),
    desc = meta("description") || meta("og:description") || meta("dc.description"),
    kw = [...d.querySelectorAll('meta[property="article:tag" i]')].map((e) => e.getAttribute("content")).join(", ") || meta("keywords");
  list.push([{ title: mdJunkTitle(jt) ? "" : jt, author: mdJunkAuthor(byMeta) ? "" : byMeta, summary: desc.length > 20 ? desc : "", tags: mdList(kw) }, "html meta"]);
  list.push([{ title: mdJunkTitle(ttl) ? "" : ttl }, "html title"]);
  const can = (d.querySelector('link[rel="canonical" i]') || {}).href || "",
    um = (can.match(AO3_URL) || String(html || "").slice(0, 300000).match(AO3_URL)) || null;
  if (um) list.push([{ url: "https://archiveofourown.org/works/" + um[1] }, "file"]);
  return mdMerge(list);
}
/* ---- EPUB ---- */
const mdNormPath = (p) => {
  const out = [];
  for (const s of p.split("/")) s === ".." ? out.pop() : s && s !== "." && out.push(s);
  return out.join("/");
};
async function mdTocCount(z, man, dir, X) {
  const skip = /^(cover|title( page)?|contents|table of contents|copyright|preface|work details|afterword|notes?|about|acknowledg|dedication|start)\b/i;
  try {
    const ncx = Object.values(man).find((i) => /dtbncx/.test(i.mt));
    if (ncx) {
      const f = z.file(mdNormPath(dir + ncx.href));
      if (f) {
        const nm = X(await f.async("string")).getElementsByTagNameNS("*", "navMap")[0];
        if (nm) {
          const pts = [...nm.children].filter((e) => /navPoint$/i.test(e.localName)),
            n = pts.filter((e) => !skip.test(mdLine((e.getElementsByTagNameNS("*", "text")[0] || {}).textContent))).length;
          if (n >= 2) return n;
        }
      }
    }
    const nav = Object.values(man).find((i) => /\bnav\b/.test(i.pr));
    if (nav) {
      const f = z.file(mdNormPath(dir + nav.href));
      if (f) {
        const ol = X(await f.async("string"), "text/html").querySelector("nav ol, ol");
        if (ol) {
          const n = [...ol.children].filter((li) => li.tagName === "LI" && !skip.test(mdLine((li.querySelector("a,span") || li).textContent))).length;
          if (n >= 2) return n;
        }
      }
    }
  } catch (e) {}
  return 0;
}
async function mdFromEpub(z) {
  const X = (t, m = "text/xml") => new DOMParser().parseFromString(t, m);
  let op = "";
  try {
    const c = z.file("META-INF/container.xml");
    if (c) {
      const r = X(await c.async("string")).querySelector("rootfile");
      op = (r && r.getAttribute("full-path")) || "";
    }
  } catch (e) {}
  if (!op || !z.file(op)) op = Object.keys(z.files).find((n) => /\.opf$/i.test(n) && !/^__MACOSX/.test(n)) || "";
  if (!op) throw new Error("No package (OPF) found: this does not look like an EPUB");
  const ox = await z.file(op).async("string");
  let o = X(ox);
  if (o.querySelector("parsererror")) o = X(ox, "text/html");
  const g = (n) => {
      let a = [...o.getElementsByTagNameNS("*", n)];
      if (!a.length) a = [...o.getElementsByTagName("dc:" + n)];
      return a.map((e) => e.textContent.trim()).filter(Boolean);
    },
    metas = [...o.getElementsByTagNameNS("*", "meta")],
    mv = (name) => {
      const e = metas.find((x) => x.getAttribute("name") === name);
      return e ? mdLine(e.getAttribute("content")) : "";
    };
  /* fields written by this app when it converted an HTML/PDF */
  const fc = {},
    fcs = {};
  for (const e of metas) {
    const n = e.getAttribute("name") || "";
    if (n.startsWith("fc:")) fc[n.slice(3)] = e.getAttribute("content") || "";
  }
  try {
    Object.assign(fcs, JSON.parse(fc.src || "{}"));
  } catch (e) {}
  const fcm = {};
  for (const k of ["fandom", "ships", "chars", "tags", "series", "rating", "warnings", "category", "lang", "aoUp"]) if (fc[k]) fcm[k] = fc[k];
  for (const k of ["words", "chapters", "chTotal"]) if (+fc[k]) fcm[k] = +fc[k];
  if (fc.complete === "1" || fc.complete === "0") fcm.complete = fc.complete === "1";
  const creators = [...o.getElementsByTagNameNS("*", "creator")]
    .filter((e) => (e.getAttribute("opf:role") || e.getAttribute("role") || "aut").toLowerCase() === "aut")
    .map((e) => mdLine(e.textContent))
    .filter((a) => a && !mdJunkAuthor(a));
  const collection = metas.find((x) => x.getAttribute("property") === "belongs-to-collection"),
    d0 = g("description")[0];
  let summary = "";
  if (d0) summary = /<[a-z][\s\S]*>/i.test(d0) ? mdBlock(X(d0, "text/html").body) : mdSp(d0);
  const urlSrc = [...g("source"), ...g("identifier"), ...g("relation")].find((x) => AO3_URL.test(x)),
    opfM = {
      title: mdJunkTitle(g("title")[0]) ? "" : g("title")[0],
      author: mdList(creators),
      summary,
      lang: g("language")[0] || "",
      series: mv("calibre:series") || (collection ? mdLine(collection.textContent) : ""),
      url: urlSrc ? "https://archiveofourown.org/works/" + urlSrc.match(AO3_URL)[1] : "",
      pub: mdDate(g("date")[0]),
    };
  /* the first few spine documents often hold the details page (AO3 preface, FanFicFare title page) */
  const dir = op.replace(/[^/]*$/, ""),
    man = {};
  [...o.getElementsByTagNameNS("*", "item")].forEach((i) => (man[i.getAttribute("id")] = { href: i.getAttribute("href") || "", mt: i.getAttribute("media-type") || "", pr: i.getAttribute("properties") || "" }));
  const spine = [...o.getElementsByTagNameNS("*", "itemref")].map((i) => man[i.getAttribute("idref")]).filter((i) => i && /html|xml/i.test(i.mt));
  let page = null,
    pageIx = -1,
    pageHtml = "";
  for (const [ix, it] of spine.slice(0, 5).entries()) {
    const f = z.file(mdNormPath(dir + it.href)) || z.file(mdNormPath(dir + decodeURIComponent(it.href)));
    if (!f) continue;
    const raw = await f.async("string");
    if (raw.length > 600000) continue;
    const d = X(raw, "text/html"),
      pairs = mdPairsFromDoc(d);
    let pm = mdPairsToMeta(pairs);
    if (Object.keys(pm).length < 2) {
      const lab = mdPairsToMeta(mdLabeled((d.body ? d.body.textContent : "").replace(/[ \t]+/g, " ")));
      if (Object.keys(lab).length >= 2) pm = lab;
    }
    if (Object.keys(pm).length >= 2) {
      page = { ...pm, ...(mdTitleAuthorDoc(d).author ? { author: mdTitleAuthorDoc(d).author } : {}) };
      const ta = mdTitleAuthorDoc(d);
      if (ta.title && !mdJunkTitle(ta.title)) page.title = ta.title;
      const sm = mdSummaryDoc(d);
      if (sm) page.summary = sm;
      pageIx = ix;
      pageHtml = raw.slice(0, 200000);
      break;
    }
  }
  const subj = mdList(g("subject").filter((s) => !/^fan ?fiction$/i.test(s))),
    pageUrl = pageHtml.match(AO3_URL),
    m = mdMerge([
      [fcm, "file"],
      [opfM, "epub metadata"],
      [page || {}, "details page"],
      [pageUrl ? { url: "https://archiveofourown.org/works/" + pageUrl[1] } : {}, "details page"],
      [{ tags: subj }, "epub subjects"],
    ]);
  for (const k in fcs) if (m._src[k]) m._src[k] = fcs[k];
  if (!m.title) {
    const firstDoc = spine[0] && z.file(mdNormPath(dir + spine[0].href));
    if (firstDoc) {
      const t = mdLine((X(await firstDoc.async("string"), "text/html").querySelector("title") || {}).textContent);
      if (!mdJunkTitle(t)) {
        m.title = t;
        m._src.title = "first page title";
      }
    }
  }
  if (!m.chapters) {
    const n = await mdTocCount(z, man, dir, X);
    if (n) {
      m.chapters = n;
      m._src.chapters = "table of contents";
    } else if (spine.length) {
      m.chapters = spine.length;
      m._src.chapters = "file structure";
    }
  }
  if (!m.words) {
    let n = 0,
      c = 0;
    for (const [ix, it] of spine.entries()) {
      if (ix === pageIx || /\bnav\b/.test(it.pr)) continue;
      const f = z.file(mdNormPath(dir + it.href));
      if (!f) continue;
      n += mdCount((await f.async("string")).replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " "));
      if (++c % 25 === 0) await new Promise((q) => setTimeout(q));
    }
    if (n) {
      m.words = n;
      m._src.words = "counted from the file";
    }
  }
  return m;
}
async function parseEpub(buf) {
  return mdFromEpub(await JSZip.loadAsync(buf));
}
/* OPF written by the HTML/PDF converters: Dublin Core + fc:* so nothing is lost on re-read */
function mdOpf(m, chs) {
  const e = esc,
    mt = (k, v) => (v === "" || v == null || v === 0 ? "" : `<meta name="fc:${k}" content="${e(v)}"/>`),
    authors = String(m.author || "").split(/\s*,\s*/).filter(Boolean);
  return `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">${e(m.url || "urn:uuid:" + crypto.randomUUID())}</dc:identifier><dc:title>${e(m.title || "Untitled")}</dc:title>${authors.map((a) => `<dc:creator>${e(a)}</dc:creator>`).join("")}${m.summary ? `<dc:description>${e(m.summary)}</dc:description>` : ""}${m.url ? `<dc:source>${e(m.url)}</dc:source>` : ""}${m.pub ? `<dc:date>${e(m.pub)}</dc:date>` : ""}${["fandom", "ships", "chars", "tags", "series", "rating", "warnings", "category", "lang", "words", "chapters", "chTotal", "aoUp"].map((k) => mt(k, m[k])).join("")}${m.complete != null ? mt("complete", m.complete ? "1" : "0") : ""}${mt("src", JSON.stringify(m._src || {}))}</metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chs.map((_, k) => `<item id="c${k}" href="c${k}.xhtml" media-type="application/xhtml+xml"/>`).join("")}</manifest><spine>${chs.map((_, k) => `<itemref idref="c${k}"/>`).join("")}</spine></package>`;
}
const sameWork = (x, m) => {
  const a = wid(m.url),
    b = wid(x.url);
  if (a && b) return a === b;
  return !!(
    x.title &&
    m.title &&
    x.title.toLowerCase() === m.title.toLowerCase() &&
    String(x.author || "").toLowerCase() ===
      String(m.author || "").toLowerCase()
  );
};
const errMsg = (e) =>
  e && e.name === "QuotaExceededError"
    ? "storage is full"
    : (e && (e.message || e.name)) || String(e);
/* Fills only what is empty. Titles that are placeholders ("Work 123") are replaced.
   Notes, tags, collections, status, rating, progress and highlights are never touched. */
function mdFill(s, m) {
  const blank = (v) => v === "" || v == null || v === 0 || (Array.isArray(v) && !v.length),
    U = m._src || {};
  const hadCh = !!s.chapters;
  let n = 0;
  s.mdSrc = s.mdSrc || {};
  const set = (k, v) => {
    s[k] = v;
    if (U[k]) s.mdSrc[k] = U[k];
    n++;
  };
  if (m.title && (blank(s.title) || /^Work \d+$/.test(s.title))) set("title", m.title);
  for (const k of MD_FILL) if (!blank(m[k]) && blank(s[k])) set(k, m[k]);
  for (const k of ["words", "chapters", "chTotal"]) if (m[k] && !s[k]) set(k, m[k]);
  if (s.complete == null && m.complete != null) set("complete", m.complete);
  if (!hadCh && s.chapters && !s.seenCh) s.seenCh = s.chapters; /* avoids a false "new chapters" alert */
  return n;
}
const matchWork = (m) => {
  const k = nrm(m.title),
    c = k ? S.filter((x) => nrm(x.title) === k) : [];
  return S.find((x) => sameWork(x, m)) || (c.length === 1 ? c[0] : null);
};
async function prepareEpub(f) {
  const buf = await f.arrayBuffer(),
    m = await parseEpub(buf);
  if (!m.title) {
    m.title = String(f.name || "").replace(/^.*[\\/]/, "").replace(/\.(epub|html?|pdf)$/i, "") || "Untitled";
    m._src.title = "filename";
  }
  return { buf, m };
}
async function commitEpub(buf, m, refresh) {
  const ex = matchWork(m);
  let s = ex,
    linked = !!ex,
    dup = linked && s.hasEpub;
  if (!s) {
    s = mk({ title: m.title, author: m.author || "", url: m.url || "", chapters: m.chapters || 0 });
    s.mdSrc = {};
    for (const k of ["title", "author", "url", "chapters"]) if (s[k] && m._src && m._src[k]) s.mdSrc[k] = m._src[k];
    S.push(s);
  }
  const prevCh = chKnown(s);
  mdFill(s, m);
  if (refresh && linked) {
    /* new file from AO3: counters follow the file, everything personal stays */
    for (const k of ["words", "chapters", "chTotal"]) if (m[k]) s[k] = m[k];
    if (m.complete != null) s.complete = m.complete;
    if (m.aoUp) s.aoUp = m.aoUp;
    if (m.chapters && m.chapters > prevCh) s.upd = { at: Date.now(), from: prevCh, to: m.chapters, seen: 0 };
    s.chg = s.chg || [];
    s.chg.unshift({ t: Date.now(), d: [{ k: "file" }] });
    s.chg.length = Math.min(s.chg.length, 40);
  }
  let stored = true,
    why = "";
  try {
    await put("f", s.id, buf);
    s.hasEpub = true;
  } catch (e) {
    stored = false;
    why = errMsg(e);
  }
  try {
    await save(s);
  } catch (e) {
    if (!linked) S = S.filter((x) => x !== s);
    throw e;
  }
  return { id: s.id, title: s.title, linked, dup, stored, why };
}
/* ov.meta: trusted values that win over the file (e.g. scraped from the AO3 page);
   ov.review: { mode, queue } to hold files for a manual check instead of importing */
async function addEpub(f, ov = {}) {
  const { buf, m } = await prepareEpub(f);
  if (ov.meta) mdOverlay(m, ov.meta, "AO3 page");
  const rv = ov.review;
  if (rv && rv.mode !== "off" && rv.queue.length < 100) {
    const ex = matchWork(m),
      weak = !m.title || (m._src && m._src.title === "filename") || !m.author;
    if (rv.mode === "all" || (!ex && weak)) {
      rv.queue.push({ name: f.name, key: f.key, buf, m, match: ex });
      return { queued: true };
    }
  }
  return commitEpub(buf, m, ov.refresh);
}
function mdApplyEdits(m, ed, orig) {
  m._src = m._src || {};
  for (const k in ed) {
    let v = ed[k];
    if (v === (orig[k] ?? "")) continue;
    if (v === "") {
      delete m[k];
      delete m._src[k];
      continue;
    }
    if (MD_LIST.includes(k)) v = mdList(v);
    if (k === "words" || k === "chapters") v = +String(v).replace(/\D/g, "") || 0;
    if (!v) {
      delete m[k];
      delete m._src[k];
      continue;
    }
    m[k] = v;
    m._src[k] = "edited by you";
  }
}
/* one file at a time; resolves { act: "ok" | "skip" | "all", meta } */
function mdReview(item, i, n) {
  return new Promise((resolve) => {
    const d = $("#dlg"),
      m = item.m,
      U = m._src || {},
      orig = {},
      bd = (k) => (U[k] ? `<span class="mu sm"> · ${esc(U[k])}</span>` : m[k] ? "" : `<span class="mu sm"> · not found</span>`),
      miss = ["title", "author", "fandom", "summary"].filter((k) => !m[k] || (k === "title" && U.title === "filename"));
    dReset();
    d.className = "";
    d.dataset.id = "";
    FL.forEach((k) => (orig[k] = m[k] ? String(m[k]) : ""));
    orig.summary = m.summary || "";
    d.innerHTML = `<h2>Review metadata</h2><p class="sm mu">${i + 1} of ${n} · ${esc(item.name)}</p>${item.match ? `<p class="sm">This matches “${esc(item.match.title)}” in your library: only its empty fields will be filled, nothing is overwritten.</p>` : ""}${miss.length ? `<p class="sm">Not found in the file: ${miss.map((k) => (k === "title" && U.title === "filename" ? "title (using the file name)" : LBL[k] || k)).join(", ")}.</p>` : ""}${FL.map((k) => `<label>${LBL[k] || k}${bd(k)}<input data-rk="${k}" value="${esc(orig[k])}"></label>`).join("")}<label>summary${bd("summary")}<textarea data-rk="summary" rows="4">${esc(orig.summary)}</textarea></label><p class="sm mu">Empty fields stay empty: nothing is invented. Your notes, tags, collections and reading status are never touched.</p><div class="bar"><button id="rv-ok" class="pr">Import</button><button id="rv-skip">Skip this file</button><button id="rv-all">Import the rest as they are</button></div>`;
    let fin = false;
    const done = (act) => {
      if (fin) return;
      fin = true;
      d.removeEventListener("click", on);
      d.removeEventListener("cancel", onc);
      d.removeEventListener("close", onx);
      const meta = {};
      d.querySelectorAll("[data-rk]").forEach((el) => (meta[el.dataset.rk] = el.value.trim()));
      if (d.open) d.close();
      resolve({ act, meta, orig });
    };
    const on = (e) => {
        const id = e.target.closest("button") && e.target.closest("button").id;
        if (id === "rv-ok") done("ok");
        else if (id === "rv-skip") done("skip");
        else if (id === "rv-all") done("all");
      },
      onc = (e) => {
        e.preventDefault();
        done("skip");
      },
      onx = () => done("skip");
    d.addEventListener("click", on);
    d.addEventListener("cancel", onc);
    d.addEventListener("close", onx);
    if (!d.open) d.showModal();
    focusDlg(d);
  });
}
