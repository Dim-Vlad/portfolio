/* =========================================================
   Espace privé : édition des contenus du site
   (accueil, sections, tarifs, contact, mentions légales)
   Chaque éditeur est décrit par une liste de champs ; la fenêtre
   est construite à partir de cette description.
   ========================================================= */
import { fetchSettings, saveSetting, uploadImage } from "./supabase-client.js";
import { esc, projectLabel, readContact, readHero, readLegal, readSections, readTarifs } from "./content.js";

const cfg = window.PORTFOLIO_CONFIG || {};
const $ = (id) => document.getElementById(id);

/* ---------- Description des éditeurs ---------- */
const text = (key, label, o = {}) => ({ key, label, type: "text", ...o });
const area = (key, label, o = {}) => ({ key, label, type: "area", ...o });
const lines = (key, label, o = {}) => ({ key, label, type: "lines", ...o });
const check = (key, label) => ({ key, label, type: "check" });
const url = (key, label) => text(key, label, { input: "url", placeholder: "https://…", pattern: "https?://.+" });
const items = (key, label, o) => ({ key, label, type: "items", ...o });
// key null : simple regroupement visuel, les champs restent au niveau du parent
const group = (key, label, icon, fields, hint = "") => ({ key, label, icon, fields, hint, type: "group" });

const FORMAT = "Ligne vide = nouveau paragraphe · « - » en début de ligne = liste · **texte** = gras. Les adresses web, emails et téléphones deviennent cliquables.";

const sectionFields = [
  text("title", "Titre", { required: true }),
  area("text", "Texte d'introduction"),
];

const legalPart = (key, label, icon) =>
  group(key, label, icon, [
    text("title", "Titre principal", { required: true }),
    items("sections", "Rubriques", {
      titleKey: "title", untitled: "Introduction (sans titre)", addLabel: "Ajouter une rubrique", one: "rubrique",
      fields: [
        text("title", "Titre de la rubrique", { hint: "Laissez vide pour un texte sans titre." }),
        area("text", "Texte", { required: true, hint: FORMAT }),
      ],
    }),
  ]);

const EDITORS = {
  hero: {
    title: "Accueil",
    page: "index.html",
    read: (doc) => readHero(doc, cfg),
    fields: [
      group(null, "Disponibilité", "🟢", [
        check("available", "Afficher la pastille de disponibilité"),
        text("availability", "Texte de la pastille"),
      ]),
      group(null, "Présentation", "👋", [
        text("hello", "Formule d'accueil"),
        text("name", "Nom", { required: true }),
        area("tagline", "Phrase d'accroche"),
        text("role", "Métier"),
      ]),
      group(null, "Boutons et chiffres", "🔢", [
        text("cta1", "Bouton vers le devis", { required: true, half: true }),
        text("cta2", "Bouton vers les projets", { required: true, half: true }),
        text("statProjects", "Libellé du nombre de projets", { half: true }),
        text("statCats", "Libellé du nombre de domaines", { half: true }),
        text("statValue", "Chiffre libre", { half: true, placeholder: "100%" }),
        text("statLabel", "Libellé du chiffre libre", { half: true }),
      ], "Le nombre de projets et de domaines est calculé automatiquement."),
    ],
  },
  sections: {
    title: "Titres et photo",
    page: "index.html",
    read: readSections,
    fields: [
      group(null, "Photo de présentation", "📷", [{ key: "portrait", label: "Image", type: "image" }], "Format portrait conseillé (3:4)."),
      group("apropos", "À propos", "🙂", sectionFields),
      group("projets", "Projets", "🗂️", sectionFields),
      group("tarifs", "Tarifs", "💶", sectionFields),
      group("devis", "Demande de devis", "✉️", sectionFields),
    ],
  },
  tarifs: {
    title: "Tarifs",
    page: "index.html",
    read: readTarifs,
    check: duplicatePlan,
    fields: [
      items("groups", "Catégories", {
        titleKey: "title", untitled: "Nouvelle catégorie", addLabel: "Ajouter une catégorie", one: "catégorie", open: true,
        fields: [
          text("title", "Nom de la catégorie", { required: true }),
          text("button", "Texte des boutons", { half: true, placeholder: "Demander un devis" }),
          text("prefix", "Préfixe dans le devis", { half: true, max: 18, hint: "Ex. « Abonnement » donne « Abonnement Gestion »." }),
          items("plans", "Formules", {
            titleKey: "name", sideKey: "price", untitled: "Nouvelle formule", addLabel: "Ajouter une formule", one: "formule",
            fields: [
              text("name", "Nom", { required: true, max: 40 }),
              text("subtitle", "Pour qui ?"),
              text("price", "Prix", { required: true, half: true, placeholder: "350 €" }),
              text("period", "Période", { half: true, placeholder: "/ mois" }),
              lines("features", "Ce qui est inclus", { hint: "Une ligne par élément." }),
              check("star", "Mettre en avant cette formule"),
              text("badge", "Badge de mise en avant", { placeholder: "Recommandé", hint: "Affiché seulement si la formule est mise en avant." }),
            ],
          }),
          area("note", "Note sous les formules", { hint: "**texte** = gras. Laissez vide pour ne rien afficher." }),
        ],
      }),
      lines("extras", "Autres choix du formulaire de devis", { max: 60, hint: "Un par ligne, en plus des formules ci-dessus." }),
    ],
  },
  contact: {
    title: "Contact et réseaux",
    read: () => readContact(cfg),
    fields: [
      group(null, "Coordonnées", "📇", [
        text("email", "Email affiché", { input: "email", required: true, hint: "Ne change pas l'adresse qui reçoit les demandes de devis : elle se règle dans devis.php." }),
        text("phone", "Téléphone", { input: "tel", half: true }),
        text("location", "Localisation", { half: true }),
      ], "Un champ laissé vide est masqué sur le site."),
      group(null, "Liens", "🔗", [
        url("linkedin", "LinkedIn"),
        url("github", "GitHub"),
        url("reddit", "Reddit"),
        url("vcard", "Carte de visite (vCard)"),
      ]),
    ],
  },
  legal: {
    title: "Mentions légales",
    page: "mentions-legales.html",
    read: readLegal,
    fields: [
      legalPart("mentions", "Mentions légales", "⚖️"),
      legalPart("confidentialite", "Politique de confidentialité", "🔒"),
    ],
  },
};

/* Deux formules de même nom seraient impossibles à distinguer dans une demande de devis */
function duplicatePlan(t) {
  const names = t.groups.flatMap((g) => g.plans.map((p) => projectLabel(g, p)));
  const twice = names.find((n, i) => names.indexOf(n) !== i);
  return twice ? `Deux formules s'appellent « ${twice} » : renommez-en une.` : "";
}

/* Une catégorie sans aucune formule ne doit pas partir en ligne */
function emptyList(fields, data) {
  for (const f of fields) {
    const v = f.key ? data[f.key] : data;
    let problem = "";
    if (f.type === "group") problem = emptyList(f.fields, v);
    if (f.type === "items") {
      if (!v.length) problem = `Ajoutez au moins une ${f.one}${data.title ? ` dans « ${data.title} »` : ""}.`;
      for (const it of v) problem = problem || emptyList(f.fields, it);
    }
    if (problem) return problem;
  }
  return "";
}

/* ---------- Construction du formulaire ----------
   Chaque champ est un élément marqué data-f, avec sa description (_field)
   et une fonction qui relit sa valeur (_get). */
let uid = 0;
let autosize = () => {};
let toast = () => {};

function build(fields, data, root) {
  let row = null; // deux champs « half » de suite partagent une ligne
  for (const f of fields) {
    const el = BUILDERS[f.type](f, f.key ? data?.[f.key] : data);
    el.dataset.f = "";
    el._field = f;
    if (!f.half) {
      row = null;
      root.append(el);
    } else if (row) {
      row.append(el);
      row = null;
    } else {
      row = document.createElement("div");
      row.className = "field-row";
      row.append(el);
      root.append(row);
    }
  }
}

function fieldEl(f, control, value) {
  const el = document.createElement("div");
  el.className = "field";
  control.id = `s-${++uid}`;
  control.value = value ?? "";
  if (f.required) control.required = true;
  if (f.placeholder) control.placeholder = f.placeholder;
  if (f.max && f.type === "text") control.maxLength = f.max;
  el.innerHTML = `<label for="${control.id}">${esc(f.label)}${f.required ? " *" : ""}</label>`;
  el.append(control);
  if (f.hint) el.insertAdjacentHTML("beforeend", `<div class="hint">${esc(f.hint)}</div>`);
  el._get = () => control.value.trim();
  return el;
}

const BUILDERS = {
  text(f, v) {
    const input = document.createElement("input");
    input.type = f.input || "text";
    if (f.pattern) {
      input.pattern = f.pattern;
      input.title = "Une adresse commençant par https://";
    }
    return fieldEl(f, input, v);
  },

  area(f, v) {
    return fieldEl(f, document.createElement("textarea"), v);
  },

  lines(f, v) {
    const ta = document.createElement("textarea");
    const el = fieldEl(f, ta, (v || []).join("\n"));
    el._get = () => ta.value.split("\n").map((l) => l.trim().slice(0, f.max)).filter(Boolean);
    return el;
  },

  check(f, v) {
    const id = `s-${++uid}`;
    const el = document.createElement("div");
    el.className = "field check";
    el.innerHTML = `<input type="checkbox" id="${id}" /><label for="${id}" style="margin:0">${esc(f.label)}</label>`;
    const box = el.firstElementChild;
    box.checked = !!v;
    el._get = () => box.checked;
    return el;
  },

  image(f, v) {
    const input = document.createElement("input");
    const el = fieldEl(f, input, v);
    el.insertAdjacentHTML("beforeend", `<div class="image-edit">
        <img alt="" />
        <button type="button" class="btn btn-ghost">Téléverser une image</button>
        <input type="file" accept="image/*" hidden />
      </div>`);
    const [img, btn, file] = el.querySelector(".image-edit").children;
    const preview = () => {
      img.hidden = !input.value.trim();
      img.src = input.value.trim();
    };
    preview();
    input.addEventListener("input", preview);
    btn.addEventListener("click", () => file.click());
    file.addEventListener("change", async () => {
      if (!file.files[0]) return;
      btn.disabled = $("site-save").disabled = true;
      btn.textContent = "Envoi…";
      try {
        input.value = await uploadImage(file.files[0], "site");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      } catch (e) {
        toast(e.message || "Échec de l'envoi", "error");
      } finally {
        btn.disabled = $("site-save").disabled = false;
        btn.textContent = "Téléverser une image";
        file.value = "";
      }
    });
    return el;
  },

  group(f, v) {
    const el = document.createElement("section");
    el.className = "form-section";
    el.innerHTML = `<header class="form-section-head"><span class="fs-ico">${f.icon}</span>
      <div><h4>${esc(f.label)}</h4>${f.hint ? `<p>${esc(f.hint)}</p>` : ""}</div></header>`;
    build(f.fields, v, el);
    el._get = () => collect(el);
    return el;
  },

  items(f, v) {
    const el = document.createElement("div");
    el.className = "items-edit";
    el.innerHTML = `<h4 class="items-title">${esc(f.label)}</h4><div class="items-list"></div>
      <button type="button" class="btn btn-ghost">+ ${esc(f.addLabel)}</button>`;
    const list = el.querySelector(".items-list");
    (v || []).forEach((d) => list.append(itemEl(f, d)));
    el.lastElementChild.addEventListener("click", () => {
      const item = itemEl(f, {});
      item.open = true;
      list.append(item);
      touched = true;
      item.querySelector("input, textarea").focus();
    });
    el._get = () => [...list.children].map(collect);
    return el;
  },
};

/* Un élément repliable : catégorie, formule ou rubrique */
function itemEl(f, data) {
  const el = document.createElement("details");
  el.className = "item-edit";
  el.open = !!f.open;
  el.innerHTML = `<summary>
      <span class="item-name"></span><span class="item-side"></span>
      <span class="item-tools">
        <button type="button" data-do="up" aria-label="Monter" title="Monter">↑</button>
        <button type="button" data-do="down" aria-label="Descendre" title="Descendre">↓</button>
        <button type="button" data-do="del" class="is-danger" aria-label="Supprimer" title="Supprimer">✕</button>
      </span>
    </summary><div class="item-body"></div>`;
  const name = el.querySelector(".item-name");
  const body = el.querySelector(".item-body");
  build(f.fields, data, body);

  const refresh = () => {
    const d = collect(el);
    name.textContent = d[f.titleKey] || f.untitled;
    el.querySelector(".item-side").textContent = f.sideKey ? d[f.sideKey] : "";
  };
  refresh();
  body.addEventListener("input", refresh);
  el.addEventListener("toggle", () => el.open && autosize(el));

  el.querySelector("summary").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-do]");
    if (!btn) return;
    e.preventDefault(); // ne replie pas l'élément
    if (btn.dataset.do === "del") {
      if (!confirm(`Supprimer « ${name.textContent} » ?`)) return;
      el.remove();
    } else {
      if (btn.dataset.do === "up") el.previousElementSibling?.before(el);
      else el.nextElementSibling?.after(el);
      btn.focus();
    }
    touched = true;
  });
  return el;
}

/* Relit les champs de « root », sans entrer dans ceux des sous-éléments */
function collect(root) {
  const OWNER = "[data-f], .item-edit, #site-body";
  const out = {};
  for (const el of root.querySelectorAll("[data-f]")) {
    if (el.parentElement.closest(OWNER) !== root) continue;
    if (el._field.key) out[el._field.key] = el._get();
    else Object.assign(out, el._get());
  }
  return out;
}

/* ---------- Fenêtre ---------- */
let current = null; // clé de l'éditeur ouvert
let touched = false; // modifications non enregistrées

/* Contenu d'origine, tant que rien n'a été enregistré */
async function original(ed) {
  if (!ed.page) return ed.read();
  const res = await fetch(ed.page, { cache: "no-store" });
  if (!res.ok) throw new Error(`${ed.page} introuvable`);
  return ed.read(new DOMParser().parseFromString(await res.text(), "text/html"));
}

async function open(key) {
  const ed = EDITORS[key];
  let data;
  try {
    data = (await fetchSettings())[key] || (await original(ed));
  } catch (e) {
    // On n'ouvre pas : enregistrer écraserait le contenu en ligne
    toast("Impossible de charger ce contenu : " + (e.message || "erreur réseau"), "error");
    return;
  }
  current = key;
  touched = false;
  $("site-title").textContent = ed.title;
  const body = $("site-body");
  body.innerHTML = "";
  build(ed.fields, data, body);
  $("site-modal").classList.add("open");
  body.scrollTop = 0;
  autosize(body);
}

function close() {
  if (touched && !confirm("Fermer sans enregistrer vos modifications ?")) return;
  touched = false;
  $("site-modal").classList.remove("open");
}

async function submit(e) {
  e.preventDefault();
  const ed = EDITORS[current];

  // Un champ en erreur peut être dans un élément replié : on le déplie d'abord
  const bad = $("site-body").querySelector("input:invalid, textarea:invalid");
  if (bad) {
    for (let d = bad.closest("details"); d; d = d.parentElement.closest("details")) d.open = true;
    bad.reportValidity();
    return;
  }
  const data = collect($("site-body"));
  const problem = emptyList(ed.fields, data) || ed.check?.(data);
  if (problem) return toast(problem, "error");

  const btn = $("site-save");
  btn.disabled = true;
  btn.textContent = "Enregistrement…";
  try {
    await saveSetting(current, data);
    touched = false;
    close();
    toast(`${ed.title} : modifications en ligne`, "success");
  } catch (err) {
    toast(err.message || "Erreur d'enregistrement", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Enregistrer";
  }
}

export function setupSiteEditors(tools) {
  ({ toast, autosize } = tools);
  document.querySelectorAll("[data-editor]").forEach((b) =>
    b.addEventListener("click", async () => {
      b.disabled = true;
      await open(b.dataset.editor);
      b.disabled = false;
    })
  );
  $("site-form").addEventListener("input", () => { touched = true; });
  $("site-form").addEventListener("submit", submit);
  $("site-close").addEventListener("click", close);
  $("site-cancel").addEventListener("click", close);
  $("site-modal").addEventListener("mousedown", (e) => { if (e.target === $("site-modal")) close(); });
  window.addEventListener("beforeunload", (e) => { if (touched) e.preventDefault(); });
}
