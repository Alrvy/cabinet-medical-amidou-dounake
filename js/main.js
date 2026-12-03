(function () {
  "use strict";
  var cfg = window.CABINET;

  document.getElementById("year").textContent = new Date().getFullYear();
  document.querySelectorAll("[data-horaires]").forEach(function (element) {
    element.textContent = cfg.horaires;
  });

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".nav");
  function afficherMenu(ouvert) {
    nav.classList.toggle("nav--open", ouvert);
    toggle.setAttribute("aria-expanded", String(ouvert));
  }
  toggle.addEventListener("click", function () {
    afficherMenu(!nav.classList.contains("nav--open"));
  });
  nav.addEventListener("click", function (e) {
    if (e.target.closest("a")) afficherMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("nav--open")) {
      afficherMenu(false);
      toggle.focus();
    }
  });

  var form = document.getElementById("rdv-form");
  var err = document.getElementById("rdv-error");
  var ok = document.getElementById("rdv-ok");
  var btn = form.querySelector('button[type="submit"]');
  var whatsapp = document.getElementById("rdv-whatsapp");
  form.elements.date.min = new Date().toISOString().slice(0, 10);

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (btn.disabled || !form.reportValidity()) return;
    var d = form.elements;
    var nom = d.nom.value.trim();
    var tel = d.tel.value.trim();
    err.textContent = "";
    ok.textContent = "";
    whatsapp.classList.add("hidden");
    if (!nom || !tel) {
      err.textContent = "Renseignez votre nom et votre téléphone.";
      (nom ? d.tel : d.nom).focus();
      return;
    }

    btn.disabled = true;
    btn.textContent = "Envoi en cours…";
    try {
      var response = await enregistrerRdv({
        nom: nom, telephone: tel, date_souhaitee: d.date.value,
        moment: d.moment.value, motif: d.motif.value.trim() || null
      });
      if (!response.ok) {
        err.textContent = "Le serveur a refusé la demande. Réessayez ou appelez le cabinet.";
        return;
      }
      form.reset();
      ok.textContent = "Votre demande a été enregistrée. Le cabinet vous contactera pour confirmer le rendez-vous.";
      whatsapp.classList.remove("hidden");
    } catch (error) {
      err.textContent = "L’enregistrement n’a pas pu être vérifié. Appelez le cabinet si le problème persiste.";
    } finally {
      btn.disabled = false;
      btn.textContent = "Envoyer la demande";
    }
  });

  whatsapp.href = "https://wa.me/" + cfg.whatsapp + "?text=" +
    encodeURIComponent("Bonjour, je souhaite échanger au sujet de ma demande de rendez-vous.");

  function enregistrerRdv(rdv) {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) throw new Error("Configuration indisponible");
    return fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/rendez_vous", {
      method: "POST",
      headers: {
        "apikey": cfg.supabaseAnonKey,
        "Authorization": "Bearer " + cfg.supabaseAnonKey,
        "Content-Type": "application/json",
        "Prefer": "return=minimal"
      },
      body: JSON.stringify(rdv)
    });
  }
})();
