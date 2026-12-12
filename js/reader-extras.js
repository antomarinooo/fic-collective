/* Highlight colours, drag-to-turn, in-book search */
/* ---------- highlight colors, drag-to-turn, in-book search ---------- */
/* highlight popover: one component for new and existing highlights */
const HLX = { mode: "new", k: -1, r: null, sw: 0 },
  hfI = (d) => `<svg class="hfi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
  hlfH = () => {
    const ed = HLX.mode === "edit",
      h = ed && cur ? cur.hl[HLX.k] : null,
      cc = h ? h.c || HLD : "";
    return `<div class="hf-c">${HLC.concat(P.hlCustom ? [P.hlCustom] : [])
      .map((c) => `<button class="hs${c === cc ? " on" : ""}" data-act="hl" data-c="${c}" style="background:${c}" aria-label="${ed ? "Change color" : "Highlight"} ${c}"></button>`)
      .join("")}<label class="hs hp" title="Custom color">+<input type="color" data-hlc value="${P.hlCustom || "#ff8800"}"></label></div>
<div class="hf-a"><button data-act="hlnote">${hfI('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>')}${h && h.n ? "Edit note" : "Add note"}</button><button data-act="hlcopy">${hfI('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>')}Copy</button>${ed ? `<button class="dg" data-act="hldel">${hfI('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>')}Remove</button>` : ""}</div>
<div class="hf-n" hidden><textarea id="hfn" rows="3" placeholder="Write a note about this passage…">${esc(h && h.n)}</textarea><div class="hf-nb"><button data-act="hlnx">Cancel</button><button class="hf-s" data-act="hlns">Save note</button></div></div>`;
  };
function hlPlace(r) {
  const h = $("#hlf");
  if (!h || !r) return;
  HLX.r = r;
  const ui = $("#rd").classList.contains("ui"),
    coarse = matchMedia("(pointer:coarse)").matches,
    w = h.offsetWidth,
    hh = h.offsetHeight,
    minT = ui ? 70 : 12,
    maxB = innerHeight - (ui ? 112 : 40),
    above = r.top - hh - 10,
    below = r.bottom + (coarse ? 36 : 10);
  let y = coarse ? (below + hh <= maxB ? below : above) : above >= minT ? above : below;
  y = Math.min(Math.max(y, minT), Math.max(minT, maxB - hh));
  h.style.left = Math.min(Math.max(r.left + r.width / 2 - w / 2, 8), innerWidth - w - 8) + "px";
  h.style.top = y + "px";
}
function hlHide() {
  const h = $("#hlf");
  if (h) {
    h.hidden = true;
    h.dataset.m = "";
  }
  HLX.mode = "new";
  HLX.k = -1;
}
function hlNoteOpen(focus) {
  const n = $("#hlf .hf-n");
  if (!n) return;
  n.hidden = false;
  if (HLX.r) hlPlace(HLX.r);
  if (focus)
    setTimeout(() => {
      const t = $("#hfn");
      if (t) t.focus();
    }, 30);
}
function hlOpen(k, note, m) {
  const h = $("#hlf");
  if (!h || !cur || !cur.hl[k]) return;
  HLX.mode = "edit";
  HLX.k = k;
  h.innerHTML = hlfH();
  h.dataset.m = "edit";
  h.hidden = false;
  m = m || $('#ch mark[data-h="' + k + '"]');
  if (m) hlPlace(m.getBoundingClientRect());
  if (note || cur.hl[k].n) hlNoteOpen(!!note);
}
async function hlDo(c) {
  c = c || P.hlColor || HLD;
  if (HLX.mode === "edit") {
    const h = cur && cur.hl[HLX.k];
    if (!h) return -1;
    h.c = c;
    document.querySelectorAll('#ch mark[data-h="' + HLX.k + '"]').forEach((m) => (m.style.background = hlBg(c)));
    document.querySelectorAll("#hlf .hf-c .hs[data-c]").forEach((x) => x.classList.toggle("on", x.dataset.c === c));
    await save(cur);
    return HLX.k;
  }
  const q = sel;
  if (q && q.text.trim() && R && q.i === R.i) {
    getSelection().removeAllRanges();
    cur.hl.push({ i: q.i, s: q.s, e: q.e, text: q.text, c });
    const k = cur.hl.length - 1;
    hlApply($("#ch"), q.s, q.e, k, c);
    sel = null;
    $("#hlf").hidden = true;
    P.hlColor = c;
    sp();
    R.cp = 0;
    await save(cur);
    toast("Highlight saved");
    return k;
  }
  toast("Select text first, then choose a color");
  return -1;
}
let hlRaf = 0;
document.addEventListener(
  "scroll",
  () => {
    if (HLX.mode !== "edit" || hlRaf) return;
    hlRaf = requestAnimationFrame(() => {
      hlRaf = 0;
      const m = $('#ch mark[data-h="' + HLX.k + '"]');
      if (!m) return hlHide();
      const r = m.getBoundingClientRect();
      if (r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) hlHide();
      else hlPlace(r);
    });
  },
  true,
);
document.addEventListener(
  "pointerdown",
  (e) => {
    if (HLX.mode !== "edit" || (e.target.closest && e.target.closest("#hlf,#ch mark[data-h]"))) return;
    hlHide();
    HLX.sw = 1;
    setTimeout(() => (HLX.sw = 0), 450);
  },
  true,
);
document.addEventListener(
  "click",
  (e) => {
    if (!R || !e.target.closest) return;
    if (HLX.sw && e.target.closest("#vw")) {
      HLX.sw = 0;
      e.stopPropagation();
      return;
    }
    const m = e.target.closest("#ch mark[data-h]");
    if (!m || !/^\d+$/.test(m.dataset.h) || String(getSelection())) return;
    e.stopPropagation();
    e.preventDefault();
    hlOpen(+m.dataset.h, false, m);
  },
  true,
);
let snT;
const snapSoon = (v) => {
  clearTimeout(snT);
  snT = setTimeout(() => {
    if (!R || !paged() || R.lock || getSelection().isCollapsed) return;
    const w = v.clientWidth,
      p = Math.round(v.scrollLeft / w);
    if (Math.abs(v.scrollLeft - p * w) > 2) v.scrollLeft = p * w;
  }, 220);
};
(() => {
  let dn = 0,
    x = 0,
    y = 0,
    t = null;
  const stop = () => {
      clearInterval(t);
      t = null;
    },
    dir = (v) => {
      const r = v.getBoundingClientRect(),
        z = Math.min(60, r.width * 0.12);
      return x < r.left + z ? -1 : x > r.right - z ? 1 : 0;
    },
    step = () => {
      const v = $("#vw"),
        g = getSelection();
      if (!dn || !R || !v || !paged() || g.isCollapsed) return stop();
      const d = dir(v);
      if (!d) return stop();
      const p = Math.round(v.scrollLeft / v.clientWidth) + d;
      if (p < 0 || p >= npg(v)) return;
      v.scrollLeft = p * v.clientWidth;
      prog();
      let n, o;
      if (document.caretPositionFromPoint) {
        const c = document.caretPositionFromPoint(x, y);
        if (c) ((n = c.offsetNode), (o = c.offset));
      } else if (document.caretRangeFromPoint) {
        const c = document.caretRangeFromPoint(x, y);
        if (c) ((n = c.startContainer), (o = c.startOffset));
      }
      const ch = $("#ch");
      if (n && ch && ch.contains(n))
        try {
          g.extend(n, o);
        } catch (e) {}
    };
  document.addEventListener("pointerdown", (e) => {
    dn = !!(R && e.target.closest && e.target.closest("#vw"));
    x = e.clientX;
    y = e.clientY;
  });
  document.addEventListener("pointermove", (e) => {
    if (!dn) return;
    x = e.clientX;
    y = e.clientY;
    const v = $("#vw");
    if (R && v && paged() && !getSelection().isCollapsed && dir(v)) {
      if (!t) t = setInterval(step, 700);
    } else stop();
  });
  const up = () => {
    dn = 0;
    stop();
  };
  document.addEventListener("pointerup", up);
  document.addEventListener("pointercancel", up);
  document.addEventListener(
    "click",
    (e) => {
      if (R && e.target.closest && e.target.closest("#hlf .hp")) R.cp = 1;
    },
    true,
  );
})();
const fold = (t) => t.replace(/[^\u0000-\u007f]/g, (c) => c.normalize("NFD")[0]);
async function chText(i) {
  R.tx = R.tx || {};
  if (R.tx[i] === undefined) {
    const d = new DOMParser().parseFromString(await R.z.file(R.spine[i]).async("string"), "text/html");
    d.querySelectorAll("script,style,link,meta,base,iframe,object,embed,form,title").forEach((e) => e.remove());
    R.tx[i] = d.body.textContent;
  }
  return R.tx[i];
}
function findUI() {
  const p = $("#p-find");
  if (!p.firstChild)
    p.innerHTML =
      '<input id="fq" type="search" placeholder="Search words or phrases in this book" autocomplete="off"><div id="fr" class="sm mu">Type at least 2 characters.</div>';
  setTimeout(() => {
    const q = $("#fq");
    if (q) q.focus();
  }, 50);
}
async function runFind() {
  if (!R || !$("#fq")) return;
  const q = $("#fq").value.trim(),
    out = $("#fr");
  if (q.length < 2) {
    out.textContent = "Type at least 2 characters.";
    return;
  }
  const my = (R.fid = (R.fid || 0) + 1),
    re = new RegExp(fold(q).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"), "gi");
  let h = "",
    tot = 0;
  for (let i = 0; i < R.n && tot < 400; i++) {
    if (!R || my !== R.fid) return;
    out.textContent = `Searching… ${i + 1} / ${R.n}`;
    const t = await chText(i),
      f = fold(t),
      ct = R.toc.filter((x) => x.i <= i).pop();
    let m,
      c = 0,
      hh = "";
    re.lastIndex = 0;
    while ((m = re.exec(f)) && c < 40) {
      const a = Math.max(0, m.index - 40),
        e = m.index + m[0].length;
      hh += `<button class="fb" data-act="fgo" data-i="${i}" data-s="${m.index}" data-e="${e}">${a ? "…" : ""}${esc(t.slice(a, m.index).replace(/\s+/g, " "))}<mark>${esc(t.slice(m.index, e).replace(/\s+/g, " "))}</mark>${esc(t.slice(e, e + 60).replace(/\s+/g, " "))}…</button>`;
      c++;
    }
    if (c) {
      tot += c;
      h += `<div class="fh">${esc(ct ? ct.l : "Part " + (i + 1))} · ${c}${c >= 40 ? "+" : ""}</div>` + hh;
    }
    if (i % 4 === 3) await new Promise((r) => setTimeout(r));
  }
  if (my === R.fid)
    out.innerHTML = tot
      ? `<p class="sm mu" style="margin:6px 0">${tot}${tot >= 400 ? "+" : ""} results</p>${h}`
      : "No results.";
}
(() => {
  const dlg = $("#dlg");
  let downOut = false;
  const out = (e) => {
    const r = dlg.getBoundingClientRect();
    return !e.target.closest("#dd,#mn,#ddo") && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
  };
  dlg.addEventListener("pointerdown", (e) => (downOut = e.target === dlg && out(e)));
  dlg.addEventListener("click", (e) => {
    if (downOut && e.target === dlg && out(e) && ["inf", "upd", "ext", "imp"].includes(dlg.className)) dlg.close();
    downOut = false;
  });
})();
(() => {
  const zone = (e) => e.target.closest && e.target.closest("[data-dz]"),
    hasF = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes("Files");
  document.addEventListener("dragover", (e) => {
    if (!hasF(e)) return;
    e.preventDefault();
    const z = zone(e);
    document.querySelectorAll(".dz.ov").forEach((x) => x !== z && x.classList.remove("ov"));
    if (z) z.classList.add("ov");
  });
  document.addEventListener("dragleave", (e) => {
    const z = zone(e);
    if (z && !z.contains(e.relatedTarget)) z.classList.remove("ov");
  });
  document.addEventListener("drop", (e) => {
    if (!hasF(e) || e.target.closest("#dz")) return;
    e.preventDefault();
    const z = zone(e);
    if (!z) return;
    z.classList.remove("ov");
    const inp = document.getElementById(z.dataset.dz);
    if (!inp) return;
    const dt = new DataTransfer();
    [...e.dataTransfer.files].slice(0, inp.multiple ? 1e4 : 1).forEach((f) => dt.items.add(f));
    inp.files = dt.files;
    inp.dispatchEvent(new Event("change", { bubbles: true }));
  });
})();
let hlT;
document.addEventListener("selectionchange", () => {
  if (!R || !cur || HLX.mode === "edit") return;
  const h = $("#hlf"),
    g = getSelection(),
    ch = $("#ch");
  if (!ch || !g.rangeCount || g.isCollapsed || !ch.contains(g.anchorNode) || !ch.contains(g.focusNode)) {
    clearTimeout(hlT);
    hlT = setTimeout(() => {
      if (h && !(R && R.cp)) h.hidden = true;
    }, 400);
    return;
  }
  const r = g.getRangeAt(0),
    a = document.createRange();
  a.selectNodeContents(ch);
  a.setEnd(r.startContainer, r.startOffset);
  const s = a.toString().length,
    x = r.toString();
  sel = { i: R.i, s, e: s + x.length, text: x };
  clearTimeout(hlT);
  hlT = setTimeout(() => {
    if (!h || !sel || HLX.mode === "edit" || !g.rangeCount) return;
    if (h.dataset.m !== "new") {
      h.innerHTML = hlfH();
      h.dataset.m = "new";
    }
    h.hidden = false;
    const r2 = g.getRangeAt(0),
      rs = r2.getClientRects(),
      b = r2.getBoundingClientRect();
    if (rs.length) hlPlace({ left: b.left, width: b.width, top: rs[0].top, bottom: rs[rs.length - 1].bottom });
  }, 160);
});
document.addEventListener(
  "click",
  (e) => {
    if (e.target.closest && e.target.closest(".nt2 > summary [data-act]")) e.preventDefault();
  },
  true,
);
document.addEventListener(
  "toggle",
  (e) => {
    const d = e.target;
    if (d && d.classList && d.classList.contains("nt2")) NST.set(d.dataset.id, d.open);
  },
  true,
);
/* ====================================================================
   Nested collections page + Tag manager page
   ==================================================================== */
const colNorm = (v) =>
  String(v || "")
    .split("/")
    .map((x) => x.replace(/,+/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("/");
const colLabel = (p) => String(p).split("/").join(" › "),
  colLeaf = (p) => String(p).split("/").pop(),
  colParent = (p) => String(p).split("/").slice(0, -1).join("/"),
  colDepth = (p) => String(p).split("/").length - 1,
  colIn = (c, p) => {
    c = String(c).toLowerCase();
    p = String(p).toLowerCase();
    return c === p || c.startsWith(p + "/");
  },
  colCmp = (a, b) => {
    const x = a.split("/"),
      y = b.split("/");
    for (let i = 0; i < Math.min(x.length, y.length); i++) {
      const r = x[i].localeCompare(y[i]);
      if (r) return r;
    }
    return x.length - y.length;
  },
  colMeta = (p) => (P.colMeta || {})[String(p).toLowerCase()] || {},
  colColor = (p) => colMeta(p).color || "",
  colSty = (p) => {
    const c = colColor(p);
    return c ? ` style="background:${c}26;color:${c}"` : "";
  },
  colItems = () =>
    allCols().map((v) => ({ v, l: v, g: "Collections", dot: colColor(v) || undefined })),
  KCOL = ["#e5484d", "#f76b15", "#e8b200", "#30a46c", "#12a594", "#3e63dd", "#8e4ec6", "#d6409f", "#8b8b86"],
  kcSw = (cur) =>
    `<div class="kc-sw"><button type="button" data-act="kc-sw" data-v="" class="none${cur ? "" : " on"}" title="No color" aria-label="No color">∅</button>${KCOL.map(
      (c) =>
        `<button type="button" data-act="kc-sw" data-v="${c}" class="${cur === c ? "on" : ""}" style="background:${c}" aria-label="Color ${c}"></button>`,
    ).join("")}</div>`;
let CL = { q: "", sort: "name", view: "cards", open: new Set() },
  CV = { path: "", q: "", sub: true, sort: "added" },
  KW = null,
  TG = { kind: "my", q: "", sort: "name", only: "", grp: true, pick: false, sel: new Set(), lim: 150, shown: [], sim: [] };

async function colMigrate() {
  if (!P.colMeta || typeof P.colMeta !== "object" || Array.isArray(P.colMeta)) P.colMeta = {};
  if (!P.tagMeta || typeof P.tagMeta !== "object" || Array.isArray(P.tagMeta)) P.tagMeta = {};
  if (!Array.isArray(P.ctDef)) P.ctDef = [];
  const nz = (arr) => {
    const seen = new Set(),
      out = [];
    for (const c0 of arr || []) {
      const c = colNorm(c0);
      if (c && !seen.has(c.toLowerCase())) {
        seen.add(c.toLowerCase());
        out.push(c);
      }
    }
    return out;
  };
  const pc = nz(P.cols);
  if (JSON.stringify(pc) !== JSON.stringify(P.cols)) {
    P.cols = pc;
    sp();
  }
  for (const s of S) {
    const out = nz(s.cols);
    if (JSON.stringify(out) !== JSON.stringify(s.cols || [])) {
      s.cols = out;
      try {
        await save(s);
      } catch (e) {}
    }
  }
}
