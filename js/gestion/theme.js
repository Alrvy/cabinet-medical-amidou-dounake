/* Apparence de l’espace de gestion, appliquée avant le premier affichage. */
(function () {
  "use strict";
  var cle = "gestion_theme";
  var systeme = matchMedia("(prefers-color-scheme: dark)");
  var choix;
  try { choix = localStorage.getItem(cle); } catch (e) { /* stockage indisponible */ }
  if (choix !== "light" && choix !== "dark") choix = null;

  function appliquer() {
    var theme = choix || (systeme.matches ? "dark" : "light");
    document.documentElement.dataset.gestionTheme = theme;
    document.querySelectorAll("[data-theme-toggle]").forEach(function (bouton) {
      bouton.setAttribute("aria-pressed", String(theme === "dark"));
    });
    document.querySelector('meta[name="theme-color"]').content = theme === "dark" ? "#10221e" : "#dce9e2";
  }

  appliquer();
  document.addEventListener("DOMContentLoaded", function () {
    appliquer();
    document.querySelectorAll("[data-theme-toggle]").forEach(function (bouton) {
      bouton.addEventListener("click", function () {
        choix = document.documentElement.dataset.gestionTheme === "dark" ? "light" : "dark";
        try { localStorage.setItem(cle, choix); } catch (e) { /* stockage indisponible */ }
        appliquer();
      });
    });
  });
  systeme.addEventListener("change", appliquer);
})();
