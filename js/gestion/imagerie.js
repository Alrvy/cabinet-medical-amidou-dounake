/* Imagerie : suivi des examens et comptes rendus saisis par le personnel. */
(function () {
  "use strict";
  var G = window.G, $ = G.$, esc = G.esc;
  var types = { radiographie: "Radiographie", echographie: "Échographie" };
  var statuts = { demande: "Demandé", realise: "Réalisé", annule: "Annulé" };
  var badges = { demande: "badge--low", realise: "badge--ok", annule: "badge--out" };
  var mobile = matchMedia("(max-width: 900px)");
  var el, registre, patient, examens, page, requete = 0;
  function modifier() { return G.peut("admin", "medecin"); }

  function options(choix) {
    return Object.keys(choix).map(function (cle) {
      return '<option value="' + cle + '">' + choix[cle] + '</option>';
    }).join("");
  }

  function init(root) {
    registre = root;
    el = document.createElement("div");
    registre.appendChild(el);
    el.innerHTML =
      '<div class="card-box imagerie-filtres">' +
        '<div class="card-box__head"><div><h2 id="imagerie-contexte">Tous les examens</h2>' +
        '<p class="small-muted">Radiographies et échographies</p></div>' +
        '<div class="imagerie-actions"><button type="button" class="btn btn--small btn--ghost" id="imagerie-retour">Dossiers patients</button>' +
        '<button type="button" class="btn btn--small btn--ghost hidden" id="imagerie-tous">Tous les examens</button>' +
        (modifier() ? '<button type="button" class="btn btn--small hidden" id="imagerie-ajout">Nouvel examen</button>' : '') + '</div></div>' +
        '<div class="imagerie-controles"><label>Type<select id="imagerie-type"><option value="">Tous les types</option>' + options(types) + '</select></label>' +
        '<label>Statut<select id="imagerie-statut"><option value="">Tous les statuts</option>' + options(statuts) + '</select></label></div>' +
      '</div>' +
      '<p id="imagerie-etat" class="small-muted imagerie-etat" role="status"></p>' +
      '<div class="imagerie-liste" id="imagerie-liste"></div>' +
      '<div class="imagerie-actions imagerie-pages hidden" id="imagerie-pages">' +
        '<button type="button" class="btn btn--small btn--ghost" id="imagerie-precedent">Précédent</button><span id="imagerie-page"></span>' +
        '<button type="button" class="btn btn--small btn--ghost" id="imagerie-suivant">Suivant</button></div>' +
      (modifier() ?
        '<dialog id="dlg-imagerie" class="dialog--large"><form class="form" id="form-imagerie" method="dialog">' +
          '<h2>Examen d’imagerie</h2><p class="small-muted" id="imagerie-patient"></p>' +
          '<div class="form__row"><label>Type d’examen<select name="type_examen">' + options(types) + '</select></label>' +
          '<label>Examen demandé<input name="libelle" required maxlength="160" placeholder="Ex. Radiographie du thorax"></label></div>' +
          '<div class="form__row"><label>Statut<select name="statut">' + options(statuts) + '</select></label>' +
          '<label>Date de l’examen<input type="date" name="date_examen"></label></div>' +
          '<label>Indication<textarea name="indication" rows="2" maxlength="2000"></textarea></label>' +
          '<label>Compte rendu<textarea name="compte_rendu" rows="5" maxlength="8000"></textarea></label>' +
          '<p class="form__error" id="imagerie-erreur" role="alert"></p>' +
          '<div class="dialog-actions"><button type="button" class="btn btn--ghost" data-close>Fermer</button>' +
          '<button type="submit" class="btn">Enregistrer</button></div>' +
        '</form></dialog>' : '');

    ["#imagerie-type", "#imagerie-statut"].forEach(function (selecteur) {
      $(selecteur, el).addEventListener("change", function () { page = 0; charger(); });
    });
    $("#imagerie-retour", el).addEventListener("click", function () { G.ouvrir("patients", patient && patient.id); });
    $("#imagerie-tous", el).addEventListener("click", function () { G.ouvrir("imagerie"); });
    $("#imagerie-precedent", el).addEventListener("click", function () { page--; charger(); });
    $("#imagerie-suivant", el).addEventListener("click", function () { page++; charger(); });
    $("#imagerie-liste", el).addEventListener("click", function (event) {
      var bouton = event.target.closest("button[data-examen]");
      if (!bouton) return;
      var examen = examens.find(function (item) { return item.id === bouton.dataset.examen; });
      if (!examen) return;
      if (bouton.dataset.action === "patient") G.ouvrir("patients", examen.patient_id);
      else if (modifier()) ouvrirFormulaire(examen);
    });
    if (modifier()) {
      $("#imagerie-ajout", el).addEventListener("click", function () { ouvrirFormulaire(null); });
      var formulaire = $("#form-imagerie", el);
      formulaire.addEventListener("submit", enregistrer);
      $("#dlg-imagerie", el).addEventListener("cancel", function (event) {
        if (formulaire.querySelector('[type="submit"]').disabled) event.preventDefault();
      });
    }
  }

  function nomPatient(personne) {
    return personne ? [personne.prenom, personne.nom].join(" ") : "Dossier patient";
  }

  function render(examen) {
    return '<article class="card-box imagerie-examen">' +
      '<div class="card-box__head"><div><p class="small-muted">' + esc(types[examen.type_examen]) + ' · ' +
      esc(examen.date_examen ? G.fmtDate(examen.date_examen) : "Date à préciser") + '</p>' +
      '<h3>' + esc(examen.libelle) + '</h3></div>' +
      '<span class="badge ' + badges[examen.statut] + '">' + esc(statuts[examen.statut]) + '</span></div>' +
      '<p class="imagerie-patient">' + esc(nomPatient(examen.patients)) + '</p>' +
      '<details><summary>Indication et compte rendu</summary><dl>' +
        '<dt>Indication</dt><dd>' + esc(examen.indication || "Aucune indication renseignée.") + '</dd>' +
        '<dt>Compte rendu</dt><dd>' + esc(examen.compte_rendu || "Aucun compte rendu enregistré.") + '</dd>' +
      '</dl></details>' +
      '<div class="imagerie-actions">' +
      (patient ? '' : '<button type="button" class="btn btn--small btn--ghost" data-action="patient" data-examen="' + esc(examen.id) + '">Ouvrir le dossier</button>') +
      (modifier() ? '<button type="button" class="btn btn--small btn--ghost" data-action="edit" data-examen="' + esc(examen.id) + '">Modifier l’examen</button>' : '') +
      '</div></article>';
  }

  async function charger() {
    var taille = mobile.matches ? 2 : 6;
    var numero = ++requete;
    var root = el;
    var etat = $("#imagerie-etat", root);
    etat.textContent = "Chargement des examens…";
    $("#imagerie-precedent", root).disabled = true;
    $("#imagerie-suivant", root).disabled = true;
    $("#imagerie-liste", root).replaceChildren();
    var type = $("#imagerie-type", root).value, statut = $("#imagerie-statut", root).value;
    var query = G.db.from("examens_imagerie")
      .select("id, patient_id, type_examen, libelle, date_examen, statut, indication, compte_rendu, patients(prenom, nom)")
      .order("cree_le", { ascending: false }).order("id", { ascending: false });
    if (patient) query = query.eq("patient_id", patient.id);
    if (type) query = query.eq("type_examen", type);
    if (statut) query = query.eq("statut", statut);
    try {
      var resultat = await query.range(page * taille, (page + 1) * taille);
      if (numero !== requete || !root.isConnected) return;
      if (resultat.error) throw resultat.error;
      examens = resultat.data.slice(0, taille);
      etat.textContent = examens.length ? "" : "Aucun examen pour ces critères.";
      $("#imagerie-liste", root).innerHTML = examens.map(render).join("");
      var suivant = resultat.data.length > taille;
      $("#imagerie-precedent", root).disabled = page === 0;
      $("#imagerie-suivant", root).disabled = !suivant;
      $("#imagerie-page", root).textContent = "Page " + (page + 1);
      $("#imagerie-pages", root).classList.toggle("hidden", page === 0 && !suivant);
    } catch (erreur) {
      if (numero !== requete || !root.isConnected) return;
      $("#imagerie-precedent", root).disabled = page === 0;
      etat.textContent = /PGRST205|42P01/.test(erreur.code || "")
        ? "Le module Imagerie attend l’installation de la migration Supabase 004."
        : G.errMsg(erreur);
    }
  }

  function ouvrirFormulaire(examen) {
    var form = $("#form-imagerie", el);
    form.dataset.id = examen ? examen.id : "";
    form.dataset.patient = examen ? examen.patient_id : patient.id;
    G.remplirForm(form, examen || { type_examen: "radiographie", statut: "demande" });
    $("#imagerie-patient", el).textContent = nomPatient(examen ? examen.patients : patient);
    $("#imagerie-erreur", el).textContent = "";
    $("#dlg-imagerie", el).showModal();
  }

  async function enregistrer(event) {
    event.preventDefault();
    if (!modifier()) return;
    var form = event.currentTarget, bouton = form.querySelector('[type="submit"]');
    if (bouton.disabled) return;
    var root = el, err = $("#imagerie-erreur", root), donnees = G.lireForm(form);
    err.textContent = "";
    if (!donnees.libelle || (donnees.statut === "realise" && !donnees.date_examen)) {
      err.textContent = donnees.libelle ? "Indiquez la date de réalisation." : "Indiquez l’examen demandé.";
      form.elements[donnees.libelle ? "date_examen" : "libelle"].focus();
      return;
    }
    var fermer = form.querySelector("[data-close]");
    fermer.disabled = bouton.disabled = true;
    bouton.textContent = "Enregistrement…";
    try {
      var table = G.db.from("examens_imagerie");
      var resultat = form.dataset.id
        ? await table.update(donnees).eq("id", form.dataset.id).select("id").single()
        : await table.insert(Object.assign(donnees, { patient_id: form.dataset.patient }));
      if (resultat.error) throw resultat.error;
      if (!root.isConnected) return;
      $("#dlg-imagerie", root).close();
      G.toast("Examen enregistré.");
      page = 0;
      charger();
    } catch (erreur) {
      err.textContent = G.errMsg(erreur);
    } finally {
      fermer.disabled = bouton.disabled = false;
      bouton.textContent = "Enregistrer";
    }
  }

  function show(dossier) {
    afficher(registre, dossier);
  }

  function afficher(conteneur, dossier) {
    if (el.parentNode !== conteneur) conteneur.appendChild(el);
    patient = dossier || null;
    page = 0;
    $("#imagerie-contexte", el).textContent = patient ? nomPatient(patient) : "Tous les examens";
    $("#imagerie-retour", el).hidden = conteneur !== registre;
    $("#imagerie-retour", el).textContent = patient ? "Retour au dossier" : "Dossiers patients";
    $("#imagerie-tous", el).classList.toggle("hidden", !patient);
    if (modifier()) $("#imagerie-ajout", el).classList.toggle("hidden", !patient);
    $("#imagerie-type", el).value = "";
    $("#imagerie-statut", el).value = "";
    charger();
  }

  mobile.addEventListener("change", function () {
    if (!el || !el.isConnected || !el.getClientRects().length) return;
    page = 0;
    charger();
  });

  G.afficherImagerie = afficher;

  G.module({
    id: "imagerie",
    label: "Imagerie",
    roles: ["admin", "medecin", "infirmier"],
    init: init,
    show: show
  });
})();
