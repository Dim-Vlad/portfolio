/* Mentions légales : remplace le texte d'origine par la version enregistrée dans l'espace privé */
import { fetchSettings } from "./supabase-client.js";
import { legalHTML } from "./content.js?v=5";

const content = document.getElementById("legal-content");

try {
  const { legal } = await fetchSettings();
  if (legal) {
    content.innerHTML = legalHTML(legal);
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }
} catch (e) {
  console.warn("Version en ligne indisponible, texte d'origine affiché.", e);
}

// Aperçu de l'espace privé : la page devient modifiable sur place
if (new URLSearchParams(location.search).has("edition")) {
  const { startEdition } = await import("./edition.js?v=5");
  startEdition("legal", (state) => { content.innerHTML = legalHTML(state.legal, true); });
}
