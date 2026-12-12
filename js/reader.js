/* EPUB reader */
/* ---------- reader ---------- */
const paged = () => P.mode === "pages";
function applyR() {
  const rd = $("#rd"),
    ch = $("#ch"),
    v = $("#vw");
  if (rd.hidden || !ch) return;
  const [t, c] = TH[P.th] || TH.light,
    x = ch.style;
  rd.style.setProperty("--rbg", P.readerBg || t);
  rd.style.setProperty("--rfg", P.readerFg || c);
  {
    const bg = String(P.readerBg || t).replace("#", ""),
      h = bg.length === 3 ? bg.replace(/./g, "$&$&") : bg,
      L = /^[0-9a-f]{6}$/i.test(h)
        ? (0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4), 16)) / 255
        : 0;
    rd.style.setProperty("--ufg", L < 0.55 ? "#ffffff" : "#111111");
  }
  rd.dataset.animation = P.pageAnimation || "slide";
  rd.style.setProperty("--m", P.mg + "px");
  rd.classList.toggle("noi", !(paged() ? P.infoPg : P.infoSc).length);
  x.fontFamily = P.font;
  x.fontSize = (18 * P.size) / 100 + "px";
  x.lineHeight = P.lh;
  x.textAlign = P.al;
  x.setProperty("--ps", P.ps + "em");
  v.classList.toggle("pg", paged());
  if (paged()) {
    const V = v.clientWidth,
      H = v.clientHeight,
      W = Math.min(V, Math.max(220, Math.min(P.w, V - 2 * P.mg))),
      G = Math.max(0, V - W);
    x.boxSizing = "content-box";
    x.maxWidth = "none";
    x.width = W + "px";
    x.height = Math.max(100, H - 48) + "px";
    x.padding = "24px " + G / 2 + "px";
    x.columnWidth = W + "px";
    x.columnGap = G + "px";
    x.columnFill = "auto";
    x.setProperty("--ph", Math.max(100, H - 48) + "px");
    rd.style.setProperty("--w", W + 2 * P.mg + "px");
  } else {
    x.boxSizing = "";
    x.width = "";
    x.height = "";
    x.columnWidth = "";
    x.columnGap = "";
    x.columnFill = "";
    x.maxWidth = P.w + "px";
    x.padding = "32px " + P.mg + "px 120px";
    rd.style.setProperty("--w", P.w + "px");
  }
}
const npg = (v) => {
  const ch = $("#ch"),
    sp = $("#sp"),
    cw = v.clientWidth;
  if (sp && ch && cw)
    sp.style.left =
      Math.max(1, Math.round(ch.scrollWidth / cw)) * cw - 1 + "px";
  return Math.max(1, Math.round(v.scrollWidth / cw));
};
function curF() {
  const v = $("#vw");
  if (paged()) {
    const n = npg(v);
    return n > 1 ? Math.round(v.scrollLeft / v.clientWidth) / (n - 1) : 1;
  }
  return v.scrollHeight > v.clientHeight
    ? v.scrollTop / (v.scrollHeight - v.clientHeight)
    : 1;
}
function setF(f, m) {
  const v = $("#vw");
  if (paged()) {
    let p = Math.round(f * (npg(v) - 1));
    if (m)
      p = Math.floor(
        (m.getBoundingClientRect().left -
          v.getBoundingClientRect().left +
          v.scrollLeft) /
          v.clientWidth,
      );
    v.scrollTop = 0;
    v.scrollLeft = Math.max(0, p) * v.clientWidth;
  } else {
    v.scrollLeft = 0;
    v.scrollTop = m
      ? m.getBoundingClientRect().top -
        v.getBoundingClientRect().top +
        v.scrollTop -
        v.clientHeight / 3
      : f * (v.scrollHeight - v.clientHeight);
  }
}
function pgAnim(d) {
  const ch = $("#ch"),
    a = P.pageAnimation || "slide";
  if (!ch || !ch.animate || a === "none") return;
  ch.getAnimations().forEach((x) => x.cancel());
  ch.animate(
    a === "fade"
      ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ transform: "translateX(" + (d < 0 ? -44 : 44) + "px)", opacity: 0.2 }, { transform: "translateX(0)", opacity: 1 }],
    { duration: a === "fade" ? 320 : 280, easing: "ease-out" },
  );
}
function turn(d) {
  if (!R) return;
  const v = $("#vw");
  if (paged()) {
    const p = Math.round(v.scrollLeft / v.clientWidth) + d;
    if (p >= 0 && p < npg(v)) {
      v.scrollLeft = p * v.clientWidth;
      pgAnim(d);
      prog();
      return;
    }
  }
  const j = R.i + d;
  if (j < 0 || j >= R.n)
    return toast(d > 0 ? "End of the book" : "Start of the book");
  R.dir = d;
  show(j, paged() && d < 0 ? 1 : 0);
}
const rp = (base, rel) => {
  try {
    return decodeURIComponent(
      new URL(rel, "http://x/" + base).pathname,
    ).slice(1);
  } catch (e) {
    return rel;
  }
};
const MIME = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
};
async function openBook(buf) {
  const z = await JSZip.loadAsync(buf),
    X = (t, m = "text/xml") => new DOMParser().parseFromString(t, m);
  const op = X(await z.file("META-INF/container.xml").async("string"))
    .querySelector("rootfile")
    .getAttribute("full-path");
  const o = X(await z.file(op).async("string")),
    all = (n) => [...o.getElementsByTagNameNS("*", n)],
    man = {};
  all("item").forEach(
    (i) =>
      (man[i.getAttribute("id")] = {
        h: rp(op, i.getAttribute("href")),
        p: i.getAttribute("properties") || "",
      }),
  );
  const spine = all("itemref")
    .map((i) => man[i.getAttribute("idref")])
    .filter((m) => m && z.file(m.h))
    .map((m) => m.h);
  if (!spine.length) throw 0;
  let items = [],
    base = op;
  const nx = Object.values(man).find((m) => /\bnav\b/.test(m.p)),
    sp = o.querySelector("spine"),
    sid = sp && sp.getAttribute("toc");
  try {
    if (nx && z.file(nx.h)) {
      base = nx.h;
      const d = X(await z.file(nx.h).async("string"), "text/html");
      items = [
        ...(d.querySelector("nav") || d).querySelectorAll("a"),
      ].map((a) => [a.textContent.trim(), a.getAttribute("href") || ""]);
    } else if (sid && man[sid] && z.file(man[sid].h)) {
      base = man[sid].h;
      const d = X(await z.file(base).async("string"));
      items = [...d.getElementsByTagNameNS("*", "navPoint")].map((p) => [
        p.getElementsByTagNameNS("*", "text")[0].textContent.trim(),
        p.getElementsByTagNameNS("*", "content")[0].getAttribute("src"),
      ]);
    }
  } catch (e) {}
  let toc = items
    .map(([l, h]) => ({ l, i: spine.indexOf(rp(base, h)) }))
    .filter((t) => t.i >= 0 && t.l);
  if (!toc.length)
    toc = spine.map((_, i) => ({ l: "Part " + (i + 1), i }));
  const sz = spine.map((h) => {
      try {
        return Math.max(1, z.file(h)._data.uncompressedSize || 1);
      } catch (e) {
        return 1;
      }
    }),
    tot = sz.reduce((a, b) => a + b, 0);
  let c0 = 0;
  const cum = sz.map((x) => {
      const r = c0 / tot;
      c0 += x;
      return r;
    }),
    wt = sz.map((x) => x / tot);
  const starts = [...new Set(toc.map((t) => t.i))].sort((a, b) => a - b);
  return {
    z,
    spine,
    toc,
    starts,
    cum,
    wt,
    tot,
    n: spine.length,
    i: 0,
    lock: false,
  };
}
function hlApply(root, s, e, k, c) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT),
    list = [];
  let pos = 0,
    n;
  while ((n = w.nextNode())) {
    const len = n.nodeValue.length;
    if (pos + len > s && pos < e)
      list.push([n, Math.max(s - pos, 0), Math.min(e - pos, len)]);
    pos += len;
  }
  list.forEach(([n, a, b]) => {
    const r = document.createRange();
    r.setStart(n, a);
    r.setEnd(n, b);
    const m = document.createElement("mark");
    m.dataset.h = k;
    if (c) m.style.background = hlBg(c);
    if (typeof k === "number" && cur && cur.hl[k] && cur.hl[k].n) m.classList.add("hn");
    r.surroundContents(m);
  });
}
async function show(i, f = 0, h) {
  hlHide();
  R.lock = true;
  R.i = Math.max(0, Math.min(R.n - 1, i));
  applyR();
  const d = new DOMParser().parseFromString(
    await R.z.file(R.spine[R.i]).async("string"),
    "text/html",
  );
  d.querySelectorAll(
    "script,style,link,meta,base,iframe,object,embed,form,title",
  ).forEach((e) => e.remove());
  d.querySelectorAll("*").forEach((e) =>
    [...e.attributes].forEach((a) => {
      if (
        /^on/i.test(a.name) ||
        a.name === "style" ||
        a.name === "srcset"
      )
        e.removeAttribute(a.name);
    }),
  );
  d.querySelectorAll("a").forEach((a) => {
    const u = a.getAttribute("href") || "";
    a.removeAttribute("href");
    if (/^https?:/i.test(u)) {
      a.setAttribute("href", u);
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
  });
  for (const im of d.querySelectorAll("img")) {
    const s = im.getAttribute("src") || "",
      p = rp(R.spine[R.i], s),
      fl = !/^data:/.test(s) && R.z.file(p);
    if (fl)
      im.src =
        "data:" +
        (MIME[p.split(".").pop().toLowerCase()] || "image/jpeg") +
        ";base64," +
        (await fl.async("base64"));
    else if (!/^data:/.test(s)) im.remove();
  }
  const ch = $("#ch");
  ch.innerHTML =
    d.body.innerHTML +
    (R.i < R.n - 1
      ? '<p class="nx"><button data-act="next">Next part ›</button></p>'
      : '<p class="nx" style="opacity:.55">The end</p>');
  pgAnim(R.dir || 1);
  R.dir = 1;
  R.cw = Math.max(1, ch.textContent.trim().split(/\s+/).length);
  cur.hl.forEach((q, k) => {
    if (q.i === R.i) hlApply(ch, q.s, q.e, k, q.c || HLD);
  });
  if (R.qm && R.qm.i === R.i) {
    hlApply(ch, R.qm.s, R.qm.e, "q", "#ffd84d");
    R.qm = null;
    setTimeout(() => {
      const c2 = $("#ch");
      if (c2)
        c2.querySelectorAll('mark[data-h="q"]').forEach((m) => m.replaceWith(...m.childNodes));
    }, 6000);
  }
  const go2 = () =>
    setF(
      f,
      h !== undefined
        ? ch.querySelector('mark[data-h="' + h + '"]')
        : null,
    );
  setF(0);
  requestAnimationFrame(go2);
  setTimeout(() => {
    go2();
    R.lock = false;
    R.st = $("#vw").scrollTop;
    prog();
  }, 350);
  info();
}
const bookF = (f) => Math.min(1, R.cum[R.i] + f * R.wt[R.i]);
const hm = (m) =>
  m >= 60
    ? Math.floor(m / 60) + " h " + Math.round(m % 60) + " min"
    : Math.max(1, Math.round(m)) + " min";
function sl(p) {
  $("#sl0").textContent = Math.round(p * 100) + "%";
  const m = (R.tw * (1 - p)) / (P.wpm || 250);
  $("#sl1").textContent = p >= 0.995 ? "Finished" : hm(m) + " left";
}
function info() {
  if (!R || !cur || !$("#ril")) return;
  const v = $("#vw"),
    pg = paged(),
    f = curF(),
    wpm = P.wpm || 250,
    ci = R.starts.filter((x) => x <= R.i).length - 1,
    left = R.starts.length - 1 - ci,
    c = R.toc.filter((t) => t.i <= R.i).pop(),
    pr = R.lock ? cur.progress : bookF(f);
  let tot, p, l;
  if (pg) {
    tot = npg(v);
    p = Math.min(tot, Math.round(v.scrollLeft / v.clientWidth) + 1);
    l = Math.max(0, tot - p);
  } else {
    const H = Math.max(1, v.clientHeight);
    tot = Math.max(1, Math.ceil(Math.max(0, v.scrollHeight - 100) / H));
    l = Math.max(
      0,
      Math.ceil(Math.max(0, v.scrollHeight - H - v.scrollTop - 100) / H),
    );
    p = Math.max(1, tot - l);
  }
  (R.vp = R.vp || {})[R.i] = [tot, R.wt[R.i]];
  let sp = 0,
    sw = 0;
  for (const k in R.vp) {
    sp += R.vp[k][0];
    sw += R.vp[k][1];
  }
  const bk = Math.round(
      l + Math.max(0, 1 - R.cum[R.i] - R.wt[R.i]) * (sp / sw),
    ),
    mc = (R.cw * (pg ? Math.min(1, (tot - p + 0.5) / tot) : 1 - f)) / wpm,
    mb = (R.tw * (1 - pr)) / wpm,
    pl = (n) => n + (n === 1 ? " page" : " pages");
  const T = {
    pgnow: "Page " + p + " of " + tot,
    pgch: l ? pl(l) + " left in chapter" : "Last page of chapter",
    pgbk: bk > 0 ? "~" + pl(bk) + " left in book" : "Last page of book",
    tmch: (mc < 1 ? "Under 1 min" : hm(mc)) + " left in chapter",
    tmbk: pr >= 0.995 ? "Finished" : hm(mb) + " left in book",
    chl:
      left > 0
        ? left + (left === 1 ? " chapter" : " chapters") + " left"
        : "Last chapter",
    pct: Math.round(pr * 100) + "%",
  };
  const sel = pg ? P.infoPg : P.infoSc;
  $("#ril").textContent = INFO.map((x) => x[0])
    .filter((k) => k !== "pct" && sel.includes(k))
    .map((k) => T[k])
    .join(" · ");
  $("#rir").textContent = sel.includes("pct") ? T.pct : "";
  $("#rc").textContent = c ? c.l : "";
  if (!R.drag) {
    $("#sk").value = Math.round(pr * 1000);
    sl(pr);
  }
}
function prog() {
  if (!R || R.lock || !cur) return;
  const f = curF();
  cur.pos = { i: R.i, f };
  cur.progress = bookF(f);
  cur.lastRead = Date.now();
  {
    const hh = (cur.hist = cur.hist || []),
      l = hh[hh.length - 1],
      pc = Math.round((cur.progress || 0) * 100);
    if (l && l.k === "read" && new Date(l.t).toDateString() === new Date().toDateString()) ((l.t = Date.now()), (l.p = pc));
    else hh.push({ t: Date.now(), k: "read", p: pc });
    if (hh.length > 3000) hh.splice(0, hh.length - 3000);
  }
  if (cur.status !== "Reading" && cur.status !== "Re-reading" && cur.status !== "Completed" && cur.progress > 0.005) setStatus(cur, "Reading");
  const atEnd = R.i === R.n - 1 && f > 0.97;
  if (atEnd) {
    if (cur.status !== "Completed" && cur.complete !== false) setStatus(cur, "Completed");
    cur.seenCh = Math.max(cur.seenCh || 0, cur.chapters || 0);
    if (cur.upd) cur.upd.seen = 1;
  }
  if (R.wasEnd === undefined) R.wasEnd = atEnd;
  else if (atEnd && !R.wasEnd && !R.endShown) {
    R.endShown = 1;
    showEnd();
  }
  R.wasEnd = atEnd;
  info();
  clearTimeout(tmr);
  tmr = setTimeout(() => save(cur), 500);
}
function seek(x) {
  let i = R.n - 1;
  for (let k = 0; k < R.n; k++)
    if (x < R.cum[k] + R.wt[k]) {
      i = k;
      break;
    }
  show(i, Math.min(1, Math.max(0, (x - R.cum[i]) / R.wt[i])));
}
function chap(d) {
  const s = R.starts,
    ci = s.filter((x) => x <= R.i).length - 1;
  let t;
  if (d > 0) {
    t = s[ci + 1];
    if (t === undefined) return toast("This is the last chapter");
  } else {
    const at = R.i === (s[ci] ?? 0) && curF() < 0.02;
    t = at ? (ci > 0 ? s[ci - 1] : 0) : (s[ci] ?? 0);
  }
  show(t, 0);
}
const closeP = () =>
    document
      .querySelectorAll("#rd .pn")
      .forEach((p) => (p.hidden = true)),
  panelOpen = () => !!document.querySelector("#rd .pn:not([hidden])");
function toggleUI() {
  const rd = $("#rd");
  if (rd.classList.contains("ui")) {
    closeP();
    rd.classList.remove("ui");
  } else {
    rd.classList.add("ui");
    R.st = $("#vw").scrollTop;
    info();
  }
}
const tocH = () => {
  const c = R.toc.filter((t) => t.i <= R.i).pop();
  $("#p-toc").innerHTML = R.toc
    .map(
      (t) =>
        `<button class="tc${t === c ? " on" : ""}" data-act="gt" data-i="${t.i}" data-f="0">${esc(t.l)}</button>`,
    )
    .join("");
};
function pp(k) {
  const pn = $("#p-" + k),
    was = !pn.hidden;
  closeP();
  if (was) return;
  if (k === "marks") marks();
  if (k === "find") findUI();
  if (k === "toc") tocH();
  pn.hidden = false;
  $("#rd").classList.add("ui");
  R.st = $("#vw").scrollTop;
  if (k === "toc") {
    const o = pn.querySelector(".on");
    if (o) o.scrollIntoView({ block: "center" });
  }
}
async function openReader(id, tgt) {
  const s = S.find((x) => x.id === id);
  if (!s) return;
  if (P.fs && fsOK() && !fsEl()) setFS(true);
  const buf = await get("f", id);
  if (!buf) {
    setFS(false);
    openDet(id);
    return toast("Attach an EPUB first");
  }
  if ($("#dlg").open) $("#dlg").close();
  cur = s;
  if (s.status !== "Completed" && s.status !== "Reading") setStatus(s, "Reading");
  s.lastRead = Date.now();
  await save(s);
  sel = null;
  const rd = $("#rd");
  rd.hidden = false;
  rd.className = "";
  rd.innerHTML = `<div id="vw"><div id="ch"></div><i id="sp"></i></div><div id="ri"><div class="ri"><span id="ril"></span><span id="rir"></span></div></div>
      <div id="rt"><button class="ib" data-act="back" aria-label="Back to library">${ICO.back}</button><div class="tt"><b>${esc(s.title)}</b><span id="rc"></span></div><button class="ib" data-act="pp" data-p="find" aria-label="Search in book">${ICO.find}</button><button class="ib" data-act="pp" data-p="toc" aria-label="Contents">${ICO.list}</button><button class="ib" data-act="bmk" aria-label="Add bookmark">${ICO.bm}</button><button class="ib" data-act="pp" data-p="aa" aria-label="Display settings">Aa</button></div>
      <div id="rb2"><div class="sl"><span id="sl0"></span><input type="range" id="sk" min="0" max="1000" step="1" aria-label="Position in book"><span id="sl1"></span></div><div class="rr"><button data-act="pc">‹ Chapter</button><button data-act="pp" data-p="marks">Marks</button><button data-act="fs" id="fsb">Full screen</button><button data-act="nc">Chapter ›</button></div></div>
      <div id="hlf" hidden data-m="new">${(HLX.mode = "new", HLX.k = -1, hlfH())}</div><div class="pn" id="p-toc" hidden></div><div class="pn" id="p-aa" hidden>${prefsH()}</div><div class="pn" id="p-marks" hidden></div><div class="pn" id="p-find" hidden></div>`;
  try {
    R = await openBook(buf);
  } catch (e) {
    setFS(false);
    rd.hidden = true;
    rd.innerHTML = "";
    cur = null;
    R = null;
    applyApp();
    return toast("This EPUB could not be opened");
  }
  R.tw = s.words || Math.round(R.tot / 7);
  fsUI();
  wake(true);
  const v = $("#vw");
  let tk = 0,
    tx = 0,
    ty = 0;
  v.onscroll = () => {
    if (paged() && R && !R.lock) snapSoon(v);
    if (
      R &&
      !R.lock &&
      !paged() &&
      rd.classList.contains("ui") &&
      !panelOpen() &&
      Math.abs(v.scrollTop - (R.st ?? v.scrollTop)) > 40
    ) {
      rd.classList.remove("ui");
    }
    if (!tk) {
      tk = 1;
      setTimeout(() => {
        tk = 0;
        prog();
      }, 250);
    }
  };
  v.onclick = (e) => {
    if (e.target.closest("button,a") || String(getSelection())) return;
    if (panelOpen()) {
      closeP();
      return;
    }
    const r = v.getBoundingClientRect(),
      x = (e.clientX - r.left) / r.width;
    if (paged() && (x < 0.3 || x > 0.7)) {
      rd.classList.remove("ui");
      turn(x < 0.3 ? -1 : 1);
    } else toggleUI();
  };
  v.ontouchstart = (e) => {
    tx = e.touches[0].clientX;
    ty = e.touches[0].clientY;
  };
  v.ontouchend = (e) => {
    if (!paged() || String(getSelection())) return;
    const dx = e.changedTouches[0].clientX - tx,
      dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 50) {
      e.preventDefault();
      rd.classList.remove("ui");
      turn(dx < 0 ? 1 : -1);
    }
  };
  if (!P.tip) {
    P.tip = 1;
    sp();
    toast("Tap the middle of the page to show the controls", 4500);
  }
  applyR();
  const p = tgt || s.pos || { i: 0, f: 0 };
  await show(p.i, p.f || 0, p.h);
}
function marks() {
  const s = cur,
    p = $("#p-marks"),
    row = (l, a, k, n, c, nt) =>
      `<div class="r"><span${c ? ` style="border-left:4px solid ${c};padding-left:8px"` : ""}><i class="rx">${esc(l)}</i>${nt ? `<small class="hn2">${esc(nt)}</small>` : ""}</span><button data-act="gt" ${a}>Go</button><button data-act="rm" data-k="${k}" data-n="${n}">✕</button></div>`;
  p.innerHTML = `<b>Bookmarks</b>${s.bm.map((b, k) => (b.i === undefined ? "" : row(b.label + (b.n ? " — " + b.n : ""), `data-i="${b.i}" data-f="${b.f}"`, "bm", k))).join("") || '<p class="sm">None</p>'}<b>Highlights</b>${s.hl.map((h, k) => (h.i === undefined ? "" : row(h.text, `data-i="${h.i}" data-f="0" data-h="${k}"`, "hl", k, h.c || HLD, h.n))).join("") || '<p class="sm">None</p>'}<label>Notes for this story<textarea id="rn" rows="4">${esc(s.notes)}</textarea></label>`;
}
async function closeReader() {
  clearTimeout(tmr);
  if (cur) await save(cur);
  R = null;
  cur = null;
  sel = null;
  $("#rd").hidden = true;
  $("#rd").innerHTML = "";
  setFS(false);
  wake(false);
  go(tab);
}
