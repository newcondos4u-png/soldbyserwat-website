// Member features: favourites, recently viewed, notes, saved searches, settings.
import { json, esc } from "./util.js";
import { getListing } from "./houseme.js";
import { sendEmail, wrapEmail } from "./email.js";

const MLS_RE = /^[A-Za-z0-9-]{3,32}$/;

async function liveItems(env, ctx, ids) {
  const out = [];
  for (const id of ids.slice(0, 50)) {
    try {
      const r = await getListing(env, id, ctx);
      out.push(r ? { ...r.item, disclaimer: r.disclaimer } : { id, gone: true });
    } catch (_) { out.push({ id, unavailable: true }); }
  }
  return out;
}

export async function handleUser(req, env, ctx, path, user) {
  const url = new URL(req.url);
  const db = env.DB;
  const uid = user.id;
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const mls = String(body.mls || url.searchParams.get("mls") || "");

  switch (path) {
    case "/api/me/favorite-ids": {
      const { results } = await db.prepare("SELECT mls FROM favorites WHERE user_id = ?").bind(uid).all();
      return json({ ids: results.map((r) => r.mls) });
    }
    case "/api/me/favorites": {
      if (req.method === "GET") {
        const { results } = await db.prepare("SELECT mls FROM favorites WHERE user_id = ? ORDER BY created_at DESC").bind(uid).all();
        return json({ items: await liveItems(env, ctx, results.map((r) => r.mls)) });
      }
      if (!MLS_RE.test(mls)) return json({ error: "Bad listing" }, 400);
      if (req.method === "POST") { await db.prepare("INSERT OR IGNORE INTO favorites (user_id, mls) VALUES (?, ?)").bind(uid, mls).run(); return json({ ok: true }); }
      if (req.method === "DELETE") { await db.prepare("DELETE FROM favorites WHERE user_id = ? AND mls = ?").bind(uid, mls).run(); return json({ ok: true }); }
      break;
    }
    case "/api/me/history": {
      if (req.method === "GET") {
        const { results } = await db.prepare("SELECT mls FROM history WHERE user_id = ? ORDER BY viewed_at DESC LIMIT 30").bind(uid).all();
        return json({ items: await liveItems(env, ctx, results.map((r) => r.mls)) });
      }
      if (req.method === "POST" && MLS_RE.test(mls)) {
        await db.prepare("INSERT INTO history (user_id, mls, viewed_at) VALUES (?, ?, datetime('now')) ON CONFLICT(user_id, mls) DO UPDATE SET viewed_at = datetime('now')").bind(uid, mls).run();
        ctx.waitUntil(db.prepare("DELETE FROM history WHERE user_id = ? AND mls NOT IN (SELECT mls FROM history WHERE user_id = ? ORDER BY viewed_at DESC LIMIT 100)").bind(uid, uid).run());
        return json({ ok: true });
      }
      if (req.method === "DELETE") { await db.prepare("DELETE FROM history WHERE user_id = ?").bind(uid).run(); return json({ ok: true }); }
      break;
    }
    case "/api/me/notes": {
      if (!MLS_RE.test(mls)) return json({ error: "Bad listing" }, 400);
      if (req.method === "GET") { const r = await db.prepare("SELECT note FROM notes WHERE user_id = ? AND mls = ?").bind(uid, mls).first(); return json({ note: r ? r.note : "" }); }
      if (req.method === "POST") {
        const note = String(body.note || "").slice(0, 2000);
        if (!note.trim()) await db.prepare("DELETE FROM notes WHERE user_id = ? AND mls = ?").bind(uid, mls).run();
        else await db.prepare("INSERT INTO notes (user_id, mls, note, updated_at) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(user_id, mls) DO UPDATE SET note = excluded.note, updated_at = datetime('now')").bind(uid, mls, note).run();
        return json({ ok: true });
      }
      break;
    }
    case "/api/me/searches": {
      if (req.method === "GET") {
        const { results } = await db.prepare("SELECT id, name, params, frequency, created_at FROM searches WHERE user_id = ? ORDER BY created_at DESC").bind(uid).all();
        return json({ items: results.map((r) => ({ ...r, params: JSON.parse(r.params) })) });
      }
      if (req.method === "POST") {
        const count = await db.prepare("SELECT COUNT(*) AS n FROM searches WHERE user_id = ?").bind(uid).first();
        if (count.n >= 20) return json({ error: "You can save up to 20 searches. Remove one to add another." }, 400);
        const p = body.params || {};
        const params = {};
        for (const k of ["city", "type", "transaction", "minPrice", "maxPrice", "minBeds", "minBaths"]) if (p[k] != null && p[k] !== "") params[k] = String(p[k]).slice(0, 40);
        const freq = ["instant", "daily", "weekly", "off"].includes(body.frequency) ? body.frequency : "daily";
        const name = String(body.name || describe(params)).slice(0, 80);
        await db.prepare("INSERT INTO searches (user_id, name, params, frequency, last_checked) VALUES (?, ?, ?, ?, 0)").bind(uid, name, JSON.stringify(params), freq).run();
        if (freq !== "off" && !user.alerts_consent) await db.prepare("UPDATE users SET alerts_consent = 1, consent_at = datetime('now') WHERE id = ?").bind(uid).run();
        if (env.LEAD_EMAIL) ctx.waitUntil(sendEmail(env, { to: env.LEAD_EMAIL, replyTo: user.email, subject: `Saved search: ${name} (${user.name || user.email})`,
          html: wrapEmail(env, "A member saved a search", `<p style="font-size:15px;line-height:1.7"><b>${esc(user.name || "")}</b> <a href="mailto:${esc(user.email)}">${esc(user.email)}</a><br>Search: ${esc(name)}<br>Alerts: ${esc(freq)}</p>`) }));
        return json({ ok: true });
      }
      if (req.method === "DELETE") { await db.prepare("DELETE FROM searches WHERE user_id = ? AND id = ?").bind(uid, parseInt(url.searchParams.get("id"), 10)).run(); return json({ ok: true }); }
      break;
    }
    case "/api/me/searches/frequency": {
      const freq = ["instant", "daily", "weekly", "off"].includes(body.frequency) ? body.frequency : "daily";
      await db.prepare("UPDATE searches SET frequency = ? WHERE user_id = ? AND id = ?").bind(freq, uid, parseInt(body.id, 10)).run();
      return json({ ok: true });
    }
    case "/api/me/settings": {
      if (req.method !== "POST") break;
      const name = String(body.name ?? user.name ?? "").slice(0, 80);
      const phone = String(body.phone ?? user.phone ?? "").replace(/[^\d+()\- ]/g, "").slice(0, 25);
      const alerts = body.alerts ? 1 : 0;
      await db.prepare("UPDATE users SET name = ?, phone = ?, alerts_consent = ?, consent_at = CASE WHEN ? = 1 AND alerts_consent = 0 THEN datetime('now') ELSE consent_at END WHERE id = ?").bind(name, phone, alerts, alerts, uid).run();
      return json({ ok: true });
    }
    case "/api/me/delete-account": {
      if (req.method !== "POST") break;
      for (const t of ["favorites", "history", "notes", "searches", "sessions"]) await db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(uid).run();
      await db.prepare("DELETE FROM users WHERE id = ?").bind(uid).run();
      return json({ ok: true }, 200, { "set-cookie": "__Host-sid=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
    }
  }
  return json({ error: "Not found" }, 404);
}

export function describe(p) {
  const bits = [];
  if (p.minBeds) bits.push(`${p.minBeds}+ bed`);
  bits.push(p.type ? ({ house: "houses", condo: "condos", townhouse: "townhouses", "multi-family": "multi-family homes" }[p.type] || "homes") : "homes");
  bits.push(p.transaction === "lease" ? "for lease" : "for sale");
  if (p.city) bits.push(`in ${p.city}`);
  const f = (n) => `$${Number(n).toLocaleString("en-CA")}`;
  if (p.minPrice && p.maxPrice) bits.push(`${f(p.minPrice)} to ${f(p.maxPrice)}`);
  else if (p.maxPrice) bits.push(`under ${f(p.maxPrice)}`);
  else if (p.minPrice) bits.push(`over ${f(p.minPrice)}`);
  const s = bits.join(" ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}
