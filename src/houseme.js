// HouseMe partner API client.
// Rules followed here: key stays on the server, answers are cached for 5 minutes,
// 429/503 respect Retry-After, and listings the API stops returning are never shown.
import { slugify } from "./util.js";

const CACHE_SECONDS = 300;
const TYPES = ["house", "condo", "townhouse", "multi-family"];

export class ApiBusy extends Error {
  constructor(retryAfter) { super("Listing feed busy"); this.retryAfter = retryAfter; }
}
// HouseMe refused this visitor (spam protection). The visitor is shown no listings.
export class VisitorBlocked extends Error {
  constructor(code) { super(code); this.code = code; }
}

const blockKey = (ip) => new Request(`https://cache.soldbyserwat.internal/_visitor/${encodeURIComponent(ip)}`);

// ctx.ip is the visitor's own address (cf-connecting-ip). Background jobs pass no ip,
// so the x-visitor-ip header is left out for them.
async function call(env, path, ctx) {
  const url = `${env.HOUSEME_BASE.replace(/\/$/, "")}${path}`;
  const ip = ctx && ctx.ip ? String(ctx.ip) : "";
  const cache = caches.default;
  if (ip) { const b = await cache.match(blockKey(ip)); if (b) throw new VisitorBlocked(await b.text()); }
  const cacheKey = new Request(`https://cache.soldbyserwat.internal${path}`);
  const hit = await cache.match(cacheKey);
  if (hit) return hit.json();

  const headers = { "x-api-key": env.HOUSEME_KEY, accept: "application/json" };
  if (ip) headers["x-visitor-ip"] = ip;
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, { headers });
    if (!res.ok && res.status !== 404) {
      const text = await res.clone().text().catch(() => "");
      const code = /visitor_blocked/.test(text) ? "visitor_blocked" : /visitor_limited/.test(text) ? "visitor_limited" : "";
      if (code) {
        // remember for a while so this visitor is not shown cached listings either; never retried without the header
        if (ip) { const p = cache.put(blockKey(ip), new Response(code, { headers: { "cache-control": `max-age=${code === "visitor_blocked" ? 3600 : 120}` } })); if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p; }
        throw new VisitorBlocked(code);
      }
    }
    if (res.status === 404) return null;
    if (res.status === 429 || res.status === 503) {
      const wait = Math.min(parseInt(res.headers.get("retry-after") || "2", 10) || 2, 5);
      if (attempt === 0 && wait <= 3) { await new Promise((r) => setTimeout(r, wait * 1000)); continue; }
      throw new ApiBusy(wait);
    }
    if (!res.ok) throw new Error(`HouseMe ${res.status}`);
    const data = await res.json();
    const stored = new Response(JSON.stringify(data), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${CACHE_SECONDS}` } });
    const put = cache.put(cacheKey, stored);
    if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put;
    return data;
  }
  throw new ApiBusy(5);
}

// ---- normalisation: map HouseMe fields to the shape the site uses ----
const pick = (o, keys) => { for (const k of keys) { const v = k.split(".").reduce((a, p) => (a == null ? a : a[p]), o); if (v != null && v !== "") return v; } return undefined; };
const num = (v) => { if (v == null || v === "") return undefined; const n = typeof v === "number" ? v : parseFloat(String(v).replace(/[^\d.]/g, "")); return isNaN(n) ? undefined : n; };

function photosOf(l) {
  const raw = pick(l, ["photos", "images", "media", "pictures", "photoUrls", "imageUrls"]) || [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr.map((p) => (typeof p === "string" ? p : pick(p, ["url", "href", "src", "large", "medium", "mediaUrl", "MediaURL"]))).filter((u) => typeof u === "string" && /^https?:\/\//.test(u));
}

function addressOf(l) {
  const a = pick(l, ["address", "location.address", "fullAddress", "unparsedAddress", "streetAddress"]);
  if (typeof a === "string") return a;
  if (a && typeof a === "object") {
    const parts = [pick(a, ["unit", "unitNumber"]) ? `${pick(a, ["unit", "unitNumber"])} -` : "", pick(a, ["streetNumber", "number"]), pick(a, ["streetName", "street"]), pick(a, ["streetSuffix", "suffix"])].filter(Boolean);
    return parts.join(" ") || pick(a, ["full", "line1", "formatted"]) || "";
  }
  return [pick(l, ["streetNumber"]), pick(l, ["streetName"]), pick(l, ["streetSuffix"])].filter(Boolean).join(" ");
}

export function normalize(l) {
  if (!l || typeof l !== "object") return null;
  const id = String(pick(l, ["mlsNumber", "mls", "mlsNo", "listingId", "listingKey", "id", "ListingKey"]) || "");
  if (!id) return null;
  const city = pick(l, ["city", "address.city", "location.city", "municipality"]) || "";
  const address = addressOf(l);
  const type = pick(l, ["type", "propertyType", "propertySubType", "style", "class"]) || "";
  const out = {
    id,
    price: num(pick(l, ["price", "listPrice", "askingPrice", "listingPrice"])),
    address: String(address || "").replace(/,\s*(ON|Ontario).*$/i, "").trim(),
    city: String(city),
    community: pick(l, ["community", "neighbourhood", "neighborhood", "area", "address.neighbourhood", "location.community"]) || "",
    type: String(type),
    transaction: pick(l, ["transaction", "transactionType"]) || "sale",
    beds: pick(l, ["beds", "bedrooms", "bedroomsTotal", "details.beds"]) ?? "",
    baths: pick(l, ["baths", "bathrooms", "bathroomsTotal", "details.baths"]) ?? "",
    sqft: pick(l, ["sqft", "squareFeet", "size", "livingArea", "details.sqft", "sqftRange"]) || "",
    parking: pick(l, ["parking", "parkingSpaces", "garageSpaces"]) ?? "",
    remarks: pick(l, ["description", "remarks", "publicRemarks"]) || "",
    photos: photosOf(l),
    listedBy: pick(l, ["listedBy", "brokerage", "listOffice", "listingBrokerage"]) || "",
    lat: num(pick(l, ["lat", "latitude", "location.lat", "coordinates.lat"])),
    lng: num(pick(l, ["lng", "lon", "longitude", "location.lng", "location.lon", "coordinates.lng"])),
    status: pick(l, ["status"]) || "Active",
    style: pick(l, ["propertySubType", "subType", "style", "buildingType", "details.style"]) || "",
    postal: pick(l, ["postalCode", "zip", "address.postalCode", "address.zip", "location.postalCode"]) || "",
    taxes: num(pick(l, ["taxes", "propertyTaxes", "taxAnnualAmount", "tax.amount", "details.taxes"])),
    taxYear: pick(l, ["taxYear", "tax.year"]) || "",
    garage: pick(l, ["garageSpaces", "garage", "details.garage"]) ?? "",
    parkingType: pick(l, ["parkingType", "garageType", "details.parkingType"]) || "",
    maintenance: num(pick(l, ["maintenanceFee", "maintenance", "associationFee", "condoFee"])),
  };
  if (out.style === out.type) out.style = "";
  if (!out.address) out.address = "Address on request";
  if (typeof out.listedBy === "object") out.listedBy = pick(out.listedBy, ["name", "brokerage", "office"]) || "";
  out.slug = `${slugify(`${out.address} ${out.city}`)}-${slugify(id)}`;
  out.path = `/homes/${out.slug}`;
  return out;
}

function listOf(data) {
  const arr = pick(data, ["listings", "results", "data", "items", "data.listings"]) || (Array.isArray(data) ? data : []);
  return Array.isArray(arr) ? arr : [];
}
const disclaimerOf = (data) => {
  const d = pick(data, ["disclaimer", "meta.disclaimer", "attribution", "legal"]);
  return typeof d === "string" ? d : (d && pick(d, ["text", "html"])) || "";
};

export async function search(env, params, ctx) {
  const q = new URLSearchParams();
  const allow = ["city", "type", "transaction", "minPrice", "maxPrice", "minBeds", "minBaths", "page", "pageSize"];
  for (const k of allow) {
    let v = params[k];
    if (v == null || v === "") continue;
    if (k === "type" && !TYPES.includes(String(v))) continue;
    if (k === "transaction" && !["sale", "lease"].includes(String(v))) continue;
    if (["minPrice", "maxPrice", "minBeds", "minBaths", "page", "pageSize"].includes(k)) { v = parseInt(v, 10); if (isNaN(v) || v < 0) continue; }
    if (k === "pageSize") v = Math.min(v, 50);
    q.set(k, String(v));
  }
  if (!q.has("transaction")) q.set("transaction", "sale");
  if (!q.has("pageSize")) q.set("pageSize", "24");
  const data = await call(env, `/v1/listings?${q}`, ctx);
  const items = listOf(data).map(normalize).filter(Boolean);
  const total = num(pick(data, ["total", "count", "totalCount", "pagination.total", "meta.total"])) ?? items.length;
  return { items, total, page: parseInt(q.get("page") || "1", 10), pageSize: parseInt(q.get("pageSize"), 10), disclaimer: disclaimerOf(data) };
}

export async function getListing(env, mls, ctx) {
  const data = await call(env, `/v1/listings/${encodeURIComponent(mls)}`, ctx);
  if (!data) return null;
  const raw = pick(data, ["listing", "data", "result"]) || data;
  const item = normalize(raw);
  return item ? { item, disclaimer: disclaimerOf(data) || disclaimerOf(raw) } : null;
}

export async function areaStats(env, city, ctx) {
  const data = await call(env, `/v1/areas/${encodeURIComponent(city)}/stats`, ctx);
  if (!data) return null;
  return { raw: data, disclaimer: disclaimerOf(data) };
}

// Raw structure probe used once during setup to confirm field names. Values are trimmed.
export async function shape(env, city) {
  const data = await call(env, `/v1/listings?city=${encodeURIComponent(city)}&pageSize=2`);
  const describe = (v, depth = 0) => {
    if (Array.isArray(v)) return depth > 3 ? "[...]" : [v.length ? describe(v[0], depth + 1) : "empty", `len ${v.length}`];
    if (v && typeof v === "object") { if (depth > 4) return "{...}"; const o = {}; for (const k of Object.keys(v)) o[k] = describe(v[k], depth + 1); return o; }
    if (typeof v === "string") return v.length > 60 ? v.slice(0, 60) + "..." : v;
    return v;
  };
  return describe(data);
}
