// soldbyserwat.com: website + listings + member accounts on one Cloudflare Worker.
import { json, sameOrigin } from "./util.js";
import { search, getListing, areaStats, shape, ApiBusy, VisitorBlocked } from "./houseme.js";
import { handleAuth, currentUser } from "./auth.js";
import { handleUser } from "./user.js";
import { runAlerts, handleUnsubscribe } from "./alerts.js";
import { handleContact } from "./leads.js";
import { listingPage, landingPage, communityPage, listingsSitemap } from "./pages.js";

const SECURITY = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
};

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    // one canonical address: https://soldbyserwat.com
    if (url.hostname === "www.soldbyserwat.com") return Response.redirect(`https://soldbyserwat.com${url.pathname}${url.search}`, 301);
    // the visitor's own address goes to HouseMe with every listing request made for this page
    const vctx = { ip: req.headers.get("cf-connecting-ip") || "", waitUntil: (p) => ctx.waitUntil(p) };
    let res;
    try { res = await route(req, env, vctx, url); }
    catch (e) {
      console.log("error", url.pathname, e && e.stack);
      if (e instanceof VisitorBlocked) res = url.pathname.startsWith("/api/") ? json({ error: e.code, items: [], total: 0 }, 403) : await blockedPage(env, url);
      else res = url.pathname.startsWith("/api/") ? json({ error: e instanceof ApiBusy ? "The listing feed is busy. Please try again in a few seconds." : "Something went wrong. Please try again." }, e instanceof ApiBusy ? 503 : 500)
        : new Response("Something went wrong. Please refresh the page.", { status: 500 });
    }
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY)) if (!out.headers.has(k)) out.headers.set(k, v);
    return out;
  },
  async scheduled(event, env, ctx) {
    // background job: no visitor, so no x-visitor-ip header
    ctx.waitUntil(runAlerts(env, { waitUntil: (p) => ctx.waitUntil(p) }, event.scheduledTime));
  },
};

async function route(req, env, ctx, url) {
  const p = url.pathname;

  if (p.startsWith("/api/")) {
    if (req.method !== "GET" && !sameOrigin(req, env)) return json({ error: "Forbidden" }, 403);
    if (!env.HOUSEME_KEY && (p.startsWith("/api/listings") || p.startsWith("/api/listing/") || p.startsWith("/api/areas"))) return json({ error: "Listings are being connected." }, 503);

    if (p === "/api/listings") {
      const params = Object.fromEntries(url.searchParams);
      return json(await search(env, params, ctx), 200, { "cache-control": "public, max-age=120" });
    }
    if (p.startsWith("/api/listing/")) {
      const r = await getListing(env, decodeURIComponent(p.slice(13)), ctx);
      return r ? json({ ...r.item, disclaimer: r.disclaimer }) : json({ error: "This listing is no longer available." }, 404);
    }
    if (p.startsWith("/api/areas/")) {
      const r = await areaStats(env, decodeURIComponent(p.slice(11)), ctx);
      return r ? json(r) : json({ error: "No figures for this area." }, 404);
    }
    if (p === "/api/_shape" && env.DEBUG_SHAPE === "true") return json(await shape(env, url.searchParams.get("city") || "Toronto"));
    if (p === "/api/contact") return handleContact(req, env, ctx);
    if (p === "/api/unsubscribe") return handleUnsubscribe(req, env);
    if (p.startsWith("/api/auth/")) return handleAuth(req, env, ctx, p);
    if (p.startsWith("/api/me/")) {
      const user = await currentUser(req, env);
      if (!user) return json({ error: "Please sign in." }, 401);
      return handleUser(req, env, ctx, p, user);
    }
    return json({ error: "Not found" }, 404);
  }

  if (p === "/_shell.html") return new Response("Not found", { status: 404 });
  if (p === "/listing.html") {
    const id = url.searchParams.get("id");
    if (id && env.HOUSEME_KEY) { const r = await getListing(env, id, ctx).catch(() => null); if (r) return Response.redirect(`${env.SITE_URL}${r.item.path}`, 301); }
    return Response.redirect(`${env.SITE_URL}/listings.html`, 302);
  }
  if (p.startsWith("/homes/") && env.HOUSEME_KEY) {
    const slug = p.slice(7).replace(/\/$/, "");
    if (slug) return listingPage(req, env, ctx, slug);
  }
  const lm = p.match(/^\/(homes-for-sale|homes-for-rent)\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?\/?$/);
  if (lm && env.HOUSEME_KEY) {
    const r = await landingPage(req, env, ctx, lm[1] === "homes-for-rent" ? "lease" : "sale", lm[2], lm[3]);
    if (r) return r;
  }
  if (p === "/sitemap-listings.xml" && env.HOUSEME_KEY) return listingsSitemap(env, ctx);
  const m = p.match(/^\/communities\/([a-z0-9-]+)\.html$/);
  if (m && env.HOUSEME_KEY) return communityPage(req, env, ctx, m[1]);
  // directory and extensionless addresses (the site uses .html addresses)
  if (req.method === "GET" || req.method === "HEAD") {
    if (p.endsWith("/")) {
      const r = await env.ASSETS.fetch(new Request(new URL(`${p}index.html`, url), req));
      if (r.status === 200) return r;
    } else if (!/\.[a-z0-9]+$/i.test(p)) {
      const r = await env.ASSETS.fetch(new Request(new URL(`${p}.html`, url), { method: "HEAD" }));
      if (r.status === 200) return Response.redirect(`${url.origin}${p}.html${url.search}`, 301);
    }
  }
  const asset = await env.ASSETS.fetch(req);
  if (asset.status !== 404) return asset;
  const nf = await env.ASSETS.fetch(new Request(new URL("/404.html", url)));
  return new Response(nf.body, { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
}

async function blockedPage(env, url) {
  const nf = await env.ASSETS.fetch(new Request(new URL("/404.html", url)));
  let t = await nf.text();
  t = t.replace(/<h1[^>]*>[\s\S]*?<\/h1>/, '<h1 class="t-1">Listings are unavailable</h1>').replace(/<p class="lede"[^>]*>[\s\S]*?<\/p>/, '<p class="lede">Listings cannot be shown on this connection right now. Please call or text Serwat at 647-567-5786 and she will send you homes directly.</p>');
  return new Response(t, { status: 403, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
