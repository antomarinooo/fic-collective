/* Application bootstrap */
(async () => {
  try {
    db = await open();
    S = await all("s");
    const sv = (await get("k", "prefs")) || {};
    P = Object.assign(P, sv);
    if (P.readerFg === "#525252") P.readerFg = "#a3a3a3";
    if (!sv.viewSet && matchMedia("(max-width:640px)").matches)
      P.view = "cards";
    if (sv.info && !sv.infoPg) {
      if (sv.info === "off") {
        P.infoPg = [];
        P.infoSc = [];
      } else if (sv.info === "min") {
        P.infoPg = ["pct"];
        P.infoSc = ["pct"];
      }
    }
    delete P.info;
    await migrate();
    await colMigrate();
    await syncEpubFlags();
    try {
      IK = new Map((await get("k", "ik")) || []);
    } catch (e) {}
    if (!P.since) {
      P.since = Date.now();
      sp();
    }
    navigator.storage &&
      navigator.storage.persist &&
      navigator.storage.persist();
  } catch (e) {
    toast("Storage unavailable: data will not persist");
  }
  applyApp();
  go("lib");
  verInfo();
  extPing().catch(() => {});
  setTimeout(() => updAuto().catch(() => {}), 6000);
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol))
    navigator.serviceWorker.register("sw.js").catch(() => {});
})();
