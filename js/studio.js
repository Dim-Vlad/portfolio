/* =========================================================
   Espace privé : modification du site sur place
   L'aperçu (iframe) affiche la vraie page en mode édition
   (js/edition.js) : on y modifie les textes directement.
   Le panneau de droite montre les réglages du bloc sélectionné.
   Rien n'est en ligne avant « Publier » ; d'ici là, les
   modifications sont gardées sur cet appareil (brouillon).
   ========================================================= */
import { fetchSettings, saveSetting, uploadImage } from "./supabase-client.js";
import {
  LEGAL_PAGES, OTHER_PROJECT, aboutData, devisChoices, projectLabel,
  readContact, readHero, readLegal, readSections, readTarifs,
} from "./content.js?v=11";

const cfg = window.PORTFOLIO_CONFIG || {};
// « legaux » : mentions légales, confidentialité et CGV (l'ancien réglage « legal » n'est plus utilisé)
const KEYS = ["hero", "sections", "about", "parcours", "tarifs", "contact", "legaux"];
const LEGAL_IDS = Object.keys(LEGAL_PAGES);
// Adresses des pages du site, à partir de ce fichier (js/) : elles ne dépendent pas
// de l'adresse sous laquelle l'espace privé est ouvert
const PAGES = {
  index: new URL("../index.html", import.meta.url).href,
  mentions: new URL("../mentions-legales.html", import.meta.url).href,
  confidentialite: new URL("../confidentialite.html", import.meta.url).href,
  cgv: new URL("../cgv.html", import.meta.url).href,
  retractation: new URL("../retractation.html", import.meta.url).href,
};
// Élément propre à chaque page : sert à vérifier que la bonne page a été lue
const MARKS = {
  index: "#tarifs-content",
  ...Object.fromEntries(LEGAL_IDS.map((id) => [id, `#legal-content[data-legal="${id}"]`])),
};
const DRAFT = "dg-studio-brouillon";
const $ = (id) => document.getElementById(id);
const clone = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

let toast = () => {};
let state = null; // contenu en cours de modification
let base = null; // contenu en ligne
let api = null; // aperçu prêt
let page = "index";
let selected = null;
let pending = null; // à faire quand l'aperçu sera prêt : { reveal, sel }

/* ---------- Petit outil de construction du panneau ---------- */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else if (k in el && k !== "list") el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}
const btn = (label, onclick, cls = "btn btn-ghost", props = {}) => h("button", { type: "button", class: cls, onclick, ...props }, label);
const hint = (text) => h("p", { class: "st-hint" }, text);
const heading = (title, sub) => [h("h3", { class: "st-title" }, title), sub ? h("p", { class: "st-sub" }, sub) : null];

/* ---------- Données ---------- */
function get(path, obj = state) {
  return path.split(".").reduce((o, k) => o?.[k], obj);
}
function put(path, value) {
  const keys = path.split(".");
  let o = state;
  keys.slice(0, -1).forEach((k, i) => {
    if (o[k] == null) o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
    o = o[k];
  });
  o[keys.at(-1)] = value;
}
const parentPath = (path) => path.split(".").slice(0, -1).join(".");
const lastIndex = (path) => +path.split(".").at(-1);

const plan = (g, p) => state.tarifs.groups[g].plans[p];
const allPlans = () => state.tarifs.groups.flatMap((g) => g.plans);
const usage = (choice) => allPlans().filter((p) => p.projet === choice);

/* Un nouveau choix du formulaire de devis se place avant « Autre » */
function addChoice(name) {
  const list = state.tarifs.choices;
  let n = name, i = 2;
  while (list.includes(n)) n = `${name} ${i++}`;
  const other = list.indexOf(OTHER_PROJECT);
  list.splice(other < 0 ? list.length : other, 0, n);
  return n;
}

/* Ancien format des tarifs : un préfixe et un texte de bouton par catégorie */
function normalizeTarifs(t) {
  return {
    choices: [...devisChoices(t)],
    groups: t.groups.map((g) => ({
      title: g.title || "",
      note: g.note || "",
      plans: (g.plans || []).map((p) => ({
        name: p.name || "", subtitle: p.subtitle || "", price: p.price || "", period: p.period || "",
        features: p.features || [], star: !!p.star, badge: p.badge || "",
        button: p.button || g.button || "Demander un devis", projet: projectLabel(g, p),
      })),
    })),
  };
}

async function loadContent() {
  const [settings, index, ...legalDocs] = await Promise.all([fetchSettings(), page$("index"), ...LEGAL_IDS.map(page$)]);
  const about = aboutData(settings, cfg);
  // Une page jamais publiée depuis l'espace privé se lit dans son fichier HTML
  const legaux = Object.fromEntries(LEGAL_IDS.map((id, i) => [id, settings.legaux?.[id] || readLegal(legalDocs[i])]));
  return {
    hero: settings.hero || readHero(index, cfg),
    sections: settings.sections || readSections(index),
    about: about.about,
    parcours: about.parcours,
    tarifs: settings.tarifs ? normalizeTarifs(settings.tarifs) : readTarifs(index),
    contact: settings.contact || readContact(cfg),
    legaux,
  };
}
async function page$(name) {
  const res = await fetch(PAGES[name], { cache: "no-store" });
  if (!res.ok) throw new Error(`${PAGES[name]} introuvable (erreur ${res.status})`);
  const doc = new DOMParser().parseFromString(await res.text(), "text/html");
  if (!doc.querySelector(MARKS[name])) throw new Error(`${res.url} n'est pas la page attendue`);
  return doc;
}

/* ---------- Échanges avec l'aperçu (appelés par js/edition.js) ---------- */
window.dgStudio = {
  ready(frameApi, name) {
    if (name !== page) return;
    api = frameApi;
    api.render(state, { sel: null });
    const todo = pending;
    pending = null;
    if (todo?.reveal) api.reveal(todo.reveal);
    select(todo?.sel ?? null);
  },

  // Saisie d'un texte dans l'aperçu
  set(path, value) {
    const m = path.match(/^tarifs\.groups\.(\d+)\.plans\.(\d+)\.name$/);
    if (m) renamePlan(plan(m[1], m[2]), value);
    put(path, value);
    changed();
    refreshTitle();
  },

  // Entrée dans une liste : nouvel élément
  insertItem(path, value) {
    const list = get(parentPath(path));
    list.splice(lastIndex(path), 0, value);
    update({ focus: path });
  },

  // Retour arrière dans un élément vide : on le retire
  removeItem(path) {
    const list = get(parentPath(path));
    const i = lastIndex(path);
    if (list.length <= 1) return;
    list.splice(i, 1);
    update({ focus: `${parentPath(path)}.${Math.max(i - 1, 0)}` });
  },

  select(value) {
    select(value, false);
  },
};

/* Le choix du devis propre à une formule suit son nom */
function renamePlan(p, name) {
  if (p.projet !== p.name || usage(p.projet).length !== 1) return;
  const list = state.tarifs.choices;
  const i = list.indexOf(p.projet);
  if (i >= 0) list[i] = name;
  p.projet = name;
}

/* ---------- Mise à jour ---------- */
function update(opts = {}) {
  api?.render(state, { sel: selected, ...opts });
  changed();
  renderPanel();
}

function dirty() {
  return KEYS.some((k) => !same(clean(state)[k], base[k]));
}

function changed() {
  const d = dirty();
  $("st-status").textContent = d ? "Modifications non publiées" : "Tout est en ligne";
  $("st-status").classList.toggle("is-dirty", d);
  $("st-publish").disabled = !d;
  $("st-revert").disabled = !d;
  if (d) localStorage.setItem(DRAFT, JSON.stringify({ state, at: Date.now() }));
  else localStorage.removeItem(DRAFT);
}

/* Contenu prêt à publier : lignes vides retirées, choix du devis complets */
function clean(s) {
  const c = clone(s);
  c.about.paragraphs = c.about.paragraphs.map((p) => p.trim()).filter(Boolean);
  c.about.badges = c.about.badges.map((b) => b.trim()).filter(Boolean);
  c.parcours.text = (c.parcours.text || "").trim();
  c.parcours.facts = c.parcours.facts.filter((f) => f.label?.trim() || f.value?.trim());
  for (const g of c.tarifs.groups) for (const p of g.plans) p.features = p.features.map((f) => f.trim()).filter(Boolean);
  const used = c.tarifs.groups.flatMap((g) => g.plans.map((p) => p.projet)).filter(Boolean);
  c.tarifs.choices = [...new Set([...c.tarifs.choices.map((x) => x.trim()), ...used])].filter(Boolean);
  return c;
}

/* ---------- Sélection et panneau ---------- */
function select(value, toFrame = true) {
  if (selected === "contact" && value !== "contact") api?.contact(false);
  selected = value;
  if (toFrame) api?.select(value);
  if (value === "contact") api?.contact(true);
  renderPanel();
}

// Titre qui suit la saisie (nom de la formule, de la catégorie…)
let titleOf = null;
function refreshTitle() {
  const t = $("st-panel").querySelector(".st-title");
  if (t && titleOf) t.textContent = titleOf();
}

function renderPanel() {
  const panel = $("st-panel");
  const [kind, arg = ""] = (selected || "").split(":");
  const view = PANELS[kind] || PANELS.general;
  titleOf = null;
  panel.replaceChildren(...[view(arg)].flat().filter(Boolean));
  refreshTitle();
}

const back = () => btn("← Retour", () => select(null), "st-back");

const PANELS = {
  general() {
    // Raccourcis : [libellé, page, élément à montrer, sélection]
    const home = [["Accueil", ".hero", "hero"], ["À propos", "#apropos", "section:apropos"], ["Projets", "#projets", "section:projets"],
      ["Tarifs", "#tarifs", "section:tarifs"], ["Demande de devis", "#devis", "devis"]].map(([l, t, s]) => [l, "index", t, s]);
    const legal = LEGAL_IDS.map((id) => [LEGAL_PAGES[id], id, "h1", null]);
    const jumps = (list) => h("div", { class: "st-jumps" }, list.map(([label, name, target, sel]) =>
      btn(label, () => goTo(name, target, sel), name === page && LEGAL_PAGES[name] ? "btn btn-primary" : "btn btn-ghost")));
    const intro = LEGAL_PAGES[page]
      ? [
        ...heading(LEGAL_PAGES[page], "Cliquez sur un titre ou un texte de l'aperçu pour le modifier. Cliquez sur une rubrique pour la déplacer ou la supprimer."),
        btn("Titre et date de mise à jour", () => { api?.reveal("h1"); select(`legalpart:${page}`); }),
        btn("+ Ajouter une rubrique à la fin", () => addRubric(page, state.legaux[page].sections.length), "btn btn-primary st-wide"),
      ]
      : [
        ...heading("Modifier le site"),
        h("ol", { class: "st-steps" },
          h("li", {}, "Cliquez sur un texte de l'aperçu et modifiez-le directement."),
          h("li", {}, "Cliquez sur une carte ou un bloc : ses réglages s'affichent ici."),
          h("li", {}, "« Publier » met vos modifications en ligne. D'ici là, elles sont gardées sur cet appareil."),
        ),
      ];
    return [
      ...intro,
      h("p", { class: "st-label" }, "Page d'accueil"),
      jumps(home),
      btn("📇 Coordonnées et réseaux", () => goTo("index", null, "contact"), "btn btn-ghost st-wide"),
      h("p", { class: "st-label" }, "Pages légales"),
      jumps(legal),
    ];
  },

  hero() {
    return [
      back(), ...heading("Accueil", "Cliquez sur les textes de l'aperçu pour les modifier."),
      check("Afficher la pastille « disponible »", state.hero.available, (v) => { state.hero.available = v; update(); }),
      hint("Le nombre de projets et de domaines est calculé automatiquement à partir de « Mes projets ». Le troisième chiffre est libre : laissez-le vide pour le masquer."),
    ];
  },

  section(id) {
    const names = { apropos: "À propos", projets: "Projets", tarifs: "Tarifs", devis: "Demande de devis" };
    return [
      back(), ...heading(names[id] || "Section", "Le titre et l'introduction se modifient dans l'aperçu."),
      id === "projets" ? hint("Les projets eux-mêmes se gèrent dans « Mes projets », sur la page principale de l'espace privé.") : null,
      id === "tarifs" ? btn("+ Ajouter une catégorie", addGroup, "btn btn-primary st-wide") : null,
      id === "devis" ? btn("Choix « Votre projet » du formulaire", () => select("devis"), "btn btn-ghost st-wide") : null,
    ];
  },

  portrait() {
    const file = h("input", { type: "file", accept: "image/*", hidden: true });
    const up = btn("Changer la photo", () => file.click(), "btn btn-primary st-wide");
    file.addEventListener("change", async () => {
      if (!file.files[0]) return;
      up.disabled = true;
      up.textContent = "Envoi…";
      try {
        state.sections.portrait = await uploadImage(file.files[0], "site");
        update();
      } catch (e) {
        toast(e.message || "Échec de l'envoi", "error");
        up.disabled = false;
        up.textContent = "Changer la photo";
      }
    });
    return [
      back(), ...heading("Photo de présentation"),
      h("img", { class: "st-photo", src: state.sections.portrait || "img/portrait.jpeg", alt: "" }),
      up, file, hint("Format portrait conseillé (3:4)."),
    ];
  },

  about() {
    const list = state.about.badges;
    return [
      back(), ...heading("Comment je travaille", "Une carte par point. Écrivez « Intitulé : description » : l'intitulé s'affiche en gras. Deux fois Entrée crée la carte suivante ; une carte vidée puis Retour arrière disparaît."),
      btn("+ Ajouter un point", () => {
        state.about.paragraphs.push("");
        update({ focus: `about.paragraphs.${state.about.paragraphs.length - 1}` });
      }),
      h("p", { class: "st-label" }, "Compétences"),
      rows(list, (b) => b || "(vide)", { onFocus: (i) => api?.focus(`about.badges.${i}`) }),
      btn("+ Ajouter une compétence", () => { list.push(""); update({ focus: `about.badges.${list.length - 1}` }); }),
    ];
  },

  parcours() {
    const facts = state.parcours.facts;
    return [
      back(), ...heading("Parcours", "Le titre, le texte et les lignes de la carte se modifient dans l'aperçu. Dans le texte, Entrée crée un nouveau paragraphe."),
      btn("Modifier le texte", () => api?.focus("parcours.text"), "btn btn-ghost st-wide"),
      ...formatBar("Cliquez d'abord dans le texte du parcours."),
      h("p", { class: "st-label" }, "Lignes de la carte"),
      hint("Pour une icône : touche Windows + point ouvre les emojis."),
      rows(facts, (f) => `${f.icon || "•"} ${f.label || f.value || "(vide)"}`, { onFocus: (i) => api?.focus(`parcours.facts.${i}.label`) }),
      btn("+ Ajouter une ligne", () => {
        facts.push({ icon: "", label: "", value: "" });
        update({ focus: `parcours.facts.${facts.length - 1}.label` });
      }),
    ];
  },

  group(arg) {
    const i = +arg;
    const g = state.tarifs.groups[i];
    if (!g) return PANELS.general();
    titleOf = () => `Catégorie « ${g.title || "sans nom"} »`;
    const n = state.tarifs.groups.length;
    return [
      back(), ...heading("", "Le nom de la catégorie, les cartes et la note se modifient dans l'aperçu."),
      btn("+ Ajouter une formule", () => addPlan(i), "btn btn-primary st-wide"),
      h("div", { class: "st-row" },
        btn("↑ Monter", () => moveGroup(i, -1), "btn btn-ghost", { disabled: i === 0 }),
        btn("↓ Descendre", () => moveGroup(i, 1), "btn btn-ghost", { disabled: i === n - 1 })),
      btn("Supprimer la catégorie", () => {
        if (!confirm(`Supprimer la catégorie « ${g.title} » et ses ${g.plans.length} formule(s) ?`)) return;
        g.plans.forEach(dropChoice);
        state.tarifs.groups.splice(i, 1);
        selected = null;
        update();
      }, "btn btn-ghost st-danger st-wide"),
    ];
  },

  plan(arg) {
    const [gi, pi] = arg.split(".").map(Number);
    const g = state.tarifs.groups[gi];
    const p = g?.plans[pi];
    if (!p) return PANELS.general();
    titleOf = () => `Formule « ${p.name || "sans nom"} »`;
    const choices = [...new Set([...state.tarifs.choices, p.projet].filter(Boolean))];
    const pick = h("select", {
      id: "st-projet",
      onchange: () => {
        if (pick.value === "__new") {
          const name = prompt("Nom du nouveau choix dans le formulaire de devis :", p.name);
          if (name?.trim()) p.projet = addChoice(name.trim());
        } else p.projet = pick.value;
        update();
      },
    }, choices.map((c) => h("option", { value: c, selected: c === p.projet }, c)), h("option", { value: "__new" }, "+ Nouveau choix…"));
    const others = usage(p.projet).filter((x) => x !== p).map((x) => x.name);
    return [
      back(), ...heading("", "Nom, prix, liste et bouton se modifient dans l'aperçu. Dans la liste, Entrée ajoute une ligne ; une ligne vidée puis Retour arrière la supprime."),
      check("Mettre en avant (cadre coloré et badge)", p.star, (v) => {
        p.star = v;
        if (v && !p.badge) p.badge = "Recommandé";
        update();
      }),
      h("div", { class: "field" },
        h("label", { for: "st-projet" }, `Un clic sur « ${p.button || "le bouton"} » ouvre le formulaire de devis avec :`),
        pick,
        others.length ? hint(`Aussi utilisé par : ${others.join(", ")}.`) : null),
      h("div", { class: "st-row" },
        btn("← Avant", () => movePlan(gi, pi, -1), "btn btn-ghost", { disabled: pi === 0 }),
        btn("Après →", () => movePlan(gi, pi, 1), "btn btn-ghost", { disabled: pi === g.plans.length - 1 })),
      h("div", { class: "st-row" },
        btn("Dupliquer", () => {
          const copy = { ...clone(p), name: `${p.name} (copie)` };
          copy.projet = addChoice(copy.name);
          g.plans.splice(pi + 1, 0, copy);
          selected = `plan:${gi}.${pi + 1}`;
          update({ focus: `tarifs.groups.${gi}.plans.${pi + 1}.name` });
        }),
        btn("+ Nouvelle formule", () => addPlan(gi))),
      btn("Supprimer la formule", () => {
        if (!confirm(`Supprimer la formule « ${p.name} » ?`)) return;
        dropChoice(p);
        g.plans.splice(pi, 1);
        selected = `group:${gi}`;
        update();
      }, "btn btn-ghost st-danger st-wide"),
    ];
  },

  devis() {
    const list = state.tarifs.choices;
    return [
      back(), ...heading("Formulaire de devis", "Les choix proposés dans « Votre projet », dans l'ordre d'affichage."),
      h("div", { class: "st-list" }, list.map((c, i) => {
        const users = usage(c);
        let old = c;
        const input = h("input", {
          value: c,
          "aria-label": `Choix ${i + 1}`,
          oninput: () => {
            list[i] = input.value;
            users.forEach((p) => { p.projet = input.value; });
            old = input.value;
            api?.render(state, { sel: selected });
            changed();
          },
        });
        return h("div", { class: "st-item" }, input,
          btn("↑", () => { list.splice(i - 1, 0, list.splice(i, 1)[0]); update(); }, "st-icon", { disabled: i === 0, title: "Monter" }),
          btn("✕", () => { list.splice(i, 1); update(); }, "st-icon st-danger", {
            disabled: users.length > 0,
            title: users.length ? `Utilisé par : ${users.map((p) => p.name).join(", ")}` : "Supprimer",
          }));
      })),
      btn("+ Ajouter un choix", () => {
        addChoice("Nouveau choix");
        update();
        $("st-panel").querySelectorAll(".st-item input")[list.indexOf("Nouveau choix")]?.select();
      }),
      hint("Un choix utilisé par le bouton d'une formule ne peut pas être supprimé : changez d'abord le choix de cette formule."),
    ];
  },

  contact() {
    const c = state.contact;
    const field = (key, label, type = "text", placeholder = "") => {
      const id = `st-c-${key}`;
      return h("div", { class: "field" }, h("label", { for: id }, label),
        h("input", { id, type, value: c[key] || "", placeholder, oninput: (e) => { c[key] = e.target.value.trim(); update(); } }));
    };
    return [
      back(), ...heading("Coordonnées et réseaux", "Affichées dans la fenêtre « Me contacter ». Un champ vide est masqué."),
      field("email", "Email affiché", "email"),
      hint("Ne change pas l'adresse qui reçoit les demandes de devis : elle se règle dans devis.php."),
      field("phone", "Téléphone", "tel"),
      field("location", "Localisation"),
      field("linkedin", "LinkedIn", "url", "https://…"),
      field("github", "GitHub", "url", "https://…"),
      field("reddit", "Reddit", "url", "https://…"),
      field("vcard", "Carte de visite (vCard)", "url", "https://…"),
    ];
  },

  legalpart(id) {
    const part = state.legaux[id];
    if (!part) return PANELS.general();
    titleOf = () => part.title || LEGAL_PAGES[id];
    return [
      back(), ...heading("", "Le titre et la date de mise à jour se modifient dans l'aperçu. Laissez la date vide pour la masquer."),
      btn("+ Ajouter une rubrique à la fin", () => addRubric(id, part.sections.length), "btn btn-primary st-wide"),
    ];
  },

  legal(arg) {
    const [id, si] = [arg.split(".")[0], +arg.split(".")[1]];
    const list = state.legaux[id]?.sections;
    const s = list?.[si];
    if (!s) return PANELS.general();
    titleOf = () => s.title || "Rubrique sans titre";
    return [
      back(), ...heading("", "Entrée crée un nouveau paragraphe."),
      ...formatBar("Cliquez d'abord dans le texte de la rubrique."),
      hint("Tout texte de la forme [À COMPLÉTER …] est surligné en jaune sur le site."),
      h("div", { class: "st-row" },
        btn("↑ Monter", () => moveRubric(id, si, -1), "btn btn-ghost", { disabled: si === 0 }),
        btn("↓ Descendre", () => moveRubric(id, si, 1), "btn btn-ghost", { disabled: si === list.length - 1 })),
      btn("+ Ajouter une rubrique après", () => addRubric(id, si + 1)),
      btn("Supprimer la rubrique", () => {
        if (!confirm(`Supprimer la rubrique « ${s.title || "sans titre"} » ?`)) return;
        list.splice(si, 1);
        selected = `legalpart:${id}`;
        update();
      }, "btn btn-ghost st-danger st-wide"),
    ];
  },
};

/* Mise en forme d'un texte riche de l'aperçu (gras, liste, lien) */
function formatBar(notFocused) {
  const cmd = (c, value) => { if (!api?.command(c, value)) toast(notFocused, ""); };
  const keep = { onmousedown: (e) => e.preventDefault() }; // garde la sélection dans l'aperçu
  return [
    h("div", { class: "st-row" },
      btn("Gras", () => cmd("bold"), "btn btn-ghost", keep),
      btn("Liste à puces", () => cmd("insertUnorderedList"), "btn btn-ghost", keep),
      btn("Lien", () => {
        const url = prompt("Adresse du lien : une page du site (ex. cgv.html), https://…, ou mailto:…");
        if (url?.trim()) cmd("createLink", url.trim());
      }, "btn btn-ghost", keep)),
    hint("Pour un lien : sélectionnez d'abord le texte dans l'aperçu, puis cliquez sur « Lien ». Les adresses web, emails et numéros de téléphone deviennent des liens automatiquement."),
  ];
}

function check(label, value, onchange) {
  const id = `st-chk-${Math.random().toString(36).slice(2, 8)}`;
  return h("div", { class: "field check" },
    h("input", { type: "checkbox", id, checked: !!value, onchange: (e) => onchange(e.target.checked) }),
    h("label", { for: id, style: "margin:0" }, label));
}

/* Liste simple avec monter / supprimer */
function rows(list, label, { onFocus } = {}) {
  return h("div", { class: "st-list" }, list.map((item, i) =>
    h("div", { class: "st-item" },
      btn(label(item), () => onFocus?.(i), "st-item-name"),
      btn("↑", () => { list.splice(i - 1, 0, list.splice(i, 1)[0]); update(); }, "st-icon", { disabled: i === 0, title: "Monter" }),
      btn("✕", () => { list.splice(i, 1); update(); }, "st-icon st-danger", { title: "Supprimer" }))));
}

/* ---------- Opérations sur les tarifs et les pages légales ---------- */
function newPlan(g) {
  const name = "Nouvelle formule";
  return {
    name, subtitle: "", price: "", period: "", features: [""], star: false, badge: "",
    button: g?.plans[0]?.button || "Demander un devis", projet: addChoice(name),
  };
}
function addPlan(gi) {
  const g = state.tarifs.groups[gi];
  const p = newPlan(g);
  p.name = p.projet;
  g.plans.push(p);
  selected = `plan:${gi}.${g.plans.length - 1}`;
  update({ focus: `tarifs.groups.${gi}.plans.${g.plans.length - 1}.name` });
}
function addGroup() {
  const groups = state.tarifs.groups;
  const p = newPlan(null);
  p.name = p.projet;
  groups.push({ title: "Nouvelle catégorie", note: "", plans: [p] });
  selected = `group:${groups.length - 1}`;
  update({ focus: `tarifs.groups.${groups.length - 1}.title` });
  api?.reveal(`[data-sel="group:${groups.length - 1}"]`);
}
/* Le choix propre à une formule supprimée quitte aussi le formulaire */
function dropChoice(p) {
  if (p.projet !== p.name || usage(p.projet).length !== 1) return;
  const list = state.tarifs.choices;
  const i = list.indexOf(p.projet);
  if (i >= 0) list.splice(i, 1);
}
function moveGroup(i, step) {
  const groups = state.tarifs.groups;
  groups.splice(i + step, 0, groups.splice(i, 1)[0]);
  selected = `group:${i + step}`;
  update();
}
function movePlan(gi, pi, step) {
  const plans = state.tarifs.groups[gi].plans;
  plans.splice(pi + step, 0, plans.splice(pi, 1)[0]);
  selected = `plan:${gi}.${pi + step}`;
  update();
}
function addRubric(id, at) {
  state.legaux[id].sections.splice(at, 0, { title: "", text: "" });
  selected = `legal:${id}.${at}`;
  update({ focus: `legaux.${id}.sections.${at}.title` });
}
function moveRubric(id, i, step) {
  const list = state.legaux[id].sections;
  list.splice(i + step, 0, list.splice(i, 1)[0]);
  selected = `legal:${id}.${i + step}`;
  update();
}

/* ---------- Vérification avant publication ---------- */
function problem(c) {
  const at = (pg, sel, focus, msg) => ({ page: pg, sel, focus, msg });
  if (!c.hero.name?.trim()) return at("index", "hero", "hero.name", "Indiquez votre nom dans l'accueil.");
  for (const id of ["apropos", "projets", "tarifs", "devis"])
    if (!c.sections[id]?.title?.trim()) return at("index", `section:${id}`, `sections.${id}.title`, "Une section n'a pas de titre.");
  for (const [i, g] of c.tarifs.groups.entries()) {
    if (!g.title.trim()) return at("index", `group:${i}`, `tarifs.groups.${i}.title`, "Une catégorie de tarifs n'a pas de nom.");
    if (!g.plans.length) return at("index", `group:${i}`, null, `La catégorie « ${g.title} » n'a aucune formule.`);
    for (const [j, p] of g.plans.entries())
      if (!p.name.trim()) return at("index", `plan:${i}.${j}`, `tarifs.groups.${i}.plans.${j}.name`, "Une formule n'a pas de nom.");
  }
  for (const id of LEGAL_IDS) {
    const name = LEGAL_PAGES[id];
    if (!c.legaux[id].title.trim()) return at(id, `legalpart:${id}`, `legaux.${id}.title`, `Le titre de la page « ${name} » est vide.`);
    for (const [i, s] of c.legaux[id].sections.entries())
      if (!s.text.trim()) return at(id, `legal:${id}.${i}`, `legaux.${id}.sections.${i}.text`, `Une rubrique de la page « ${name} » est vide.`);
  }
  return null;
}

async function publish() {
  const c = clean(state);
  const bad = problem(c);
  if (bad) {
    toast(bad.msg, "error");
    if (bad.page !== page) showPage(bad.page, { sel: bad.sel });
    else {
      select(bad.sel);
      if (bad.focus) api?.focus(bad.focus);
    }
    return;
  }
  const b = $("st-publish");
  b.disabled = true;
  b.textContent = "Publication…";
  try {
    for (const k of KEYS) if (!same(c[k], base[k])) await saveSetting(k, c[k]);
    base = clone(c);
    state = clone(c);
    update();
    toast("Modifications en ligne", "success");
  } catch (e) {
    toast(e.message || "Erreur de publication", "error");
  } finally {
    b.textContent = "Publier";
    changed();
  }
}

/* Raccourci du panneau : change de page si besoin, puis montre l'élément */
function goTo(name, reveal, sel) {
  if (name !== page) return showPage(name, { reveal, sel });
  if (reveal) api?.reveal(reveal);
  select(sel);
}

/* ---------- Ouverture / fermeture ---------- */
function showPage(name, todo = null) {
  page = name;
  api = null;
  pending = todo;
  selected = null;
  $("st-frame").src = `${PAGES[name]}?edition`;
  renderPanel();
}

async function open(name, todo) {
  const b = document.activeElement;
  if (b?.tagName === "BUTTON") b.disabled = true;
  try {
    const content = await loadContent();
    base = clean(content);
    state = clone(base);
  } catch (e) {
    // On n'ouvre pas : publier écraserait le contenu en ligne
    toast("Impossible de charger le contenu du site : " + (e.message || "erreur réseau"), "error");
    return;
  } finally {
    if (b?.tagName === "BUTTON") b.disabled = false;
  }
  const draft = JSON.parse(localStorage.getItem(DRAFT) || "null");
  if (draft) {
    // Brouillon d'une version précédente de l'espace privé
    delete draft.state.legal;
    draft.state.legaux ||= clone(base.legaux);
    // Page légale ajoutée depuis l'enregistrement du brouillon
    for (const id of LEGAL_IDS) draft.state.legaux[id] ||= clone(base.legaux[id]);
  }
  if (draft && !same(clean(draft.state), base)) {
    const when = new Date(draft.at).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
    if (confirm(`Vous avez des modifications non publiées (${when}). Les reprendre ?`)) state = draft.state;
    else localStorage.removeItem(DRAFT);
  }
  $("studio").hidden = false;
  document.body.classList.add("studio-open");
  changed();
  showPage(name, todo);
}

function close() {
  if (dirty() && !confirm("Vos modifications ne sont pas publiées. Elles restent gardées sur cet appareil et vous seront proposées à la prochaine ouverture. Fermer ?")) return;
  $("studio").hidden = true;
  document.body.classList.remove("studio-open");
  $("st-frame").src = "about:blank";
  api = null;
}

export function setupStudio(tools) {
  ({ toast } = tools);
  // Raccourcis du tableau de bord : data-studio="page#ancre" ou "page:sélection"
  document.querySelectorAll("[data-studio]").forEach((b) =>
    b.addEventListener("click", () => {
      const [, name, reveal, sel] = b.dataset.studio.match(/^(\w+)(#[\w-]+|\.[\w-]+)?(?::(.+))?$/);
      open(name, { reveal, sel });
    }));
  $("st-close").addEventListener("click", close);
  $("st-publish").addEventListener("click", publish);
  $("st-revert").addEventListener("click", () => {
    if (!confirm("Annuler toutes les modifications non publiées ?")) return;
    state = clone(base);
    selected = null;
    update();
  });
  document.querySelectorAll("#st-device button").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("#st-device button").forEach((x) => x.classList.toggle("is-on", x === b));
    $("studio").classList.toggle("is-mobile", b.dataset.device === "mobile");
  }));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("studio").hidden && selected) select(null);
  });
}
