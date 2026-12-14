/* =========================================================
   Page dédiée d'un projet : projet.html?id=<id>
   Galerie d'images, description détaillée, téléchargement
   ========================================================= */
import { fetchProject, fetchSettings } from "./supabase-client.js";
import { esc, renderContact, setupContact, youtubeId } from "./public.js?v=11";
import { applyConfig } from "./content.js?v=11";

const cfg = window.PORTFOLIO_CONFIG || {};
const root = document.getElementById("project");

function showName() {
  if (!cfg.OWNER_NAME) return;
  document.getElementById("brand-name").textContent = cfg.OWNER_NAME;
  document.getElementById("footer-name").textContent = cfg.OWNER_NAME;
}
showName();
setupContact();
// Nom et coordonnées enregistrés dans l'espace privé
fetchSettings()
  .then((s) => { applyConfig(cfg, s); showName(); renderContact(); })
  .catch((e) => console.warn("Settings indisponibles, repli sur la config locale.", e));
load();

async function load() {
  const id = new URLSearchParams(location.search).get("id");
  if (!id) return notFound();
  let p;
  try {
    p = await fetchProject(id);
  } catch (e) {
    console.error(e);
    return notFound("Impossible de charger ce projet pour le moment.");
  }
  if (!p) return notFound();
  render(p);
}

function render(p) {
  document.title = `${p.title} – ${cfg.OWNER_BRAND || "DG-Dev"}`;
  const meta = document.querySelector('meta[name="description"]');
  if (meta && p.description) meta.content = p.description;
  // Adresse de référence pour les moteurs de recherche : une seule par projet
  const canonical = document.createElement("link");
  canonical.rel = "canonical";
  canonical.href = `https://dg-dev.pro/projet.html?id=${encodeURIComponent(p.id)}`;
  document.head.append(canonical);

  // Images : couverture puis galerie, sans doublon
  const images = [...new Set([p.image_url, ...(p.gallery || [])].filter(Boolean))];

  // Texte long découpé en paragraphes (ligne vide = nouveau paragraphe)
  const body = (p.long_description || p.description || "")
    .split(/\n\s*\n/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => `<p>${esc(t).replace(/\n/g, "<br>")}</p>`)
    .join("");

  const tags = (p.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join("");

  const actions = [];
  if (p.download_url) {
    actions.push(`<a class="btn btn-primary btn-download" href="${esc(p.download_url)}" download>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>
      <span>${esc(p.download_label || "Télécharger")}</span>
    </a>`);
  }
  if (p.live_url) actions.push(`<a class="btn btn-ghost" href="${esc(p.live_url)}" target="_blank" rel="noopener">Voir en ligne ↗</a>`);
  if (p.repo_url) actions.push(`<a class="btn btn-ghost" href="${esc(p.repo_url)}" target="_blank" rel="noopener">Code source</a>`);

  const fileName = p.download_url ? fileNameFrom(p.download_url) : "";

  root.innerHTML = `
    <a class="back-link" href="index.html#projets">← Retour aux projets</a>

    <header class="project-head">
      ${p.category ? `<div class="card-cat">${esc(p.category)}</div>` : ""}
      <h1>${esc(p.title)}</h1>
      ${p.description ? `<p class="lead">${esc(p.description)}</p>` : ""}
      ${tags ? `<div class="tags">${tags}</div>` : ""}
    </header>

    ${images.length ? galleryHTML(images, p.title) : ""}

    <div class="project-layout">
      <article class="project-body">
        ${videoHTML(p)}
        <h2>Présentation</h2>
        ${body || `<p class="muted">Description à venir.</p>`}
      </article>

      ${actions.length ? `<aside class="about-card project-aside">
        <h3>${p.download_url ? "Télécharger" : "Liens"}</h3>
        ${fileName ? `<div class="file-name" title="${esc(fileName)}">${esc(fileName)}</div>` : ""}
        <div class="project-actions">${actions.join("")}</div>
        ${p.download_url && /\.exe$/i.test(fileName) ? `<p class="hint">Logiciel Windows. Au premier lancement, Windows peut afficher un avertissement SmartScreen : cliquez sur « Informations complémentaires » puis « Exécuter quand même ».</p>` : ""}
      </aside>` : ""}
    </div>`;

  if (images.length) setupGallery(images);
}

function videoHTML(p) {
  const id = youtubeId(p.video_url);
  if (!id) return "";
  return `<section class="project-video">
    <h2>Vidéo</h2>
    <div class="video-frame">
      <iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0"
        title="Vidéo : ${esc(p.title)}" loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
    </div>
  </section>`;
}

function galleryHTML(images, title) {
  const thumbs = images.length > 1
    ? `<div class="gallery-thumbs">${images
        .map((src, i) => `<button class="gallery-thumb${i === 0 ? " active" : ""}" data-i="${i}" aria-label="Image ${i + 1}">
            <img src="${esc(src)}" alt="" loading="lazy"></button>`)
        .join("")}</div>`
    : "";
  return `<section class="gallery">
    <button class="gallery-main" id="gallery-main" aria-label="Agrandir l'image">
      <img id="gallery-main-img" src="${esc(images[0])}" alt="${esc(title)}">
    </button>
    ${thumbs}
  </section>`;
}

function setupGallery(images) {
  let current = 0;
  const mainImg = document.getElementById("gallery-main-img");
  const thumbs = [...document.querySelectorAll(".gallery-thumb")];

  const show = (i) => {
    current = (i + images.length) % images.length;
    mainImg.src = images[current];
    thumbs.forEach((t, k) => t.classList.toggle("active", k === current));
  };
  thumbs.forEach((t) => t.addEventListener("click", () => show(Number(t.dataset.i))));

  // Visionneuse plein écran
  const lb = document.getElementById("lightbox");
  const lbImg = document.getElementById("lb-img");
  const lbCount = document.getElementById("lb-count");
  const multi = images.length > 1;
  document.getElementById("lb-prev").hidden = !multi;
  document.getElementById("lb-next").hidden = !multi;

  const lbShow = (i) => {
    show(i);
    lbImg.src = images[current];
    lbCount.textContent = multi ? `${current + 1} / ${images.length}` : "";
  };
  const open = () => { lbShow(current); lb.classList.add("open"); lb.setAttribute("aria-hidden", "false"); };
  const close = () => { lb.classList.remove("open"); lb.setAttribute("aria-hidden", "true"); };

  document.getElementById("gallery-main").addEventListener("click", open);
  document.getElementById("lb-close").addEventListener("click", close);
  document.getElementById("lb-prev").addEventListener("click", () => lbShow(current - 1));
  document.getElementById("lb-next").addEventListener("click", () => lbShow(current + 1));
  lb.addEventListener("click", (e) => { if (e.target === lb) close(); });
  document.addEventListener("keydown", (e) => {
    if (!lb.classList.contains("open")) return;
    if (e.key === "Escape") close();
    if (multi && e.key === "ArrowLeft") lbShow(current - 1);
    if (multi && e.key === "ArrowRight") lbShow(current + 1);
  });
}

function fileNameFrom(url) {
  try {
    const u = new URL(url, location.href);
    return decodeURIComponent(u.searchParams.get("download") || u.pathname.split("/").pop() || "");
  } catch {
    return "";
  }
}

function notFound(msg = "Ce projet n'existe pas ou a été supprimé.") {
  document.title = `Projet introuvable – ${cfg.OWNER_BRAND || "DG-Dev"}`;
  // Page vide : à ne pas indexer
  document.head.append(Object.assign(document.createElement("meta"), { name: "robots", content: "noindex" }));
  root.innerHTML = `<div class="state" style="margin-top:40px">
    <h3>Projet introuvable</h3>
    <p>${esc(msg)}</p>
    <a class="btn btn-primary" href="index.html#projets" style="margin-top:12px">← Retour aux projets</a>
  </div>`;
}
