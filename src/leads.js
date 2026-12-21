// Website forms (contact, valuation, showing requests) emailed to Serwat through Resend.
import { json, esc, validEmail } from "./util.js";
import { sendEmail, wrapEmail } from "./email.js";

const LABELS = { name: "Name", email: "Email", phone: "Phone", address: "Property address", property_type: "Property type", timeline: "Timeline", when: "When suits them", listing: "Listing", message: "Message", interest: "Interested in" };

export async function handleContact(req, env, ctx) {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let data = {};
  const type = req.headers.get("content-type") || "";
  try {
    if (type.includes("application/json")) data = await req.json();
    else { const fd = await req.formData(); for (const [k, v] of fd.entries()) if (typeof v === "string") data[k] = v; }
  } catch (_) { return json({ error: "Please check the form and try again." }, 400); }
  if (data._gotcha) return json({ ok: true }); // spam trap
  const name = String(data.name || "").trim().slice(0, 120);
  const email = String(data.email || "").trim().slice(0, 200);
  if (!name || !validEmail(email)) return json({ error: "Please add your name and a valid email." }, 400);

  // a few messages per visitor per 10 minutes
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  const key = new Request(`https://cache.soldbyserwat.internal/_form/${encodeURIComponent(ip)}`);
  const prev = await caches.default.match(key);
  const n = prev ? parseInt(await prev.text(), 10) || 0 : 0;
  if (n >= 5) return json({ error: "Too many messages. Please call or text 647-567-5786." }, 429);
  ctx.waitUntil(caches.default.put(key, new Response(String(n + 1), { headers: { "cache-control": "max-age=600" } })));

  const kind = String(data._form || data._subject || "Website").replace(/ enquiry.*$/i, "").slice(0, 40);
  const rows = Object.entries(data).filter(([k, v]) => !k.startsWith("_") && String(v).trim())
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#77736d;vertical-align:top;white-space:nowrap">${esc(LABELS[k] || k)}</td><td style="padding:6px 0">${esc(String(v).slice(0, 4000)).replace(/\n/g, "<br>")}</td></tr>`).join("");
  const page = String(data._page || req.headers.get("referer") || "").slice(0, 300);
  if (!env.LEAD_EMAIL) { console.log("LEAD_EMAIL missing; lead not emailed"); return json({ error: "Messages are being set up. Please call or text 647-567-5786." }, 503); }
  const ok = await sendEmail(env, {
    to: env.LEAD_EMAIL,
    replyTo: email,
    subject: `${kind} enquiry from ${name}`,
    html: wrapEmail(env, `New ${kind.toLowerCase()} enquiry`, `<table role="presentation" style="font-size:14px;line-height:1.5">${rows}</table>${page ? `<p style="font-size:12px;color:#77736d">Sent from ${esc(page)}</p>` : ""}<p style="font-size:13px">Reply to this email to answer ${esc(name)} directly.</p>`),
  });
  return ok ? json({ ok: true }) : json({ error: "The message did not send. Please call or text 647-567-5786." }, 502);
}
