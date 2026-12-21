// Sends email through Resend from info@soldbyserwat.com
import { esc } from "./util.js";

export async function sendEmail(env, { to, subject, html, text, replyTo }) {
  if (!env.RESEND_KEY) { console.log("RESEND_KEY missing; email not sent:", subject); return false; }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.FROM_EMAIL, to: Array.isArray(to) ? to : [to], subject, html, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
  });
  if (!res.ok) console.log("Resend error", res.status, await res.text());
  return res.ok;
}

export function wrapEmail(env, title, bodyHtml, footerHtml = "") {
  return `<!doctype html><html><body style="margin:0;background:#f8f6f2;font-family:Helvetica,Arial,sans-serif;color:#1c1c1c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff">
<tr><td style="background:#1c1c1c;color:#fff;padding:28px 32px;text-align:center;letter-spacing:6px;font-size:18px;font-weight:300">SERWAT AHMED<div style="font-size:10px;letter-spacing:4px;opacity:.7;margin-top:8px">THE AGENCY, BROKERAGE</div></td></tr>
<tr><td style="padding:32px"><h1 style="font-size:18px;letter-spacing:2px;text-transform:uppercase;font-weight:400;margin:0 0 20px">${esc(title)}</h1>${bodyHtml}</td></tr>
<tr><td style="padding:20px 32px 32px;font-size:12px;color:#77736d;line-height:1.6;border-top:1px solid #e3ded6">
Serwat Ahmed, Sales Representative, The Agency, Brokerage. 31 Scarsdale Rd, Unit 6, North York, ON M3B 1J8. 647-567-5786.<br>${footerHtml}</td></tr>
</table></td></tr></table></body></html>`;
}
