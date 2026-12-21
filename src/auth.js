// Accounts: email one-time code and Google sign-in, with server-side sessions.
import { json, sha256, randomToken, randomCode, validEmail, esc } from "./util.js";
import { sendEmail, wrapEmail } from "./email.js";

const SESSION_DAYS = 60;
const COOKIE = "__Host-sid";

export async function currentUser(req, env) {
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(new RegExp(`${COOKIE}=([^;]+)`));
  if (!m) return null;
  const h = await sha256(m[1]);
  const row = await env.DB.prepare("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?").bind(h, Date.now()).first();
  return row || null;
}

async function startSession(env, userId) {
  const token = randomToken();
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(await sha256(token), userId, Date.now() + SESSION_DAYS * 864e5).run();
  await env.DB.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").bind(userId).run();
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`;
}

async function upsertUser(env, ctx, { email, name, googleSub, consent }) {
  email = email.toLowerCase();
  let user = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
  let created = false;
  if (!user) {
    await env.DB.prepare("INSERT INTO users (email, name, google_sub, alerts_consent, consent_at) VALUES (?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END)")
      .bind(email, name || null, googleSub || null, consent ? 1 : 0, consent ? 1 : 0).run();
    user = await env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
    created = true;
  } else {
    if (googleSub && !user.google_sub) await env.DB.prepare("UPDATE users SET google_sub = ? WHERE id = ?").bind(googleSub, user.id).run();
    if (name && !user.name) await env.DB.prepare("UPDATE users SET name = ? WHERE id = ?").bind(name, user.id).run();
    if (consent && !user.alerts_consent) await env.DB.prepare("UPDATE users SET alerts_consent = 1, consent_at = datetime('now') WHERE id = ?").bind(user.id).run();
  }
  if (created && env.LEAD_EMAIL) {
    ctx.waitUntil(sendEmail(env, {
      to: env.LEAD_EMAIL,
      subject: `New member on soldbyserwat.com: ${name || email}`,
      replyTo: email,
      html: wrapEmail(env, "New member signed up", `<p style="font-size:15px;line-height:1.7"><b>${esc(name || "(no name)")}</b><br><a href="mailto:${esc(email)}">${esc(email)}</a><br>Signed up with ${googleSub ? "Google" : "email code"}.<br>Listing alerts: ${consent ? "yes" : "not yet"}</p><p style="font-size:14px;color:#555">Reply to this email to reach them directly.</p>`),
    }));
  }
  return user;
}

export async function handleAuth(req, env, ctx, path) {
  if (path === "/api/auth/me") {
    const u = await currentUser(req, env);
    return json({ user: u ? { email: u.email, name: u.name, phone: u.phone, alerts: !!u.alerts_consent } : null, googleClientId: env.GOOGLE_CLIENT_ID || "", soldEnabled: env.SOLD_ENABLED === "true" });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));

  if (path === "/api/auth/request-code") {
    const email = String(body.email || "").trim().toLowerCase();
    if (!validEmail(email)) return json({ error: "Enter a valid email address." }, 400);
    const existing = await env.DB.prepare("SELECT sent_at FROM login_codes WHERE email = ?").bind(email).first();
    if (existing && Date.now() - existing.sent_at < 45000) return json({ error: "A code was just sent. Please wait a moment before asking for another." }, 429);
    const code = randomCode();
    await env.DB.prepare("INSERT INTO login_codes (email, code_hash, expires_at, attempts, sent_at) VALUES (?, ?, ?, 0, ?) ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = excluded.sent_at")
      .bind(email, await sha256(`${email}:${code}`), Date.now() + 10 * 60000, Date.now()).run();
    const ok = await sendEmail(env, {
      to: email,
      subject: `${code} is your sign-in code for soldbyserwat.com`,
      text: `Your sign-in code is ${code}. It expires in 10 minutes. If you did not ask for this, ignore this email.`,
      html: wrapEmail(env, "Your sign-in code", `<p style="font-size:15px">Enter this code on soldbyserwat.com to sign in:</p><p style="font-size:34px;letter-spacing:10px;margin:24px 0;font-weight:300">${code}</p><p style="font-size:13px;color:#77736d">It expires in 10 minutes. If you did not ask for this code, you can ignore this email.</p>`),
    });
    if (!ok) return json({ error: "The code could not be sent right now. Please try again shortly." }, 502);
    return json({ ok: true });
  }

  if (path === "/api/auth/verify-code") {
    const email = String(body.email || "").trim().toLowerCase();
    const code = String(body.code || "").replace(/\D/g, "");
    const row = await env.DB.prepare("SELECT * FROM login_codes WHERE email = ?").bind(email).first();
    if (!row || row.expires_at < Date.now()) return json({ error: "That code has expired. Ask for a new one." }, 400);
    if (row.attempts >= 5) return json({ error: "Too many tries. Ask for a new code." }, 429);
    if ((await sha256(`${email}:${code}`)) !== row.code_hash) {
      await env.DB.prepare("UPDATE login_codes SET attempts = attempts + 1 WHERE email = ?").bind(email).run();
      return json({ error: "That code is not right. Check the email and try again." }, 400);
    }
    await env.DB.prepare("DELETE FROM login_codes WHERE email = ?").bind(email).run();
    const user = await upsertUser(env, ctx, { email, name: String(body.name || "").slice(0, 80), consent: !!body.consent });
    return json({ ok: true }, 200, { "set-cookie": await startSession(env, user.id) });
  }

  if (path === "/api/auth/google") {
    if (!env.GOOGLE_CLIENT_ID) return json({ error: "Google sign-in is not set up yet." }, 400);
    const claims = await verifyGoogleToken(String(body.credential || ""), env.GOOGLE_CLIENT_ID);
    if (!claims || !claims.email || claims.email_verified === false) return json({ error: "Google sign-in failed. Please try again." }, 400);
    const user = await upsertUser(env, ctx, { email: claims.email, name: claims.name, googleSub: claims.sub, consent: !!body.consent });
    return json({ ok: true }, 200, { "set-cookie": await startSession(env, user.id) });
  }

  if (path === "/api/auth/logout") {
    const cookie = req.headers.get("cookie") || "";
    const m = cookie.match(new RegExp(`${COOKIE}=([^;]+)`));
    if (m) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(m[1])).run();
    return json({ ok: true }, 200, { "set-cookie": `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
  }
  return json({ error: "Not found" }, 404);
}

// ---- Google ID token verification (RS256) ----
let jwksCache = { keys: null, at: 0 };
const b64urlToBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));

async function verifyGoogleToken(token, clientId) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
  if (!jwksCache.keys || Date.now() - jwksCache.at > 3600e3) {
    const r = await fetch("https://www.googleapis.com/oauth2/v3/certs");
    jwksCache = { keys: (await r.json()).keys, at: Date.now() };
  }
  const jwk = jwksCache.keys.find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) return null;
  if (payload.aud !== clientId) return null;
  if (!["accounts.google.com", "https://accounts.google.com"].includes(payload.iss)) return null;
  if (payload.exp * 1000 < Date.now()) return null;
  return payload;
}
