/* Shared behaviour for every page: theme, nav, reveal, card video previews,
   and a token reader so canvas demos draw with the same palette as the CSS. */
(function () {
  const root = document.documentElement;

  function storedTheme() {
    try { return localStorage.getItem("sk-theme"); } catch (e) { return null; }
  }
  function saveTheme(v) {
    try { localStorage.setItem("sk-theme", v); } catch (e) { /* private mode */ }
  }
  const initial = storedTheme();
  if (initial === "light" || initial === "dark") root.setAttribute("data-theme", initial);

  function isDark() {
    const t = root.getAttribute("data-theme");
    if (t) return t === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  // Token reader for canvas demos.
  const NAMES = ["bg", "surface", "surface-2", "ink", "ink-2", "ink-3", "line", "line-strong",
    "accent", "accent-soft", "sage", "sage-soft", "sand", "sand-soft", "danger"];
  function tokens() {
    const cs = getComputedStyle(root);
    const out = {};
    NAMES.forEach((n) => { out[n.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = cs.getPropertyValue("--" + n).trim(); });
    out.mono = cs.getPropertyValue("--mono").trim();
    return out;
  }
  window.SK = {
    tokens,
    isDark,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    finePointer: window.matchMedia("(pointer: fine)").matches,
  };

  function emitTheme() { window.dispatchEvent(new CustomEvent("sk:theme")); }
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", emitTheme);

  document.addEventListener("DOMContentLoaded", () => {
    // Theme toggle
    const tbtn = document.querySelector("[data-theme-toggle]");
    function syncThemeIcon() {
      if (!tbtn) return;
      tbtn.setAttribute("aria-label", isDark() ? "Switch to light theme" : "Switch to dark theme");
      tbtn.innerHTML = isDark()
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    }
    if (tbtn) {
      syncThemeIcon();
      tbtn.addEventListener("click", () => {
        const next = isDark() ? "light" : "dark";
        root.setAttribute("data-theme", next);
        saveTheme(next);
        syncThemeIcon();
        emitTheme();
      });
    }

    // Mobile menu
    const menuBtn = document.querySelector("[data-menu]");
    const links = document.querySelector(".nav-links");
    if (menuBtn && links) {
      menuBtn.addEventListener("click", () => {
        const open = links.classList.toggle("open");
        menuBtn.setAttribute("aria-expanded", String(open));
      });
      links.addEventListener("click", (e) => {
        if (e.target.closest("a")) { links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
      });
    }

    // Year
    document.querySelectorAll("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });

    // Reveal on scroll
    const reveals = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window && !window.SK.reducedMotion) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
      }, { rootMargin: "0px 0px -8% 0px" });
      reveals.forEach((el) => io.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add("in"));
    }

    // Card video previews: play on hover (desktop), stay on poster otherwise.
    document.querySelectorAll(".card-media[data-preview]").forEach((m) => {
      const v = m.querySelector("video");
      if (!v || !window.SK.finePointer || window.SK.reducedMotion) return;
      const card = m.closest(".card") || m;
      card.addEventListener("mouseenter", () => {
        if (!v.src) v.src = v.dataset.src;
        v.play().then(() => m.classList.add("playing")).catch(() => {});
      });
      card.addEventListener("mouseleave", () => { v.pause(); m.classList.remove("playing"); });
    });
  });
})();
