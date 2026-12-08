/* =========================================================
   Navigation animée : trait lumineux pendant le défilement,
   apparition de la section à l'arrivée, lien actif surligné
   ========================================================= */
(function () {
  const header = document.querySelector(".site-header");
  const links = [...header.querySelectorAll('.nav-actions a[href^="#"]')];
  const sections = links.map((a) => document.querySelector(a.hash));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let trip = 0; // identifie le trajet en cours : un nouveau clic annule le précédent

  function travel(section) {
    const id = ++trip;
    const offset = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
    const remaining = () => Math.abs(section.getBoundingClientRect().top - offset);
    const total = remaining();
    if (total < 40) return; // déjà sur place

    document.querySelectorAll(".nav-wait").forEach((s) => s.classList.remove("nav-wait"));
    section.classList.remove("nav-arrive");
    section.classList.add("nav-wait");
    header.style.setProperty("--trip", 0);
    header.classList.remove("nav-intro");
    header.classList.add("is-travelling");

    let lastY = scrollY, progress = 0, stillSince = performance.now();
    const reveal = () => {
      if (!section.classList.contains("nav-wait")) return;
      section.classList.replace("nav-wait", "nav-arrive");
      setTimeout(() => { if (id === trip) section.classList.remove("nav-arrive"); }, 1500);
    };

    requestAnimationFrame(function frame(now) {
      if (id !== trip) return;
      if (scrollY !== lastY) { lastY = scrollY; stillSince = now; }
      const left = remaining();
      progress = Math.max(progress, 1 - left / total);
      header.style.setProperty("--trip", Math.min(progress, 1));
      if (left < innerHeight * 0.45) reveal();
      // Arrivé, interrompu par l'utilisateur ou bas de page atteint : la page ne bouge plus
      if (now - stillSince > 250) {
        reveal();
        header.style.setProperty("--trip", 1);
        header.classList.remove("is-travelling");
        return;
      }
      requestAnimationFrame(frame);
    });
  }

  links.forEach((a, i) => a.addEventListener("click", () => {
    if (!reduced.matches) travel(sections[i]);
  }));

  // Clic sur le nom : retour tout en haut, puis réapparition de l'accueil
  const hero = document.querySelector(".hero");
  header.querySelector(".brand").addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // ouverture dans un nouvel onglet
    e.preventDefault();
    history.replaceState(null, "", location.pathname + location.search);
    header.classList.remove("nav-intro");
    if (!reduced.matches) {
      if (scrollY < 40) { // déjà en haut : on rejoue simplement l'arrivée
        hero.classList.remove("nav-arrive");
        void hero.offsetWidth; // relance les animations CSS
        hero.classList.add("nav-arrive");
        header.classList.add("nav-intro");
      } else travel(hero);
    }
    scrollTo({ top: 0 });
  });

  // Lien de la section affichée à l'écran
  let queued = false;
  function spy() {
    queued = false;
    const current = sections.findLastIndex((s) => s.getBoundingClientRect().top < innerHeight * 0.4);
    links.forEach((a, i) => {
      if (i === current) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }
  addEventListener("scroll", () => {
    if (!queued) { queued = true; requestAnimationFrame(spy); }
  }, { passive: true });
  spy();
})();
