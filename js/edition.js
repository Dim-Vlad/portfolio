/* =========================================================
   Mode édition : la page publique, affichée dans l'aperçu de
   l'espace privé (?edition), devient modifiable sur place.
   - chaque texte marqué data-edit se modifie directement ;
   - un clic sur un bloc marqué data-sel le sélectionne, et
     l'espace privé affiche ses réglages dans son panneau.
   Les données restent dans l'espace privé (window.parent.dgStudio) :
   ici, on ne fait que les afficher et signaler les modifications.
   Rien n'est enregistré depuis cette page.
   ========================================================= */
import { linkMarkup, renderHeadline } from "./content.js?v=11";

/* Textes fixes de la page d'accueil : sélecteur, chemin dans les données, texte d'aide */
const STATIC = [
  ["#hero-available-text", "hero.availability", "Texte de la pastille"],
  ["#hero-hello", "hero.hello", "Formule d'accueil"],
  ["#owner-name", "hero.name", "Votre nom"],
  ["#owner-tagline", "hero.tagline", "Phrase d'accroche"],
  ["#hero-cta-1", "hero.cta1", "Bouton vers le devis"],
  ["#hero-cta-2", "hero.cta2", "Bouton vers les projets"],
  ["#stat-projects-label", "hero.statProjects", "Libellé"],
  ["#stat-cats-label", "hero.statCats", "Libellé"],
  ["#stat-free", "hero.statValue", "Chiffre"],
  ["#stat-free-label", "hero.statLabel", "Libellé"],
  ...["apropos", "projets", "tarifs", "devis"].flatMap((id) => [
    [`#${id} .section-head h2`, `sections.${id}.title`, "Titre de la section"],
    [`#${id} .section-head p`, `sections.${id}.text`, "Texte d'introduction"],
  ]),
];

/* Blocs sélectionnables de la page d'accueil */
const BLOCKS = [
  [".hero", "hero"],
  ...["apropos", "projets", "tarifs", "devis"].map((id) => [`#${id} .section-head`, `section:${id}`]),
  [".about-portrait", "portrait"],
  ["#about-text", "about"],
  ["#about-parcours", "parcours"],
  [".about-card", "parcours"],
  ["#devis-form", "devis"],
];

let studio = null;
let page = "";
let current = null; // dernière sélection affichée

export function startEdition(pageName, apply) {
  try {
    studio = window.parent !== window && window.parent.dgStudio;
  } catch {
    studio = null; // page ouverte par un autre site : pas d'édition
  }
  if (!studio) return;
  page = pageName;
  document.documentElement.classList.add("is-edition");
  document.execCommand("defaultParagraphSeparator", false, "p");

  document.addEventListener("click", onClick, true);
  document.addEventListener("submit", (e) => e.preventDefault(), true);
  document.addEventListener("focusin", onFocus);
  document.addEventListener("input", onInput);
  document.addEventListener("keydown", onKey);
  document.addEventListener("paste", onPaste);

  studio.ready({
    render(state, opts = {}) {
      const y = scrollY;
      apply(state);
      if (page === "index") bindStatic(state);
      for (const el of document.querySelectorAll("[data-edit]")) {
        el.contentEditable = "true";
        el.spellcheck = true;
      }
      scrollTo(0, y);
      select(opts.sel ?? current);
      if (opts.focus) focus(opts.focus);
    },
    select,
    focus,
    reveal(selector) {
      const el = document.querySelector(selector);
      if (el) el.scrollIntoView({ behavior: "smooth", block: selector.startsWith("[") ? "center" : "start" });
    },
    contact(open) {
      document.getElementById("contact-modal")?.classList.toggle("open", open);
    },
    command(cmd, value) {
      const el = document.activeElement?.closest("[data-edit]");
      if (!el || !["inline", "rich"].includes(el.dataset.mode)) return false;
      document.execCommand(cmd, false, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    },
  }, page);
}

/* Textes fixes : on écrit la valeur des données, même vide (le texte d'aide s'affiche alors) */
function bindStatic(state) {
  for (const [selector, path, ph] of STATIC) {
    const el = document.querySelector(selector);
    if (!el) continue;
    el.dataset.edit = path;
    el.dataset.ph = ph;
    const value = get(state, path) ?? "";
    // Titre d'accueil : nom en dégradé comme sur le site (sauf pendant la saisie)
    if (path === "hero.name" && value && el !== document.activeElement) renderHeadline(el, value);
    else el.textContent = value;
  }
  for (const [selector, value] of BLOCKS) document.querySelector(selector)?.setAttribute("data-sel", value);
  // Masqués sur le site quand ils sont désactivés ou vides : visibles ici, en grisé
  const pill = document.getElementById("hero-available");
  pill.style.display = "";
  pill.classList.toggle("ed-off", !state.hero.available);
  document.getElementById("stat-free").parentElement.style.display = "";
}

function get(obj, path) {
  return path.split(".").reduce((o, k) => o?.[k], obj);
}

/* ---------- Sélection ---------- */
function select(value) {
  current = value || null;
  document.querySelectorAll(".ed-sel").forEach((el) => el.classList.remove("ed-sel"));
  if (current) document.querySelector(`[data-sel="${CSS.escape(current)}"]`)?.classList.add("ed-sel");
}

function choose(target) {
  const block = target.closest("[data-sel]");
  const value = block ? block.dataset.sel : null;
  if (value === current) return;
  select(value);
  studio.select(value);
}

function onClick(e) {
  // Rien ne doit partir de l'aperçu : ni lien, ni bouton, ni envoi de formulaire
  if (e.target.closest("a, button, label, select, input, textarea, summary")) {
    e.preventDefault();
    e.stopPropagation();
  }
  choose(e.target);
}

function onFocus(e) {
  if (e.target.closest?.("[data-edit]")) choose(e.target);
}

/* ---------- Saisie ---------- */
function focus(path) {
  const el = document.querySelector(`[data-edit="${CSS.escape(path)}"]`);
  if (!el) return;
  el.focus({ preventScroll: true });
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(false);
  const s = getSelection();
  s.removeAllRanges();
  s.addRange(r);
  const box = el.getBoundingClientRect();
  if (box.top < 60 || box.bottom > innerHeight - 20) el.scrollIntoView({ block: "center" });
}

function onInput(e) {
  const el = e.target.closest?.("[data-edit]");
  if (!el) return;
  // Un champ vidé garde parfois un <br> : sans lui, le texte d'aide réapparaît
  if (!el.textContent.trim() && !el.querySelector("li")) el.innerHTML = "";
  studio.set(el.dataset.edit, read(el));
}

function read(el) {
  if (el.dataset.mode === "para") return inlineText(el).replace(/\*\*/g, "").replace(/[ \t]*\n[ \t]*/g, "\n").trim();
  if (el.dataset.mode === "inline") return inlineText(el).replace(/[ \t]*\n[ \t]*/g, "\n").trim();
  if (el.dataset.mode === "rich") return richText(el);
  return el.textContent.replace(/[\s\u00A0]+/g, " ").trim();
}

/* Texte avec **gras** et retours à la ligne */
function inlineText(node) {
  if (node.nodeType === Node.TEXT_NODE) return node.data.replace(/\s+/g, " ");
  if (node.nodeType !== Node.ELEMENT_NODE) return "";
  if (node.tagName === "BR") return "\n";
  const t = [...node.childNodes].map(inlineText).join("");
  if (node.tagName === "A") return linkMarkup(t, node.getAttribute("href"));
  return (node.tagName === "STRONG" || node.tagName === "B") && t.trim() ? `**${t.trim()}**` : t;
}

/* Paragraphes séparés par une ligne vide, listes en « - » */
function richText(el) {
  const blocks = [];
  let loose = "";
  const flush = () => { if (loose.trim()) blocks.push(loose.trim()); loose = ""; };
  for (const n of el.childNodes) {
    if (n.nodeType === Node.ELEMENT_NODE && ["P", "DIV", "UL", "OL", "H2", "H3"].includes(n.tagName)) {
      flush();
      const text = ["UL", "OL"].includes(n.tagName)
        ? [...n.querySelectorAll("li")].map((li) => "- " + clean(inlineText(li))).filter((l) => l !== "- ").join("\n")
        : clean(inlineText(n));
      if (text) blocks.push(text);
    } else {
      loose += inlineText(n);
    }
  }
  flush();
  return blocks.join("\n\n");
}
const clean = (t) => t.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");

function onKey(e) {
  const el = e.target.closest?.("[data-edit]");
  if (!el) return;
  const mode = el.dataset.mode || "text";
  const path = el.dataset.edit;
  if (e.key === "Escape") return el.blur();

  // Paragraphe : Entrée va à la ligne ; Entrée sur une ligne vide crée le paragraphe suivant
  if (e.key === "Enter" && mode === "para") {
    e.preventDefault();
    if (!e.shiftKey && el.textContent.trim() && onEmptyLastLine(el)) {
      studio.set(path, read(el));
      studio.insertItem(nextPath(path, 1), "");
    } else document.execCommand("insertLineBreak");
    return;
  }
  if (e.key === "Enter" && !e.shiftKey) {
    if (mode === "rich") return; // nouveau paragraphe ou nouvel élément de liste
    e.preventDefault();
    if (mode === "inline") document.execCommand("insertLineBreak");
    // Élément de liste : Entrée ajoute le suivant
    if (mode === "item") studio.insertItem(nextPath(path, 1), "");
    return;
  }
  if (e.key === "Enter" && e.shiftKey && mode !== "rich") {
    e.preventDefault();
    if (mode === "inline") document.execCommand("insertLineBreak");
    return;
  }
  // Élément vide : Retour arrière le supprime
  if (e.key === "Backspace" && (mode === "item" || mode === "para") && !el.textContent) {
    e.preventDefault();
    studio.removeItem(path);
  }
}

/* Curseur sur une ligne vide, sans texte après lui */
function onEmptyLastLine(el) {
  const sel = getSelection();
  if (!sel.rangeCount || !sel.isCollapsed) return false;
  const caret = sel.getRangeAt(0);
  const before = document.createRange();
  before.selectNodeContents(el);
  before.setEnd(caret.startContainer, caret.startOffset);
  const after = document.createRange();
  after.selectNodeContents(el);
  after.setStart(caret.startContainer, caret.startOffset);
  return !after.toString().trim() && /\n[ \t]*$/.test(textBefore(before));
}

function textBefore(range) {
  const box = document.createElement("div");
  box.appendChild(range.cloneContents());
  return inlineText(box);
}

function nextPath(path, step) {
  const parts = path.split(".");
  parts.push(String(+parts.pop() + step));
  return parts.join(".");
}

function onPaste(e) {
  const el = e.target.closest?.("[data-edit]");
  if (!el) return;
  e.preventDefault();
  let text = e.clipboardData.getData("text/plain");
  if (el.dataset.mode === "para") text = text.replace(/[ \t\u00A0]+/g, " ").replace(/\s*\n\s*/g, "\n");
  else if (!["inline", "rich"].includes(el.dataset.mode)) text = text.replace(/\s+/g, " ");
  document.execCommand("insertText", false, text);
}
