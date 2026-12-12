/* Custom dropdown component */
/* ---------- custom dropdown ---------- */
let DD = null;
function closeDD() {
  const o = $("#ddo");
  if (o) o.remove();
  const d = $("#dd");
  if (!d) return;
  d.hidden = true;
  DD = null;
  document.body.appendChild(d);
}
function openDD(btn, o) {
  if (DD && DD.btn === btn) {
    closeDD();
    return;
  }
  closeMenu();
  const d = $("#dd");
  DD = { ...o, btn, q: "", sel: o.multi ? new Set(o.sel || []) : o.sel };
  if (matchMedia("(max-width:640px)").matches) {
    const o = document.createElement("div");
    o.id = "ddo";
    (btn.closest("dialog") || document.body).appendChild(o);
  }
  (btn.closest("dialog") || document.body).appendChild(d);
  d.innerHTML =
    (o.search
      ? `<input class="ddq" data-ddq placeholder="${esc(o.ph || "Search…")}" autocomplete="off">`
      : "") + '<div class="ddl"></div>';
  d.hidden = false;
  ddR();
  const r = btn.getBoundingClientRect(),
    w = Math.max(230, Math.min(320, r.width));
  d.style.width = w + "px";
  d.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + "px";
  const h = d.offsetHeight;
  let top = r.bottom + 4;
  if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 4);
  d.style.top = top + "px";
  if (o.search && matchMedia("(pointer:fine)").matches)
    setTimeout(() => {
      const q = d.querySelector(".ddq");
      if (q) q.focus();
    }, 0);
}
function ddR() {
  const D = DD,
    l = $("#dd .ddl");
  if (!D || !l) return;
  const q = D.q.trim().toLowerCase(),
    seen = new Set();
  let last = "",
    h = "";
  const all = D.items
    .concat(D.extra && q.length >= 2 ? D.extra(q) : [])
    .filter((i) => {
      const k = i.l.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return !q || k.includes(q);
    });
  for (const i of all) {
    if (i.g && i.g !== last) {
      h += `<div class="gp">${esc(i.g)}</div>`;
      last = i.g;
    }
    const on = D.multi ? D.sel.has(i.v) : D.sel === i.v;
    h += `<button type="button" data-act="ddo" data-v="${esc(i.v)}" class="${on ? "on" : ""}">${i.dot ? `<i class="dot" style="background:${i.dot}"></i>` : ""}<span class="tx">${esc(i.l)}</span><span class="ck2">✓</span></button>`;
  }
  if (D.create && q && !seen.has(q))
    h += `<button type="button" data-act="ddn" class="mk">+ Create “${esc(D.q.trim())}”</button>`;
  if (!all.length && !(D.create && q))
    h +=
      '<p class="sm mu" style="padding:8px 10px;margin:0">Nothing found</p>';
  l.innerHTML = h;
}
function ddNew() {
  const D = DD;
  if (!D) return;
  let v = D.q
    .trim()
    .replace(/,+/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 60);
  if (D.grp === "Collections") v = colNorm(D.q).slice(0, 120);
  if (!v) return;
  const ex = D.items.find((i) => i.l.toLowerCase() === v.toLowerCase()),
    val = ex ? ex.v : v;
  if (!ex) D.items.unshift({ v, l: v, g: D.grp || "My tags" });
  D.sel.add(val);
  D.q = "";
  const q = $("#dd .ddq");
  if (q) q.value = "";
  ddR();
  D.onPick([...D.sel], val);
}
