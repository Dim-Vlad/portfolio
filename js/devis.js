/* =========================================================
   Formulaire de devis : pré-remplissage et envoi à devis.php
   ========================================================= */
(function () {
  const form = document.getElementById("devis-form");
  if (!form) return;
  const msg = document.getElementById("devis-msg");
  const btn = form.querySelector("button[type=submit]");
  // Adresse lue au moment de l'erreur : elle peut venir de l'espace privé
  const failed = () => "L'envoi a échoué. Écrivez-moi directement à " + (window.PORTFOLIO_CONFIG || {}).OWNER_EMAIL + ".";

  // Un clic sur une formule pré-remplit le champ « Votre projet »
  // (écoute globale : les formules sont réaffichées quand elles viennent de l'espace privé)
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-projet]");
    if (a) form.elements.projet.value = a.dataset.projet;
  });

  function show(text, state) {
    msg.textContent = text;
    msg.className = "devis-msg " + state;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    btn.disabled = true;
    show("Envoi en cours…", "");
    try {
      const res = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      const data = await res.json();
      if (data.ok) {
        form.reset();
        show("Merci ! Votre demande est bien envoyée, je vous réponds sous 24 h.", "ok");
      } else {
        show(data.error || failed(), "err");
      }
    } catch {
      show(failed(), "err");
    } finally {
      btn.disabled = false;
    }
  });
})();
