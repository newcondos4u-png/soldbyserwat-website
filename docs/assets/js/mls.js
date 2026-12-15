/* Listings data layer.
   When SITE_CONFIG.MLS_PROXY_URL is set, listings come live from the TRREB / PropTx feed through the proxy
   in /mls-proxy. Until then, clearly labelled sample previews are shown so the layout can be reviewed. */
(() => {
  const cfg = window.SITE_CONFIG || {};
  const ROOT = document.documentElement.dataset.root || "";

  const PHOTO = {"sample-1": "https://images.unsplash.com/photo-1613977257592-4871e5fcd7c4?auto=format&fit=crop&w=1200&q=80", "sample-2": "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80", "sample-3": "https://images.unsplash.com/photo-1600210491892-03d54c0aaf87?auto=format&fit=crop&w=1200&q=80", "sample-4": "https://images.unsplash.com/photo-1756435292384-1bf32eff7baf?auto=format&fit=crop&w=1200&q=80", "sample-5": "https://images.unsplash.com/photo-1628744448839-a475cc0e90c3?auto=format&fit=crop&w=1200&q=80", "sample-6": "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80"};
  const SAMPLES = [
    { id: "sample-1", price: 2895000, address: "Detached home near Old Oakville", city: "Oakville", type: "Detached", beds: 4, baths: 4, sqft: "3000 to 3500", art: "detached",
      remarks: "Sample preview. Live TRREB listings will appear here once the MLS feed is connected." },
    { id: "sample-2", price: 1249000, address: "Freehold townhome in Leslieville", city: "Toronto", type: "Townhouse", beds: 3, baths: 3, sqft: "1500 to 2000", art: "town",
      remarks: "Sample preview. Live TRREB listings will appear here once the MLS feed is connected." },
    { id: "sample-3", price: 869000, address: "Two bedroom suite at Yonge and Eglinton", city: "Toronto", type: "Condo Apartment", beds: 2, baths: 2, sqft: "800 to 900", art: "condo",
      remarks: "Sample preview. Live TRREB listings will appear here once the MLS feed is connected." },
    { id: "sample-4", price: 1789000, address: "Family home in Unionville", city: "Markham", type: "Detached", beds: 5, baths: 4, sqft: "2500 to 3000", art: "detached",
      remarks: "Sample preview. Live TRREB listings will appear here once the MLS feed is connected." },
    { id: "sample-5", price: 1099000, address: "Semi detached home in Churchill Meadows", city: "Mississauga", type: "Semi-Detached", beds: 4, baths: 3, sqft: "1500 to 2000", art: "town",
      remarks: "Sample preview. Live TRREB listings will appear here once the MLS feed is connected." },
    { id: "sample-6", price: 3450000, address: "Estate property near King City", city: "King", type: "Detached", beds: 5, baths: 6, sqft: "5000 plus", art: "estate",
      remarks: "Sample preview. Live TRREB listings will appear here once the MLS feed is connected." }
  ].map((l) => ({ ...l, sample: true, photos: [PHOTO[l.id]] }));

  const ART = {
    detached: `<path d="M60 230 V130 L160 60 L260 130 V230"/><path d="M40 140 L160 52 L280 140"/><rect x="140" y="170" width="40" height="60"/><rect x="85" y="140" width="34" height="34"/><rect x="201" y="140" width="34" height="34"/><path d="M215 92 V62 H235 V106"/>`,
    town: `<path d="M40 230 V110 L95 70 L150 110 V230"/><path d="M150 230 V110 L205 70 L260 110 V230"/><rect x="80" y="180" width="30" height="50"/><rect x="190" y="180" width="30" height="50"/><rect x="70" y="120" width="50" height="34"/><rect x="180" y="120" width="50" height="34"/><line x1="20" y1="230" x2="280" y2="230"/>`,
    condo: `<rect x="110" y="30" width="80" height="200"/><line x1="110" y1="60" x2="190" y2="60"/><line x1="110" y1="90" x2="190" y2="90"/><line x1="110" y1="120" x2="190" y2="120"/><line x1="110" y1="150" x2="190" y2="150"/><line x1="110" y1="180" x2="190" y2="180"/><line x1="150" y1="30" x2="150" y2="230"/><rect x="60" y="120" width="50" height="110"/><rect x="190" y="150" width="60" height="80"/><line x1="30" y1="230" x2="270" y2="230"/>`,
    estate: `<path d="M30 230 V140 H100 V110 L150 70 L200 110 V140 H270 V230"/><path d="M90 110 L150 58 L210 110"/><rect x="135" y="170" width="30" height="60"/><rect x="45" y="160" width="36" height="30"/><rect x="219" y="160" width="36" height="30"/><rect x="132" y="112" width="36" height="30"/><line x1="10" y1="230" x2="290" y2="230"/><circle cx="40" cy="105" r="18"/><line x1="40" y1="123" x2="40" y2="140"/>`
  };
  const artSVG = (kind) =>
    `<svg viewBox="0 0 300 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="300" height="250" fill="url(#g)"/><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#24505a"/><stop offset="1" stop-color="#0f2529"/></linearGradient></defs><g fill="none" stroke="#7fb3a3" stroke-width="1.4">${ART[kind] || ART.detached}</g></svg>`;

  const money = (n) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(n);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function search(params = {}) {
    if (cfg.MLS_PROXY_URL) {
      const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null));
      const res = await fetch(`${cfg.MLS_PROXY_URL.replace(/\/$/, "")}/listings?${q}`);
      if (!res.ok) throw new Error(`Listings request failed (${res.status})`);
      const data = await res.json();
      return { live: true, items: data.items || [] };
    }
    let items = SAMPLES.slice();
    if (params.city) items = items.filter((l) => l.city.toLowerCase() === String(params.city).toLowerCase());
    if (params.type) items = items.filter((l) => l.type === params.type);
    if (params.minPrice) items = items.filter((l) => l.price >= +params.minPrice);
    if (params.maxPrice) items = items.filter((l) => l.price <= +params.maxPrice);
    if (params.beds) items = items.filter((l) => l.beds >= +params.beds);
    if (params.limit) items = items.slice(0, +params.limit);
    return { live: false, items };
  }

  async function get(id) {
    if (cfg.MLS_PROXY_URL) {
      const res = await fetch(`${cfg.MLS_PROXY_URL.replace(/\/$/, "")}/listing/${encodeURIComponent(id)}`);
      if (!res.ok) throw new Error(`Listing request failed (${res.status})`);
      return res.json();
    }
    return SAMPLES.find((l) => l.id === id) || null;
  }

  function cardHTML(l) {
    const img = l.photos && l.photos[0]
      ? `<img src="${esc(l.photos[0])}" alt="${esc(l.address)}" loading="lazy">`
      : artSVG(l.art);
    const tag = l.sample ? `<span class="card__tag">Sample preview</span>` : (l.status && l.status !== "Active" ? `<span class="card__tag">${esc(l.status)}</span>` : "");
    return `<a class="card" href="${ROOT}listing.html?id=${encodeURIComponent(l.id)}">
      <div class="card__img">${img}${tag}</div>
      <div class="card__price">${money(l.price)}</div>
      <div class="card__addr">${esc(l.address)}, ${esc(l.city)}</div>
      <div class="card__meta"><span>${l.beds} bed</span><span>${l.baths} bath</span><span>${esc(l.type)}</span></div>
    </a>`;
  }

  async function render(el, params) {
    try {
      const { items, live } = await search(params);
      if (!items.length) {
        el.innerHTML = `<div class="empty"><p class="t-3">No homes match these filters yet.</p><p class="muted">Widen the price range or choose another city. Serwat can also set up an alert for new listings that match.</p></div>`;
        return;
      }
      el.innerHTML = items.map(cardHTML).join("");
      const note = el.parentElement.querySelector("[data-mls-note]");
      if (note) note.hidden = live;
    } catch (err) {
      el.innerHTML = `<div class="empty"><p class="t-3">Listings could not load right now.</p><p class="muted">Refresh the page, or contact Serwat directly for current homes for sale.</p></div>`;
    }
  }

  window.MLS = { search, get, render, cardHTML, artSVG, money, esc };

  // auto-render any [data-listings] blocks
  document.querySelectorAll("[data-listings]").forEach((el) => {
    let params = {};
    try { params = JSON.parse(el.dataset.listings || "{}"); } catch (_) {}
    render(el, params);
  });
})();
