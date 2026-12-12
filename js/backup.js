/* Backup/restore, full screen, wake lock */
/* ---------- backup ---------- */
const key = async (pw, salt) =>
  crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(pw),
      "PBKDF2",
      false,
      ["deriveKey"],
    ),
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
async function enc(b, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12)),
    c = new Uint8Array(
      await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        await key(pw, salt),
        b,
      ),
    ),
    o = new Uint8Array(32 + c.length);
  o.set([65, 79, 51, 69]);
  o.set(salt, 4);
  o.set(iv, 20);
  o.set(c, 32);
  return o;
}
const strip = (s) => s;
async function backup() {
  toast("Building backup…");
  const z = new JSZip();
  z.file(
    "data.json",
    JSON.stringify({
      schema_version: 2,
      exported: Date.now(),
      stories: S,
      prefs: P,
    }),
  );
  for (const s of S)
    if (s.hasEpub) z.file("epub/" + s.id + ".epub", await get("f", s.id));
  let b = await z.generateAsync({ type: "uint8array" });
  const pw = $("#pw").value;
  if (pw) b = await enc(b, pw);
  dl(b, "ao3-library-backup" + (pw ? "-encrypted" : "") + ".zip");
}
const CSVF = [
  "title",
  "author",
  "fandom",
  "ships",
  "chars",
  "tags",
  "series",
  "ctags",
  "rating",
  "warnings",
  "category",
  "lang",
  "words",
  "chapters",
  "status",
  "priority",
  "score",
  "cols",
  "url",
  "notes",
  "summary",
];
async function restore(f) {
  const out = $("#rr");
  try {
    let b = new Uint8Array(await f.arrayBuffer());
    if (String.fromCharCode(...b.slice(0, 4)) === "AO3E") {
      if (!$("#pw").value)
        throw "Backup is encrypted: enter the password above and select the file again.";
      try {
        b = new Uint8Array(
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: b.slice(20, 32) },
            await key($("#pw").value, b.slice(4, 20)),
            b.slice(32),
          ),
        );
      } catch (e) {
        throw "Wrong password or corrupted file. Nothing was changed.";
      }
    }
    let z = null,
      data;
    if (b[0] === 0x50 && b[1] === 0x4b) {
      z = await JSZip.loadAsync(b);
      data = JSON.parse(await z.file("data.json").async("string"));
    } else data = JSON.parse(new TextDecoder().decode(b));
    if (!data.stories && !data.prefs)
      throw "Unrecognised file. Nothing was changed.";
    const files = {},
      stories = data.stories || [];
    if (z)
      for (const s of stories) {
        const e = z.file("epub/" + s.id + ".epub");
        if (e) files[s.id] = await e.async("arraybuffer");
      }
    let add = 0,
      upd = 0;
    const w = [];
    for (const s of stories) {
      const x = S.find(
        (y) => y.id === s.id || sameWork(y, s),
      );
      if (x) {
        let ch = 0;
        for (const k in s)
          if (x[k] === undefined || x[k] === "" || (x[k] === 0 && s[k])) {
            if (s[k] && x[k] !== s[k]) {
              x[k] = s[k];
              ch = 1;
            }
          }
        if (files[s.id] && !x.hasEpub) {
          x.hasEpub = true;
          w.push(["f", x.id, files[s.id]]);
          ch = 1;
        }
        if (ch) {
          upd++;
          w.push(["s", x.id, x]);
        }
      } else {
        const n = { ...mk({}), ...s };
        n.hasEpub = !!files[s.id] || false;
        if (files[s.id]) w.push(["f", n.id, files[s.id]]);
        S.push(n);
        w.push(["s", n.id, n]);
        add++;
      }
    }
    for (const [st, k, v] of w) await put(st, k, v);
    if (data.prefs) {
      const oc = P.cols || [],
        ocm = P.colMeta || {},
        otm = P.tagMeta || {},
        ocd = P.ctDef || [];
      Object.assign(P, data.prefs);
      P.cols = [...new Set(oc.concat(data.prefs.cols || []))];
      P.colMeta = { ...ocm, ...(data.prefs.colMeta || {}) };
      P.tagMeta = { ...otm, ...(data.prefs.tagMeta || {}) };
      P.ctDef = [...new Set(ocd.concat(data.prefs.ctDef || []))];
      await sp();
      applyApp();
    }
    out.textContent = `Restored: ${add} stories added, ${upd} merged, ${Object.keys(files).length} EPUB files in file${data.prefs ? ", preferences applied" : ""}.`;
  } catch (e) {
    out.textContent =
      typeof e === "string"
        ? e
        : "Could not read this file. Nothing was changed.";
  }
}
const svg = (p) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICO = {
  sun: svg(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  ),
  moon: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  list: svg('<path d="M4 6h16M4 12h16M4 18h10"/>'),
  bm: svg('<path d="M6 3h12v18l-6-4-6 4z"/>'),
  filter: svg('<path d="M4 5h16l-6 8v6l-4-2v-4z"/>'),
  find: svg('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/>'),
};
const isDark = () =>
  P.app === "dark" ||
  (P.app === "system" &&
    matchMedia("(prefers-color-scheme: dark)").matches);
function applyApp() {
  const d = isDark();
  const theme = APP_THEMES[P.appTheme] || APP_THEMES.default;
  document.documentElement.dataset.theme = d ? "dark" : "light";
  document.documentElement.style.setProperty(
    "--bg",
    P.appBg || (d ? "#090909" : theme.bg),
  );
  document.documentElement.style.setProperty(
    "--fg",
    P.appFg || (d ? "#ececea" : theme.fg),
  );
  document.documentElement.style.setProperty(
    "--app-accent",
    P.appAccent || (d ? "#ececea" : theme.accent),
  );
  document.documentElement.style.setProperty(
    "--app-accent-contrast",
    d ? "#090909" : "#ffffff",
  );
  document.body.classList.add("no-shadows");
  const b = $("#thm");
  if (b) {
    b.innerHTML = d ? ICO.sun : ICO.moon;
    const t = d ? "Switch to light theme" : "Switch to dark theme";
    b.title = t;
    b.setAttribute("aria-label", t);
  }
}
function setApp(v) {
  P.app = v;
  if (P.th === "light" || P.th === "dark")
    P.th = isDark() ? "dark" : "light";
  sp();
  applyApp();
  if (R) applyR();
}
matchMedia("(prefers-color-scheme: dark)").addEventListener(
  "change",
  () => {
    if (P.app === "system") applyApp();
  },
);
/* ---------- full screen / wake lock ---------- */
const FSE = document.documentElement,
  fsEl = () =>
    document.fullscreenElement || document.webkitFullscreenElement,
  fsOK = () =>
    !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const FSMSG =
  "This view cannot hide the status bar. Open the page in its own browser tab, or on iPhone add it to the Home Screen.";
async function setFS(on) {
  try {
    const c = fsEl();
    if (on && !c) {
      const f = FSE.requestFullscreen || FSE.webkitRequestFullscreen;
      if (!f) return false;
      await f.call(FSE, { navigationUI: "hide" });
    } else if (!on && c) {
      await (
        document.exitFullscreen || document.webkitExitFullscreen
      ).call(document);
    }
    return true;
  } catch (e) {
    return false;
  }
}
let wl = null;
async function wake(on) {
  try {
    if (on && !wl && navigator.wakeLock) {
      wl = await navigator.wakeLock.request("screen");
      wl.addEventListener("release", () => {
        wl = null;
      });
    } else if (!on && wl) {
      await wl.release();
      wl = null;
    }
  } catch (e) {
    wl = null;
  }
}
const fsUI = () => {
  const b = $("#fsb");
  if (b) b.textContent = fsEl() ? "Exit full screen" : "Full screen";
};
document.addEventListener("fullscreenchange", fsUI);
document.addEventListener("webkitfullscreenchange", fsUI);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && R) wake(true);
});
