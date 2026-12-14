/* =========================================================
   Formulaire de rétractation : envoi à retractation.php
   ========================================================= */
(function () {
  const form = document.getElementById("retract-form");
  if (!form) return;
  const msg = document.getElementById("retract-msg");
  const btn = form.querySelector("button[type=submit]");
  const failed = () => "L'envoi a échoué. Écrivez-moi directement à " + ((window.PORTFOLIO_CONFIG || {}).OWNER_EMAIL || "contact@dg-dev.pro") + ".";

  // Date du jour proposée par défaut (heure locale)
  const today = () => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  form.elements.date.value = today();
  form.elements.date_signature.max = today();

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
        form.elements.date.value = today();
        show("Votre rétractation est bien envoyée. Un accusé de réception vous a été adressé par email.", "ok");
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
