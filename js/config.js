/* Constants, global state, default preferences, themes */
const $ = (s, e = document) => e.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const ST = ["To Read", "Potential Reading", "Reading", "Re-reading", "Completed", "On Hold", "Lost Interest", "Abandoned"];
const APP_VERSION = "2.1",
  APP_BUILT = "2026-12-08T23:25:37Z",
  HLD = "#f6c846",
  HLC = [HLD, "#7bd88f", "#6ab8f7", "#f58fb0", "#c9a5f7"],
  hlBg = (c) => c + "80";
let NC = "";
const F0 = {
    q: "",
    status: "",
    tag: "",
    xtag: "",
    min: "",
    max: "",
    epub: "",
    comp: "",
    arch: "",
    emp: "",
    una: "",
    score: "",
    col: "",
    pk: "",
    pv: "",
    upd: "",
    sort: "added",
  },
  newF = () => ({ ...F0, inc: [], exc: [], adv: null });
let fo = false,
  pick = new Set(),
  selMode = false,
  fm = "inc",
  mid = null,
  ptab = "ov",
  nq = "",
  DF = { q: "", tag: "", status: "" },
  AP = { q: "", status: "", view: "grid" };
let db,
  S = [],
  F = newF(),
  tab = "lib",
  R = null,
  sel = null,
  cur = null,
  tmr;
let P = {
  view: "grid",
  font: "Georgia, serif",
  size: 100,
  lh: 1.6,
  mg: 16,
  th: "dark",
  app: "dark",
  w: 680,
  ps: 0.8,
  al: "justify",
  mode: "pages",
  name: "Reader",
  goal: 50,
  fs: true,
  infoPg: ["pgch", "tmbk", "pct"],
  infoSc: ["pgnow", "pgbk", "tmch", "tmbk", "pct"],
  wpm: 250,
  readerBg: "#000000",
  readerFg: "#a3a3a3",
  pageAnimation: "slide",
  appBg: "",
  appFg: "",
  appAccent: "",
  appTheme: "default",
  hlColor: "#c9a5f7",
  hlCustom: "",
  cols: [],
  pdefs: [],
  colMeta: {},
  tagMeta: {},
  ctDef: [],
};
const TH = {
  light: ["#ffffff", "#111111"],
  dark: ["#121212", "#dddddd"],
  sepia: ["#f4ecd8", "#3b2f20"],
};
const APP_THEMES = {
  default: { bg: "#ffffff", fg: "#1b1b1a", accent: "#1b1b1a" },
  paper: { bg: "#f4f0e8", fg: "#332d25", accent: "#76634d" },
  ocean: { bg: "#edf5f7", fg: "#183238", accent: "#267789" },
  rose: { bg: "#fbf0f3", fg: "#432b34", accent: "#a65a72" },
  night: { bg: "#17191d", fg: "#e7e8eb", accent: "#c5a5ff" },
};
const FONTS = {
  "Georgia, serif": "Georgia",
  'Palatino, "Palatino Linotype", serif': "Palatino",
  'Charter, "Iowan Old Style", serif': "Charter",
  "system-ui, sans-serif": "System sans",
  "Verdana, sans-serif": "Verdana",
  '"Atkinson Hyperlegible", Verdana, sans-serif': "Hyperlegible",
};
