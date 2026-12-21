/* "My account" page */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const root = $("[data-account]");
  if (!root) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const tabs = ["favourites", "searches", "history", "settings"];
  const panel = $("[data-panel]", root);
  const describe = (p) => {
    const b = [];
    if (p.minBeds) b.push(`${p.minBeds}+ bed`);
    b.push({ house: "houses", condo: "condos", townhouse: "townhouses", "multi-family": "multi-family homes" }[p.type] || "homes");
    b.push(p.transaction === "lease" ? "for lease" : "for sale");
    if (p.city) b.push(`in ${p.city}`);
    if (p.maxPrice) b.push(`under $${Number(p.maxPrice).toLocaleString("en-CA")}`);
    return b.join(" ");
  };

  function show(tab) {
    if (!tabs.includes(tab)) tab = "favourites";
    $$("[data-tab]", root).forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === tab));
    history.replaceState(null, "", `#${tab}`);
    ({ favourites, searches, history: viewed, settings })[tab]();
  }
  $$("[data-tab]", root).forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));

  async function list(path, emptyMsg) {
    panel.innerHTML = `<p class="muted">Loading...</p>`;
    const { items } = await Auth.api(path);
    if (!items.length) { panel.innerHTML = `<div class="empty"><p class="t-3">${emptyMsg}</p><p><a class="btn" href="/listings.html">Browse homes</a></p></div>`; return; }
    panel.innerHTML = `<div class="cards">${items.map(MLS.cardHTML).join("")}</div>`;
    const d = items.find((i) => i.disclaimer);
    if (d) panel.insertAdjacentHTML("beforeend", `<p class="mls-note mls-disclaimer">${esc(d.disclaimer)}</p>`);
    document.dispatchEvent(new CustomEvent("listings:rendered"));
  }
  const favourites = () => list("/api/me/favorites", "You have not saved any homes yet. Tap the heart on any home to save it here.");
  const viewed = async () => {
    await list("/api/me/history", "Homes you open will appear here.");
    if (!$(".empty", panel)) panel.insertAdjacentHTML("beforeend", `<p><button class="link small" type="button" data-clear>Clear viewing history</button></p>`);
    const c = $("[data-clear]", panel); if (c) c.onclick = async () => { await Auth.api("/api/me/history", { method: "DELETE" }); viewed(); };
  };
  async function searches() {
    panel.innerHTML = `<p class="muted">Loading...</p>`;
    const { items } = await Auth.api("/api/me/searches");
    if (!items.length) { panel.innerHTML = `<div class="empty"><p class="t-3">No saved searches yet.</p><p class="muted">Search for homes, then choose "Save this search" to get new listings by email.</p><p><a class="btn" href="/listings.html">Search homes</a></p></div>`; return; }
    panel.innerHTML = `<ul class="searches">${items.map((s) => `<li data-id="${s.id}"><div><a class="link" href="/listings.html?${new URLSearchParams(s.params)}">${esc(s.name || describe(s.params))}</a><span class="small muted">Saved ${esc(s.created_at.slice(0, 10))}</span></div>
      <select aria-label="Email alerts" data-freq>${[["instant", "Email as they come up"], ["daily", "Daily summary"], ["weekly", "Weekly summary"], ["off", "No emails"]].map(([v, n]) => `<option value="${v}"${v === s.frequency ? " selected" : ""}>${n}</option>`).join("")}</select>
      <button class="link small" type="button" data-del>Delete</button></li>`).join("")}</ul>`;
    $$("[data-freq]", panel).forEach((sel) => sel.onchange = () => Auth.api("/api/me/searches/frequency", { method: "POST", body: { id: sel.closest("li").dataset.id, frequency: sel.value } }));
    $$("[data-del]", panel).forEach((b) => b.onclick = async () => { await Auth.api(`/api/me/searches?id=${b.closest("li").dataset.id}`, { method: "DELETE" }); searches(); });
  }
  function settings() {
    const u = Auth.state.user;
    panel.innerHTML = `<form class="form" data-settings style="max-width:520px">
      <div class="field"><input id="s-name" name="name" placeholder=" " value="${esc(u.name || "")}"><label for="s-name">Name</label></div>
      <div class="field"><input id="s-phone" name="phone" type="tel" placeholder=" " value="${esc(u.phone || "")}"><label for="s-phone">Phone (optional)</label></div>
      <p class="small muted">Signed in as ${esc(u.email)}</p>
      <label class="check"><input type="checkbox" name="alerts"${u.alerts ? " checked" : ""}> <span>Email me new listings for my saved searches</span></label>
      <div><button class="btn btn--solid" type="submit">Save settings</button> <span class="small" data-st></span></div>
    </form>
    <div class="btn-row"><button class="btn" type="button" data-logout>Sign out</button><button class="link small" type="button" data-delete>Delete my account</button></div>`;
    $("[data-settings]", panel).onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      await Auth.api("/api/me/settings", { method: "POST", body: { name: f.name.value, phone: f.phone.value, alerts: f.alerts.checked } });
      $("[data-st]", panel).textContent = "Saved"; Auth.refresh();
    };
    $("[data-logout]", panel).onclick = async () => { await Auth.api("/api/auth/logout", { method: "POST", body: {} }); location.href = "/"; };
    $("[data-delete]", panel).onclick = async () => {
      const b = $("[data-delete]", panel);
      if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "Tap again to permanently delete your account and saved data"; return; }
      await Auth.api("/api/me/delete-account", { method: "POST", body: {} }); location.href = "/";
    };
  }

  document.addEventListener("auth:change", (e) => {
    const signedIn = !!e.detail.user;
    $("[data-signed-out]", root).hidden = signedIn;
    $("[data-signed-in]", root).hidden = !signedIn;
    if (signedIn) { $("[data-hello]", root).textContent = `Welcome${e.detail.user.name ? ", " + e.detail.user.name.split(" ")[0] : ""}`; show(location.hash.slice(1)); }
  });
  $("[data-open-auth]", root).onclick = () => Auth.open("Sign in to see your saved homes, searches and history.");
})();
