/* =========================================================
   Contenus modifiables depuis l'espace privé.
   Le HTML des pages sert de contenu d'origine : il est remplacé
   par la version enregistrée dans Supabase (table settings), et
   l'espace privé le lit pour pré-remplir ses formulaires.
   ========================================================= */
export const SECTIONS = ["apropos", "projets", "tarifs", "devis"];
export const OTHER_PROJECT = "Autre / je ne sais pas encore";

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ---------- Mise en forme simple ----------
   **gras**, [À COMPLÉTER…] surligné ; liens, emails et téléphones cliquables */
const LINK = /((?:https?:\/\/|www\.)[^\s<>"*]*[^\s<>"*.,;:!?)\]]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\b0[1-9](?: \d{2}){4}\b)/;

function link(t) {
  const href = t.includes("://") ? t
    : t.startsWith("www.") ? "https://" + t
    : t.includes("@") ? "mailto:" + t
    : "tel:" + telNumber(t);
  return `<a href="${esc(href)}">${esc(t)}</a>`;
}

export function inline(text) {
  return String(text ?? "").trim()
    .split(LINK).map((t, i) => (i % 2 ? link(t) : esc(t))).join("")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[À COMPLÉTER[^\]]*\]/g, "<mark>$&</mark>")
    .replace(/\r?\n/g, "<br>");
}

/* Ligne vide = nouveau paragraphe ; lignes commençant par « - » = liste */
export function rich(text) {
  const out = [];
  for (const block of String(text ?? "").replace(/\r/g, "").split(/\n\s*\n/)) {
    let type = "", lines = [];
    const flush = () => {
      if (type === "ul") out.push(`<ul>${lines.map((l) => `<li>${inline(l)}</li>`).join("")}</ul>`);
      else if (lines.length) out.push(`<p>${inline(lines.join("\n"))}</p>`);
      lines = [];
    };
    for (const line of block.split("\n").map((l) => l.trim()).filter(Boolean)) {
      const t = line.startsWith("- ") ? "ul" : "p";
      if (t !== type) { flush(); type = t; }
      lines.push(t === "ul" ? line.slice(2) : line);
    }
    flush();
  }
  return out.join("");
}

export function telNumber(s) {
  return String(s || "").replace(/[^\d+]/g, "").replace(/^0(?=[1-9])/, "+33");
}

/* ---------- Coordonnées et identité : complètent config.js ---------- */
export function applyConfig(cfg, { hero, contact } = {}) {
  if (hero) Object.assign(cfg, { OWNER_NAME: hero.name, OWNER_ROLE: hero.role, OWNER_TAGLINE: hero.tagline });
  if (contact)
    Object.assign(cfg, {
      OWNER_EMAIL: contact.email,
      OWNER_PHONE: telNumber(contact.phone),
      OWNER_PHONE_DISPLAY: contact.phone,
      OWNER_LOCATION: contact.location,
      OWNER_LINKEDIN: contact.linkedin,
      OWNER_GITHUB: contact.github,
      OWNER_REDDIT: contact.reddit,
      OWNER_VCARD: contact.vcard,
    });
}

/* ---------- Page d'accueil ---------- */
export function renderHero(hero) {
  if (!hero) return;
  const set = (id, v) => { document.getElementById(id).textContent = v ?? ""; };
  document.getElementById("hero-available").style.display = hero.available ? "" : "none";
  set("hero-available-text", hero.availability);
  set("hero-hello", hero.hello);
  set("owner-tagline", hero.tagline);
  set("owner-role", hero.role);
  set("hero-cta-1", hero.cta1);
  set("hero-cta-2", hero.cta2);
  set("stat-projects-label", hero.statProjects);
  set("stat-cats-label", hero.statCats);
  set("stat-free", hero.statValue);
  set("stat-free-label", hero.statLabel);
  document.getElementById("stat-free").parentElement.style.display = hero.statValue || hero.statLabel ? "" : "none";
}

export function renderSections(sections) {
  if (!sections) return;
  for (const id of SECTIONS) {
    const s = sections[id];
    if (!s) continue;
    const head = document.querySelector(`#${id} .section-head`);
    head.querySelector("h2").textContent = s.title;
    head.querySelector("p").textContent = s.text;
  }
  if (sections.portrait) document.querySelector(".about-portrait").src = sections.portrait;
}

/* Nom d'une formule dans le formulaire de devis */
export function projectLabel(group, plan) {
  return [group.prefix, plan.name].filter(Boolean).join(" ");
}

export function renderTarifs(tarifs) {
  if (!tarifs?.groups?.length) return;
  document.getElementById("tarifs-content").innerHTML = tarifs.groups.map(groupHTML).join("");

  // La liste « Votre projet » du formulaire de devis suit les formules
  const select = document.getElementById("devis-projet");
  const current = select.value;
  const names = [
    ...tarifs.groups.flatMap((g) => (g.plans || []).map((p) => projectLabel(g, p))),
    ...(tarifs.extras || []),
    OTHER_PROJECT,
  ];
  select.innerHTML = `<option value="">Choisir…</option>` +
    [...new Set(names)].map((n) => `<option>${esc(n)}</option>`).join("");
  if (names.includes(current)) select.value = current;
}

function groupHTML(g) {
  return `<h3 class="offer-sub">${esc(g.title)}</h3>
    <div class="price-grid">${(g.plans || []).map((p) => planHTML(g, p)).join("")}</div>
    ${g.note ? `<p class="price-notes">${inline(g.note)}</p>` : ""}`;
}

function planHTML(g, p) {
  return `<article class="price-card${p.star ? " is-star" : ""}">
    ${p.star && p.badge ? `<span class="price-badge">${esc(p.badge)}</span>` : ""}
    <h4>${esc(p.name)}</h4>
    <p class="price-for">${esc(p.subtitle)}</p>
    <p class="price-amount">${esc(p.price)}${p.period ? ` <small>${esc(p.period)}</small>` : ""}</p>
    <ul>${(p.features || []).map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
    <a class="btn ${p.star ? "btn-primary" : "btn-ghost"}" href="#devis" data-projet="${esc(projectLabel(g, p))}">${esc(g.button || "Demander un devis")}</a>
  </article>`;
}

/* ---------- Mentions légales ---------- */
export function legalHTML(legal) {
  return ["mentions", "confidentialite"]
    .map((id) => `<h1 id="${id}">${esc(legal[id].title)}</h1>` +
      legal[id].sections.map((s) => (s.title ? `<h2>${esc(s.title)}</h2>` : "") + rich(s.text)).join(""))
    .join("");
}

/* ---------- Lecture du contenu d'origine (espace privé) ---------- */
function toText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.data.replace(/[ \t\r\n]+/g, " ");
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  if (node.tagName === "BR") return "\n";
  const t = [...node.childNodes].map(toText).join("");
  return node.tagName === "STRONG" ? `**${t}**` : t;
}
function textOf(el) {
  if (!el) return "";
  if (el.tagName === "UL") return [...el.children].map((li) => "- " + textOf(li)).join("\n");
  return [...el.childNodes].map(toText).join("").split("\n").map((l) => l.trim()).join("\n").trim();
}

export function readHero(doc, cfg) {
  const get = (id) => textOf(doc.getElementById(id));
  return {
    available: true,
    availability: get("hero-available-text"),
    hello: get("hero-hello"),
    name: cfg.OWNER_NAME,
    role: cfg.OWNER_ROLE,
    tagline: cfg.OWNER_TAGLINE,
    cta1: get("hero-cta-1"),
    cta2: get("hero-cta-2"),
    statProjects: get("stat-projects-label"),
    statCats: get("stat-cats-label"),
    statValue: get("stat-free"),
    statLabel: get("stat-free-label"),
  };
}

export function readContact(cfg) {
  return {
    email: cfg.OWNER_EMAIL,
    phone: cfg.OWNER_PHONE_DISPLAY,
    location: cfg.OWNER_LOCATION,
    linkedin: cfg.OWNER_LINKEDIN,
    github: cfg.OWNER_GITHUB,
    reddit: cfg.OWNER_REDDIT,
    vcard: cfg.OWNER_VCARD,
  };
}

export function readSections(doc) {
  const out = { portrait: doc.querySelector(".about-portrait").getAttribute("src") };
  for (const id of SECTIONS) {
    const head = doc.querySelector(`#${id} .section-head`);
    out[id] = { title: textOf(head.querySelector("h2")), text: textOf(head.querySelector("p")) };
  }
  return out;
}

export function readTarifs(doc) {
  const groups = [...doc.querySelectorAll("#tarifs-content .offer-sub")].map((h) => {
    const grid = h.nextElementSibling;
    const note = grid.nextElementSibling;
    const cards = [...grid.querySelectorAll(".price-card")];
    const btn = cards[0].querySelector("a.btn");
    return {
      title: textOf(h),
      button: textOf(btn),
      // « Abonnement Entretien » moins « Entretien » = préfixe « Abonnement »
      prefix: btn.dataset.projet.slice(0, -textOf(cards[0].querySelector("h4")).length).trim(),
      plans: cards.map((c) => {
        const period = textOf(c.querySelector(".price-amount small"));
        const amount = textOf(c.querySelector(".price-amount"));
        return {
          name: textOf(c.querySelector("h4")),
          subtitle: textOf(c.querySelector(".price-for")),
          price: (period ? amount.slice(0, -period.length) : amount).trim(),
          period,
          features: [...c.querySelectorAll("li")].map(textOf),
          star: c.classList.contains("is-star"),
          badge: textOf(c.querySelector(".price-badge")),
        };
      }),
      note: note?.matches(".price-notes") ? textOf(note) : "",
    };
  });
  const names = groups.flatMap((g) => g.plans.map((p) => projectLabel(g, p)));
  const extras = [...doc.querySelectorAll("#devis-projet option")]
    .filter((o) => o.value && o.value !== OTHER_PROJECT && !names.includes(o.value))
    .map((o) => o.value);
  return { groups, extras };
}

export function readLegal(doc) {
  const legal = {};
  let part, section;
  for (const el of doc.getElementById("legal-content").children) {
    if (el.tagName === "H1") {
      legal[el.id] = part = { title: textOf(el), sections: [] };
      section = null;
    } else if (el.tagName === "H2") {
      part.sections.push((section = { title: textOf(el), text: "" }));
    } else {
      if (!section) part.sections.push((section = { title: "", text: "" }));
      // Une liste suit directement la phrase qui l'introduit
      section.text += (section.text ? (el.tagName === "UL" ? "\n" : "\n\n") : "") + textOf(el);
    }
  }
  return legal;
}
