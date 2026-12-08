/* Mentions légales : remplace le texte d'origine par la version enregistrée dans l'espace privé */
import { fetchSettings } from "./supabase-client.js";
import { legalHTML } from "./content.js";

try {
  const { legal } = await fetchSettings();
  if (legal) {
    document.getElementById("legal-content").innerHTML = legalHTML(legal);
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }
} catch (e) {
  console.warn("Version en ligne indisponible, texte d'origine affiché.", e);
}
