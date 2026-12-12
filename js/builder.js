/* Advanced query builder dialog */
/* ---------- builder dialog ---------- */
let QB = null,
  QSG = {};
const qOpts = (a, cur) => a.map(([v, l]) => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(l)}</option>`).join(""),
  qAt = (p) => {
    let g = QB.q;
    if (p !== "") for (const i of String(p).split(".").map(Number)) g = g.rules[i];
    return g;
  },
  qSug = (f) => {
    if (QSG[f]) return QSG[f];
    const m = new Map();
    for (const s of S) for (const x of L(QF[f].g(s))) if (x && !m.has(x.toLowerCase())) m.set(x.toLowerCase(), x);
    return (QSG[f] = [...m.values()].sort((a, b) => a.localeCompare(b)).slice(0, 4000));
  };
function qRowH(r, p) {
  const D = QF[r.f] || QF.text,
    t = D.t,
    noV = r.op === "empty" || r.op === "nempty" || t === "bool",
    fs = `<select data-qf="f" aria-label="Field">${qOpts(Object.entries(QF).map(([k, x]) => [k, x.l]), r.f)}</select>`,
    os = `<select data-qf="op" aria-label="Condition">${qOpts(QO[t], r.op)}</select>`,
    iv = (k, ty, ph) => `<input data-qf="${k}" type="${ty}" value="${esc(r[k] ?? "")}"${ph ? ` placeholder="${ph}"` : ""}${ty === "text" && D.sg ? ` list="qdl-${r.f}"` : t === "col" ? ' list="qdl-col"' : ""}${ty === "text" ? ' autocomplete="off"' : ""}>`;
  let v = "";
  if (t === "prop") {
    v = `<select data-qf="k" aria-label="Property"><option value="">Property…</option>${(P.pdefs || [])
      .filter((d) => pg(d) !== "raw")
      .map((d) => `<option${d.k === r.k ? " selected" : ""}>${esc(d.k)}</option>`)
      .join("")}</select>${noV ? "" : iv("v", "text", "value")}`;
  } else if (!noV) {
    if (t === "num") v = iv("v", "number", "0") + (r.op === "between" ? '<span class="mu sm">and</span>' + iv("v2", "number", "0") : "");
    else if (t === "date") v = r.op === "last" ? iv("v", "number", "days") : iv("v", "date") + (r.op === "between" ? '<span class="mu sm">and</span>' + iv("v2", "date") : "");
    else if (t === "enum") v = `<select data-qf="v">${qOpts([["", "Choose…"], ...D.o.map((x) => [x, x])], r.v || "")}</select>`;
    else if (t === "list") v = `<span class="qchips">${L(r.v).map((x, i) => `<span class="ch ct">${esc(x)}<button type="button" class="qchx" data-qa="rmv" data-i="${i}" aria-label="Remove ${esc(x)}">✕</button></span>`).join("")}<input data-qadd type="text" autocomplete="off" placeholder="${L(r.v).length ? "Add another…" : "Type or pick; separate several with commas"}"${D.sg ? ` list="qdl-${r.f}"` : ""}></span>`;
    else v = iv("v", "text", t === "col" ? "Collection name" : "text");
  }
  return `<div class="qr" data-p="${p}">${fs}${os}<button type="button" class="gh qx" data-qa="del" aria-label="Remove condition">✕</button><span class="qv">${v}</span></div>`;
}
function qGroupH(g, p, depth) {
  const rows = g.rules.map((r, i) => (r.g ? qGroupH(r, p === "" ? String(i) : p + "." + i, depth + 1) : qRowH(r, p === "" ? String(i) : p + "." + i))).join("");
  return `<div class="qg${depth ? " sub" : ""}" data-p="${p}"><div class="qgh"><span>Match</span><select data-qf="m" aria-label="Match mode">${qOpts([["all", "all"], ["any", "any"]], g.m)}</select><span>of these</span>${depth ? '<button type="button" class="gh" data-qa="del">Remove group</button>' : ""}</div>${rows || '<p class="mu sm">No conditions yet.</p>'}<div class="qadd"><button type="button" data-qa="add">＋ Condition</button>${depth ? "" : '<button type="button" data-qa="addg">＋ Group</button>'}</div></div>`;
}
function qbRender() {
  const box = $("#qb-rules");
  if (!box || !QB) return;
  const used = new Set();
  (function w(g) {
    g.rules.forEach((r) => (r.g ? w(r) : used.add(r.f)));
  })(QB.q);
  box.innerHTML =
    qGroupH(QB.q, "", 0) +
    [...used]
      .filter((f) => QF[f] && QF[f].sg)
      .map((f) => `<datalist id="qdl-${f}">${qSug(f).map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`)
      .join("") +
    `<datalist id="qdl-col">${allCols().map((x) => `<option value="${esc(x)}">`).join("")}</datalist>`;
  qbCount();
}
let qbT = 0;
function qbCount() {
  clearTimeout(qbT);
  qbT = setTimeout(() => {
    const e = $("#qb-n");
    if (!e || !QB) return;
    const n = S.filter((s) => qMatch(s, QB.q)).length;
    e.textContent = qEmpty(QB.q) ? "No conditions yet: everything matches." : `${plural(n, "work")} match${n === 1 ? "es" : ""} right now (of ${S.length}).`;
    const sv = $("#qb-save");
    if (sv) sv.disabled = !$("#qb-name").value.trim() || qEmpty(QB.q);
  }, 60);
}
function openQB(o = {}) {
  QB = { q: qClone(o.q), id: o.id || "", name: o.name || "" };
  QSG = {};
  if (!QB.q.rules.length) QB.q.rules.push({ f: "fandom", op: "any", v: "" });
  const d = $("#dlg");
  dReset();
  d.className = "qb";
  d.dataset.id = "";
  d.innerHTML = `<div class="bar" style="justify-content:space-between"><h2>${esc(o.title || "Advanced search")}</h2><button type="button" id="qb-x" aria-label="Close">✕</button></div><p class="sm mu">Combine conditions. “all” needs every condition, “any” needs at least one. Use “is not”, “has none of” or “does not contain” to exclude.</p><div id="qb-rules"></div><label>Smart collection name<input id="qb-name" placeholder="e.g. Slow burn to read" value="${esc(QB.name)}" autocomplete="off"></label><p class="sm" id="qb-n" aria-live="polite"></p><div class="bar"><button type="button" class="pr" id="qb-show">Show results</button><button type="button" id="qb-save">${QB.id ? "Save changes" : "Save as smart collection"}</button><button type="button" class="gh" id="qb-clear">Clear all</button></div>`;
  qbRender();
  if (!d.open) d.showModal();
  focusDlg(d);
}
(function qbWire() {
  const d = $("#dlg"),
    on = () => d.className === "qb" && QB;
  d.addEventListener("click", async (e) => {
    if (!on()) return;
    const b = e.target.closest("button");
    if (!b) return;
    if (b.id === "qb-x") return void d.close();
    if (b.id === "qb-clear") {
      QB.q = qNew();
      QB.q.rules.push({ f: "fandom", op: "any", v: "" });
      return qbRender();
    }
    if (b.id === "qb-show") {
      F.adv = qEmpty(QB.q) ? null : qClone(QB.q);
      d.close();
      return void (tab === "lib" ? rLib() : go("lib"));
    }
    if (b.id === "qb-save") {
      const nm = $("#qb-name").value.trim();
      if (!nm || qEmpty(QB.q)) return;
      const c = await scSave(nm, QB.q, QB.id);
      d.close();
      toast("Smart collection “" + c.name + "” saved · " + plural(scWorks(c).length, "work"));
      if (tab === "col") rCols();
      else if (tab === "lib") rLib();
      return;
    }
    const a = b.dataset.qa;
    if (!a) return;
    const pe = b.closest("[data-p]"),
      p = pe.dataset.p;
    if (a === "rmv") {
      const n = qAt(p),
        arr = L(n.v);
      arr.splice(+b.dataset.i, 1);
      n.v = arr.join(", ");
    } else if (a === "add") qAt(p).rules.push({ f: "fandom", op: "any", v: "" });
    else if (a === "addg") qAt(p).rules.push({ g: 1, m: "any", rules: [{ f: "fandom", op: "any", v: "" }] });
    else if (a === "del") {
      const ps = p.split("."),
        i = +ps.pop(),
        par = ps.length ? qAt(ps.join(".")) : QB.q;
      par.rules.splice(i, 1);
    }
    qbRender();
  });
  const upd = (e) => {
    if (!on()) return;
    const el = e.target,
      k = el.dataset.qf;
    if (el.id === "qb-name") return qbCount();
    if (!k) return;
    const pe = el.closest("[data-p]");
    if (!pe) return;
    const n = qAt(pe.dataset.p);
    if (k === "m") n.m = el.value;
    else {
      n[k] = el.value;
      if (k === "f") Object.assign(n, { op: QO[QF[el.value].t][0][0], v: "", v2: "", k: "" });
      if (k === "f" || k === "op") {
        if (e.type !== "change") return;
        return qbRender();
      }
    }
    qbCount();
  };
  const qCommit = (el) => {
    const pe = el.closest("[data-p]");
    if (!pe || !el.value.trim()) return;
    const p = pe.dataset.p,
      n = qAt(p),
      arr = L(n.v),
      seen = new Set(arr.map((x) => x.toLowerCase()));
    for (const x of el.value.split(/[,;]/).map((x) => x.trim()).filter(Boolean)) if (!seen.has(x.toLowerCase())) { seen.add(x.toLowerCase()); arr.push(x); }
    n.v = arr.join(", ");
    qbRender();
    const ni = d.querySelector(`#qb-rules .qr[data-p="${p}"] [data-qadd]`);
    if (ni) ni.focus();
  };
  d.addEventListener("keydown", (e) => {
    if (!on() || !e.target.matches || !e.target.matches("[data-qadd]")) return;
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      qCommit(e.target);
    } else if (e.key === "Backspace" && !e.target.value) {
      const pe = e.target.closest("[data-p]"),
        n = pe && qAt(pe.dataset.p),
        arr = n ? L(n.v) : [];
      if (arr.length) {
        arr.pop();
        n.v = arr.join(", ");
        qbRender();
      }
    }
  });
  d.addEventListener("input", (e) => {
    const el = e.target;
    if (on() && el.matches && el.matches("[data-qadd]") && (!e.inputType || e.inputType === "insertReplacementText" || /[,;]/.test(el.value))) qCommit(el);
  });
  d.addEventListener("change", (e) => {
    if (on() && e.target.matches && e.target.matches("[data-qadd]")) qCommit(e.target);
  });
  d.addEventListener("input", upd);
  d.addEventListener("change", upd);
  d.addEventListener("close", () => {
    if (d.className === "qb" && !d.open) QB = null;
  });
})();

const MD_EDIT = ["title", "author", "fandom", "ships", "chars", "tags", "series", "rating", "warnings", "category", "lang", "pub", "words", "chapters", "url", "summary"];
function qBanner() {
  let h = "";
  const sc = F.col && F.col.startsWith("sc:") ? scById(F.col.slice(3)) : null;
  if (sc) h += `<span class="af inc" data-sc="${esc(sc.id)}">★ ${esc(sc.name)} <b data-act="scedit" title="Edit rules">✎</b><b data-act="qcolx" title="Remove">✕</b></span>`;
  if (F.adv && !qEmpty(F.adv)) h += `<span class="af inc" title="${esc(qText(F.adv))}">Advanced: ${esc(sh_(qText(F.adv)))} <b data-act="qadv" title="Edit">✎</b><b data-act="qclr" title="Remove">✕</b></span>`;
  if (fToRules(F).length) h += ' <button class="linkish" data-act="qsave">Save as smart collection</button>';
  return h;
}
/* ===== AO3 update detection through the companion extension ===== */
const OR_ = () => (/^https?:/.test(location.origin) ? location.origin : "*"),
  sameOr_ = (e) => e.origin === location.origin || (location.protocol === "file:" && e.origin === "null"),
  EXT = { ok: false, v: "", caps: [] },
  pendKeys = (s) => (s.pend && s.pend.f ? Object.keys(s.pend.f) : []),
  fday = (t) => (t ? new Date(t).toLocaleDateString() : ""),
  sleep_ = (ms) => new Promise((r) => setTimeout(r, ms));
function extReq(type, data = {}, timeout = 60000) {
  return new Promise((res) => {
    const requestId = "r" + Date.now() + Math.random().toString(36).slice(2),
      cleanup = () => {
        clearTimeout(t);
        window.removeEventListener("message", on);
      },
      on = (e) => {
        if (e.source !== window || !sameOr_(e) || !e.data || e.data.source !== "fic-collective-extension" || e.data.requestId !== requestId) return;
        cleanup();
        res(e.data);
      },
      t = setTimeout(() => {
        cleanup();
        res(null);
      }, timeout);
    window.addEventListener("message", on);
    window.postMessage({ source: "fic-collective-page", type, requestId, ...data }, OR_());
  });
}
async function extPing() {
  const r = await extReq("EXT_PING", {}, 900);
  EXT.ok = !!(r && r.type === "EXT_PONG");
  EXT.v = (r && r.version) || "";
  EXT.caps = (r && r.caps) || [];
  extBadge();
  return EXT.ok;
}
function extBadge() {
  const b = $("#exb");
  if (!b) return;
  b.innerHTML = `<span class="exd ${EXT.ok ? "ok" : "no"}"></span><span class="exl">AO3 Companion</span>`;
  b.title = EXT.ok ? "AO3 Companion connected" + (EXT.v ? " (v" + EXT.v + ")" : "") + ": click for details" : "AO3 Companion not detected: click for details";
  b.setAttribute("aria-label", b.title);
  if (typeof verShow === "function") verShow();

}
window.addEventListener("message", (e) => {
  const m = e.data;
  if (e.source === window && m && m.source === "fic-collective-extension" && m.type === "EXT_READY") {
    EXT.ok = true;
    EXT.v = m.version || "";
    EXT.caps = m.caps || [];
    extBadge();
  }
});
/* parses the slice of an AO3 work page that the extension sends back */
function ao3FromWeb(html) {
  const d = new DOMParser().parseFromString(html, "text/html"),
    tg = (c) => mdList([...d.querySelectorAll(`dl.work.meta.group dd.${c} a.tag, dd.${c} a.tag`)].map((a) => mdLine(a.textContent))),
    st = (c) => mdLine((d.querySelector(`dl.stats dd.${c}`) || {}).textContent),
    o = { fandom: tg("fandom"), ships: tg("relationship"), chars: tg("character"), tags: tg("freeform"), warnings: tg("warning"), rating: tg("rating"), category: tg("category") },
    lg = d.querySelector("dd.language");
  if (lg) o.lang = mdLine(lg.textContent);
  const sr = mdList([...d.querySelectorAll("dd.series span.series a[href*='/series/']")].map((a) => mdLine(a.textContent)));
  if (sr) o.series = sr;
  const w = +st("words").replace(/\D/g, "");
  if (w) o.words = w;
  const c = st("chapters").match(/(\d+)\s*\/\s*(\d+|\?)/);
  if (c) {
    o.chapters = +c[1];
    o.chTotal = c[2] === "?" ? 0 : +c[2];
    o.complete = c[2] !== "?" && +c[1] >= +c[2];
  }
  o.pub = mdDate(st("published"));
  o.aoUp = mdDate(st("status")) || o.pub;
  const h = d.querySelector("h2.title.heading");
  if (h) o.title = mdLine(h.textContent);
  const by = d.querySelector("h3.byline");
  if (by) o.author = mdList([...by.querySelectorAll("a[rel='author']")].map((a) => mdLine(a.textContent))) || mdLine(by.textContent);
  const sm = d.querySelector(".summary blockquote.userstuff, .summary blockquote");
  if (sm) o.summary = mdBlock(sm);
  return o;
}
const AO3_TXT = ["title", "author", "fandom", "ships", "chars", "tags", "warnings", "rating", "category", "series", "summary", "lang"],
  qn = (k, v) => (MD_LIST.includes(k) || k === "series" || k === "author" ? qL(v).slice().sort().join("|") : mdLine(v).toLowerCase()),
  sh_ = (v) => (String(v).length > 200 ? String(v).slice(0, 200) + "…" : String(v));
/* Applies a fresh AO3 reading to a work. Counters update at once; empty fields are filled;
   fields that differ from yours wait as pending changes, so nothing of yours is overwritten. */
function ao3Apply(s, m, now = Date.now()) {
  const d = [],
    pend = {},
    prevCh = chKnown(s);
  if (m.chapters) {
    if (m.chapters > prevCh) {
      d.push({ k: "chapters", from: prevCh, to: m.chapters });
      s.upd = { at: now, from: prevCh, to: m.chapters, seen: 0 };
    } else if (s.aoCh && m.chapters < s.aoCh) d.push({ k: "chapters", from: s.aoCh, to: m.chapters });
    s.aoCh = m.chapters;
    s.chTotal = m.chTotal || 0;
  }
  if (m.complete != null) {
    if (s.complete != null && s.complete !== m.complete) d.push({ k: "complete", to: m.complete });
    s.complete = m.complete;
  }
  if (m.words) {
    const pw = s.aoWords || s.words;
    if (pw && pw !== m.words) d.push({ k: "words", from: pw, to: m.words });
    s.aoWords = s.words = m.words;
  }
  if (m.aoUp) {
    if (s.aoUp && s.aoUp !== m.aoUp) d.push({ k: "updated", from: s.aoUp, to: m.aoUp });
    s.aoUp = m.aoUp;
  }
  if (m.pub && !s.pub) s.pub = m.pub;
  s.mdSrc = s.mdSrc || {};
  for (const k of AO3_TXT) {
    const nv = m[k];
    if (!nv) continue;
    if (!s[k]) {
      s[k] = nv;
      s.mdSrc[k] = "AO3 update";
    } else if (qn(k, s[k]) !== qn(k, nv)) {
      pend[k] = nv;
      const e = { k, from: sh_(s[k]), to: sh_(nv) };
      if (MD_LIST.includes(k) || k === "series") {
        const a = qL(s[k]),
          b = qL(nv);
        e.add = L(nv).filter((x) => !a.includes(x.toLowerCase()));
        e.rm = L(s[k]).filter((x) => !b.includes(x.toLowerCase()));
      }
      const prev = s.pend && s.pend.f && s.pend.f[k];
      if (!prev || qn(k, prev) !== qn(k, nv)) d.push(e);
    }
  }
  s.pend = Object.keys(pend).length ? { at: now, f: pend, seen: s.pend && s.pend.seen && JSON.stringify(s.pend.f) === JSON.stringify(pend) ? 1 : 0 } : null;
  s.aoAt = now;
  if (d.length) {
    s.chg = s.chg || [];
    s.chg.unshift({ t: now, d });
    s.chg.length = Math.min(s.chg.length, 40);
  }
  return d;
}
function pendApply(s, keys) {
  if (!s.pend) return [];
  const done = [];
  s.mdSrc = s.mdSrc || {};
  for (const k of keys)
    if (k in (s.pend.f || {})) {
      s[k] = s.pend.f[k];
      s.mdSrc[k] = "AO3 update";
      delete s.pend.f[k];
      done.push(k);
    }
  if (!Object.keys(s.pend.f).length) s.pend = null;
  if (done.length) {
    s.chg = s.chg || [];
    s.chg.unshift({ t: Date.now(), d: [{ k: "applied", keys: done }] });
    s.chg.length = Math.min(s.chg.length, 40);
  }
  return done;
}
function chgTxt(e) {
  const l = (k) => LBL[k] || k;
  if (e.k === "chapters") return e.to > e.from ? `+${e.to - e.from} chapter${e.to - e.from === 1 ? "" : "s"} (${e.from} → ${e.to})` : `Chapters ${e.from} → ${e.to}`;
  if (e.k === "words") return `Words ${fmt(e.from)} → ${fmt(e.to)}`;
  if (e.k === "updated") return `Updated on AO3: ${e.to}`;
  if (e.k === "complete") return e.to ? "Marked complete" : "Marked in progress";
  if (e.k === "applied") return "You applied: " + e.keys.map(l).join(", ");
  if (e.k === "file") return "File replaced with the latest AO3 version";
  if (e.add || e.rm) return `${l(e.k)}: ${[...(e.add || []).map((x) => "+" + x), ...(e.rm || []).map((x) => "−" + x)].slice(0, 8).join(", ")}`;
  return `${l(e.k)} changed`;
}
let UCK = { run: false, stop: false };
async function updCheckExt(o = {}) {
  if (UCK.run) return null;
  if (!(await extPing()) || !EXT.caps.includes("meta")) {
    if (!o.auto) toast("The companion extension was not detected (or needs updating to v1.3). Open Fic Collective in the browser where it is installed.", 6500);
    return null;
  }
  let l = S.filter((s) => s.url && wid(s.url) && !s.arch && (o.all || s.complete !== true));
  if (o.ids) l = S.filter((s) => o.ids.includes(s.id));
  l.sort((a, b) => (a.aoAt || 0) - (b.aoAt || 0));
  if (o.auto) l = l.slice(0, 30);
  if (!l.length) {
    if (!o.auto) toast("No works to check.");
    return null;
  }
  UCK = { run: true, stop: false };
  const res = { n: l.length, ok: 0, fail: 0, ch: 0, md: 0, why: "" },
    prog = (t) => {
      const e = $("#uprog");
      if (e) e.textContent = t;
    };
  let wait = 2600;
  for (const [i, s] of l.entries()) {
    if (UCK.stop) break;
    prog(`Checking ${i + 1} / ${l.length}: ${s.title || "Work"}`);
    let r = null;
    for (let a = 0; a < 2; a++) {
      r = await extReq("EXT_FETCH_WORK", { wid: wid(s.url) }, 90000);
      if (r && r.status === 429) {
        wait = Math.max(wait, (r.retryAfter || 60) * 1000);
        prog(`AO3 asked for a pause (${Math.round(wait / 1000)} s)…`);
        await sleep_(wait);
        continue;
      }
      break;
    }
    if (r && r.ok && r.html) {
      const m = ao3FromWeb(r.html);
      if (m.chapters || m.words || m.title) {
        const before = (s.pend ? 1 : 0) + newCh(s);
        const d = ao3Apply(s, m);
        await save(s);
        res.ok++;
        if (d.some((e) => e.k === "chapters" && e.to > e.from)) res.ch++;
        if (d.some((e) => e.add || e.rm || e.from !== undefined && !["chapters", "words", "updated"].includes(e.k))) res.md++;
      } else {
        res.fail++;
        res.why = "AO3 page not recognised";
      }
    } else {
      res.fail++;
      res.why = (r && r.error) || "no answer from the extension";
      if (r && r.status === 429) break;
    }
    await sleep_(wait);
  }
  UCK.run = false;
  P.updAt = Date.now();
  sp();
  const msg = `AO3 check done: ${res.ch} with new chapters, ${res.md} with metadata changes${res.fail ? `, ${res.fail} could not be checked${res.why ? " (" + res.why + ")" : ""}` : ""}.`;
  prog(msg);
  if (!o.quiet) toast(msg, 6500);
  refresh();
  if ($("#dlg").open && $("#dlg").className === "upd") openUpd(msg);
  return res;
}
async function updAuto() {
  if (P.updAuto === false || Date.now() - (P.updAt || 0) < 6 * 3600000) return;
  if (!S.some((s) => s.url && wid(s.url) && s.complete !== true && !s.arch)) return;
  await updCheckExt({ auto: true });
}
async function updFile(s) {
  if (!(await extPing()) || !EXT.caps.includes("download")) return toast("The companion extension (v1.3 or later) is needed to download from AO3.", 6000);
  toast("Downloading the latest version from AO3…");
  const r = await extReq("EXT_DOWNLOAD", { wid: wid(s.url) }, 150000);
  if (!r || !r.ok) toast("Could not download: " + ((r && r.error) || "no answer from the extension"), 6000);
}
function openUpd(note) {
  const d = $("#dlg"),
    l = S.filter((s) => updMatch(s, "new")).sort((a, b) => Math.max((b.upd || {}).at || 0, (b.pend || {}).at || 0) - Math.max((a.upd || {}).at || 0, (a.pend || {}).at || 0)),
    wip = S.filter((s) => s.url && wid(s.url) && s.complete !== true && !s.arch).length,
    log = S.flatMap((s) => (s.chg || []).slice(0, 3).map((c) => ({ s, c })))
      .sort((a, b) => b.c.t - a.c.t)
      .slice(0, 20);
  dReset();
  d.className = "upd";
  d.dataset.id = "";
  d.innerHTML = `<div class="bar" style="justify-content:space-between"><h2>Updates</h2><button data-act="cl">✕</button></div><p class="sm" id="uext">Looking for the companion extension…</p><div class="bar"><button class="pr" data-act="ucheck">Check ${wip} incomplete works</button><button data-act="ucheck" data-all="1">Check every work</button><button data-act="ustop" class="gh">Stop</button></div><label style="display:flex;gap:8px;align-items:center;margin:8px 0"><input type="checkbox" id="uauto"${P.updAuto === false ? "" : " checked"}> Check automatically when the app opens (at most every 6 hours)</label><p class="sm" id="uprog" aria-live="polite">${esc(note || (P.updAt ? "Last check: " + new Date(P.updAt).toLocaleString() : ""))}</p>${
    l.map((s) => `<div class="bar" data-id="${s.id}"><span style="flex:1"><b data-act="inf" style="cursor:pointer">${esc(s.title || "Untitled")}</b> <span class="mu sm">${esc(updTxt(s))}</span>${s.chg && s.chg[0] ? `<br><span class="sm mu">${esc(s.chg[0].d.slice(0, 3).map(chgTxt).join(" · "))}</span>` : ""}</span>${s.url ? `<a class="mi" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">AO3 ↗</a>` : ""}<button data-act="uopen">Review</button><button data-act="useen">Seen</button></div>`).join("") || '<p class="mu">Nothing new to look at.</p>'
  }<div class="bar"><button data-act="updf" class="gh">Filter library</button></div>${
    log.length ? `<details><summary>Recent changes (${log.length})</summary><ul class="pl">${log.map(({ s, c }) => `<li><b>${esc(s.title || "Untitled")}</b> · ${fday(c.t)}: ${esc(c.d.map(chgTxt).join(" · "))}</li>`).join("")}</ul></details>` : ""
  }<details><summary>Check without the extension (CORS proxy)</summary><p class="sm mu">AO3 blocks direct requests from web pages. The extension is the recommended way. Alternatively set a CORS proxy you control (use {url} where the work link goes), or use “Set AO3 chapters” on a work.</p><label>Proxy URL<input id="upx" placeholder="https://your-proxy.example/?url={url}" value="${esc(P.proxy || "")}"></label><div class="bar"><button data-act="updc">Check ${wip} incomplete works with the proxy</button></div><div id="updr" class="sm"></div></details>`;
  if (!d.open) d.showModal();
  extPing().then((ok) => {
    const e = $("#uext");
    if (e) e.textContent = ok ? `Companion extension connected${EXT.v ? " (v" + EXT.v + ")" : ""}${EXT.caps.includes("meta") ? "" : " · update it to v1.3 to check AO3 automatically"}.` : "Companion extension not detected. Install or update Fic Collective Companion (v1.3+) in this browser to check AO3 automatically.";
  });
}
document.addEventListener("change", (e) => {
  if (e.target.id === "uauto") {
    P.updAuto = e.target.checked;
    sp();
  }
});
document.addEventListener("focusout", async (e) => {
  const t = e.target;
  if (t.id !== "inotes") return;
  const s = S.find((x) => x.id === $("#dlg").dataset.id);
  if (!s || (s.notes || "") === t.value) return;
  s.notes = t.value;
  await save(s);
  const m = $("#inst");
  if (m) m.textContent = "Saved";
});
/* ===== Reading sheet ===== */
let INF_SEC = "ov",
  INF_ID = "";
const chipsMore = (str, c, n) => {
  const a = L(str);
  return a.slice(0, n).map((v) => chip(v, c)).join("") + (a.length > n ? `<details class="mo"><summary>+${a.length - n} more</summary>${a.slice(n).map((v) => chip(v, c)).join("")}</details>` : "");
};
function infTemplate(s, g, facts) {
  if (INF_ID !== s.id) {
    INF_SEC = "ov";
    INF_ID = s.id;
  }
  const pct = Math.round((s.progress || 0) * 100),
    hist = s.hist || [],
    pk = pendKeys(s),
    upFlag = newCh(s) + pk.length ? "!" : "",
    nHl = (s.hl || []).length + (s.bm || []).length,
    started = (hist.find((h) => h.k === "start") || {}).t,
    rer = hist.filter((h) => h.k === "reread").length,
    mins = Math.round((s.words || 0) * (1 - (s.progress || 0)) / (P.wpm || 250)),
    left = !s.words || !s.progress && !s.words ? "" : mins < 1 ? "under 1 min" : mins < 60 ? mins + " min" : Math.floor(mins / 60) + " h" + (mins % 60 ? " " + (mins % 60) + " min" : ""),
    pos = s.pos && s.pos.i !== undefined ? "Chapter " + (s.pos.i + 1) + (s.chapters ? " of " + s.chapters : "") : "",
    sc = scList().filter((c) => qMatch(s, c.q)),
    tabs = [["ov", "Overview"], ["rd", "Reading"], ["nt", "Notes", nHl || ""], ["or", "Organize"], ["up", "Updates", upFlag]],
    sec = (k, h) => `<div class="isec" data-sec="${k}"${INF_SEC === k ? "" : " hidden"}>${h}</div>`,
    lbl = { start: "Started", done: "Finished", reread: "Re-read", read: "Read" };
  return `<div class="bar" style="justify-content:space-between;margin-bottom:6px"><span class="bar" style="margin:0">${stI(s)}${fmtB(s)}<button data-act="fav" class="fv${s.fav ? " on" : ""}">${s.fav ? "★" : "☆"}</button></span><span class="bar" style="margin:0"><button data-act="mn" class="dots">⋯</button><button data-act="cl">✕</button></span></div>
       <h2>${esc(s.title || "Untitled")}</h2><p class="au">by ${s.author ? chip(s.author, "lk") : "unknown author"}</p>
       <div class="seg isecs" role="tablist">${tabs.map(([k, l, n]) => `<button type="button" role="tab" data-act="isec" data-s="${k}" aria-selected="${INF_SEC === k}" class="${INF_SEC === k ? "on" : ""}">${l}${n ? ` <em class="nw">${n}</em>` : ""}</button>`).join("")}</div>
       ${sec(
   "ov",
   `${g("Rating", L(s.rating).map((v) => chipc(v, rcol(v))).join("") + L(s.category).map((v) => chipc(v, "#6a46b5")).join(""))}${g("Warnings", L(s.warnings).map((v) => chipc(v, "#8b8b86")).join(""))}${g("Fandom", chips(s.fandom, "fn"))}${g("Relationships", chipsMore(s.ships, "sh", 8))}${g("Characters", chipsMore(s.chars, "cr", 8))}${g("Series", L(s.series).map(seriesChip).join(""))}${g("Tags", chipsMore(s.tags, "", 12))}${s.summary ? `<p class="sum2">${esc(s.summary)}</p>` : ""}<p class="sm mu">${esc(facts)}</p><div class="ig"><span>Click a tag to</span><div class="seg"><button data-act="fm" data-m="inc" class="${fm === "inc" ? "on" : ""}">Include</button><button data-act="fm" data-m="exc" class="${fm === "exc" ? "on" : ""}">Exclude</button></div></div>`,
 )}
       ${sec(
   "rd",
   `<div class="rnp" title="${pct}%"><b style="width:${pct}%"></b></div><p class="sm mu">${[pct + "% read", pos, left ? left + " left" : ""].filter(Boolean).join(" · ")}</p>${g("My rating", starsH(s.score || 0) + (s.score ? ` <span class="sm mu">${s.score} / 5</span>` : ""))}${g("Chapters", s.chapters || chKnown(s) ? `${s.chapters || 0} in your file${s.aoCh ? " · " + s.aoCh + " on AO3" : ""}${s.chTotal ? " · " + s.chTotal + " planned" : ""}` : "")}${g("Words", s.words ? s.words.toLocaleString() : "")}${g("Priority", s.priority ? s.priority + " / 3" : "")}${g("Started", fday(started))}${g("Finished", fday(s.done))}${g("Last read", fday(s.lastRead))}${g("Re-reads", rer ? String(rer) : "")}${g("Added", fday(s.added))}${hist.length ? `<details><summary>Reading history (${hist.length})</summary><ul class="pl">${hist.slice(-12).reverse().map((h) => `<li>${lbl[h.k] || "Read"} · ${fday(h.t)}${h.p ? " · " + Math.round(h.p * 100) + "%" : ""}</li>`).join("")}</ul></details>` : ""}<div class="bar">${s.hasEpub ? `<button data-act="read" class="pr">${s.progress ? "Continue reading" : "Read"}</button>` : ""}</div>`,
 )}
       ${sec(
   "nt",
   `<label class="sm mu" for="inotes">My notes</label><textarea id="inotes" rows="5" placeholder="Thoughts, content notes, where you stopped…">${esc(s.notes || "")}</textarea><p class="sm mu" id="inst">Saved automatically when you leave the box.</p>${(s.hl || []).length ? `<h4>Highlights (${s.hl.length})</h4>${s.hl.slice(0, 40).map((h) => `<blockquote class="hlq" style="border-left-color:${esc(h.c || "#d98e14")}">${esc(String(h.text || "").slice(0, 320))}${h.i !== undefined ? ` <span class="mu sm">· chapter ${h.i + 1}</span>` : ""}</blockquote>`).join("")}${s.hl.length > 40 ? `<p class="sm mu">…and ${s.hl.length - 40} more in the reader.</p>` : ""}` : '<p class="sm mu">No highlights yet. Select text while reading to add some.</p>'}${(s.bm || []).length ? `<h4>Bookmarks (${s.bm.length})</h4><ul class="pl">${s.bm.slice(0, 30).map((b) => `<li>${esc(b.label || "Bookmark")}</li>`).join("")}</ul>` : ""}`,
 )}
       ${sec(
   "or",
   `<div class="ig" id="colw">${colBlock(s)}</div><div class="ig" id="tgw">${tgBlock(s)}</div>${propsBlock(s)}${sc.length ? `<div class="ig"><span>Smart collections</span><div>${sc.map((c) => `<button class="ch" data-act="scopen" data-sc="${esc(c.id)}">★ ${esc(c.name)}</button>`).join("")}</div></div>` : '<p class="sm mu">Not in any smart collection yet.</p>'}`,
 )}
       ${sec("up", updPanel(s, g))}
       <div class="bar" style="margin-top:18px">${s.hasEpub ? `<button data-act="read" class="pr">${s.progress ? "Continue reading" : "Read"}</button>` : ""}<button data-act="edit">${s.hasEpub ? "Edit" : "Edit / attach EPUB"}</button>${s.url ? `<a class="btn" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Open on AO3 ↗</a><a class="btn k" href="${esc(s.url)}#kudos" target="_blank" rel="noopener noreferrer">Leave kudos ↗</a>` : '<span class="sm mu">No AO3 link yet. Add one in Edit.</span>'}</div>`;
}
function updPanel(s, g) {
  const pk = pendKeys(s),
    conf = (k) => (s.mdSrc || {})[k] === "edited by you",
    ex = s.url && wid(s.url);
  return `${g("Chapters", `${s.chapters || 0} in your file${s.aoCh ? " · " + s.aoCh + " on AO3" : ""}${s.chTotal ? " of " + s.chTotal : ""}`)}${g("Words", s.words ? s.words.toLocaleString() : "")}${g("Updated on AO3", s.aoUp || "")}${g("Last checked", s.aoAt ? fday(s.aoAt) : "never")}<p class="sm">${esc(updTxt(s))}</p><div class="bar">${ex ? '<button data-act="uchk" class="pr">Check on AO3</button><button data-act="ufile">Update file from AO3</button>' : '<span class="sm mu">Add an AO3 link in Edit to track updates.</span>'}<button data-act="useen">Mark seen</button><button data-act="uset">Set AO3 chapters</button></div>${
    pk.length
      ? `<div class="pendbox"><h4>Metadata changed on AO3</h4><p class="sm mu">Tick what you want to apply. Your notes, tags, collections, rating, status, progress and highlights are never touched.</p>${pk.map((k) => { const e = (s.chg || []).flatMap((c) => c.d).find((x) => x.k === k && (x.to !== undefined)); return `<label class="pk"><input type="checkbox" data-pk="${k}"${conf(k) ? "" : " checked"}> <b>${esc(LBL[k] || k)}</b>${conf(k) ? ' <span class="mu sm">(you edited this)</span>' : ""}<br><span class="sm mu">${esc(sh_(s[k] || "—"))}</span><br><span class="sm">→ ${esc(sh_(s.pend.f[k]))}</span></label>`; }).join("")}<div class="bar"><button class="pr" data-act="uapply">Apply selected</button><button data-act="udis">Dismiss</button></div></div>`
      : ""
  }${(s.chg || []).length ? `<h4>Update history</h4><ul class="pl">${s.chg.slice(0, 15).map((c) => `<li>${fday(c.t)} · ${esc(c.d.map(chgTxt).join(" · "))}</li>`).join("")}</ul>` : '<p class="sm mu">No changes recorded yet.</p>'}`;
}
const NUM = ["size", "lh", "mg", "w", "ps", "goal", "wpm"],
  LB = {
    size: "Text size %",
    lh: "Line height",
    mg: "Side margins px",
    w: "Column width px",
    ps: "Paragraph spacing em",
    wpm: "Reading speed (words per minute)",
  };
const INFO = [
  ["pgnow", "Current page of chapter"],
  ["pgch", "Pages left in chapter"],
  ["pgbk", "Pages left in book"],
  ["tmch", "Time left in chapter"],
  ["tmbk", "Time left in book (hours)"],
  ["chl", "Chapters left"],
  ["pct", "Percent of book read"],
];
const infoSum = (a) =>
  a.length
    ? a.length + (a.length === 1 ? " item shown" : " items shown")
    : "Nothing (hide the line)";
const SC = {
  "To Read": "#3b5bb0",
  Reading: "#d98e14",
  "Re-reading": "#8b65b5",
  Completed: "#1f7a45",
  "On Hold": "#6a46b5",
  Abandoned: "#b03a3a",
  "Potential Reading": "#2a8a8a",
  "Lost Interest": "#8a7a4a",
};
const RC = {
    general: "#1f7a45",
    teen: "#3b5bb0",
    mature: "#a8650a",
    explicit: "#b03a3a",
  },
  rcol = (r) =>
    RC[
      Object.keys(RC).find((x) => String(r).toLowerCase().includes(x))
    ] || "#8b8b86";
const num = (v, l) =>
    `<div class="nm"><b>${v}</b><span>${l}</span></div>`,
  fmt = (n) => Math.round(n).toLocaleString();
const chip = (v, c = "") => {
  const col = tagColor(c === "ct" ? "my" : c === "lk" ? "fandom" : c === "sh" ? "ships" : c === "cr" ? "chars" : "tags", v);
  return `<button class="ch ${c}"${col ? ` style="background:${col}26;color:${col}"` : ""} data-act="ft" data-v="${esc(v)}">${esc(v)}</button>`;
};
const chipc = (v, col) =>
  `<button class="ch" style="background:${col}22;color:${col}" data-act="ft" data-v="${esc(v)}">${esc(v)}</button>`;
const seriesChip = (v) =>
  `<button class="ch series" data-act="series" data-series="${esc(v)}">${esc(v)}</button>`;
const chips = (str, c, n) =>
  L(str)
    .slice(0, n || 99)
    .map((v) => chip(v, c))
    .join("");
const stI = (s) =>
  `<button type="button" class="pill sd" data-act="sdd" data-dd data-s="${s.status}">${s.status}</button>`;
function setStatus(s, v) {
  const previous = s.status;
  s.status = v;
  const now = Date.now();
  if (v === "Completed") {
    s.done = now;
    (s.hist = s.hist || []).push({ t: now, k: "done" });
  } else if (v === "Reading" && previous !== "Reading") {
    (s.hist = s.hist || []).push({ t: now, k: "start" });
  } else if (v === "Re-reading" && previous !== "Re-reading") {
    (s.hist = s.hist || []).push({ t: now, k: "reread" });
    s.rereadStarted = now;
    // A re-read is a new pass: preserve notes/bookmarks but restart EPUB progress.
    s.progress = 0;
    s.pos = { i: 0, f: 0 };
  }
}
async function rmStory(id) {
  await del("s", id);
  await del("f", id);
  S = S.filter((x) => x.id !== id);
  pick.delete(id);
}
const nrm = (v) =>
  String(v || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "");
function dupGroups() {
  const par = S.map((_, i) => i),
    fd = (i) => (par[i] === i ? i : (par[i] = fd(par[i]))),
    un = (a, b) => (par[fd(a)] = fd(b)),
    byW = new Map(),
    byT = new Map();
  S.forEach((s, i) => {
    const w = wid(s.url);
    if (w) byW.has(w) ? un(i, byW.get(w)) : byW.set(w, i);
    if (s.title && !/^Work \d+$/.test(s.title) && s.author) {
      const k = nrm(s.title) + "|" + nrm(s.author);
      if (k.length > 1) byT.has(k) ? un(i, byT.get(k)) : byT.set(k, i);
    }
  });
  const byN = new Map();
  S.forEach((s, i) => {
    if (!s.title || /^Work \d+$/.test(s.title)) return;
    const k = nrm(s.title);
    if (k) byN.has(k) ? byN.get(k).push(i) : byN.set(k, [i]);
  });
  for (const ix of byN.values()) {
    if (ix.length < 2) continue;
    const rich = ix.filter((i) => S[i].author),
      bare = ix.filter((i) => !S[i].author);
    if (!bare.length || new Set(rich.map(fd)).size > 1) continue;
    const base = rich.length ? rich[0] : bare[0];
    bare.forEach((i) => un(i, base));
  }
  const g = new Map();
  S.forEach((s, i) => {
    const r = fd(i);
    g.has(r) ? g.get(r).push(s) : g.set(r, [s]);
  });
  const val = (s) =>
    (s.hasEpub ? 1e6 : 0) +
    (s.progress || 0) * 1e3 +
    (s.bm || []).length * 10 +
    (s.hl || []).length * 10 +
    (s.fav ? 5 : 0) +
    (s.score ? 5 : 0) +
    (s.notes ? 5 : 0) +
    (s.title && !/^Work \d+$/.test(s.title) ? 3 : 0) +
    (s.author ? 2 : 0) +
    (s.words ? 1 : 0);
  return [...g.values()]
    .filter((a) => a.length > 1)
    .map((a) => a.slice().sort((x, y) => val(y) - val(x) || x.added - y.added));
}
const emptyV = (v) =>
  v === undefined ||
  v === null ||
  v === "" ||
  v === 0 ||
  v === false ||
  (Array.isArray(v) && !v.length) ||
  (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length);
async function mergeDup(grp) {
  const k = grp[0];
  const skip = ["id", "bm", "hl", "cols", "ctags", "hist", "props", "hasEpub", "notes", "added", "lastRead", "progress", "cfi", "pos", "fav", "words", "chapters", "chTotal", "aoUp", "status", "done", "score", "upd"];
  for (const o of grp.slice(1)) {
    for (const key in o) {
      if (skip.includes(key)) continue;
      if (emptyV(k[key]) && !emptyV(o[key])) k[key] = o[key];
    }
    for (const key of ["bm", "hl", "cols", "ctags", "hist"]) {
      const seen = new Set((k[key] || []).map((x) => JSON.stringify(x)));
      k[key] = (k[key] || []).concat(
        (o[key] || []).filter((x) => !seen.has(JSON.stringify(x))),
      );
    }
    k.props = { ...(o.props || {}), ...(k.props || {}) };
    if (o.notes && !(k.notes || "").includes(o.notes))
      k.notes = (k.notes ? k.notes + "\n\n" : "") + o.notes;
    k.added = Math.min(k.added || Infinity, o.added || Infinity);
    if (!isFinite(k.added)) k.added = Date.now();
    k.lastRead = Math.max(k.lastRead || 0, o.lastRead || 0);
    if ((o.progress || 0) > (k.progress || 0)) {
      k.progress = o.progress;
      k.cfi = o.cfi;
      if (o.pos) k.pos = o.pos;
    }
    k.fav = k.fav || o.fav;
    k.score = k.score || o.score;
    k.done = k.done || o.done;
    if (k.status === "To Read" && o.status && o.status !== "To Read")
      k.status = o.status;
    for (const key of ["words", "chapters", "chTotal"])
      k[key] = Math.max(k[key] || 0, o[key] || 0);
    if (o.aoUp && (!k.aoUp || o.aoUp > k.aoUp)) k.aoUp = o.aoUp;
    if (!k.upd && o.upd) k.upd = o.upd;
    if (!k.hasEpub && o.hasEpub) {
      try {
        const b = await get("f", o.id);
        if (b) {
          await put("f", k.id, b);
          k.hasEpub = true;
        }
      } catch (e) {}
    }
  }
  await save(k);
  for (const o of grp.slice(1)) await rmStory(o.id);
  return grp.length - 1;
}
async function resetLibrary() {
  await Promise.all(
    ["s", "f", "k"].map((store) =>
      tx(store, "readwrite", (s) => s.clear()),
    ),
  );
  S = [];
  F = newF();
  toast("Fic Collective was reset");
  setTimeout(() => location.reload(), 250);
}
const tagsH = (s) =>
  tgMode(s) === "custom" && CT(s).length
    ? CT(s)
        .slice(0, 8)
        .map((v) => chip(v, "ct"))
        .join("")
    : chips(s.fandom, "lk", 2) +
      L(s.series).slice(0, 2).map(seriesChip).join("") +
      chips(s.ships, "sh", 2) +
      chips(s.chars, "cr", 3) +
      chips(s.tags, "", 4);
const fmtB = (s) =>
  s.hasEpub
    ? '<span class="fmt ep" title="EPUB attached" aria-label="EPUB attached"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M9 8h6"/></svg>EPUB</span>'
    : s.url
      ? '<span class="fmt lk" title="AO3 link only (no EPUB)" aria-label="AO3 link only"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>AO3</span>'
      : '<span class="fmt no" title="No EPUB and no link" aria-label="No EPUB and no link"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/><path d="M5.6 5.6l12.8 12.8"/></svg>None</span>';
const card = (s) =>
  `<article class="it${pick.has(s.id) ? " pk" : ""}" data-id="${s.id}" data-s="${s.status}"><div class="hd">${selMode ? `<input type="checkbox" class="cb" data-pk${pick.has(s.id) ? " checked" : ""}>` : ""}${stI(s)}<span class="sp"></span><button data-act="fav" class="fv${s.fav ? " on" : ""}" title="Favorite">${s.fav ? "★" : "☆"}</button><button data-act="mn" class="dots" aria-label="More options">⋯</button></div><h3 data-act="work">${esc(s.title || "Untitled")}</h3><p class="au">${s.author ? `<button class="linkish" data-act="author" data-author="${esc(s.author)}">${esc(s.author)}</button>` : "Unknown author"}</p><p class="fd">${chips(s.fandom, "lk", 2)}</p><p class="sum">${esc(s.summary)}</p><div class="tg">${tagsH(s)}</div><div class="ft"><span>${s.words ? s.words.toLocaleString() + " words" : "No word count"}${s.chapters ? " · " + s.chapters + " ch" : ""}${s.complete === true ? ' · <em class="cp">Complete</em>' : s.complete === false ? ' · <em class="wp">In progress</em>' : ""}${updBadge(s)}${s.hasEpub ? "" : ' · <em class="lo">link only</em>'}${s.score ? ' · <em class="cp">★ ' + s.score + "</em>" : ""}</span><span class="ac"><button data-act="read" class="pr">${s.progress ? "Continue" : "Read"}</button></span></div>${s.progress ? `<i class="bar2"><b style="width:${Math.round(s.progress * 100)}%"></b></i>` : ""}</article>`;
