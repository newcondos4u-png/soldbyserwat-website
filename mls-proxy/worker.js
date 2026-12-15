/**
 * TRREB / PropTx listings proxy for serwat's website (Cloudflare Worker).
 *
 * Why this exists: the TRREB API token must stay secret. The website is public, so it asks this
 * small proxy for listings, and only the proxy holds the token.
 *
 * Secrets / variables to set in Cloudflare (Settings > Variables):
 *   PROPTX_TOKEN    Your TRREB / PropTx RESO Web API bearer token (set as a Secret)
 *   PROPTX_BASE     Optional. Defaults to https://query.ampre.ca/odata
 *   ALLOWED_ORIGIN  Your website, e.g. https://www.yourdomain.com
 *
 * Endpoints:
 *   GET /listings?city=Toronto&type=Detached&minPrice=500000&maxPrice=2000000&beds=3&limit=24
 *   GET /listing/<ListingKey>
 *
 * Field names follow the RESO Data Dictionary as used by PropTx. Confirm them against the
 * documentation that comes with your API access and adjust SELECT / filters if needed.
 */
const SELECT = [
  "ListingKey", "ListPrice", "UnparsedAddress", "StreetNumber", "StreetName", "StreetSuffix", "UnitNumber",
  "City", "CityRegion", "PropertySubType", "BedroomsAboveGrade", "BedroomsBelowGrade", "BathroomsTotalInteger",
  "LivingAreaRange", "PublicRemarks", "StandardStatus", "ListOfficeName", "ModificationTimestamp", "TransactionType"
].join(",");

const TYPE_MAP = { "Detached": "Detached", "Semi-Detached": "Semi-Detached", "Townhouse": "Att/Row/Townhouse", "Condo Apartment": "Condo Apartment" };
const q = (s) => String(s).replace(/'/g, "''");

export default {
  async fetch(req, env, ctx) {
    const cors = {
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN || "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Vary": "Origin"
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });

    const url = new URL(req.url);
    const base = (env.PROPTX_BASE || "https://query.ampre.ca/odata").replace(/\/$/, "");
    const api = async (path) => {
      const r = await fetch(`${base}/${path}`, { headers: { Authorization: `Bearer ${env.PROPTX_TOKEN}`, Accept: "application/json" } });
      if (!r.ok) throw new Error(`PropTx ${r.status}`);
      return r.json();
    };
    const json = (data, status = 200, maxAge = 300) =>
      new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": `public, max-age=${maxAge}` } });

    try {
      if (url.pathname === "/listings") {
        const p = url.searchParams;
        const f = ["StandardStatus eq 'Active'", "TransactionType eq 'For Sale'"];
        if (p.get("city")) f.push(`City eq '${q(p.get("city"))}'`);
        if (p.get("type") && TYPE_MAP[p.get("type")]) f.push(`PropertySubType eq '${q(TYPE_MAP[p.get("type")])}'`);
        if (p.get("minPrice")) f.push(`ListPrice ge ${parseInt(p.get("minPrice"), 10)}`);
        if (p.get("maxPrice")) f.push(`ListPrice le ${parseInt(p.get("maxPrice"), 10)}`);
        if (p.get("beds")) f.push(`BedroomsAboveGrade ge ${parseInt(p.get("beds"), 10)}`);
        const top = Math.min(parseInt(p.get("limit") || "24", 10), 60);
        const data = await api(`Property?$filter=${encodeURIComponent(f.join(" and "))}&$select=${SELECT}&$orderby=ModificationTimestamp desc&$top=${top}`);
        const rows = data.value || [];
        const photos = await Promise.all(rows.map((r) => firstPhotos(api, r.ListingKey, 1).catch(() => [])));
        return json({ items: rows.map((r, i) => normalize(r, photos[i])) });
      }

      const m = url.pathname.match(/^\/listing\/([^/]+)$/);
      if (m) {
        const key = decodeURIComponent(m[1]);
        const data = await api(`Property?$filter=${encodeURIComponent(`ListingKey eq '${q(key)}'`)}&$select=${SELECT}&$top=1`);
        const row = (data.value || [])[0];
        if (!row) return json({ error: "Not found" }, 404, 60);
        const photos = await firstPhotos(api, key, 20).catch(() => []);
        return json(normalize(row, photos));
      }
      return json({ error: "Unknown endpoint" }, 404, 60);
    } catch (err) {
      return json({ error: "Listings are temporarily unavailable" }, 502, 30);
    }
  }
};

async function firstPhotos(api, key, n) {
  const filter = `ResourceRecordKey eq '${q(key)}' and ImageSizeDescription eq 'Large'`;
  const data = await api(`Media?$filter=${encodeURIComponent(filter)}&$select=MediaURL,Order&$orderby=Order&$top=${n}`);
  return (data.value || []).map((m) => m.MediaURL).filter(Boolean);
}

function normalize(r, photos) {
  const addr = r.UnparsedAddress || [r.UnitNumber && `${r.UnitNumber} -`, r.StreetNumber, r.StreetName, r.StreetSuffix].filter(Boolean).join(" ");
  const type = r.PropertySubType || "";
  return {
    id: r.ListingKey,
    price: r.ListPrice,
    address: addr.replace(/,\s*[^,]*,\s*ON.*$/i, ""),
    city: r.City,
    community: r.CityRegion,
    type,
    beds: (r.BedroomsAboveGrade || 0) + (r.BedroomsBelowGrade ? ` + ${r.BedroomsBelowGrade}` : ""),
    baths: r.BathroomsTotalInteger,
    sqft: r.LivingAreaRange,
    status: r.StandardStatus,
    remarks: r.PublicRemarks,
    listOffice: r.ListOfficeName,
    photos,
    art: /condo/i.test(type) ? "condo" : /town|row|semi/i.test(type) ? "town" : "detached"
  };
}
