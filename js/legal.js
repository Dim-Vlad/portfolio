/* Pages légales (mentions, confidentialité, CGV) : remplace le texte d'origine
   par la version enregistrée dans l'espace privé (réglage « legaux ») */
import { fetchSettings } from "./supabase-client.js";
import { legalHTML } from "./content.js?v=11";

const content = document.getElementById("legal-content");
const id = content.dataset.legal;

try {
  const { legaux } = await fetchSettings();
  if (legaux?.[id]) content.innerHTML = legalHTML(id, legaux[id]);
} catch (e) {
  console.warn("Version en ligne indisponible, texte d'origine affiché.", e);
}

// Aperçu de l'espace privé : la page devient modifiable sur place
if (new URLSearchParams(location.search).has("edition")) {
  const { startEdition } = await import("./edition.js?v=11");
  startEdition(id, (state) => { content.innerHTML = legalHTML(id, state.legaux[id], true); });
}
