/* Member accounts: sign in, favourites, saved searches, recently viewed, notes. */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const state = { user: null, favs: new Set(), googleClientId: "", soldEnabled: false, ready: false };
  const api = async (path, opts = {}) => {
    const res = await fetch(path, { method: opts.method || "GET", headers: opts.body ? { "content-type": "application/json" } : {}, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: "same-origin" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || "Something went wrong."), { status: res.status });
    return data;
  };
  const track = (n, p) => { try { window.gtag && window.gtag("event", n, p || {}); } catch (_) {} };

  /* ---------- sign-in dialog ---------- */
  const modal = document.createElement("div");
  modal.className = "auth";
  modal.hidden = true;
  modal.innerHTML = `
  <div class="auth__backdrop" data-close></div>
  <div class="auth__box" role="dialog" aria-modal="true" aria-labelledby="auth-title">
    <button class="auth__x" type="button" data-close aria-label="Close">&times;</button>
    <div class="auth__tabs" role="tablist"><button type="button" role="tab" data-mode="join">Create free account</button><button type="button" role="tab" data-mode="signin">Sign in</button></div>
    <h2 class="t-3" id="auth-title">Create your free account</h2>
    <p class="auth__why ital"></p>
    <div class="auth__step" data-step="start">
      <div class="auth__google" id="g-btn"></div>
      <div class="auth__or"><span>or use your email</span></div>
      <form class="form" data-auth-email>
        <div class="field" data-join-only><input id="a-name" name="name" placeholder=" " autocomplete="name"><label for="a-name">Your name</label></div>
        <div class="field"><input id="a-email" name="email" type="email" placeholder=" " required autocomplete="email"><label for="a-email">Email</label></div>
        <label class="check" data-join-only><input type="checkbox" name="consent"> <span>Email me new listings that match my saved searches. I can unsubscribe at any time.</span></label>
        <button class="btn btn--solid" type="submit">Email me a sign-in code</button>
        <p class="form__status" role="status"></p>
      </form>
    </div>
    <div class="auth__step" data-step="code" hidden>
      <p>We sent a 6 digit code to <b data-code-email></b>. It expires in 10 minutes.</p>
      <form class="form" data-auth-code>
        <div class="field"><input id="a-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder=" " required><label for="a-code">6 digit code</label></div>
        <button class="btn btn--solid" type="submit">Sign in</button>
        <button class="link small" type="button" data-back>Use a different email</button>
        <p class="form__status" role="status"></p>
      </form>
    </div>
    <p class="auth__fine">By continuing you agree to the <a class="link" href="/privacy.html">privacy policy</a>. Members can save homes and searches, see recently viewed homes and keep private notes.</p>
  </div>`;
  document.body.appendChild(modal);
  let afterLogin = null;

  const setMode = (m) => {
    $$("[data-mode]", modal).forEach((b) => b.setAttribute("aria-selected", b.dataset.mode === m));
    $$("[data-join-only]", modal).forEach((el) => (el.hidden = m !== "join"));
    $("#auth-title", modal).textContent = m === "join" ? "Create your free account" : "Welcome back";
    $("[data-auth-email] button[type=submit]", modal).textContent = m === "join" ? "Email me a code to join" : "Email me a sign-in code";
    $$("[data-step]", modal).forEach((s) => (s.hidden = s.dataset.step !== "start"));
  };
  modal.addEventListener("click", (e) => { const b = e.target.closest("[data-mode]"); if (b) setMode(b.dataset.mode); });
  function openAuth(why, then, mode) {
    afterLogin = then || null;
    setMode(mode || "join");
    $(".auth__why", modal).textContent = why || "Save homes, get new listing alerts and keep track of everything you view.";
    $$("[data-step]", modal).forEach((s) => (s.hidden = s.dataset.step !== "start"));
    modal.hidden = false;
    document.body.classList.add("auth-open");
    renderGoogle();
    setTimeout(() => $("#a-email", modal).focus(), 50);
    track("sign_in_prompt", { reason: why || "nav" });
  }
  function closeAuth() { modal.hidden = true; document.body.classList.remove("auth-open"); }
  modal.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeAuth(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) closeAuth(); });

  let pendingEmail = "";
  $("[data-auth-email]", modal).addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, st = $(".form__status", f);
    if (!f.reportValidity()) return;
    st.textContent = "Sending your code...";
    pendingEmail = f.email.value.trim();
    try {
      await api("/api/auth/request-code", { method: "POST", body: { email: pendingEmail } });
      $("[data-code-email]", modal).textContent = pendingEmail;
      $$("[data-step]", modal).forEach((s) => (s.hidden = s.dataset.step !== "code"));
      st.textContent = "";
      setTimeout(() => $("#a-code", modal).focus(), 50);
    } catch (err) { st.textContent = err.message; }
  });
  $("[data-back]", modal).addEventListener("click", () => $$("[data-step]", modal).forEach((s) => (s.hidden = s.dataset.step !== "start")));
  $("[data-auth-code]", modal).addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, st = $(".form__status", f);
    const start = $("[data-auth-email]", modal);
    st.textContent = "Checking...";
    try {
      await api("/api/auth/verify-code", { method: "POST", body: { email: pendingEmail, code: f.code.value, name: start.name.value, consent: start.consent.checked } });
      track("sign_up", { method: "email" });
      await loggedIn();
    } catch (err) { st.textContent = err.message; }
  });

  let gisLoaded = false;
  function renderGoogle() {
    const box = $("#g-btn", modal);
    if (!state.googleClientId) { box.hidden = true; $(".auth__or", modal).hidden = true; return; }
    const draw = () => {
      window.google.accounts.id.initialize({ client_id: state.googleClientId, callback: async (r) => {
        try {
          await api("/api/auth/google", { method: "POST", body: { credential: r.credential, consent: $("[data-auth-email]", modal).consent.checked } });
          track("sign_up", { method: "google" });
          await loggedIn();
        } catch (err) { $(".form__status", modal).textContent = err.message; }
      } });
      box.innerHTML = "";
      window.google.accounts.id.renderButton(box, { theme: "outline", size: "large", text: "continue_with", shape: "rectangular", width: 300 });
    };
    if (window.google && window.google.accounts) return draw();
    if (gisLoaded) return;
    gisLoaded = true;
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = draw;
    document.head.appendChild(s);
  }

  async function loggedIn() {
    await refresh();
    closeAuth();
    if (afterLogin) { const fn = afterLogin; afterLogin = null; fn(); }
  }

  /* ---------- session state ---------- */
  async function refresh() {
    try {
      const me = await api("/api/auth/me");
      state.user = me.user; state.googleClientId = me.googleClientId; state.soldEnabled = me.soldEnabled;
      state.favs = new Set(state.user ? (await api("/api/me/favorite-ids")).ids : []);
    } catch (_) { state.user = null; }
    state.ready = true;
    paint();
    document.dispatchEvent(new CustomEvent("auth:change", { detail: state }));
  }

  function paint() {
    $$("[data-account-link]").forEach((a) => {
      a.textContent = state.user ? "My account" : "Sign in";
      a.setAttribute("href", "/account.html");
    });
    $$("[data-fav]").forEach((b) => { const on = state.favs.has(b.dataset.fav); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", on ? "Remove from saved homes" : "Save this home"); });
    paintMemberBox();
    paintSaveSearch();
  }

  document.addEventListener("click", async (e) => {
    const link = e.target.closest("[data-account-link]");
    if (link && !state.user) { e.preventDefault(); e.stopPropagation(); openAuth("", () => (location.href = "/account.html"), "signin"); return; }
    const gate = e.target.closest("[data-join],[data-signin]");
    if (gate) { e.preventDefault(); if (state.user) { location.href = "/account.html"; return; } openAuth(gate.dataset.why || "", () => location.reload(), gate.hasAttribute("data-signin") ? "signin" : "join"); return; }
    const fav = e.target.closest("[data-fav]");
    if (fav) {
      e.preventDefault(); e.stopPropagation();
      const id = fav.dataset.fav;
      if (!state.user) return openAuth("Create a free account to save this home and get notified about similar listings.", () => toggleFav(id));
      toggleFav(id);
    }
    const unfav = e.target.closest("[data-unfav]");
    if (unfav) { await api(`/api/me/favorites?mls=${encodeURIComponent(unfav.dataset.unfav)}`, { method: "DELETE" }); unfav.closest(".card").remove(); }
  }, true);

  async function toggleFav(id) {
    const on = state.favs.has(id);
    try {
      if (on) { await api(`/api/me/favorites?mls=${encodeURIComponent(id)}`, { method: "DELETE" }); state.favs.delete(id); }
      else { await api("/api/me/favorites", { method: "POST", body: { mls: id } }); state.favs.add(id); track("save_home", { mls: id }); }
      paint();
    } catch (err) { if (err.status === 401) openAuth("Please sign in again."); }
  }
  document.addEventListener("listings:rendered", paint);

  /* ---------- listing page extras ---------- */
  const L = window.__LISTING__;
  if (L) {
    document.addEventListener("auth:change", () => { if (state.user && !L._logged) { L._logged = true; api("/api/me/history", { method: "POST", body: { mls: L.id } }).catch(() => {}); } }, { once: false });
  }
  async function paintMemberBox() {
    const box = $("[data-member-box]");
    if (!box || !state.ready) return;
    const mls = box.dataset.mls;
    if (!state.user) {
      box.innerHTML = `<div class="member-box__in"><p class="caps">Members</p><p>Create a free account to save this home, keep private notes, get alerts for similar listings and see your viewing history.</p><button class="btn" type="button" data-open-auth>Create free account</button></div>`;
      $("[data-open-auth]", box).onclick = () => openAuth("Create a free account to save homes and keep private notes.");
      return;
    }
    if (box.dataset.painted === "1") return;
    box.dataset.painted = "1";
    const { note } = await api(`/api/me/notes?mls=${encodeURIComponent(mls)}`).catch(() => ({ note: "" }));
    box.innerHTML = `<div class="member-box__in"><p class="caps">Your private notes</p>
      <div class="field"><textarea id="m-note" placeholder=" " maxlength="2000">${esc(note)}</textarea><label for="m-note">Only you can see these notes</label></div>
      <button class="btn" type="button" data-save-note>Save note</button> <span class="small muted" data-note-status></span>
      <p class="small muted" style="margin-top:1.4rem">${state.soldEnabled ? "" : "Sold prices for nearby homes are coming soon for members. For sold comparables now, contact Serwat."}</p></div>`;
    $("[data-save-note]", box).onclick = async () => {
      await api("/api/me/notes", { method: "POST", body: { mls, note: $("#m-note", box).value } });
      $("[data-note-status]", box).textContent = "Saved";
    };
  }

  /* ---------- save search ---------- */
  function paintSaveSearch() {
    $$("[data-save-search]").forEach((box) => {
      if (box.dataset.painted === "1") return;
      box.dataset.painted = "1";
      box.innerHTML = `<div class="save-search__in"><span>Get emailed when new homes match this search.</span>
        <select aria-label="How often" data-freq><option value="instant">As they come up</option><option value="daily" selected>Daily summary</option><option value="weekly">Weekly summary</option></select>
        <button class="btn btn--solid" type="button" data-save-btn>Save this search</button><span class="small" data-save-status role="status"></span></div>`;
      $("[data-save-btn]", box).onclick = () => {
        const go = async () => {
          let params = {};
          try { params = JSON.parse(box.dataset.saveSearch || "{}"); } catch (_) {}
          if (typeof window.__currentSearch === "function") params = window.__currentSearch();
          try {
            await api("/api/me/searches", { method: "POST", body: { params, frequency: $("[data-freq]", box).value } });
            $("[data-save-status]", box).innerHTML = ` Saved. <a class="link" href="/account.html#searches">Manage alerts</a>`;
            track("save_search", params);
          } catch (err) { $("[data-save-status]", box).textContent = " " + err.message; }
        };
        if (!state.user) return openAuth("Create a free account to save this search and get new listings by email.", go);
        go();
      };
    });
  }

  window.Auth = { open: openAuth, state, api, refresh };
  refresh();
})();
