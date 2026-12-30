// The shared frame of the projects on aflah.xyz: theme, menu and views. Copyright (c) 2026 Mohammed Aflah.
// Runs in the head, before the first paint, so the page never flashes the wrong colours.
(() => {
  const root = document.documentElement;
  const read = () => { try { return localStorage.getItem("theme"); } catch { return null; } };
  const system = matchMedia("(prefers-color-scheme: dark)"), first = document.currentScript.dataset.first; // the theme this site opens with
  const paint = () => {
    root.dataset.theme = read() ?? first ?? (system.matches ? "dark" : "light");
    for (const b of document.querySelectorAll("[data-theme-switch]")) b.textContent = root.dataset.theme === "dark" ? "Light theme" : "Dark theme";
    dispatchEvent(new Event("themechange"));
  };
  paint();
  system.addEventListener("change", paint);

  // One page can hold several views, each a <section data-view="name">. The address after # chooses one; the first is the default.
  const style = document.head.appendChild(document.createElement("style"));
  const views = (document.currentScript.dataset.views ?? "").split(" ").filter(Boolean);
  const show = () => {
    if (!views.length) return;
    const asked = location.hash.slice(1), view = views.includes(asked) ? asked : views[0];
    root.dataset.view = view;
    style.textContent = `[data-view]:not(html):not([data-view="${view}"]) { display: none !important; }`;
    for (const a of document.querySelectorAll(".side nav a")) a.dataset.for === view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    dispatchEvent(new Event("resize")); // drawings measure their place again once it is visible
  };
  show();
  addEventListener("hashchange", () => { show(); scrollTo(0, 0); });

  addEventListener("DOMContentLoaded", () => {
    paint(); show();
    const chapters = document.querySelector(".docs aside"), here = chapters?.querySelector("[aria-current]");
    if (here) chapters.scrollLeft = here.offsetLeft - chapters.offsetLeft; // on a phone the chapters are one line
    const menu = document.querySelector("[data-menu]"), side = document.querySelector(".side");
    const open = (yes) => { side.classList.toggle("open", yes); menu.setAttribute("aria-expanded", String(yes)); };
    menu?.addEventListener("click", () => open(!side.classList.contains("open")));
    side?.addEventListener("click", (e) => { if (e.target.closest("a")) open(false); });
    for (const b of document.querySelectorAll("[data-theme-switch]")) b.addEventListener("click", () => {
      try { localStorage.setItem("theme", root.dataset.theme === "dark" ? "light" : "dark"); } catch { root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark"; return; }
      paint();
    });
  });

  // Right after a release a browser can ask for a script that is not there yet. Then the page is loaded again, at most three times.
  addEventListener("error", (e) => {
    if (!(e.target instanceof HTMLScriptElement)) return;
    let times = 9;
    try { times = Number(sessionStorage.getItem("loads")); sessionStorage.setItem("loads", times + 1); } catch { /* no memory, no second try */ }
    if (times < 3) setTimeout(async () => { await fetch(e.target.src, { cache: "reload" }).catch(() => {}); location.reload(); }, 1500 * (times + 1));
  }, true);
  addEventListener("load", () => setTimeout(() => { try { sessionStorage.removeItem("loads"); } catch { /* nothing kept */ } }, 15_000));
})();
