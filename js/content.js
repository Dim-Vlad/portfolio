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

/* Lien dont le texte diffère de l'adresse : [texte](adresse) */
const MDLINK = /(\[[^\]\n]+\]\([^()\s]+\))/;
const AUTOLINK = new RegExp(`^${LINK.source}$`);

function safeHref(href) {
  return /^(https?:|mailto:|tel:|#|[\w-]+\.html\b)/i.test(href) ? href : "#";
}

/* Écriture d'un lien de la page : les adresses, emails et téléphones visibles redeviennent des liens tout seuls */
export function linkMarkup(text, href) {
  const t = text.trim();
  if (!t || !href || AUTOLINK.test(t)) return text;
  return `[${t}](${href})`;
}

export function inline(text) {
  return String(text ?? "").trim()
    .split(MDLINK).map((part, j) => {
      if (j % 2) {
        const [, t, href] = part.match(/^\[(.+)\]\((.+)\)$/);
        return `<a href="${esc(safeHref(href))}">${esc(t)}</a>`;
      }
      return part.split(LINK).map((t, i) => (i % 2 ? link(t) : esc(t))).join("");
    }).join("")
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

/* Nom du titre d'accueil : la partie avant la première virgule */
export function nameOnly(text) {
  return String(text || "").split(",")[0].trim();
}

/* Titre d'accueil : seul le nom prend la police manuscrite en dégradé, la suite reste normale */
export function renderHeadline(el, text) {
  if (!el || !text) return;
  const name = nameOnly(text);
  const grad = Object.assign(document.createElement("span"), { className: "grad", textContent: name });
  el.replaceChildren(grad, String(text).trim().slice(name.length));
}

/* ---------- Coordonnées et identité : complètent config.js ---------- */
export function applyConfig(cfg, { hero, contact } = {}) {
  // « Dimitri Garrigues, développeur web à Toulon » : le titre garde la phrase entière,
  // l'en-tête, le pied de page et la fenêtre contact n'affichent que le nom (avant la virgule)
  if (hero) Object.assign(cfg, {
    OWNER_HEADLINE: hero.name, OWNER_NAME: nameOnly(hero.name), OWNER_TAGLINE: hero.tagline,
  });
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

/* ---------- Mode édition (espace privé) ----------
   Dans l'aperçu de l'espace privé, chaque texte porte son chemin dans les
   données (data-edit) pour être modifié sur place, et chaque bloc
   sélectionnable porte data-sel. Hors édition, rien de tout cela n'est écrit. */
function ed(edit, path, ph, mode = "") {
  if (!edit) return "";
  return ` data-edit="${esc(path)}" data-ph="${esc(ph)}"${mode ? ` data-mode="${mode}"` : ""}`;
}
function sel(edit, value) {
  return edit ? ` data-sel="${esc(value)}"` : "";
}

/* ---------- Tarifs ----------
   { groups: [{ title, note, plans: [{ name, subtitle, price, period, features,
     star, badge, button, projet }] }], choices: [liste « Votre projet » du devis] }
   L'ancien format (préfixe et texte de bouton par catégorie, « extras ») reste lu. */
export function projectLabel(group, plan) {
  return plan.projet || [group.prefix, plan.name].filter(Boolean).join(" ");
}

export function devisChoices(tarifs) {
  if (Array.isArray(tarifs.choices)) return tarifs.choices;
  const names = [
    ...tarifs.groups.flatMap((g) => (g.plans || []).map((p) => projectLabel(g, p))),
    ...(tarifs.extras || []),
    OTHER_PROJECT,
  ];
  return [...new Set(names)];
}

export function renderTarifs(tarifs, edit = false) {
  if (!tarifs?.groups) return;
  document.getElementById("tarifs-content").innerHTML = tarifs.groups.map((g, i) => groupHTML(g, i, edit)).join("");

  // Liste « Votre projet » du formulaire de devis
  const select = document.getElementById("devis-projet");
  const current = select.value;
  const names = devisChoices(tarifs);
  select.innerHTML = `<option value="">Choisir…</option>` + names.map((n) => `<option>${esc(n)}</option>`).join("");
  if (names.includes(current)) select.value = current;
}

function groupHTML(g, i, edit) {
  const at = `tarifs.groups.${i}`;
  const note = g.note || edit
    ? `<p class="price-notes"${ed(edit, `${at}.note`, "Note sous les formules (facultatif)", "inline")}>${inline(g.note)}</p>`
    : "";
  return `<div class="price-group"${sel(edit, `group:${i}`)}>
    <h3 class="offer-sub"${ed(edit, `${at}.title`, "Nom de la catégorie")}>${esc(g.title)}</h3>
    <div class="price-grid">${(g.plans || []).map((p, j) => planHTML(g, p, `${at}.plans.${j}`, `plan:${i}.${j}`, edit)).join("")}</div>
    ${note}
  </div>`;
}

function planHTML(g, p, at, id, edit) {
  const features = p.features?.length || !edit ? p.features || [] : [""];
  const amount = p.price || p.period || edit
    ? `<p class="price-amount"><span${ed(edit, `${at}.price`, "Prix")}>${esc(p.price)}</span>${p.period || edit ? ` <small${ed(edit, `${at}.period`, "précision")}>${esc(p.period)}</small>` : ""}</p>`
    : "";
  return `<article class="price-card${p.star ? " is-star" : ""}"${sel(edit, id)}>
    ${p.star && (p.badge || edit) ? `<span class="price-badge"${ed(edit, `${at}.badge`, "Badge")}>${esc(p.badge)}</span>` : ""}
    <h4${ed(edit, `${at}.name`, "Nom de la formule")}>${esc(p.name)}</h4>
    <p class="price-for"${ed(edit, `${at}.subtitle`, "Pour qui ?")}>${esc(p.subtitle)}</p>
    ${amount}
    <ul>${features.map((f, k) => `<li${ed(edit, `${at}.features.${k}`, "Ce qui est inclus", "item")}>${esc(f)}</li>`).join("")}</ul>
    <a class="btn ${p.star ? "btn-primary" : "btn-ghost"}" href="#devis" data-projet="${esc(projectLabel(g, p))}"${ed(edit, `${at}.button`, "Texte du bouton")}>${esc(p.button || g.button || "Demander un devis")}</a>
  </article>`;
}

/* ---------- À propos et parcours ---------- */
export const DEFAULT_BADGES = ["Autodidacte", "Applications web", "Sites sur mesure", "Outils métier", "Flutter / Mobile"];

/* « Comment je travaille » : un point = une carte. L'ancien format (une liste « - … »
   dans un seul paragraphe) est découpé en un point par élément de liste. */
function splitPoints(paragraphs) {
  return paragraphs.flatMap((p) => String(p).trim().startsWith("- ")
    ? p.split(/(?:^|\n|(?<=[.!?…]))\s*-\s+/).map((t) => t.trim()).filter(Boolean)
    : [p]);
}

/* « Intitulé : description » → intitulé en gras sur sa ligne (les « : » restent dans le texte) */
function pointHTML(text) {
  const m = String(text).match(/^([^:\n]{1,48}?)\s*:\s+([\s\S]+)$/);
  if (!m) return esc(text).replace(/\n/g, "<br>");
  return `<strong class="how-label">${esc(m[1])}<span class="how-colon"> :</span></strong> ${esc(m[2]).replace(/\n/g, "<br>")}`;
}

/* Contenu enregistré, ou celui de config.js tant que rien n'est enregistré */
export function aboutData(settings, cfg) {
  const about = settings.about || {};
  const parcours = settings.parcours || {};
  const pick = (v, fallback) => (Array.isArray(v) && v.length ? v : fallback || []);
  return {
    about: {
      title: about.title ?? "Comment je travaille",
      paragraphs: splitPoints(pick(about.paragraphs, cfg.OWNER_ABOUT)),
      badges: pick(about.badges, DEFAULT_BADGES),
    },
    parcours: {
      title: parcours.title ?? "Parcours",
      text: parcours.text ?? cfg.OWNER_PARCOURS ?? "",
      facts: pick(parcours.facts, cfg.OWNER_FACTS),
    },
  };
}

export function renderAbout({ about, parcours }, edit = false) {
  const textEl = document.getElementById("about-text");
  const paragraphs = about.paragraphs.length || !edit ? about.paragraphs : [""];
  const badges = about.badges.length || !edit ? about.badges : [""];
  if (textEl) {
    textEl.innerHTML =
      (about.title || edit ? `<h3 class="how-title"${ed(edit, "about.title", "Titre (ex. Comment je travaille)")}>${esc(about.title)}</h3>` : "") +
      `<div class="how-grid">${paragraphs.map((p, i) =>
        `<p class="how-card"${ed(edit, `about.paragraphs.${i}`, "Intitulé : description", "para")}>${pointHTML(p)}</p>`).join("")}</div>` +
      (badges.length
        ? `<div class="badges">${badges.map((b, i) => `<span class="badge"${ed(edit, `about.badges.${i}`, "Compétence", "item")}>${esc(b)}</span>`).join("")}</div>`
        : "");
  }
  // Titre et texte libre de la carte « Parcours » (paragraphes séparés par une ligne vide)
  const headEl = document.getElementById("about-parcours");
  if (headEl) {
    headEl.innerHTML = `<h3${ed(edit, "parcours.title", "Titre de la carte")}>${esc(parcours.title)}</h3>` +
      (parcours.text.trim() || edit
        ? `<div class="about-story-text"${ed(edit, "parcours.text", "Votre parcours en quelques paragraphes", "rich")}>${rich(parcours.text)}</div>`
        : "");
  }
  const factsEl = document.getElementById("about-facts");
  if (factsEl) {
    factsEl.innerHTML = parcours.facts.map((f, i) => `<div class="fact">
        <span class="fact-ico"${ed(edit, `parcours.facts.${i}.icon`, "•")}>${esc(edit ? f.icon : f.icon || "•")}</span>
        <div><div class="fact-label"${ed(edit, `parcours.facts.${i}.label`, "Intitulé")}>${esc(f.label)}</div>
        <div class="fact-value"${ed(edit, `parcours.facts.${i}.value`, "Valeur")}>${esc(f.value)}</div></div>
      </div>`).join("");
  }
}

/* ---------- Mentions légales ---------- */
/* Pages légales (mentions, confidentialité, CGV) : une page = { title, updated, sections } */
export const LEGAL_PAGES = { mentions: "Mentions légales", confidentialite: "Confidentialité", cgv: "CGV", retractation: "Rétractation" };

export function legalHTML(id, part, edit = false) {
  const head = `<h1${ed(edit, `legaux.${id}.title`, "Titre")}>${esc(part.title)}</h1>` +
    (part.updated || edit
      ? `<p class="updated"${ed(edit, `legaux.${id}.updated`, "Date de mise à jour (facultatif)")}>${esc(part.updated)}</p>`
      : "");
  if (!edit)
    return head + part.sections.map((s) => (s.title ? `<h2>${esc(s.title)}</h2>` : "") + rich(s.text)).join("");
  return `<div${sel(true, `legalpart:${id}`)}>${head}</div>` +
    part.sections.map((s, i) => `<div class="legal-rub"${sel(true, `legal:${id}.${i}`)}>
      <h2${ed(true, `legaux.${id}.sections.${i}.title`, "Titre de la rubrique (facultatif)")}>${esc(s.title)}</h2>
      <div${ed(true, `legaux.${id}.sections.${i}.text`, "Texte de la rubrique", "rich")}>${rich(s.text)}</div>
    </div>`).join("");
}

/* ---------- Lecture du contenu d'origine (espace privé) ---------- */
function toText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.data.replace(/[ \t\r\n]+/g, " ");
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  if (node.tagName === "BR") return "\n";
  const t = [...node.childNodes].map(toText).join("");
  if (node.tagName === "A") return linkMarkup(t, node.getAttribute("href"));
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
  const out = { portrait: doc.querySelector(".about-portrait")?.getAttribute("src") || "img/portrait.jpeg" };
  for (const id of SECTIONS) {
    const head = doc.querySelector(`#${id} .section-head`);
    out[id] = { title: textOf(head?.querySelector("h2")), text: textOf(head?.querySelector("p")) };
  }
  return out;
}

export function readTarifs(doc) {
  const groups = [...doc.querySelectorAll("#tarifs-content .offer-sub")].map((h) => {
    const grid = h.nextElementSibling;
    const note = grid.nextElementSibling;
    return {
      title: textOf(h),
      plans: [...grid.querySelectorAll(".price-card")].map((c) => {
        const small = c.querySelector(".price-amount small");
        const amount = c.querySelector(".price-amount")?.cloneNode(true);
        amount?.querySelector("small")?.remove();
        const btn = c.querySelector("a.btn");
        return {
          name: textOf(c.querySelector("h4")),
          subtitle: textOf(c.querySelector(".price-for")),
          price: textOf(amount),
          period: textOf(small),
          features: [...c.querySelectorAll("li")].map(textOf),
          star: c.classList.contains("is-star"),
          badge: textOf(c.querySelector(".price-badge")),
          button: textOf(btn),
          projet: btn?.dataset.projet || "",
        };
      }),
      note: note?.matches(".price-notes") ? textOf(note) : "",
    };
  });
  const choices = [...doc.querySelectorAll("#devis-projet option")].map((o) => o.value).filter(Boolean);
  return { groups, choices };
}

export function readLegal(doc) {
  const part = { title: "", updated: "", sections: [] };
  let section = null;
  for (const el of doc.getElementById("legal-content")?.children || []) {
    if (el.tagName === "H1") {
      part.title = textOf(el);
    } else if (el.matches("p.updated")) {
      part.updated = textOf(el);
    } else if (el.tagName === "H2") {
      part.sections.push((section = { title: textOf(el), text: "" }));
    } else {
      if (!section) part.sections.push((section = { title: "", text: "" }));
      // Blocs séparés par une ligne vide, comme les relit l'aperçu modifiable
      section.text += (section.text ? "\n\n" : "") + textOf(el);
    }
  }
  return part;
}
