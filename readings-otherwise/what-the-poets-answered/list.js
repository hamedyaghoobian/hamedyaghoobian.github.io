// What the Poets Answered: the answers, as a list (under the field).
//
// Every link the field draws, as a row to read: the later opening beside the earlier one it takes
// up, both poets and their years of death, the metre, and the shared words that made the link.
// The filters narrow the list, and (unless turned off) the field above shows only what the list
// shows: fireflies.js listens for "ro-isolate". A row's "read in the field" opens it there
// ("ro-read"). What the list holds can be downloaded as a table.

(function () {
  const PAGE = 25;
  const $ = id => document.getElementById(id);
  const tr = s => (window.RO ? RO.tr(s) : s);
  const fa = () => !!(window.RO && RO.fa());
  const num = n => (window.RO ? RO.num(n) : Number(n).toLocaleString("en-US"));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const norm = s => s.replace(/[ً-ْٰ‌]/g, "").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/آ/g, "ا");
  const GANJOOR = "https://ganjoor.net";

  let F, R = [], shown = [], page = 0;
  // a row: [t, m, titled, shared[], a:[g, poet, h1, h2, url, title], to:[...]], kept as objects
  const died = p => F.poets[p][2];
  const dateOf = p => fa() ? `${RO.num(F.poets[p][4])} ق` : `d. ${F.poets[p][2]}`;

  Promise.all([fetch("data/field.json?v=2").then(r => r.json()), fetch("data/list.json?v=1").then(r => r.json())])
    .then(([field, list]) => { F = field; R = list.rows; R.forEach((r, i) => { r.i = i; r.hay = norm(r.a[2] + " " + r.a[3] + " " + r.to[2] + " " + r.to[3]); }); fill(); apply(); })
    .catch(() => { $("pa-count").textContent = tr("The list could not be loaded."); });

  function option(sel, value, text) { const o = document.createElement("option"); o.value = value; o.textContent = text; sel.append(o); }
  function fill() {
    const to = new Map(), by = new Map(), cents = new Set(), metres = new Map();
    for (const r of R) {
      to.set(r.to[1], (to.get(r.to[1]) || 0) + (r.t === 0));
      by.set(r.a[1], (by.get(r.a[1]) || 0) + (r.t === 0));
      cents.add(Math.floor(died(r.a[1]) / 100) * 100);
      metres.set(r.m, (metres.get(r.m) || 0) + 1);
    }
    const poets = m => [...m].sort((x, y) => died(x[0]) - died(y[0]));
    for (const [sel, m] of [["f-to", to], ["f-by", by]])
      for (const [p, n] of poets(m)) option($(sel), p, `${F.poets[p][0]} · ${fa() ? RO.num(F.poets[p][4]) + " ق" : "d. " + F.poets[p][2]} · ${num(n)}`);
    for (const c of [...cents].sort((x, y) => x - y)) option($("f-cent"), c, fa() ? `${RO.num(c)}–${RO.num(c + 99)}` : `${c}s`);
    for (const [m, n] of [...metres].sort((x, y) => y[1] - x[1])) option($("f-metre"), m, `${F.metres[m]} · ${num(n)}`);
  }

  function apply() {
    const to = $("f-to").value, by = $("f-by").value, cent = $("f-cent").value, metre = $("f-metre").value;
    const q = norm($("f-q").value.trim()), titled = $("f-titled").checked;
    const tiers = new Set([0, ...($("f-contemps").checked ? [1] : []), ...($("f-same").checked ? [2] : [])]);
    shown = R.filter(r => tiers.has(r.t) && (!to || r.to[1] === +to) && (!by || r.a[1] === +by) &&
      (!cent || Math.floor(died(r.a[1]) / 100) * 100 === +cent) && (metre === "" || r.m === +metre) && (!titled || r.titled) &&
      (!q || q.split(/\s+/).every(w => r.hay.includes(w))));
    shown.sort((x, y) => died(x.a[1]) - died(y.a[1]) || x.i - y.i);
    page = 0;
    const narrowed = to || by || cent || metre !== "" || q || titled;
    document.dispatchEvent(new CustomEvent("ro-isolate", { detail: narrowed && $("f-iso").checked ? { links: new Set(shown.map(r => r.i)) } : null }));
    render();
  }

  function marked(h, shared) {
    // the shared words, underlined where they stand in the hemistich
    const ws = new Set(shared);
    return h.split(/(\s+)/).map(w => ws.has(norm(w)) ? `<mark>${esc(w)}</mark>` : esc(w)).join("");
  }
  const side = (s, shared, label) =>
    `<div class="pa-side"><p class="pa-who">${label} <span lang="fa">${esc(F.poets[s[1]][0])}</span>, ${dateOf(s[1])} · <a href="${GANJOOR}${esc(s[4])}" target="_blank" rel="noopener">${tr("on Ganjoor")}</a></p>` +
    `<p class="pa-h" lang="fa" dir="rtl">${marked(s[2], shared)}</p><p class="pa-h" lang="fa" dir="rtl">${marked(s[3], shared)}</p></div>`;

  function render() {
    const n = shown.length, pages = Math.max(1, Math.ceil(n / PAGE));
    const answers = shown.filter(r => r.t === 0).length;
    $("pa-count").textContent = fa()
      ? `${RO.num(n)} پیوند${n !== answers ? ` (${RO.num(answers)} پاسخ)` : ""} · ${RO.num(new Set(shown.map(r => r.a[1])).size)} شاعرِ پاسخ‌دهنده`
      : `${num(n)} link${n === 1 ? "" : "s"}${n !== answers ? ` (${num(answers)} answers)` : ""} · ${num(new Set(shown.map(r => r.a[1])).size)} answering poet${new Set(shown.map(r => r.a[1])).size === 1 ? "" : "s"}`;
    const kind = r => r.t === 0 ? "" : `<span class="pa-tag">${tr(r.t === 1 ? "contemporaries" : "the same opening")}</span>`;
    $("pa-rows").innerHTML = shown.slice(page * PAGE, page * PAGE + PAGE).map(r =>
      `<li class="pa-row">${side(r.to, r.shared, tr(r.t === 0 ? "the earlier ghazal:" : "one:"))}${side(r.a, r.shared, tr(r.t === 0 ? "its answer:" : "the other:"))}` +
      `<p class="pa-meta">${kind(r)}<span lang="fa">${esc(F.metres[r.m])}</span> · ${tr("shared")}: <span lang="fa">${r.shared.map(esc).join("، ") || "—"}</span>${r.titled ? " · " + tr("its title says so") : ""}` +
      ` · <button type="button" class="pa-read" data-g="${r.a[0]}">${tr("read in the field")}</button></p></li>`).join("") ||
      `<li class="pa-none">${tr("Nothing answers to all of these at once.")}</li>`;
    $("pa-page").textContent = fa() ? `${RO.num(page + 1)} از ${RO.num(pages)}` : `${page + 1} of ${pages}`;
    $("pa-prev").disabled = page === 0; $("pa-next").disabled = page >= pages - 1;
  }

  function csv() {
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["tier", "answer_poet", "answer_poet_died_ce", "answer_poet_died_ah", "answer_hemistich_1", "answer_hemistich_2", "answer_title", "answer_url",
      "answered_poet", "answered_poet_died_ce", "answered_poet_died_ah", "answered_hemistich_1", "answered_hemistich_2", "answered_title", "answered_url",
      "metre", "shared_words", "title_says_so"];
    const lines = [head.join(",")];
    for (const r of shown) {
      const s = x => [F.poets[x[1]][0], F.poets[x[1]][2], F.poets[x[1]][4], x[2], x[3], x[5], GANJOOR + x[4]];
      lines.push([["answer", "contemporaries", "same_opening"][r.t], ...s(r.a), ...s(r.to), F.metres[r.m], r.shared.join(" "), r.titled ? "yes" : "no"].map(q).join(","));
    }
    const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "what-the-poets-answered.csv";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  for (const id of ["f-to", "f-by", "f-cent", "f-metre", "f-titled", "f-contemps", "f-same", "f-iso"]) $(id).addEventListener("change", apply);
  let typing; $("f-q").addEventListener("input", () => { clearTimeout(typing); typing = setTimeout(apply, 200); });
  $("f-clear").addEventListener("click", () => {
    for (const id of ["f-to", "f-by", "f-cent", "f-metre"]) $(id).value = "";
    $("f-q").value = ""; $("f-titled").checked = $("f-contemps").checked = $("f-same").checked = false;
    apply();
  });
  $("f-csv").addEventListener("click", csv);
  $("pa-prev").addEventListener("click", () => { page = Math.max(0, page - 1); render(); $("answers").scrollIntoView({ block: "start" }); });
  $("pa-next").addEventListener("click", () => { page++; render(); $("answers").scrollIntoView({ block: "start" }); });
  $("pa-rows").addEventListener("click", e => {
    const b = e.target.closest(".pa-read");
    if (!b) return;
    document.dispatchEvent(new CustomEvent("ro-read", { detail: { i: +b.dataset.g } }));
    $("frame").scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  document.addEventListener("ro-lang", () => {
    if (!F) return;
    for (const id of ["f-to", "f-by", "f-cent", "f-metre"]) { const s = $(id), v = s.value; while (s.options.length > 1) s.remove(1); s.value = v; }
    fill();
    for (const id of ["f-to", "f-by", "f-cent", "f-metre"]) $(id).value = $(id).dataset.v || $(id).value;
    render();
  });
  for (const id of ["f-to", "f-by", "f-cent", "f-metre"]) $(id).addEventListener("change", e => { e.target.dataset.v = e.target.value; });
})();
