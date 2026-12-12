/* IndexedDB storage layer and work factory */
/* ---------- storage ---------- */
const open = () =>
  new Promise((res, rej) => {
    const r = indexedDB.open("ao3lib", 1);
    r.onupgradeneeded = () =>
      ["s", "f", "k"].forEach((n) => r.result.createObjectStore(n));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
const tx = (st, m, fn) =>
  new Promise((res, rej) => {
    const t = db.transaction(st, m);
    const q = fn(t.objectStore(st));
    t.oncomplete = () => res(q && q.result);
    t.onerror = () => rej(t.error);
    t.onabort = () =>
      rej(
        t.error ||
          new DOMException("Storage write was aborted", "AbortError"),
      );
  });
const put = (st, k, v) => tx(st, "readwrite", (s) => s.put(v, k)),
  get = (st, k) => tx(st, "readonly", (s) => s.get(k)),
  del = (st, k) => tx(st, "readwrite", (s) => s.delete(k)),
  all = (st) => tx(st, "readonly", (s) => s.getAll());
const save = (s) =>
    put("s", s.id, s).then((r) => {
      try {
        rRN();
      } catch (e) {}
      return r;
    }),
  sp = () => put("k", "prefs", P);
const wid = (u) => (String(u || "").match(/works\/(\d+)/) || [])[1];
const mk = (o) => ({
  id: crypto.randomUUID(),
  title: "",
  author: "",
  fandom: "",
  series: "",
  tags: "",
  summary: "",
  rating: "",
  warnings: "",
  category: "",
  lang: "",
  words: 0,
  chapters: 0,
  status: "To Read",
  priority: 0,
  fav: false,
  url: "",
  notes: "",
  added: Date.now(),
  hasEpub: false,
  lastRead: 0,
  progress: 0,
  cfi: "",
  pub: "",
  complete: null,
  ships: "",
  chars: "",
  arch: false,
  done: 0,
  bm: [],
  hl: [],
  ctags: [],
  tagMode: "work",
  score: 0,
  cols: [],
  props: {},
  hist: [],
  chTotal: 0,
  aoCh: 0,
  aoAt: 0,
  aoUp: "",
  seenCh: o.chapters || 0,
  upd: null,
  ...o,
});
function toast(t, ms = 3500) {
  const e = $("#ts");
  e.textContent = t;
  e.hidden = false;
  clearTimeout(e._t);
  e._t = setTimeout(() => (e.hidden = true), ms);
}
async function dl(data, filename) {
  try {
    const dc = window.claude && (await claude.use("downloads"));
    if (dc) {
      await dc.save({ filename, data });
      return true;
    }
  } catch (e) {
    if (e && e.code === "declined") return false;
  }
  try {
    const blob =
      data instanceof Blob
        ? data
        : new Blob([data], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch (e) {
    toast("Download failed: " + e.message);
    return false;
  }
}
