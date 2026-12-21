/* Live listings in the browser. Data comes from soldbyserwat.com/api (never directly from HouseMe). */
(() => {
  const money = (n) => (n == null || isNaN(n) ? "" : new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(n));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function search(params = {}) {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null));
    const res = await fetch(`/api/listings?${q}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(/^visitor_/.test(data.error || "") ? "Listings cannot be shown on this connection right now. Please call or text Serwat at 647-567-5786." : data.error || "Listings could not load.");
    return data;
  }
  async function get(id) {
    const res = await fetch(`/api/listing/${encodeURIComponent(id)}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("Listing could not load.");
    return res.json();
  }

  function cardHTML(i) {
    if (i.gone || i.unavailable) {
      return `<article class="card card--gone"><div class="card__img"></div><div class="card__body"><div class="card__addr">${i.gone ? "This home is no longer available." : "This home could not load right now."}</div>
        ${i.gone ? `<button class="link small" type="button" data-unfav="${esc(i.id)}">Remove from favourites</button>` : ""}</div></article>`;
    }
    const img = i.photos && i.photos[0] ? `<img src="${esc(i.photos[0])}" alt="${esc(i.address)}, ${esc(i.city)}" loading="lazy">` : "";
    const cap = (t) => String(t || "").replace(/\b\w/g, (c) => c.toUpperCase());
    const kind = [i.style || cap(i.type), i.transaction === "lease" ? "For lease" : ""].filter(Boolean).join(" \u00b7 ");
    return `<article class="card" data-mls="${esc(i.id)}">
      <a class="card__img" href="${esc(i.path)}">${img}</a>
      <button class="fav" type="button" data-fav="${esc(i.id)}" aria-label="Save this home" aria-pressed="false"></button>
      <a href="${esc(i.path)}" class="card__body">${kind ? `<div class="card__kind">${esc(kind)}</div>` : ""}<div class="card__price">${money(i.price)}${i.transaction === "lease" ? '<span class="card__per"> /month</span>' : ""}</div>
      <div class="card__addr">${esc(i.address)}</div>
      <div class="card__area">${esc([i.community, i.city].filter(Boolean).join(", "))}</div>
      <div class="card__meta">${i.beds !== "" ? `<span>${esc(i.beds)} bed</span>` : ""}${i.baths !== "" ? `<span>${esc(i.baths)} bath</span>` : ""}${i.sqft ? `<span>${esc(i.sqft)} sq ft</span>` : ""}</div>
      <div class="card__by">Listing courtesy of ${esc(i.listedBy || "the listing brokerage")}</div></a>
    </article>`;
  }

  function setDisclaimer(scope, text) {
    let el = scope.querySelector(".mls-disclaimer");
    if (!el) { el = document.createElement("p"); el.className = "mls-note mls-disclaimer"; scope.appendChild(el); }
    el.textContent = text || "Listing data is provided by the listing brokerages through HouseMe and is deemed reliable but not guaranteed. Listings shown are not necessarily listed by Serwat Ahmed or The Agency, Brokerage. Each listing names its listing brokerage.";
  }

  async function render(el, params) {
    el.innerHTML = `<p class="muted">Loading homes...</p>`;
    try {
      const data = await search(params);
      if (!data.items.length) {
        el.innerHTML = `<div class="empty"><p class="t-3">No homes match these filters right now.</p><p class="muted">Try a wider price range or another city, or save this search to be emailed when one comes up.</p></div>`;
      } else {
        el.innerHTML = data.items.map(cardHTML).join("");
      }
      setDisclaimer(el.parentElement, data.disclaimer);
      const note = el.parentElement.querySelector("[data-mls-note]");
      if (note) note.hidden = true;
      document.dispatchEvent(new CustomEvent("listings:rendered", { detail: data }));
      return data;
    } catch (err) {
      el.innerHTML = `<div class="empty"><p class="t-3">Listings could not load right now.</p><p class="muted">Refresh the page in a moment, or call Serwat at 647-567-5786.</p></div>`;
      return null;
    }
  }

  window.MLS = { search, get, render, cardHTML, money, esc };

  document.querySelectorAll("[data-listings]").forEach((el) => {
    let params = {};
    try { params = JSON.parse(el.dataset.listings || "{}"); } catch (_) {}
    if (params.limit) { params.pageSize = params.limit; delete params.limit; }
    render(el, params);
  });

  // Featured slider on the home page: fill with live luxury listings
  const feat = document.querySelector("[data-feature-live]");
  if (feat) {
    search({ minPrice: 2000000, type: "house", pageSize: 12 }).then((data) => {
      const picks = data.items.filter((i) => i.photos && i.photos.length).slice(0, 4);
      if (!picks.length) return;
      const slides = feat.querySelectorAll(".feature__slide");
      picks.forEach((i, n) => { if (slides[n]) { const img = slides[n].querySelector("img"); img.src = i.photos[0]; img.removeAttribute("srcset"); img.alt = `${i.address}, ${i.city}`; } });
      feat.dataset.feature = JSON.stringify(picks.map((i) => ({ n: i.address, c: `${i.city}, listed by ${i.listedBy}`, p: money(i.price), href: i.path })));
      for (let n = picks.length; n < slides.length; n++) slides[n].remove();
      feat.dispatchEvent(new Event("feature:update"));
      const d = feat.querySelector("[data-feat-disclaimer]");
      if (d) d.textContent = data.disclaimer || "";
    }).catch(() => {});
  }
})();
