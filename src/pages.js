// Server-rendered pages for search engines: listing pages, city/category landing pages,
// live listings inside community guides, and the listings sitemap.
// HouseMe rules: listedBy beside every listing, the response disclaimer on every page with
// listings, nothing the API no longer returns, and no sold homes, days on market or price history.
import { search, getListing, areaStats, ApiBusy } from "./houseme.js";
import { html, esc, money, slugify } from "./util.js";
import COMMUNITIES from "./communities.json";

const PHONE = "647-567-5786";
const LUXURY_MIN = 2000000;

export const CITIES = (() => {
  const seen = new Map();
  for (const c of COMMUNITIES) {
    const city = c.city;
    const toronto = c.slug.startsWith("toronto-");
    if (!seen.has(city)) seen.set(city, { city, slug: slugify(city), region: c.region, guide: toronto ? "toronto-downtown" : c.slug, intro: toronto ? "Toronto offers everything from downtown condominiums to Victorian semis, ravine lots and lakeside homes." : c.intro, hoods: c.hoods, name: toronto ? "Toronto" : c.name });
  }
  return [...seen.values()];
})();
const cityBySlug = (s) => CITIES.find((c) => c.slug === s);

// Categories shown as tabs on every city page
const SALE = {
  "": { label: "Homes", word: "homes", q: {} },
  houses: { label: "Houses", word: "houses", q: { type: "house" } },
  condos: { label: "Condos", word: "condos", q: { type: "condo" } },
  townhouses: { label: "Townhouses", word: "townhouses", q: { type: "townhouse" } },
  "multi-family": { label: "Multi-family homes", tab: "Multi-family", word: "multi-family homes", q: { type: "multi-family" } },
  luxury: { label: "Luxury homes", tab: "Luxury $2M+", word: "luxury homes over $2 million", q: { minPrice: LUXURY_MIN } },
};
const RENT = {
  "": { label: "Homes for rent", tab: "Rentals", word: "rentals", q: {} },
  condos: { label: "Condos for rent", tab: "Condo rentals", word: "condo rentals", q: { type: "condo" } },
  houses: { label: "Houses for rent", tab: "House rentals", word: "house rentals", q: { type: "house" } },
};
const basePath = (city, tx, cat) => `/${tx === "lease" ? "homes-for-rent" : "homes-for-sale"}/${city.slug}/${cat ? cat + "/" : ""}`;
const catOf = (tx, cat) => (tx === "lease" ? RENT : SALE)[cat || ""];
const catTitle = (tx, cat) => (tx === "lease" ? catOf(tx, cat).label : `${catOf(tx, cat).label} for sale`);

const TYPE_TO_CAT = { house: "houses", condo: "condos", townhouse: "townhouses", "multi-family": "multi-family" };
const typeKey = (t) => { const s = String(t || "").toLowerCase(); if (/condo|apartment/.test(s)) return "condo"; if (/town|row/.test(s)) return "townhouse"; if (/multi|duplex|triplex|fourplex/.test(s)) return "multi-family"; if (/house|detached|semi|link|bungalow/.test(s)) return "house"; return ""; };
const cap = (s) => String(s || "").replace(/\b\w/g, (c) => c.toUpperCase());
const sqftMid = (v) => { const m = String(v || "").match(/(\d[\d,]*)\s*(?:-|to)?\s*(\d[\d,]*)?/); if (!m) return null; const a = +m[1].replace(/,/g, ""), b = m[2] ? +m[2].replace(/,/g, "") : a; return a > 100 ? (a + b) / 2 : null; };

export function cardHTML(i) {
  const img = i.photos && i.photos[0] ? `<img src="${esc(i.photos[0])}" alt="${esc(i.address)}, ${esc(i.city)}" loading="lazy">` : "";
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

async function shell(env, { title, desc, canonical, body, ld = [], noindex = false }) {
  const res = await env.ASSETS.fetch(new Request(`${env.SITE_URL}/_shell.html`));
  let t = await res.text();
  const ldHtml = ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("");
  t = t.split("__TITLE__").join(esc(title)).split("__DESC__").join(esc(desc)).replace(/https?:\/\/[^"\s]*\/_shell\.html/g, canonical);
  t = t.replace("<!--BODY-->", ldHtml + body);
  if (noindex) t = t.replace(/<meta name="robots"[^>]*>/, '<meta name="robots" content="noindex, follow">');
  return t;
}

const disclaimerBlock = (d) => `<p class="mls-note mls-disclaimer">${esc(d || "Listing data is provided by the listing brokerages through HouseMe and is deemed reliable but not guaranteed. Listings shown are not necessarily listed by Serwat Ahmed or The Agency, Brokerage. Each listing names its listing brokerage.")}</p>`;
const busyBody = `<section class="section"><div class="wrap center"><h1 class="t-2">Listings are refreshing</h1><p class="lede" style="margin-top:1rem">The listing feed is busy for a moment. Please refresh this page in a few seconds.</p></div></section>`;
const busy = async (env, canonical, e) => html(await shell(env, { title: "Listings | Serwat Ahmed", desc: "", canonical, body: busyBody, noindex: true }), 503, { "retry-after": String(e.retryAfter || 5) });

// Sold prices are paused by the feed; members get them when they return.
const soldGate = (heading) => `<section class="section ivory gate" data-theme="light"><div class="wrap gate__in">
  <div><h2 class="t-3">${esc(heading)}</h2><p class="muted">Board rules allow sold prices to be shown to registered members only. Create a free account now and sold data will appear here for you as soon as it is available.</p></div>
  <div class="btn-row"><a class="btn btn--solid" href="/account.html" data-join data-why="Create a free account to see sold prices when they are available, save homes and get new listing alerts.">Join free</a><a class="btn" href="/account.html" data-signin>Sign in</a></div>
</div></section>`;

// ---------- area figures from /v1/areas/<city>/stats (field names vary, so read them loosely) ----------
const SKIP = /sold|days|dom|history|cdom/i;
function statsFrom(raw) {
  if (!raw || typeof raw !== "object") return { items: [], asOf: "", moi: null };
  const flat = {};
  const walk = (o, pre, depth) => { for (const [k, v] of Object.entries(o)) { if (v && typeof v === "object" && !Array.isArray(v) && depth < 2) walk(v, k, depth + 1); else flat[pre && !/^(stats|data|figures|summary)$/i.test(pre) ? `${pre}.${k}` : k] = v; } };
  walk(raw, "", 0);
  let asOf = "";
  const items = [];
  let moi = null;
  for (const [k, v] of Object.entries(flat)) {
    if (/disclaimer|city|area|name|source/i.test(k)) continue;
    if (typeof v === "string" && /date|asof|week|updated|period/i.test(k)) { asOf = v; continue; }
    if (SKIP.test(k)) continue;
    const n = typeof v === "number" ? v : typeof v === "string" && /^[\d.,$%]+$/.test(v.trim()) ? parseFloat(v.replace(/[$,%]/g, "")) : NaN;
    if (isNaN(n)) continue;
    const label = k.split(".").pop().replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
    let val;
    if (/price|value|amount/i.test(k)) val = money(n);
    else if (/ratio|percent|pct|rate/i.test(k)) val = `${n <= 2 ? (n * 100).toFixed(1) : n.toFixed(1)}%`;
    else val = Number.isInteger(n) ? n.toLocaleString("en-CA") : n.toFixed(1);
    if (/months?.?of.?inventory|moi|inventory/i.test(k)) moi = n;
    items.push([label, val]);
  }
  return { items: items.slice(0, 6), asOf, moi };
}
const marketRead = (moi) => moi == null ? "" : moi < 4 ? "a seller's market" : moi <= 6 ? "a balanced market" : "a buyer's market";

const checklist = (city) => `<div class="checklist"><h2 class="t-3">Before you book a viewing</h2><ol>
<li>Get pre-approved so you know your real budget and can move quickly when the right home appears in ${esc(city)}.</li>
<li>Write down your must-haves and your nice-to-haves, so each showing is measured against the same list.</li>
<li>Check the commute at the hours you will actually travel, and visit the street in the evening too.</li>
<li>Ask about property taxes, utilities and, for condos, the monthly fee and what it covers.</li>
<li>Plan for closing costs, including Ontario land transfer tax, legal fees and a home inspection.</li>
</ol></div>`;

// ---------------- /homes/<slug> ----------------
export async function listingPage(req, env, ctx, slug) {
  const mls = slug.split("-").pop().toUpperCase();
  const here = `${env.SITE_URL}/homes/${slug}`;
  let r;
  try { r = await getListing(env, mls, ctx); }
  catch (e) { if (e instanceof ApiBusy) return busy(env, here, e); throw e; }
  if (!r) {
    const body = `<section class="phero phero--short" data-theme="dark"><div class="phero__bg"></div><div class="wrap"><h1 class="t-1">This home is no longer available</h1><p class="lede">It may have sold, been leased or been taken off the market. Browse current homes or ask Serwat about similar properties.</p><div class="btn-row"><a class="btn" href="/listings.html">Browse homes</a><a class="btn" href="/contact.html">Contact Serwat</a></div></div></section>`;
    return html(await shell(env, { title: "Home no longer available | Serwat Ahmed", desc: "This listing is no longer available.", canonical: here, body, noindex: true }), 410);
  }
  const i = r.item;
  if (i.slug !== slug) return Response.redirect(`${env.SITE_URL}${i.path}`, 301);
  const city = CITIES.find((c) => c.city.toLowerCase() === i.city.toLowerCase());
  const tk = typeKey(i.type) || typeKey(i.style);
  const tx = i.transaction === "lease" ? "lease" : "sale";
  const cat = tx === "lease" ? (tk === "condo" || tk === "house" ? TYPE_TO_CAT[tk] : "") : TYPE_TO_CAT[tk] || "";
  let similar = [];
  try { similar = (await search(env, { city: i.city, type: tk, transaction: tx, pageSize: 10 }, ctx)).items.filter((x) => x.id !== i.id).slice(0, 4); } catch (_) {}
  const photos = i.photos || [];
  const kindLine = [i.style || cap(i.type) || "Home", tx === "lease" ? "For lease" : "For sale", `MLS\u00ae ${i.id}`].join(" \u00b7 ");
  const areaLine = [i.community, i.city, i.postal ? `ON ${i.postal}` : "ON"].filter(Boolean).join(", ");
  const keyFacts = [["Bedrooms", i.beds], ["Bathrooms", i.baths], ["Size", i.sqft ? `${i.sqft} sq ft` : ""], ["Parking", i.parking]].filter(([, v]) => v !== "" && v != null);
  const mid = sqftMid(i.sqft);
  const details = [
    ["Property type", i.style || cap(i.type)], ["Listed for", tx === "lease" ? "Lease" : "Sale"], ["Community", i.community], ["City", i.city],
    ["Size", i.sqft ? `${i.sqft} sq ft` : ""], ["Price per sq ft", mid && i.price && tx === "sale" ? `about ${money(i.price / mid)}` : ""],
    ["Parking type", i.parkingType], ["Garage spaces", i.garage], ["Maintenance fee", i.maintenance ? `${money(i.maintenance)} /month` : ""],
    ["Property taxes", i.taxes ? `${money(i.taxes)}${i.taxYear ? ` (${i.taxYear})` : ""}` : ""], ["MLS\u00ae number", i.id],
  ].filter(([, v]) => v !== "" && v != null);
  const catPath = city ? basePath(city, tx, cat) : "/listings.html";
  const catName = city ? `${city.name} ${catOf(tx, cat).word.replace(/ over .*$/, "")}` : "Listings";
  const where = `${i.address === "Address on request" ? "" : i.address + ", "}${i.city}, ON`;
  const title = `${i.address}, ${i.city} | ${money(i.price)}${tx === "lease" ? "/mo" : ""} | ${i.beds ? i.beds + " Bed " : ""}${i.style || cap(i.type) || "Home"} for ${tx === "lease" ? "Lease" : "Sale"}`;
  const desc = `${i.beds ? i.beds + " bedroom, " : ""}${i.baths ? i.baths + " bathroom " : ""}${String(i.style || i.type || "home").toLowerCase()} for ${tx === "lease" ? "lease" : "sale"} at ${i.address}, ${i.city}${i.community ? ` (${i.community})` : ""}, listed at ${money(i.price)}. Photos, details and showings with Serwat Ahmed.`;
  const body = `
<section class="listing-top" data-theme="light">
  <div class="wrap">
    <nav aria-label="Breadcrumb"><ol class="crumbs crumbs--dark"><li><a href="/">Home</a></li><li><a href="/listings.html">Search homes</a></li>${city ? `<li><a href="${catPath}">${esc(catName)}</a></li>` : ""}<li aria-current="page">${esc(i.address)}</li></ol></nav>
  </div>
</section>
<section data-theme="light">
  <div class="wrap">
    <div class="gallery" data-gallery>
      <div class="gallery__main">${photos[0] ? `<img src="${esc(photos[0])}" alt="${esc(i.address)} photo 1">` : ""}
        ${photos.length > 1 ? `<button class="gallery__nav gallery__prev" type="button" aria-label="Previous photo"></button><button class="gallery__nav gallery__next" type="button" aria-label="Next photo"></button><span class="gallery__count"><span data-n>1</span> / ${photos.length}</span>` : ""}
      </div>
      ${photos.length > 1 ? `<div class="gallery__thumbs">${photos.map((p, n) => `<button type="button" data-src="${esc(p)}" aria-label="Show photo ${n + 1}"${n === 0 ? ' aria-current="true"' : ""}><img src="${esc(p)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
    </div>
  </div>
</section>
<section data-theme="light" class="listing-intro">
  <div class="wrap listing-grid">
    <div>
      <p class="listing-kind">${esc(kindLine)}</p>
      <h1 class="t-2">${esc(i.address)}</h1>
      <p class="ital listing-sub">${esc(areaLine)}</p>
      <div class="listing-price">${money(i.price)}${tx === "lease" ? '<span class="card__per"> /month</span>' : ""}</div>
      <div class="listing-actions"><button class="btn btn--sm" type="button" data-fav="${esc(i.id)}" aria-pressed="false"><span class="fav-ico" aria-hidden="true"></span> Save</button><button class="btn btn--sm" type="button" data-share>Share</button></div>
      <p class="listed-by">Listing courtesy of ${esc(i.listedBy || "the listing brokerage")}</p>
      ${keyFacts.length ? `<dl class="keyfacts">${keyFacts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
      ${i.remarks ? `<h2 class="t-3 listing-h">About this home</h2><div class="prose"><p>${esc(i.remarks)}</p></div>` : ""}
      <h2 class="t-3 listing-h">Details</h2>
      <dl class="details">${details.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      <div class="member-box" data-member-box data-mls="${esc(i.id)}"></div>
    </div>
    <aside class="listing-side">
      <div class="side-card" id="showing">
        <h2 class="t-3">Request a showing</h2>
        <p class="muted">Serwat will confirm a time with you, usually the same day.</p>
        <form class="form" data-form="Showing" novalidate>
          <input type="hidden" name="listing" value="${esc(`${where} (MLS ${i.id}, ${money(i.price)})`)}">
          <div class="field"><input id="s-name" name="name" placeholder=" " required autocomplete="name"><label for="s-name">Your name</label></div>
          <div class="field"><input id="s-email" name="email" type="email" placeholder=" " required autocomplete="email"><label for="s-email">Email</label></div>
          <div class="field"><input id="s-phone" name="phone" type="tel" placeholder=" " autocomplete="tel"><label for="s-phone">Phone (optional)</label></div>
          <div class="field"><select id="s-when" name="when"><option>As soon as possible</option><option>This week</option><option>This weekend</option><option>I'm flexible</option><option>I have questions first</option></select><label for="s-when">When suits you?</label></div>
          <div class="field"><textarea id="s-msg" name="message" placeholder=" "></textarea><label for="s-msg">Anything else?</label></div>
          <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" style="display:none">
          <button class="btn btn--solid" type="submit">Request a showing</button>
          <p class="form__status" role="status" aria-live="polite"></p>
        </form>
        <p class="side-call">Or call or text <a class="link" href="tel:+16475675786">${PHONE}</a></p>
      </div>
    </aside>
  </div>
</section>
${soldGate(`Sold prices near this home`)}
<section class="section" data-theme="light"><div class="wrap listing-grid listing-grid--even">
  <div><h2 class="t-3 listing-h">Location</h2><div class="map-embed"><iframe title="Map of ${esc(where)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="https://www.google.com/maps?q=${encodeURIComponent(i.lat && i.lng ? `${i.lat},${i.lng}` : where)}&z=15&output=embed"></iframe></div></div>
  <div class="calc" data-calc data-price="${esc(i.price || "")}" data-lease="${tx === "lease" ? 1 : 0}">
    <h2 class="t-3 listing-h">Mortgage calculator</h2>
    <div class="calc__grid">
      <div class="field"><input id="c-price" name="price" inputmode="numeric" placeholder=" " value="${esc(i.price && tx === "sale" ? i.price : 1000000)}"><label for="c-price">Price</label></div>
      <div class="field"><input id="c-down" name="down" inputmode="decimal" placeholder=" " value="20"><label for="c-down">Down payment (%)</label></div>
      <div class="field"><input id="c-rate" name="rate" inputmode="decimal" placeholder=" " value="4.5"><label for="c-rate">Interest rate (%)</label></div>
      <div class="field"><select id="c-years" name="years"><option>15</option><option>20</option><option selected>25</option><option>30</option></select><label for="c-years">Amortization (years)</label></div>
    </div>
    <p class="calc__out"><b data-out></b><span>estimated monthly payment</span></p>
    <p class="form__fine">An estimate only. It leaves out mortgage default insurance, property taxes and closing costs. Serwat's mortgage advisor can give you exact figures.</p>
  </div>
</div></section>
${similar.length ? `<section class="section ivory" data-theme="light"><div class="wrap"><h2 class="t-2 center" style="margin-bottom:2.6rem">More ${esc(catOf(tx, cat).word.replace(/ over .*$/, ""))} in ${esc(i.city)}</h2><div class="cards cards--4">${similar.map(cardHTML).join("")}</div>${city ? `<p class="center" style="margin-top:2.4rem"><a class="arrow-link" href="${catPath}">See all ${esc(catName)}</a></p>` : ""}</div></section>` : ""}
<section class="section" data-theme="light" style="padding-top:3rem"><div class="wrap">${city ? `<p class="center"><a class="arrow-link" href="/communities/${city.guide}.html">${esc(city.name)} neighbourhood guide</a></p>` : ""}${disclaimerBlock(r.disclaimer)}</div></section>
<script>window.__LISTING__=${JSON.stringify({ id: i.id, address: i.address, city: i.city }).replace(/</g, "\\u003c")}</script>
<script src="/assets/js/listing.js" defer></script>`;
  const ld = [{
    "@context": "https://schema.org", "@type": "RealEstateListing", name: `${i.address}, ${i.city}`, url: `${env.SITE_URL}${i.path}`, description: desc, image: photos.slice(0, 5),
    offers: { "@type": "Offer", price: i.price, priceCurrency: "CAD", availability: "https://schema.org/InStock", businessFunction: tx === "lease" ? "http://purl.org/goodrelations/v1#LeaseOut" : "http://purl.org/goodrelations/v1#Sell" },
    about: { "@type": tk === "condo" ? "Apartment" : "SingleFamilyResidence", address: { "@type": "PostalAddress", streetAddress: i.address, addressLocality: i.city, addressRegion: "ON", postalCode: i.postal || undefined, addressCountry: "CA" }, numberOfRooms: i.beds || undefined, ...(i.lat && i.lng ? { geo: { "@type": "GeoCoordinates", latitude: i.lat, longitude: i.lng } } : {}) },
  }, { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: `${env.SITE_URL}/` }, { "@type": "ListItem", position: 2, name: "Search homes", item: `${env.SITE_URL}/listings.html` }, ...(city ? [{ "@type": "ListItem", position: 3, name: catName, item: `${env.SITE_URL}${catPath}` }] : []), { "@type": "ListItem", position: city ? 4 : 3, name: i.address, item: `${env.SITE_URL}${i.path}` }] }];
  return html(await shell(env, { title, desc, canonical: `${env.SITE_URL}${i.path}`, body, ld }), 200, { "cache-control": "public, max-age=300" });
}

// ---------------- /homes-for-sale/<city>/<category>/ and /homes-for-rent/<city>/<category>/ ----------------
export async function landingPage(req, env, ctx, tx, citySlug, catSlug) {
  const city = cityBySlug(citySlug);
  if (!city) return null;
  const table = tx === "lease" ? RENT : SALE;
  let cat = catSlug || "";
  if (cat === "house" || cat === "condo" || cat === "townhouse") cat += "s";
  if (!(cat in table)) return null;
  const def = table[cat];
  const url = new URL(req.url);
  const page = Math.max(1, Math.min(40, parseInt(url.searchParams.get("page") || "1", 10) || 1));
  const canonicalPath = basePath(city, tx, cat);
  if (url.pathname !== canonicalPath) return Response.redirect(`${env.SITE_URL}${canonicalPath}${page > 1 ? "?page=" + page : ""}`, 301);
  const canonical = `${env.SITE_URL}${canonicalPath}${page > 1 ? "?page=" + page : ""}`;
  let res, stats = null;
  try { res = await search(env, { city: city.city, transaction: tx, pageSize: 24, page, ...def.q }, ctx); }
  catch (e) { if (e instanceof ApiBusy) return busy(env, canonical, e); throw e; }
  if (!cat && tx === "sale" && page === 1) { try { stats = await areaStats(env, city.city, ctx); } catch (_) {} }
  const heading = catTitle(tx, cat);
  const total = res.total || res.items.length;
  const prices = res.items.map((i) => i.price).filter(Boolean).sort((a, b) => a - b);
  const median = prices.length ? prices[Math.floor(prices.length / 2)] : null;
  const s = statsFrom(stats && stats.raw);
  const read = marketRead(s.moi);
  const title = `${city.name} ${heading.replace(/\b(?!for\b)\w/g, (c) => c.toUpperCase())} | ${total ? total.toLocaleString("en-CA") + " Listings | " : ""}Serwat Ahmed`;
  const desc = `Browse ${total ? total.toLocaleString("en-CA") + " " : ""}${def.word} in ${city.name}, Ontario, updated live through the day, with photos, details and market figures. Book a showing with GTA REALTOR Serwat Ahmed.`;
  const tabs = [...Object.entries(SALE).map(([k, d]) => ["sale", k, k ? d.tab || d.label : "Homes"]), ...Object.entries(RENT).map(([k, d]) => ["lease", k, d.tab])]
    .map(([t, k, n]) => `<a class="chip${t === tx && k === cat ? " chip--on" : ""}" href="${basePath(city, t, k)}"${t === tx && k === cat ? ' aria-current="page"' : ""}>${esc(n)}</a>`).join("");
  const pages = Math.min(40, Math.ceil(total / 24));
  const pl = (n) => `${canonicalPath}${n > 1 ? "?page=" + n : ""}`;
  const nums = [];
  for (let n = 1; n <= pages; n++) if (n === 1 || n === pages || Math.abs(n - page) <= 2) nums.push(n); else if (nums[nums.length - 1] !== "...") nums.push("...");
  const pager = pages > 1 ? `<nav class="pager pager--nums" aria-label="Pages">${page > 1 ? `<a class="btn btn--sm" href="${pl(page - 1)}" rel="prev">Previous</a>` : ""}${nums.map((n) => n === "..." ? '<span class="pager__gap">...</span>' : n === page ? `<span class="pager__n" aria-current="page">${n}</span>` : `<a class="pager__n" href="${pl(n)}">${n}</a>`).join("")}${page < pages ? `<a class="btn btn--sm" href="${pl(page + 1)}" rel="next">Next</a>` : ""}</nav>` : "";
  const nearby = CITIES.filter((c) => c.region === city.region && c.slug !== city.slug).concat(CITIES.filter((c) => c.region !== city.region && c.slug !== city.slug)).slice(0, 12)
    .map((c) => `<a class="chip" href="${basePath(c, tx, cat)}">${esc(c.name)}</a>`).join("");
  const faq = [
    [`How many ${def.word} are listed in ${city.name}?`, `There are ${total.toLocaleString("en-CA")} ${def.word} listed in ${city.name} right now. This page updates through the day as homes are listed and removed.`],
    ...(median ? [[`What is the typical asking price for ${def.word} in ${city.name}?`, `The middle asking price of the ${def.word} on this page is ${money(median)}, with asking prices from ${money(prices[0])} to ${money(prices[prices.length - 1])}${tx === "lease" ? " a month" : ""}. Serwat can prepare a full price review for the streets you are considering.`]] : []),
    ...(read ? [[`Is ${city.name} a buyer's or seller's market?`, `With about ${s.moi.toFixed(1)} months of inventory, ${city.name} is currently ${read}. Under four months usually favours sellers, and over six usually favours buyers.`]] : []),
    [`Can Serwat arrange showings for any home on this page?`, `Yes. Serwat can show you any listed home in ${city.name}, whichever brokerage has listed it. Request a showing on the listing page, or call or text ${PHONE}.`],
  ];
  const more = Object.entries(SALE).filter(([k]) => !(tx === "sale" && k === cat)).map(([k, d]) => `<a class="chip" href="${basePath(city, "sale", k)}">${esc(k ? d.label : "All homes")} for sale</a>`)
    .concat(Object.entries(RENT).filter(([k]) => !(tx === "lease" && k === cat)).map(([k, d]) => `<a class="chip" href="${basePath(city, "lease", k)}">${esc(d.label)}</a>`))
    .concat([`<a class="chip" href="/communities/${city.guide}.html">${esc(city.name)} area guide</a>`]).join("");
  const body = `
<section class="phero phero--short" data-theme="dark"><div class="phero__bg"></div><div class="wrap">
  <nav aria-label="Breadcrumb"><ol class="crumbs"><li><a href="/">Home</a></li><li><a href="/listings.html">Search homes</a></li><li aria-current="page">${esc(city.name)}</li></ol></nav>
  <h1 class="t-1">${esc(city.name)} ${esc(heading.toLowerCase())}</h1>
  <p class="lede">${total.toLocaleString("en-CA")} active ${esc(def.word)}, updated live through the day.</p>
</div></section>
<section class="section" data-theme="light" style="padding-top:2.4rem"><div class="wrap">
  <div class="chips-row chips-row--tabs">${tabs}</div>
  <div class="results-bar"><p class="caps">${total.toLocaleString("en-CA")} ${esc(def.word)}${pages > 1 ? `, page ${page} of ${pages}` : ""}</p><a class="link small" href="/listings.html?city=${encodeURIComponent(city.city)}&transaction=${tx}${def.q.type ? "&type=" + def.q.type : ""}${def.q.minPrice ? "&minPrice=" + def.q.minPrice : ""}">Refine with filters</a></div>
  <div class="save-search" data-save-search='${esc(JSON.stringify({ city: city.city, transaction: tx, ...def.q }))}'></div>
  ${res.items.length ? `<div class="cards">${res.items.map(cardHTML).join("")}</div>` : `<div class="empty"><p class="t-3">No ${esc(def.word)} are listed in ${esc(city.name)} right now.</p><p class="muted">Save this search and you will be emailed as soon as one comes up.</p></div>`}
  ${pager}
  ${disclaimerBlock(res.disclaimer)}
</div></section>
${tx === "sale" ? soldGate(`Recently sold in ${city.name}`) : ""}
<section class="section" data-theme="light"><div class="wrap">
  ${s.items.length ? `<div class="snapshot"><h2 class="t-3">${esc(city.name)} market snapshot</h2>${s.asOf ? `<p class="muted">Figures for ${esc(s.asOf)}, city wide, all property types.</p>` : `<p class="muted">City wide, all property types.</p>`}<div class="stats-row">${s.items.map(([k, v]) => `<div><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join("")}</div>${read ? `<p class="lede snapshot__read">Serwat's read: ${esc(city.name)} is ${read} right now. <a class="link" href="/contact.html">Ask what that means for your plans</a>.</p>` : ""}${disclaimerBlock(stats && stats.disclaimer)}</div>`
  : median ? `<div class="stats-row"><div><b>${total.toLocaleString("en-CA")}</b><span>${esc(def.word)} listed</span></div><div><b>${money(median)}</b><span>middle asking price on this page</span></div><div><b>${money(prices[0])} to ${money(prices[prices.length - 1])}</b><span>asking price range on this page</span></div></div>` : ""}
  <div class="landing-info">
    ${tx === "sale" ? checklist(city.name) : `<div class="checklist"><h2 class="t-3">Before you apply for a rental</h2><ol><li>Have a credit report, an employment letter and recent pay stubs ready.</li><li>Prepare references from past landlords.</li><li>Know your move-in date and how long a lease you want.</li><li>Ask what utilities, parking and storage are included.</li><li>Residential leases in Ontario use the Standard Form of Lease.</li></ol></div>`}
    <div class="faq-list faq"><h2 class="t-3">Good to know</h2>${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>
  </div>
  <div class="seo-links"><h2 class="t-3">More in ${esc(city.name)}</h2><div class="chips-row">${more}</div></div>
  <div class="seo-links"><h2 class="t-3">${esc(heading.replace(/^\w/, (c) => c.toUpperCase()))} nearby</h2><div class="chips-row">${nearby}</div></div>
</div></section>
<section class="section ivory center" data-theme="light"><div class="wrap"><h2 class="t-2">See something you like?</h2><p class="lede" style="margin:1rem auto 2rem;max-width:600px">Serwat can show you any home listed in ${esc(city.name)} and tell you what it is really worth before you make an offer.</p><div class="btn-row" style="justify-content:center"><a class="btn btn--solid" href="/contact.html">Start a conversation</a><a class="btn" href="tel:+16475675786">Call or text ${PHONE}</a></div></div></section>`;
  const ld = [
    { "@context": "https://schema.org", "@type": "ItemList", name: `${city.name} ${heading}`, itemListElement: res.items.map((i, n) => ({ "@type": "ListItem", position: n + 1, url: `${env.SITE_URL}${i.path}` })) },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: `${env.SITE_URL}/` }, { "@type": "ListItem", position: 2, name: "Search homes", item: `${env.SITE_URL}/listings.html` }, { "@type": "ListItem", position: 3, name: `${city.name} ${heading}`, item: `${env.SITE_URL}${canonicalPath}` }] },
  ];
  return html(await shell(env, { title, desc, canonical, body, ld }), 200, { "cache-control": "public, max-age=300" });
}

// ---------------- live listings inside community guides ----------------
export async function communityPage(req, env, ctx, slug) {
  const asset = await env.ASSETS.fetch(req);
  const comm = COMMUNITIES.find((c) => c.slug === slug);
  if (!comm || asset.status !== 200) return asset;
  let res = null;
  try { res = await search(env, { city: comm.city, transaction: "sale", pageSize: 6 }, ctx); } catch (_) {}
  if (!res) return asset;
  const citySlug = slugify(comm.city);
  return new HTMLRewriter()
    .on("[data-listings]", { element(el) { el.removeAttribute("data-listings"); el.setInnerContent(res.items.map(cardHTML).join(""), { html: true }); } })
    .on("[data-mls-note]", { element(el) { el.removeAttribute("data-mls-note"); el.setInnerContent(`${res.total ? `<b>${res.total.toLocaleString("en-CA")}</b> homes for sale in ${esc(comm.city)} right now. <a class="link" href="/homes-for-sale/${citySlug}/">See them all</a>. ` : ""}${esc(res.disclaimer || "")}`, { html: true }); } })
    .transform(new Response(asset.body, { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } }));
}

// ---------------- /sitemap-listings.xml ----------------
export async function listingsSitemap(env, ctx) {
  const urls = [];
  for (const c of CITIES) {
    for (const k of Object.keys(SALE)) urls.push(`${env.SITE_URL}${basePath(c, "sale", k)}`);
    for (const k of Object.keys(RENT)) urls.push(`${env.SITE_URL}${basePath(c, "lease", k)}`);
  }
  for (const c of CITIES) {
    try { const r = await search(env, { city: c.city, transaction: "sale", pageSize: 50 }, ctx); r.items.forEach((i) => urls.push(`${env.SITE_URL}${i.path}`)); }
    catch (_) { break; }
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(urls)].map((u) => `  <url><loc>${esc(u)}</loc><changefreq>daily</changefreq></url>`).join("\n")}\n</urlset>\n`;
  return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
