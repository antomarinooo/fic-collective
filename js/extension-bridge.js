/* AO3 Companion browser-extension bridge */
/* ---------- AO3 → Fic Collective extension bridge ---------- */
window.addEventListener("message", async (event) => {
  if (
    event.source !== window ||
    !event.data ||
    event.data.source !== "fic-collective-extension" ||
    event.origin !== location.origin
  ) return;
  const msg = event.data;
  if (msg.type !== "IMPORT_AO3_WORK") return;
  try {
    if (!msg.payload || !msg.payload.base64) throw new Error("The AO3 download was empty.");
    const raw = atob(msg.payload.base64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    let buf = bytes.buffer;
    const filename = (msg.payload.filename || "AO3-work.html").replace(/[\\\\/:*?"<>|]/g, "_");
    if (msg.payload.fileType === "html" || /\.html?$/i.test(filename)) {
      const htmlText = new TextDecoder("utf-8").decode(bytes);
      buf = await htmlToEpub(htmlText, filename);
    }
    const epubName = filename.replace(/\.html?$/i, ".epub");
    const result = await addEpub({
      name: epubName,
      size: buf.byteLength,
      arrayBuffer: async () => buf
    }, { meta: (msg.payload.options || {}).refresh ? {} : msg.payload.metadata || {}, refresh: !!(msg.payload.options || {}).refresh });
    const work = S.find((x) => x.id === result.id);
    if (!work) throw new Error("The imported work could not be found in the library.");
    const meta = msg.payload.metadata || {};
    const fields = [
      "title", "author", "fandom", "ships", "chars", "tags", "series",
      "summary", "rating", "warnings", "category", "lang", "pub",
      "words", "chapters"
    ];
    fields.forEach((key) => {
      const value = meta[key];
      if (
        value !== undefined && value !== null && value !== "" &&
        (work[key] === undefined || work[key] === null || work[key] === "" ||
          key === "words" || key === "chapters")
      ) work[key] = value;
    });
    if (meta.url) work.url = meta.url;
    if (meta.complete !== undefined && meta.complete !== null) work.complete = meta.complete;
    const opts = msg.payload.options || {};
    if (!opts.refresh && opts.status && ST.includes(opts.status)) work.status = opts.status;
    P.cols ||= [];
    work.cols ||= [];
    work.ctags ||= [];
    const collection = String(opts.collection || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/\s*\/\s*/g, " / ");
    if (collection && !opts.refresh) {
      if (!P.cols.some((x) => x.toLowerCase() === collection.toLowerCase())) P.cols.push(collection);
      if (!work.cols.some((x) => x.toLowerCase() === collection.toLowerCase())) work.cols.push(collection);
      await sp();
    }
    const personalTags = String(opts.refresh ? "" : opts.tags || "")
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter(Boolean);
    personalTags.forEach((tag) => {
      if (!work.ctags.some((x) => x.toLowerCase() === tag.toLowerCase())) work.ctags.push(tag);
    });
    if (personalTags.length) work.tagMode = "custom";
    await save(work);
    refresh();
    const statusText = result.stored ? "HTML saved in your library" : "metadata saved, but storage is full";
    const message = result.dup
      ? "Work file updated"
      : result.linked
        ? "Work attached to an existing record"
        : "Work added to your library";
    toast(message + " · " + statusText, 5500);
    window.postMessage({
      source: "fic-collective-page",
      type: "AO3_IMPORT_RESULT",
      requestId: msg.requestId,
      ok: true,
      title: work.title,
      stored: result.stored,
      linked: result.linked
    }, location.origin);
  } catch (error) {
    console.error("AO3 extension import failed", error);
    toast("AO3 import failed: " + (error.message || "Unknown error"), 6000);
    window.postMessage({
      source: "fic-collective-page",
      type: "AO3_IMPORT_RESULT",
      requestId: msg.requestId,
      ok: false,
      error: error.message || String(error)
    }, location.origin);
  }
});
