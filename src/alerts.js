// Hourly job: emails members new listings that match their saved searches.
import { search } from "./houseme.js";
import { sendEmail, wrapEmail } from "./email.js";
import { esc, money, sha256, sleep } from "./util.js";
import { describe } from "./user.js";

export const unsubToken = async (env, user) => (await sha256(`unsub:${user.id}:${user.email}:${env.HOUSEME_KEY}`)).slice(0, 32);

export async function runAlerts(env, ctx, scheduledTime) {
  if (!env.HOUSEME_KEY || !env.RESEND_KEY) return;
  const hourUTC = new Date(scheduledTime || Date.now()).getUTCHours();
  const now = Date.now();
  const { results } = await env.DB.prepare(
    "SELECT s.*, u.email, u.name AS uname, u.alerts_consent, u.created_at AS ucreated FROM searches s JOIN users u ON u.id = s.user_id WHERE s.frequency != 'off' AND u.alerts_consent = 1 ORDER BY s.last_checked ASC LIMIT 40"
  ).all();
  for (const s of results) {
    const due = s.frequency === "instant" ? true
      : s.frequency === "daily" ? (hourUTC === 13 || now - s.last_checked > 26 * 3600e3) && now - s.last_checked > 20 * 3600e3
      : now - s.last_checked > 6.5 * 864e5;
    if (!due) continue;
    let res;
    try { res = await search(env, { ...JSON.parse(s.params), pageSize: 50 }); } catch (e) { console.log("alert search failed", e.message); break; }
    const seen = new Set(JSON.parse(s.seen_ids || "[]"));
    const ids = res.items.map((i) => i.id);
    const fresh = s.last_checked === 0 ? [] : res.items.filter((i) => !seen.has(i.id));
    const keep = [...new Set([...ids, ...seen])].slice(0, 400);
    await env.DB.prepare("UPDATE searches SET seen_ids = ?, last_checked = ? WHERE id = ?").bind(JSON.stringify(keep), now, s.id).run();
    if (fresh.length) {
      const user = { id: s.user_id, email: s.email };
      const unsub = `${env.SITE_URL}/api/unsubscribe?u=${s.user_id}&t=${await unsubToken(env, user)}`;
      const rows = fresh.slice(0, 10).map((i) => `
        <tr><td style="padding:14px 0;border-bottom:1px solid #e3ded6">
          ${i.photos[0] ? `<a href="${env.SITE_URL}${i.path}"><img src="${esc(i.photos[0])}" width="536" style="width:100%;max-width:536px;display:block;margin-bottom:10px" alt=""></a>` : ""}
          <div style="font-size:20px;font-weight:300;letter-spacing:1px">${money(i.price)}</div>
          <div style="font-size:15px;margin:4px 0"><a href="${env.SITE_URL}${i.path}" style="color:#1c1c1c">${esc(i.address)}, ${esc(i.city)}</a></div>
          <div style="font-size:12px;color:#77736d;letter-spacing:1px">${esc(i.beds)} BED &nbsp; ${esc(i.baths)} BATH &nbsp; ${esc(String(i.type).toUpperCase())}</div>
          <div style="font-size:11px;color:#77736d;margin-top:6px">Listed by ${esc(i.listedBy)}</div>
        </td></tr>`).join("");
      const more = fresh.length > 10 ? `<p style="font-size:14px">And ${fresh.length - 10} more. <a href="${env.SITE_URL}/listings.html?${new URLSearchParams(JSON.parse(s.params))}">See all matches</a></p>` : "";
      await sendEmail(env, {
        to: s.email,
        subject: `${fresh.length} new ${fresh.length === 1 ? "home matches" : "homes match"} "${s.name}"`,
        html: wrapEmail(env, `New listings: ${s.name}`, `<p style="font-size:15px">Hello${s.uname ? " " + esc(s.uname.split(" ")[0]) : ""}, here ${fresh.length === 1 ? "is a new home" : "are new homes"} matching your saved search.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>${more}
          <p style="font-size:14px;margin-top:20px">Want to see one in person? Reply to this email or call 647-567-5786.</p>
          ${res.disclaimer ? `<p style="font-size:11px;color:#77736d;margin-top:20px">${esc(res.disclaimer)}</p>` : ""}`,
          `You get this email because you saved the search "${esc(s.name)}" on soldbyserwat.com. <a href="${env.SITE_URL}/account.html#searches">Manage your alerts</a> or <a href="${unsub}">unsubscribe from all listing alerts</a>.`),
      });
    }
    await sleep(1100);
  }
}

export async function handleUnsubscribe(req, env) {
  const url = new URL(req.url);
  const uid = parseInt(url.searchParams.get("u"), 10);
  const user = await env.DB.prepare("SELECT id, email FROM users WHERE id = ?").bind(uid).first();
  let ok = false;
  if (user && url.searchParams.get("t") === (await unsubToken(env, user))) {
    await env.DB.prepare("UPDATE users SET alerts_consent = 0 WHERE id = ?").bind(uid).run();
    ok = true;
  }
  return new Response(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Listing alerts</title><body style="font-family:Helvetica,Arial,sans-serif;text-align:center;padding:80px 20px;color:#1c1c1c"><p style="letter-spacing:6px">SERWAT AHMED</p><h1 style="font-weight:300;font-size:22px">${ok ? "You have been unsubscribed from listing alerts." : "This unsubscribe link is not valid."}</h1><p><a href="/account.html" style="color:#9a8462">Manage your account</a> &nbsp; <a href="/" style="color:#9a8462">Back to the website</a></p></body>`, { headers: { "content-type": "text/html; charset=utf-8" } });
}
