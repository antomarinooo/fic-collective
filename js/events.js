/* Global event delegation and UI actions */
/* ---------- events ---------- */
const closeMenu = () => {
  const m = $("#mn");
  m.hidden = true;
  document.body.appendChild(m);
};
const TM = new Map(),
  sv2 = (s) => {
    clearTimeout(TM.get(s.id));
    TM.set(
      s.id,
      setTimeout(() => save(s), 500),
    );
  };
function after(id) {
  refresh();
  const d = $("#dlg");
  if (d.open && d.className === "inf" && S.find((x) => x.id === id))
    openInfo(id);
}
function addF(v) {
  const k = fm,
    o = fm === "inc" ? "exc" : "inc",
    lv = v.toLowerCase();
  F[o] = F[o].filter((x) => x.toLowerCase() !== lv);
  if (!F[k].some((x) => x.toLowerCase() === lv)) F[k].push(v);
  if ($("#dlg").open) $("#dlg").close();
  closeMenu();
  go("lib");
}
let filterRenderTimer = 0;
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.f !== undefined) {
    F[t.dataset.f] = t.value;
    clearTimeout(filterRenderTimer);
    filterRenderTimer = setTimeout(() => {
      if (tab === "lib") rList();
    }, 110);
  } else if (t.dataset.nq !== undefined) {
    nq = t.value;
    nList();
  } else if (t.dataset.df !== undefined) {
    DF[t.dataset.df] = t.value;
    const res = $("#res");
    if (res) res.innerHTML = "";
  } else if (t.dataset.aq !== undefined) {
    AU[t.dataset.aq] = t.value;
    rAuList();
  } else if (t.dataset.sr !== undefined) {
    SRS[t.dataset.sr] = t.value;
    renderSeriesPage();
  } else if (t.dataset.ap !== undefined) {
    AP[t.dataset.ap] = t.value;
    renderAuthorPage();
  } else if (t.dataset.sn !== undefined) {
    const s = S.find((x) => x.id === t.closest("[data-id]").dataset.id);
    s.notes = t.value;
    sv2(s);
  } else if (t.dataset.bn !== undefined) {
    const s = S.find((x) => x.id === t.closest("[data-id]").dataset.id);
    s.bm[+t.dataset.bn].n = t.value;
    sv2(s);
  } else if (t.dataset.hn !== undefined) {
    const s = S.find((x) => x.id === t.closest("[data-id]").dataset.id);
    s.hl[+t.dataset.hn].n = t.value;
    sv2(s);
  } else if (t.dataset.ddq !== undefined && DD) {
    DD.q = t.value;
    ddR();
  } else if (t.id === "endn" && cur) {
    cur.notes = t.value;
    sv2(cur);
  } else if (t.dataset.hf !== undefined) {
    HF[t.dataset.hf] = t.value;
    hList();
  } else if (t.id === "fq" && R) {
    clearTimeout(R.ft);
    R.ft = setTimeout(runFind, 300);
  } else if (t.id === "sk" && R) {
    R.drag = 1;
    sl(+t.value / 1000);
  } else if (t.dataset.p) {
    const k = t.dataset.p,
      f0 = R ? curF() : 0;
    P[k] =
      t.type === "checkbox"
        ? t.checked
        : NUM.includes(k)
          ? +t.value || 0
          : t.value;
    if (k === "app") setApp(P.app);
    else {
      sp();
      applyApp();
    }
    if (k === "fs" && R)
      setFS(P.fs).then((ok) => {
        if (!ok && P.fs) toast(FSMSG, 6000);
      });
    if (R && k !== "goal" && k !== "name") {
      R.vp = {};
      applyR();
      setF(f0);
      info();
    }
    if (t.type === "range" && LB[k])
      t.parentNode.firstChild.textContent = LB[k] + ": " + P[k];
  } else if (t.id === "rn" && cur) {
    cur.notes = t.value;
    sv2(cur);
  }
});
document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.matches("[data-pk]")) togglePick(t.closest(".it").dataset.id);
  else if (t.id === "bulkHome") {
    const files = [...t.files];
    t.value = "";
    if (files && files.length) {
      ptab = "imp";
      go("pro");
      requestAnimationFrame(() => doEpubs(files));
    }
  } else if (t.id === "impf" || t.id === "impd") {
    const files = [...t.files],
      fold = t.id === "impd";
    t.value = "";
    if (files.length) {
      $("#dlg").close();
      ptab = "imp";
      go("pro");
      requestAnimationFrame(() => doEpubs(files, fold));
    }
  } else if (t.id === "ef") {
    doEpubs(t.files);
    t.value = "";
  } else if (t.id === "rs") {
    restore(t.files[0]);
    t.value = "";
  } else if (t.id === "sk" && R) {
    R.drag = 0;
    seek(+t.value / 1000);
  } else if (t.id === "ed") {
    doEpubs(t.files, true);
    t.value = "";
  } else if (t.id === "nzf") {
    const nf = t.files[0];
    t.value = "";
    nzPlan(nf);
  } else if (t.dataset.hlc !== undefined) {
    P.hlCustom = t.value;
    if (R) R.cp = 0;
    await hlDo(t.value);
    const h = $("#hlf");
    if (h) h.innerHTML = hlfH();
  } else if (t.id === "bf") bfld();
  else if (t.id === "att" && t.files[0]) {
    const s = S.find((x) => x.id === $("#dlg").dataset.id);
    try {
      const buf = await toBuf(t.files[0]),
        m = await parseEpub(buf);
      await put("f", s.id, buf);
      s.hasEpub = true;
      const nf = mdFill(s, m); /* only empty fields; nothing is overwritten */
      await save(s);
      openDet(s.id);
      toast(nf ? "File attached · " + nf + " empty field" + (nf > 1 ? "s" : "") + " filled from it" : "File attached");
    } catch (e) {
      toast("Could not read that file: " + errMsg(e));
    }
  }
});
document.addEventListener("click", async (e) => {
  const T0 = e.target;
  if (selMode) {
    const c0 = T0.closest(".it");
    if (c0 && !T0.closest("input.cb")) {
      e.preventDefault();
      togglePick(c0.dataset.id);
      return;
    }
  }
  if (!T0.closest("#mn,[data-act=mn]")) closeMenu();
  if (!T0.closest("#dd,[data-dd]")) closeDD();
  const b = T0.closest("[data-act]");
  if (!b) {
    const c = T0.closest(".it");
    if (c && !T0.closest("select,input,textarea,a,label,button")) {
      if (selMode) togglePick(c.dataset.id);
      else openInfo(c.dataset.id);
    }
    return;
  }
  const a = b.dataset.act,
    el = b.closest("[data-id]"),
    id = el ? el.dataset.id : mid,
    s = S.find((x) => x.id === id);
  if (a.startsWith("kc-") || a.startsWith("kt-")) {
    await kAct(a, b);
    return;
  }
  switch (a) {
    case "quick-import":
      $("#bulkHome")?.click();
      break;
    case "work":
      openInfo(el ? el.dataset.id : id);
      break;
    case "author":
      AP.from = b.dataset.from || "";
      openAuthorPage(b.dataset.author || "");
      scrollTo(0, 0);
      break;
    case "series":
      openSeriesPage(b.dataset.series || "");
      break;
    case "backlib":
      go("lib");
      break;
    case "series-view":
      SRS.view = b.dataset.v || "grid";
      openSeriesPage(SRS.name);
      break;
    case "author-view":
      AP.view = b.dataset.v || "grid";
      renderAuthorPage();
      break;
    case "ddo": {
      const D = DD;
      if (!D) break;
      const v = b.dataset.v;
      if (D.multi) {
        D.sel.has(v) ? D.sel.delete(v) : D.sel.add(v);
        ddR();
        D.onPick([...D.sel], v);
      } else {
        closeDD();
        D.onPick(v);
      }
      break;
    }
    case "ddn":
      ddNew();
      break;
    case "sdd":
      openDD(b, {
        items: ST.map((x) => ({ v: x, l: x, dot: SC[x] })),
        sel: s && s.status,
        onPick: async (v) => {
          setStatus(s, v);
          b.dataset.s = v;
          b.textContent = v;
          const c = b.closest(".it");
          if (c) c.dataset.s = v;
          await save(s);
          if (b.closest("#dlg")) refresh();
        },
      });
      break;
    case "fsel": {
      const k = b.dataset.fk;
      openDD(b, {
        items: FO[k].map(([v, l]) => ({ v, l })),
        sel: F[k],
        onPick: (v) => {
          F[k] = v;
          if (k === "pk") {
            F.pv = "";
            rLib();
            return;
          }
          b.textContent = FO[k].find((x) => x[0] === v)[1];
          rList();
        },
      });
      break;
    }
    case "isel": {
      const m = b.dataset.m,
        key = "info" + m;
      openDD(b, {
        multi: true,
        items: INFO.map(([v, l]) => ({ v, l })),
        sel: P[key],
        onPick: (arr) => {
          P[key] = INFO.map((x) => x[0]).filter((k) => arr.includes(k));
          sp();
          b.textContent = infoSum(P[key]);
          if (R) {
            const f = curF();
            applyR();
            setF(f);
            info();
          }
        },
      });
      break;
    }
    case "tm":
      s.tagMode = b.dataset.m;
      await save(s);
      rTg(s);
      refresh();
      break;
    case "ctx":
      s.ctags = CT(s).filter((x) => x !== b.dataset.v);
      await save(s);
      rTg(s);
      refresh();
      break;
    case "ctp":
      openDD(b, {
        multi: true,
        search: true,
        create: true,
        ph: "Search or create a tag…",
        items: ctItems(s),
        extra: (q) => libTags(q, s),
        sel: CT(s),
        onPick: async (arr) => {
          s.ctags = arr;
          await save(s);
          rTg(s);
          refresh();
        },
      });
      break;
    case "rate": {
      const v = +b.dataset.v;
      s.score = s.score === v ? 0 : v;
      await save(s);
      after(id);
      break;
    }
    case "colp":
      openDD(b, {
        multi: true,
        search: true,
        create: true,
        grp: "Collections",
        ph: "Search or create a collection…",
        items: colItems(),
        sel: s.cols || [],
        onPick: async (arr) => {
          s.cols = arr;
          await save(s);
          rCol(s);
          refresh();
        },
      });
      break;
    case "colx":
      s.cols = (s.cols || []).filter((x) => x !== b.dataset.v);
      await save(s);
      rCol(s);
      refresh();
      break;
    case "colf":
      F = newF();
      F.col = b.dataset.v;
      go("lib");
      break;
    case "coln": {
      const n = $("#ncn").value.trim().replace(/,+/g, " ");
      if (n && !allCols().some((x) => x.toLowerCase() === n.toLowerCase())) {
        P.cols = [...(P.cols || []), n];
        sp();
      }
      rOv();
      break;
    }
    case "colr":
    case "cold": {
      const o = b.dataset.v,
        n =
          a === "colr"
            ? (prompt("Rename collection", o) || "").trim().replace(/,+/g, " ")
            : "";
      if (a === "colr" ? !n || n === o : !confirm("Delete the collection “" + o + "”? The works are kept."))
        break;
      for (const x of S)
        if ((x.cols || []).includes(o)) {
          x.cols = [...new Set(x.cols.map((c) => (c === o ? n : c)).filter(Boolean))];
          await save(x);
        }
      P.cols = [...new Set((P.cols || []).map((c) => (c === o ? n : c)).filter(Boolean))];
      sp();
      rOv();
      break;
    }
    case "ncf":
      NC = b.dataset.c || "";
      rNotes();
      break;
    case "nk":
      NK = b.dataset.v;
      rNotes();
      break;
    case "nshuf":
      nFeat();
      break;
    case "hlsw": {
      const w = b.closest(".nr").querySelector(".nsw");
      w.hidden = !w.hidden;
      break;
    }
    case "hlc":
      s.hl[+b.dataset.n].c = b.dataset.c;
      await save(s);
      nList();
      break;
    case "fgo":
      R.qm = { i: +b.dataset.i, s: +b.dataset.s, e: +b.dataset.e };
      await show(R.qm.i, 0, "q");
      closeP();
      $("#rd").classList.remove("ui");
      break;
    case "padd": {
      let n = (prompt("New property name") || "").replace(/\s+/g, " ").trim();
      n = n.charAt(0).toUpperCase() + n.slice(1);
      if (!n) break;
      const tt = (prompt("Type: text, number, date, select, multi, yes/no", "select") || "text").trim().toLowerCase(),
        t = { "yes/no": "bool", bool: "bool", number: "number", date: "date", select: "select", multi: "multi" }[tt] || "text";
      P.pdefs = P.pdefs || [];
      if (!P.pdefs.some((p) => p.k.toLowerCase() === n.toLowerCase())) {
        const d = { k: n, t, g: "main", ...(t === "select" || t === "multi" ? { o: [] } : {}) };
        P.pdefs.push(d);
        sp();
        $("#pps").insertAdjacentHTML("beforeend", propInput(d, ""));
      }
      break;
    }
    case "ppick": {
      const c = b.closest("[data-ppm]"),
        d = pdef(c.dataset.ppm);
      openDD(b, {
        multi: true,
        search: true,
        create: true,
        grp: d.k,
        ph: "Search or create…",
        items: pOpts(d).map((v) => ({ v, l: v, g: d.k })),
        sel: JSON.parse(c.dataset.vals || "[]"),
        onPick: (arr) => {
          c.dataset.vals = JSON.stringify(arr);
          const nw = arr.filter((x) => !(d.o || []).includes(x));
          if (nw.length) {
            d.o = [...(d.o || []), ...nw];
            sp();
          }
          c.lastElementChild.innerHTML = ppmH(arr);
        },
      });
      break;
    }
    case "pror":
    case "prod": {
      const o = b.dataset.v,
        n = a === "pror" ? (prompt("Rename property", o) || "").replace(/\s+/g, " ").trim() : "";
      if (a === "pror" ? !n || n === o || pdef(n) : !confirm("Delete the property “" + o + "” from every work?")) break;
      for (const x of S)
        if (x.props && o in x.props) {
          if (n) x.props[n] = x.props[o];
          delete x.props[o];
          await save(x);
        }
      if (n) pdef(o).k = n;
      else P.pdefs = P.pdefs.filter((d) => d.k !== o);
      sp();
      rOv();
      break;
    }
    case "qadv":
      openQB({ q: F.adv, title: "Advanced search" });
      break;
    case "qclr":
      F.adv = null;
      rLib();
      break;
    case "qcolx":
      F.col = "";
      rLib();
      break;
    case "qsave":
      scFromSearch();
      break;
    case "qnew":
      openQB({ title: "New smart collection" });
      break;
    case "scopen":
      scOpen((b.closest("[data-sc]") || b).dataset.sc);
      break;
    case "sclib": {
      const id = (b.closest("[data-sc]") || b).dataset.sc,
        c = scById(id);
      F = newF();
      F.col = "sc:" + id;
      if (c && qUses(c.q, "arch")) F.arch = "show";
      go("lib");
      break;
    }
    case "extchk":
      extFill(false);
      break;
    case "extlive":
      extFill(true);
      break;
    case "extgo":
      openExt();
      break;
    case "impdlg":
      openImp();
      break;
    case "impgo": {
      const dd = $("#dlg");
      if (dd.open) dd.close();
      ptab = "imp";
      go("pro");
      break;
    }
    case "impll":
      await doLinks("impl", "impr");
      break;
    case "extlib":
      await updCheckExt({ all: false });
      if ($("#dlg").open && $("#dlg").className === "ext") extFill(false, true);
      break;
    case "scedit": {
      const c = scById(b.closest("[data-sc]").dataset.sc);
      if (c) openQB({ q: c.q, id: c.id, name: c.name, title: "Edit smart collection" });
      break;
    }
    case "scdup": {
      const c = scById(b.closest("[data-sc]").dataset.sc);
      if (c) {
        await scSave(c.name + " copy", c.q);
        toast("Smart collection duplicated");
        if (CV.sc) {
          CV.sc = "";
          rCols();
        } else rSmart();
      }
      break;
    }
    case "scdel": {
      const c = scById(b.closest("[data-sc]").dataset.sc);
      if (c && confirm("Delete the smart collection “" + c.name + "”? Your works are not affected.")) {
        P.smart = P.smart.filter((x) => x.id !== c.id);
        if (F.col === "sc:" + c.id) F.col = "";
        await sp();
        if (CV.sc === c.id) {
          CV.sc = "";
          rCols();
        } else rSmart();
      }
      break;
    }
    case "scpre": {
      const p = SC_PRE[+b.dataset.n];
      if (p) openQB({ q: p[1], name: p[0], title: "New smart collection" });
      break;
    }
    case "isec": {
      INF_SEC = b.dataset.s;
      const dd = $("#dlg");
      dd.querySelectorAll(".isec").forEach((x) => (x.hidden = x.dataset.sec !== INF_SEC));
      dd.querySelectorAll("[data-act=isec]").forEach((x) => {
        const on = x.dataset.s === INF_SEC;
        x.classList.toggle("on", on);
        x.setAttribute("aria-selected", on);
      });
      break;
    }
    case "ucheck":
      updCheckExt({ all: !!b.dataset.all });
      break;
    case "ustop":
      UCK.stop = true;
      break;
    case "uopen":
      if (s) {
        INF_ID = s.id;
        INF_SEC = "up";
        openInfo(s.id);
      }
      break;
    case "uchk":
      if (s) {
        await updCheckExt({ ids: [s.id] });
        after(s.id);
      }
      break;
    case "ufile":
      if (s) updFile(s);
      break;
    case "uapply":
      if (s) {
        pendApply(s, [...$("#dlg").querySelectorAll("[data-pk]:checked")].map((x) => x.dataset.pk));
        await save(s);
        after(id);
      }
      break;
    case "udis":
      if (s) {
        s.pend = null;
        await save(s);
        after(id);
      }
      break;
    case "updd":
      openUpd();
      break;
    case "updf":
      $("#dlg").open && $("#dlg").close();
      F = newF();
      F.upd = "new";
      go("lib");
      break;
    case "updc":
      updCheck();
      break;
    case "useen":
      if (!s) break;
      s.seenCh = chKnown(s);
      if (s.upd) s.upd.seen = 1;
      if (s.pend) s.pend.seen = 1;
      await save(s);
      closeMenu();
      if ($("#dlg").open && $("#dlg").className === "upd") (openUpd(), refresh());
      else after(id);
      break;
    case "uset": {
      if (!s) break;
      closeMenu();
      const v = prompt("Chapters now on AO3 (e.g. 12 or 12/20, or 12/? if unknown)", s.aoCh || s.chapters || ""),
        m = v && v.match(/(\d+)\s*(?:\/\s*(\S+))?/);
      if (!m) break;
      const n = +m[1],
        prev = chKnown(s);
      if (n > prev) s.upd = { at: Date.now(), from: prev, to: n, seen: 0 };
      s.aoCh = n;
      s.aoAt = Date.now();
      if (m[2]) {
        s.chTotal = /^\d+$/.test(m[2]) ? +m[2] : 0;
        s.complete = String(n) === m[2];
      }
      await save(s);
      if ($("#dlg").open && $("#dlg").className === "upd") (openUpd(), refresh());
      else after(id);
      break;
    }
    case "nexp":
      openDD(b, {
        items: [
          { v: "md", l: "Markdown (.md)" },
          { v: "csv", l: "CSV (.csv)" },
          { v: "json", l: "JSON (.json)" },
        ],
        sel: "",
        onPick: (v) => nExport(v),
      });
      break;
    case "bmdel":
      if (s) {
        s.bm.splice(+b.dataset.n, 1);
        await save(s);
        nList();
      }
      break;
    case "endx":
      if ($("#endp")) $("#endp").remove();
      if (cur) await save(cur);
      break;
    case "endst":
      if (!cur) break;
      if (cur.status === "Completed") cur.status = "Reading";
      else setStatus(cur, "Completed");
      await save(cur);
      endRe();
      break;
    case "erate": {
      if (!cur) break;
      const v = +b.dataset.v;
      cur.score = cur.score === v ? 0 : v;
      await save(cur);
      endRe();
      break;
    }
    case "endcol":
      openDD(b, {
        multi: true,
        search: true,
        create: true,
        grp: "Collections",
        ph: "Search or create a collection…",
        items: colItems(),
        sel: (cur && cur.cols) || [],
        onPick: async (arr) => {
          cur.cols = arr;
          await save(cur);
          endRe();
        },
      });
      break;
    case "endtg":
      openDD(b, {
        multi: true,
        search: true,
        create: true,
        grp: "My tags",
        ph: "Search or create a tag…",
        items: allCT().map((v) => ({ v, l: v, g: "My tags" })),
        sel: (cur && cur.ctags) || [],
        onPick: async (arr) => {
          cur.ctags = arr;
          await save(cur);
          endRe();
        },
      });
      break;
    case "hfk":
      HF.k = b.dataset.k;
      rHist();
      break;
    case "nzgo":
      await nzApply();
      break;
    case "nzno":
      NZ = null;
      $("#nzr").textContent = "";
      break;
    case "ng":
      ngToggle(b);
      break;
    case "tab":
      if (b.dataset.t === "col") { CV.path = ""; CV.sc = ""; }
      if (b.dataset.t === "au") AU.open = "";
      go(b.dataset.t);
      break;
    case "hx":
      b.classList.toggle("open");
      break;
    case "nall": {
      const ds = [...document.querySelectorAll(".nt2")],
        any = ds.some((d) => d.open);
      ds.forEach((d) => {
        d.open = !any;
        NST.set(d.dataset.id, !any);
      });
      break;
    }
    case "nzhl": {
      let n = 0;
      for (const x of S) {
        const c = addNzHl(x);
        if (c) {
          n += c;
          await save(x);
        }
      }
      toast(n ? "Added " + n + " highlights from Notion" : "No new Notion comments or quotes found");
      rNotes();
      break;
    }
    case "miss":
      F = newF();
      F.epub = "n";
      go("lib");
      break;
    case "pi":
      ptab = "imp";
      go("pro");
      break;
    case "ps":
      ptab = "set";
      go("pro");
      break;
    case "pt":
      ptab = b.dataset.k;
      rPro();
      break;
    case "flt":
      fo = !fo;
      $("#fl").hidden = !fo;
      break;
    case "sm":
      selMode = !selMode;
      pick.clear();
      rLib();
      break;
    case "sa":
      filt().forEach((x) => pick.add(x.id));
      rList();
      break;
    case "sn":
      pick.clear();
      rList();
      break;
    case "be":
      openBulk();
      break;
    case "ba":
      applyBulk();
      break;
    case "bar":
      for (const x of pick) {
        const q = S.find((y) => y.id === x);
        q.arch = true;
        await save(q);
      }
      toast("Archived " + pick.size);
      pick.clear();
      rList();
      break;
    case "bdel":
      if (b.dataset.c) {
        for (const x of [...pick]) await rmStory(x);
        pick.clear();
        selMode = false;
        rLib();
      } else {
        b.dataset.c = 1;
        b.classList.add("c");
        b.textContent = "Confirm delete " + pick.size;
      }
      break;
    case "view":
      P.view = b.dataset.v;
      P.viewSet = 1;
      sp();
      rLib();
      break;
    case "clr":
      F = newF();
      rLib();
      break;
    case "ft":
      addF(b.dataset.v);
      break;
    case "fm":
      fm = b.dataset.m;
      b.parentNode
        .querySelectorAll("button")
        .forEach((x) => x.classList.toggle("on", x === b));
      break;
    case "fx":
      F[b.dataset.k].splice(+b.dataset.n, 1);
      rList();
      break;
    case "fs": {
      const k = b.dataset.k,
        v = F[k].splice(+b.dataset.n, 1)[0];
      F[k === "inc" ? "exc" : "inc"].push(v);
      rList();
      break;
    }
    case "inf":
    case "det":
      closeMenu();
      openInfo(id);
      break;
    case "edit":
      closeMenu();
      openDet(id);
      break;
    case "read":
      closeMenu();
      openReader(id);
      break;
    case "rdh":
      openReader(id, {
        i: +b.dataset.i,
        f: +b.dataset.f || 0,
        h: b.dataset.h,
      });
      break;
    case "hdel":
      s.hl.splice(+b.dataset.n, 1);
      await save(s);
      nList();
      break;
    case "fav":
      s.fav = !s.fav;
      await save(s);
      if (b.classList.contains("fv")) {
        b.textContent = s.fav ? "★" : "☆";
        b.classList.toggle("on", s.fav);
      } else closeMenu();
      after(id);
      break;
    case "mn":
      openMenu(id, b);
      break;
    case "mst":
      setStatus(s, b.dataset.v);
      await save(s);
      closeMenu();
      after(id);
      break;
    case "marc":
      s.arch = !s.arch;
      await save(s);
      closeMenu();
      after(id);
      toast(s.arch ? "Archived" : "Unarchived");
      break;
    case "mdel":
      if (b.dataset.c) {
        await rmStory(id);
        closeMenu();
        if ($("#dlg").open) $("#dlg").close();
        refresh();
      } else {
        b.dataset.c = 1;
        b.classList.add("c");
        b.textContent = "Confirm delete";
      }
      break;
    case "d":
      showRes(DIS[b.dataset.d]());
      break;
    case "rou": {
      const arr = pool().filter((x) => x.status === "To Read");
      if (!arr.length) return showRes([]);
      let n = 0;
      const t = setInterval(() => {
        $("#res").innerHTML =
          `<h2 class="mu">${esc(rnd(arr).title)}</h2>`;
        if (++n > 18) {
          clearInterval(t);
          showRes([rnd(arr)]);
        }
      }, 90);
      break;
    }
    case "links":
      doLinks();
      break;
    case "dupf": {
      const g = dupGroups(),
        r = $("#dupr");
      if (!g.length) {
        r.innerHTML = "No duplicates found.";
        break;
      }
      const extra = g.reduce((n, a) => n + a.length - 1, 0);
      r.innerHTML = `<p><b>${g.length}</b> duplicated works · <b>${extra}</b> extra records will be removed.</p><div class="bar"><button data-act="dupm" class="pr">Merge ${extra} duplicates</button></div>${g
        .slice(0, 40)
        .map(
          (a) =>
            `<p class="sm" style="margin:4px 0">${esc(a[0].title || "Untitled")} <span class="mu">· ${esc(a[0].author || "")} · ×${a.length}${a[0].hasEpub ? " · EPUB kept" : ""}</span></p>`,
        )
        .join("")}${g.length > 40 ? `<p class="sm mu">…and ${g.length - 40} more groups</p>` : ""}`;
      break;
    }
    case "dupm": {
      const g = dupGroups(),
        extra = g.reduce((n, a) => n + a.length - 1, 0);
      if (!g.length) break;
      if (!b.dataset.c) {
        b.dataset.c = 1;
        b.classList.add("c");
        b.textContent = "Click again to confirm merging " + extra;
        break;
      }
      b.disabled = true;
      b.textContent = "Merging…";
      let n = 0;
      try {
        for (const a of g) {
          n += await mergeDup(a);
          if (n % 20 === 0) b.textContent = "Merging… " + n + "/" + extra;
        }
        toast("Merged " + n + " duplicates");
        $("#dupr").innerHTML = "Done: " + n + " duplicate records merged.";
      } catch (e) {
        $("#dupr").innerHTML = "Stopped after " + n + " merged: " + esc(errMsg(e));
      }
      pick.clear();
      break;
    }
    case "retry":
      runTasks(RETRY.slice());
      break;
    case "ex":
      $("#lk").value =
        "https://archiveofourown.org/works/93326091\nhttps://archiveofourown.org/works/36050773";
      break;
    case "dro": {
      const u = $("#dr").value.trim();
      if (!/^https:\/\/(drive|docs)\.google\.com\//i.test(u)) {
        $("#drm").textContent =
          "Paste a public Google Drive link (https://drive.google.com/…).";
        break;
      }
      const x = document.createElement("a");
      x.href = u;
      x.target = "_blank";
      x.rel = "noopener noreferrer";
      document.body.appendChild(x);
      x.click();
      x.remove();
      $("#drm").textContent =
        "Folder opened. Download it as a ZIP, then drop the ZIP in the EPUB box above.";
      break;
    }
    case "sv":
      $("#dlg")
        .querySelectorAll("[data-k]")
        .forEach((i) => {
          const k = i.dataset.k,
            old = s[k];
          s[k] =
            k === "arch"
              ? !!i.value
              : ["words", "chapters", "priority", "score"].includes(k)
                ? +i.value || 0
                : i.value.trim();
          if (MD_EDIT.includes(k) && String(old ?? "") !== String(s[k] ?? "")) (s.mdSrc = s.mdSrc || {})[k] = "edited by you";
        });
      {
        const np = { ...(s.props || {}) };
        let chg = 0;
        $("#dlg")
          .querySelectorAll("[data-pp]")
          .forEach((i) => {
            const d = pdef(i.dataset.pp),
              v = i.value.trim();
            if (!d) return;
            if (v) {
              np[d.k] = v;
              if (d.t === "select" && !(d.o || []).includes(v)) ((d.o = [...(d.o || []), v]), (chg = 1));
            } else delete np[d.k];
          });
        $("#dlg")
          .querySelectorAll("[data-ppm]")
          .forEach((i) => {
            const a = JSON.parse(i.dataset.vals || "[]");
            if (a.length) np[i.dataset.ppm] = a;
            else delete np[i.dataset.ppm];
          });
        s.props = np;
        if (chg) sp();
      }
      setStatus(s, s.status);
      await save(s);
      $("#dlg").close();
      refresh();
      break;
    case "dx":
      if (b.dataset.c) {
        await rmStory(id);
        $("#dlg").close();
        refresh();
      } else {
        b.dataset.c = 1;
        b.classList.add("c");
        b.textContent = "Confirm delete";
      }
      break;
    case "cl":
      $("#dlg").close();
      break;
    case "bk":
      backup();
      break;
    case "bj":
      dl(
        JSON.stringify({ schema_version: 1, stories: S }, null, 1),
        "ao3-library.json",
      );
      break;
    case "bp":
      dl(
        JSON.stringify({ schema_version: 1, prefs: P }, null, 1),
        "ao3-preferences.json",
      );
      break;
    case "bc":
      dl(
        [CSVF.concat((P.pdefs || []).map((d) => "prop: " + d.k)).join(",")]
          .concat(
            S.map((x) =>
              CSVF.concat((P.pdefs || []).map((d) => ({ prop: d.k }))).map(
                (k) => '"' + String(k.prop ? (x.props || {})[k.prop] ?? "" : x[k] ?? "").replace(/"/g, '""') + '"',
              ).join(","),
            ),
          )
          .join("\n"),
        "ao3-library.csv",
      );
      break;
    case "back":
      closeReader();
      break;
    case "prev":
      turn(-1);
      break;
    case "next":
      turn(1);
      break;
    case "pc":
      chap(-1);
      break;
    case "nc":
      chap(1);
      break;
    case "pp":
      pp(b.dataset.p);
      break;
    case "theme":
      setApp(isDark() ? "light" : "dark");
      if (tab === "pro" && ptab === "set") rSet();
      break;
    case "reset":
      if (!b.dataset.c) {
        b.dataset.c = 1;
        b.classList.add("c");
        b.textContent = "Click again to delete ALL local data";
        setTimeout(() => {
          if (b.isConnected && b.dataset.c) {
            delete b.dataset.c;
            b.classList.remove("c");
            b.textContent = "Temporary reset: delete all local data";
          }
        }, 6000);
        break;
      }
      try {
        await resetLibrary();
      } catch (e) {
        toast("Reset failed: " + errMsg(e), 6000);
      }
      break;
    case "rth": {
      P.th = b.dataset.v;
      sp();
      b.parentNode
        .querySelectorAll("button")
        .forEach((x) => x.classList.toggle("on", x === b));
      if (R) {
        const f = curF();
        applyR();
        setF(f);
      }
      break;
    }
    case "fs": {
      if (!fsOK()) return toast(FSMSG, 6000);
      const on = !fsEl();
      if (!(await setFS(on)) && on) toast(FSMSG, 6000);
      break;
    }
    case "bmk": {
      const t = R.toc.filter((t) => t.i <= R.i).pop();
      cur.bm.push({
        i: R.i,
        f: curF(),
        label:
          (t ? t.l + " · " : "") + Math.round(cur.progress * 100) + "%",
      });
      {
        const nn = prompt("Short note for this bookmark (optional)", "");
        if (nn && nn.trim()) cur.bm[cur.bm.length - 1].n = nn.trim();
      }
      await save(cur);
      toast("Bookmark saved");
      break;
    }
    case "hl":
      await hlDo(b.dataset.c);
      break;
    case "hlnote":
      if (HLX.mode === "new") {
        const k = await hlDo();
        if (k >= 0) hlOpen(k, true);
      } else hlNoteOpen(true);
      break;
    case "hlcopy": {
      const t = HLX.mode === "edit" ? (cur.hl[HLX.k] || {}).text : sel && sel.text;
      try {
        await navigator.clipboard.writeText(t || "");
        toast("Copied");
      } catch (e) {
        toast("Could not copy");
      }
      break;
    }
    case "hldel":
      if (HLX.mode !== "edit") break;
      cur.hl.splice(HLX.k, 1);
      hlHide();
      await save(cur);
      await show(R.i, curF());
      toast("Highlight removed");
      break;
    case "hlnx":
      hlHide();
      break;
    case "hlns": {
      const h = cur.hl[HLX.k];
      if (!h) break;
      const v = ($("#hfn").value || "").trim();
      if (v) h.n = v;
      else delete h.n;
      document.querySelectorAll('#ch mark[data-h="' + HLX.k + '"]').forEach((m) => m.classList.toggle("hn", !!v));
      hlHide();
      await save(cur);
      toast(v ? "Note saved" : "Note removed");
      break;
    }
    case "gt":
      await show(+b.dataset.i, +b.dataset.f || 0, b.dataset.h);
      closeP();
      $("#rd").classList.remove("ui");
      break;
    case "rm": {
      const k = b.dataset.k;
      cur[k].splice(+b.dataset.n, 1);
      await save(cur);
      if (k === "hl") await show(R.i, curF());
      marks();
      break;
    }
  }
});
document.addEventListener("keydown", (e) => {
  if (
    !R ||
    !paged() ||
    (e.target.closest && e.target.closest("input,textarea,select"))
  )
    return;
  if (["ArrowRight", "PageDown", " "].includes(e.key)) {
    e.preventDefault();
    turn(1);
  } else if (["ArrowLeft", "PageUp"].includes(e.key)) {
    e.preventDefault();
    turn(-1);
  }
});
addEventListener("resize", () => {
  if (R) {
    const f = curF();
    R.vp = {};
    applyR();
    setF(f);
    info();
  }
});
document.addEventListener(
  "keydown",
  (e) => {
    if (e.key === "Escape" && DD) {
      closeDD();
      e.preventDefault();
    } else if (
      e.key === "Enter" &&
      DD &&
      e.target.dataset &&
      e.target.dataset.ddq !== undefined &&
      DD.create
    ) {
      e.preventDefault();
      ddNew();
    }
  },
  true,
);
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && R) {
    if (HLX.mode === "edit" && !$("#hlf").hidden) return hlHide();
    if (panelOpen()) closeP();
    else $("#rd").classList.remove("ui");
  }
});
document.addEventListener("mousedown", (e) => {
  if (e.target.closest("#hlf") && !e.target.closest("textarea")) e.preventDefault();
});
