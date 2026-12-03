// What the Oil Can Knows: the street is its own page (street/), framed. The page's keys go to the
// frame as on every piece; a key the frame gets while it owns them is handed into the street,
// whose sheet then has the focus, so the next keys go there directly.
(function () {
  const tr = s => (window.RO ? RO.tr(s) : s);
  const frame = document.getElementById("frame");
  const street = document.getElementById("street");
  if (!frame || !street) return;

  function inside() {
    try {
      const w = street.contentWindow, d = w.document;
      const sheet = d.querySelector(".sheet") || d.querySelector("#again");
      return { w, d, sheet };
    } catch (_) { return null; }
  }
  // focus on the frame goes on into the sheet
  frame.addEventListener("focus", () => {
    const s = inside();
    if (s && s.sheet) { street.focus(); s.sheet.focus({ preventScroll: true }); }
  });

  window.Piece({
    frame,
    keys: () => [["f", tr("turn the sheet")], ["k", tr("keep this side")], ["o", tr("oil, once")], ["→", tr("on, one way")]],
    help: () => [
      ["f", tr("turn the sheet over: Benjamin on the front, 2026 on the back")],
      ["k", tr("keep this side as a card; the cards open at the end of the street")],
      ["o", tr("on the last photograph: a lens, and one drop of oil for the whole walk")],
      ["→", tr("the next sheet; there is no way back")],
    ],
    key(e) {
      const s = inside();
      if (!s) return false;
      const k = e.key;
      if (!["f", "F", "k", "K", "o", "O", "ArrowRight", "ArrowLeft", "Enter", " "].includes(k)) return false;
      street.focus();
      if (s.sheet) s.sheet.focus({ preventScroll: true });
      s.d.dispatchEvent(new s.w.KeyboardEvent("keydown", { key: k === "Enter" || k === " " ? "f" : k, bubbles: true }));
      return true;
    },
  });
})();
