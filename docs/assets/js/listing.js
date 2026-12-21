/* Listing page: photo gallery, share button and mortgage calculator. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const g = $("[data-gallery]");
  if (g) {
    const thumbs = $$(".gallery__thumbs button", g), img = $(".gallery__main img", g), n = $("[data-n]", g);
    let cur = 0;
    const show = (i) => {
      if (!thumbs.length) return;
      cur = (i + thumbs.length) % thumbs.length;
      img.src = thumbs[cur].dataset.src;
      img.alt = img.alt.replace(/photo \d+$/, `photo ${cur + 1}`);
      if (n) n.textContent = cur + 1;
      thumbs.forEach((t, j) => t.setAttribute("aria-current", j === cur));
      thumbs[cur].scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    thumbs.forEach((t, j) => t.addEventListener("click", () => show(j)));
    const prev = $(".gallery__prev", g), next = $(".gallery__next", g);
    if (prev) prev.addEventListener("click", () => show(cur - 1));
    if (next) next.addEventListener("click", () => show(cur + 1));
    g.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(cur - 1); if (e.key === "ArrowRight") show(cur + 1); });
    let x0 = null;
    const main = $(".gallery__main", g);
    main.addEventListener("touchstart", (e) => (x0 = e.touches[0].clientX), { passive: true });
    main.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1)); x0 = null; });
  }

  const share = $("[data-share]");
  if (share) share.addEventListener("click", async () => {
    const data = { title: document.title, url: location.href.split("?")[0] };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(data.url); share.textContent = "Link copied"; setTimeout(() => (share.textContent = "Share"), 2000); }
      if (window.gtag) gtag("event", "share", { method: navigator.share ? "native" : "copy", item_id: (window.__LISTING__ || {}).id });
    } catch (_) {}
  });

  const c = $("[data-calc]");
  if (c) {
    const out = $("[data-out]", c);
    const num = (v) => parseFloat(String(v).replace(/[^\d.]/g, "")) || 0;
    const calc = () => {
      const price = num(c.querySelector("[name=price]").value), down = num(c.querySelector("[name=down]").value);
      const rate = num(c.querySelector("[name=rate]").value), years = num(c.querySelector("[name=years]").value);
      const loan = price * (1 - Math.min(down, 100) / 100);
      // Canadian fixed mortgages compound semi-annually
      const r = Math.pow(1 + rate / 200, 1 / 6) - 1, nper = years * 12;
      const pay = r ? (loan * r) / (1 - Math.pow(1 + r, -nper)) : loan / nper;
      out.textContent = isFinite(pay) && pay > 0 ? new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(pay) : "";
    };
    c.addEventListener("input", calc);
    c.addEventListener("change", calc);
    calc();
  }
})();
