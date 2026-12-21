/* Serwat Ahmed Real Estate: interactions */
(() => {
  const doc = document.documentElement;
  doc.classList.remove("no-js");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  /* ---------- Page transitions ---------- */
  const curtain = $(".curtain");
  const reveal = () => { if (curtain) { curtain.classList.add("out"); } };
  window.addEventListener("pageshow", (e) => {
    if (!curtain) return;
    if (e.persisted) { curtain.classList.remove("cover"); }
    requestAnimationFrame(() => requestAnimationFrame(reveal));
  });
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented) return;
    const a = e.target.closest("a");
    if (!a || !curtain || reduce) return;
    const href = a.getAttribute("href");
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
    if (a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) return;
    e.preventDefault();
    curtain.classList.remove("out");
    curtain.classList.add("in");
    requestAnimationFrame(() => {
      curtain.classList.remove("in");
      curtain.classList.add("cover");
      setTimeout(() => { location.href = a.href; }, 620);
    });
  });

  /* ---------- Preloader (home, once per session) ---------- */
  const pre = $(".preloader");
  let preDone = Promise.resolve();
  if (pre) {
    let seen = false;
    try { seen = sessionStorage.getItem("sa_seen") === "1"; sessionStorage.setItem("sa_seen", "1"); } catch (_) {}
    if (seen || reduce) { pre.remove(); }
    else {
      preDone = new Promise((res) => setTimeout(() => { pre.classList.add("done"); setTimeout(() => { pre.remove(); }, 1000); res(); }, 1900));
    }
  }

  /* ---------- Nav ---------- */
  const nav = $(".nav");
  const rail = $(".rail");
  const hint = $(".deck-hint");
  const themed = $$("[data-theme]");
  let lastY = scrollY;
  const setTheme = () => {
    const probe = 40;
    let theme = "dark";
    for (const s of themed) {
      const r = s.getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) { theme = s.dataset.theme; }
    }
    nav && nav.classList.toggle("on-light", theme === "light");
    let railTheme = "dark";
    const mid = innerHeight / 2;
    for (const s of themed) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) railTheme = s.dataset.theme; }
    rail && rail.classList.toggle("on-light", railTheme === "light");
    if (hint) { hint.classList.toggle("on-light", railTheme === "light"); }
  };
  const onScroll = () => {
    const y = scrollY;
    if (nav) {
      nav.classList.toggle("scrolled", y > 30);
      if (!document.body.classList.contains("menu-open")) nav.classList.toggle("hide", y > lastY && y > 400);
    }
    lastY = y;
    setTheme();
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  const menuBtn = $(".menu-btn");
  menuBtn && menuBtn.addEventListener("click", () => {
    const open = document.body.classList.toggle("menu-open");
    menuBtn.setAttribute("aria-expanded", open);
    $(".drawer").setAttribute("aria-hidden", !open);
    if (open) nav.classList.remove("hide");
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && document.body.classList.contains("menu-open")) menuBtn.click();
  });

  /* ---------- Split headings into words ---------- */
  $$("[data-split]").forEach((el) => {
    let i = 0;
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement("span"); w.className = "split-word";
            const inner = document.createElement("span"); inner.textContent = part; inner.style.setProperty("--i", i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== "BR") { walk(n); }
      });
    };
    walk(el);
  });

  /* ---------- Reveal on view ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
  }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
  const startReveals = () => $$("[data-split], [data-fade], [data-reveal], .img-reveal").forEach((el) => io.observe(el));
  preDone.then(startReveals);

  /* ---------- Skyline draw ---------- */
  const sky = $(".skyline");
  if (sky) {
    $$(".draw", sky).forEach((p, idx) => {
      try { const len = Math.ceil(p.getTotalLength()); p.style.setProperty("--len", len); } catch (_) {}
    });
    preDone.then(() => setTimeout(() => sky.classList.add("drawn"), 150));
  }

  /* ---------- Home deck: chapters, rail, keys ---------- */
  const chapters = $$("[data-chapter]");
  if (chapters.length) {
    doc.classList.add("is-deck");
    const links = rail ? $$("a", rail) : [];
    const bar = $(".deck-progress");
    const current = () => {
      const mid = innerHeight * 0.45;
      let idx = 0;
      chapters.forEach((c, i) => { if (c.getBoundingClientRect().top <= mid) idx = i; });
      return idx;
    };
    const update = () => {
      const idx = current();
      links.forEach((l, i) => l.classList.toggle("active", i === idx));
      if (bar) {
        const max = document.documentElement.scrollHeight - innerHeight;
        bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      }
      if (hint) hint.classList.toggle("gone", idx > 0 || scrollY > 80);
      const last = chapters[chapters.length - 1].getBoundingClientRect();
      if (rail) rail.classList.toggle("away", last.bottom < innerHeight * 0.5);
    };
    addEventListener("scroll", update, { passive: true });
    update();
    const go = (i) => {
      i = Math.max(0, Math.min(chapters.length - 1, i));
      chapters[i].scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    };
    document.addEventListener("keydown", (e) => {
      const tag = (e.target.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag) || e.target.isContentEditable) return;
      if (document.body.classList.contains("menu-open")) return;
      const idx = current();
      const c = chapters[idx];
      // inside a tall chapter, let arrows scroll naturally until its end
      if (c.classList.contains("chapter--tall")) {
        const r = c.getBoundingClientRect();
        if ((e.key === "ArrowDown" || e.key === "PageDown") && r.bottom > innerHeight + 10) {
          e.preventDefault(); scrollBy({ top: innerHeight * 0.8, behavior: "smooth" }); return;
        }
      }
      if (["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey)) { e.preventDefault(); go(idx + 1); }
      else if (["ArrowUp", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey)) {
        e.preventDefault();
        const r = c.getBoundingClientRect();
        go(r.top < -10 && !c.classList.contains("chapter--tall") ? idx : idx - 1);
      }
      else if (e.key === "Home") { e.preventDefault(); go(0); }
      else if (e.key === "End") { e.preventDefault(); go(chapters.length - 1); }
    });
  }

  /* ---------- Horizontal process section ---------- */
  const hs = $(".hscroll");
  if (hs) {
    const track = $(".hscroll__track", hs);
    const fill = $(".hscroll__bar i", hs);
    const mq = window.matchMedia("(max-width: 900px), (prefers-reduced-motion: reduce)");
    let dist = 0;
    const size = () => {
      if (mq.matches) { hs.style.height = ""; track.style.transform = ""; return; }
      dist = Math.max(0, track.scrollWidth - innerWidth);
      hs.style.height = `${innerHeight + dist}px`;
      move();
    };
    const move = () => {
      if (mq.matches) return;
      const r = hs.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, dist)));
      track.style.transform = `translate3d(${-p * dist}px,0,0)`;
      if (fill) fill.style.transform = `scaleX(${p})`;
    };
    addEventListener("resize", size);
    addEventListener("scroll", () => requestAnimationFrame(move), { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
    size();
  }

  /* ---------- Count up ---------- */
  $$("[data-count]").forEach((el) => {
    const target = parseInt(el.dataset.count, 10);
    const ob = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return; ob.disconnect();
      if (reduce) { el.textContent = target; return; }
      const t0 = performance.now(), dur = 1800;
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, { threshold: .4 });
    ob.observe(el);
  });

  /* ---------- Region map ---------- */
  const mapWrap = $("[data-regions]");
  if (mapWrap) {
    const data = JSON.parse($("#region-data").textContent);
    const panel = $(".regpanel", mapWrap);
    const tabs = $$(".regtabs button", mapWrap);
    const shapes = $$(".reg", mapWrap);
    const show = (key) => {
      const r = data[key]; if (!r) return;
      shapes.forEach((s) => s.classList.toggle("active", s.dataset.region === key));
      tabs.forEach((t) => t.setAttribute("aria-selected", t.dataset.region === key));
      panel.innerHTML = `<h3 class="t-2">${r.name}</h3><p class="muted">${r.blurb}</p><ul>${r.towns.map((t) => `<li><a href="${t.href}">${t.name}</a></li>`).join("")}</ul>`;
    };
    shapes.forEach((s) => {
      s.addEventListener("mouseenter", () => show(s.dataset.region));
      s.addEventListener("focus", () => show(s.dataset.region));
      s.addEventListener("click", () => show(s.dataset.region));
      s.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(s.dataset.region); } });
    });
    tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.region)));
    show("toronto");
  }

  /* ---------- Magnetic buttons ---------- */
  if (!reduce && matchMedia("(hover: hover)").matches) {
    $$("[data-magnetic]").forEach((el) => {
      el.addEventListener("mousemove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.25, y = (e.clientY - r.top - r.height / 2) * 0.35;
        el.style.transform = `translate(${x}px, ${y}px)`;
      });
      el.addEventListener("mouseleave", () => { el.style.transform = ""; });
    });
  }

  /* ---------- Forms ---------- */
  const cfg = window.SITE_CONFIG || {};
  $$("form[data-form]").forEach((form) => {
    const status = $(".form__status", form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      if (fd.get("_gotcha")) return;
      const subject = `${form.dataset.form} enquiry from ${fd.get("name") || "website visitor"}`;
      if (cfg.FORM_ENDPOINT) {
        status.textContent = "Sending your message...";
        try {
          fd.append("_subject", subject); fd.append("_page", location.href);
          const res = await fetch(cfg.FORM_ENDPOINT, { method: "POST", body: fd, headers: { Accept: "application/json" } });
          if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.error || res.status); }
          form.reset();
          status.textContent = "Thank you. Serwat will be in touch within one business day.";
        } catch (_) {
          status.textContent = `The message did not send. Please call or text Serwat at ${cfg.PHONE}.`;
        }
      } else if (!cfg.EMAIL) {
        status.textContent = `Online messages are being set up. Please call or text Serwat at ${cfg.PHONE}.`;
      } else {
        const lines = [];
        for (const [k, v] of fd.entries()) { if (v && k !== "_gotcha") lines.push(`${k}: ${v}`); }
        location.href = `mailto:${cfg.EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
        status.textContent = "Your email app is opening with the details filled in.";
      }
    });
  });


  /* ---------- Hero slideshow ---------- */
  const slidesWrap = $("[data-slides]");
  if (slidesWrap) {
    const slides = $$(".hero__slide", slidesWrap);
    const dots = $$("[data-dots] button");
    let cur = 0, timer;
    const showSlide = (i) => {
      cur = (i + slides.length) % slides.length;
      slides.forEach((s, j) => s.classList.toggle("active", j === cur));
      dots.forEach((d, j) => d.classList.toggle("active", j === cur));
    };
    const play = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => showSlide(cur + 1), 6500); };
    dots.forEach((d, j) => d.addEventListener("click", () => { showSlide(j); play(); }));
    play();
  }

  /* ---------- Statement words light up with scroll ---------- */
  const scrub = $("[data-scrub]");
  if (scrub && !reduce) {
    const ws = $$(".w", scrub);
    const lightUp = () => {
      const r = scrub.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
      const n = Math.round(p * ws.length);
      ws.forEach((w, i) => w.classList.toggle("lit", i < n));
    };
    addEventListener("scroll", () => requestAnimationFrame(lightUp), { passive: true });
    lightUp();
  }

  /* ---------- Services: hover swaps background photo ---------- */
  const svcBg = $("[data-svc-bg]");
  if (svcBg) {
    const imgs = $$("img", svcBg);
    $$("[data-svc]").forEach((a) => {
      const on = () => imgs.forEach((im, j) => im.classList.toggle("active", j === +a.dataset.svc));
      a.addEventListener("mouseenter", on); a.addEventListener("focus", on);
    });
  }

  /* ---------- Custom cursor ---------- */
  const cur = $(".cursor");
  if (cur && !reduce && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    let x = innerWidth / 2, y = innerHeight / 2, cx = x, cy = y;
    const label = $("span", cur);
    addEventListener("mousemove", (e) => { x = e.clientX; y = e.clientY; cur.classList.add("on"); });
    document.addEventListener("mouseleave", () => cur.classList.remove("on"));
    const loop = () => { cx += (x - cx) * 0.2; cy += (y - cy) * 0.2; cur.style.transform = `translate3d(${cx}px, ${cy}px, 0)`; requestAnimationFrame(loop); };
    loop();
    document.addEventListener("mouseover", (e) => {
      const t = e.target.closest("[data-cursor], .card, .place");
      if (t) { label.textContent = t.dataset.cursor || "View"; cur.classList.add("big"); } else cur.classList.remove("big");
    });
  }


  /* ---------- Featured property slider ---------- */
  const feat = $("[data-feature]");
  if (feat) {
    let data = JSON.parse(feat.dataset.feature);
    let sl = $$(".feature__slide", feat);
    const nm = $("[data-feat-name]", feat), meta = $("[data-feat-meta]", feat), link = $("[data-feat-link]", feat);
    let fi = 0, ft, live = false;
    const showF = (i) => {
      fi = (i + sl.length) % sl.length;
      sl.forEach((s, j) => s.classList.toggle("active", j === fi));
      if (live && data[fi]) { nm.textContent = data[fi].n; meta.textContent = `${data[fi].p}, ${data[fi].c}`; if (link && data[fi].href) { link.href = data[fi].href; link.textContent = "View this home"; } }
    };
    const auto = () => { clearInterval(ft); if (!reduce) ft = setInterval(() => showF(fi + 1), 7000); };
    feat.addEventListener("feature:update", () => { data = JSON.parse(feat.dataset.feature); sl = $$(".feature__slide", feat); live = true; showF(0); auto(); });
    $(".feature__nav--next", feat).addEventListener("click", () => { showF(fi + 1); auto(); });
    $(".feature__nav--prev", feat).addEventListener("click", () => { showF(fi - 1); auto(); });
    auto();
  }

  /* ---------- Lead tracking for Google Analytics ---------- */
  const track = (name, params) => { try { if (window.gtag) window.gtag("event", name, params || {}); } catch (_) {} };
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    const h = a.getAttribute("href") || "";
    if (h.startsWith("tel:")) track("phone_click", { link_url: h });
    else if (h.startsWith("mailto:")) track("email_click", { link_url: h });
  });
  $$("form[data-form]").forEach((f) => f.addEventListener("submit", () => { if (f.checkValidity()) track("generate_lead", { form_name: f.dataset.form }); }));

  /* ---------- Year ---------- */
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
})();
