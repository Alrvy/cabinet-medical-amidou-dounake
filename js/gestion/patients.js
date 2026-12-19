/* Module Patients : liste, fiche, infos médicales, constantes, consultations. */
(function () {
  "use strict";
  var G = window.G, $ = G.$, esc = G.esc;
  var el, patient = null, rdvALier = null;
  var ongletFiche = "identite";

  var CONST_CHAMPS = ["tension_sys", "tension_dia", "temperature", "pouls", "poids", "taille", "saturation", "glycemie"];

  function constantesHtml(prefix) {
    return '' +
      '<div class="form__row form__row--4">' +
        '<label>Tension (max)<input name="' + prefix + 'tension_sys" type="number" min="4" max="30" step="0.1" inputmode="decimal" placeholder="11"></label>' +
        '<label>Tension (min)<input name="' + prefix + 'tension_dia" type="number" min="2" max="20" step="0.1" inputmode="decimal" placeholder="7"></label>' +
        '<label>Température °C<input name="' + prefix + 'temperature" type="number" step="0.1" min="30" max="45" placeholder="37.0"></label>' +
        '<label>Pouls /min<input name="' + prefix + 'pouls" type="number" min="20" max="250"></label>' +
      '</div>' +
      '<div class="form__row form__row--4">' +
        '<label>Poids kg<input name="' + prefix + 'poids" type="number" step="0.1" min="0.3" max="400"></label>' +
        '<label>Taille cm<input name="' + prefix + 'taille" type="number" min="20" max="250"></label>' +
        '<label>SpO₂ %<input name="' + prefix + 'saturation" type="number" min="40" max="100"></label>' +
        '<label>Glycémie g/L<input name="' + prefix + 'glycemie" type="number" step="0.01" min="0.1" max="10"></label>' +
      '</div>';
  }

  function init(root) {
    el = root;
    el.innerHTML = '' +
      // ----- Liste -----
      '<div id="pat-liste">' +
        '<div class="toolbar">' +
          '<input type="search" id="pat-search" aria-label="Rechercher un patient" placeholder="Rechercher : nom, prénom, téléphone ou n° de dossier…">' +
          '<button type="button" class="btn btn--small" id="pat-add">+ Nouveau patient</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="stock-table">' +
          '<thead><tr><th>N°</th><th>Nom</th><th>Sexe / âge</th><th>Téléphone</th><th>Enregistré le</th></tr></thead>' +
          '<tbody id="pat-body"></tbody></table>' +
          '<p class="empty hidden" id="pat-empty"></p></div>' +
      '</div>' +
      // ----- Fiche -----
      '<div id="pat-fiche" class="hidden"></div>' +
      // ----- Dialogue identité -----
      '<dialog id="dlg-patient"><form class="form" id="form-patient" method="dialog">' +
        '<h2 id="pat-form-title">Nouveau patient</h2>' +
        '<div class="form__row">' +
          '<label>Prénom *<input name="prenom" required maxlength="80"></label>' +
          '<label>Nom *<input name="nom" required maxlength="80"></label>' +
        '</div>' +
        '<div class="form__row">' +
          '<label>Sexe<select name="sexe"><option value="">—</option><option value="F">Féminin</option><option value="M">Masculin</option></select></label>' +
          '<label>Âge<input name="age_valeur" type="number" min="0" max="1560" step="1" inputmode="numeric"></label>' +
          '<label>Unité de l’âge<select name="age_unite"><option value="ans">Ans</option><option value="mois">Mois</option></select></label>' +
        '</div>' +
        '<div class="form__row">' +
          '<label>Téléphone<input name="telephone" type="tel" placeholder="70 00 00 00"></label>' +
          '<label>Profession<input name="profession"></label>' +
        '</div>' +
        '<label>Adresse / quartier<input name="adresse" placeholder="Ex : Banconi Zekenekorobougou"></label>' +
        '<label>Personne à prévenir<input name="contact_urgence" placeholder="Nom et téléphone"></label>' +
        '<p class="form__error" role="alert" id="pat-form-err"></p>' +
        '<div class="dialog-actions"><button type="button" class="btn btn--ghost" data-close>Annuler</button><button class="btn">Enregistrer</button></div>' +
      '</form></dialog>' +
      // ----- Dialogue infos médicales -----
      '<dialog id="dlg-medical"><form class="form" id="form-medical" method="dialog">' +
        '<h2>Informations médicales</h2>' +
        '<label>Groupe sanguin<select name="groupe_sanguin"><option value="">Inconnu</option>' +
          ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(function (g) { return "<option>" + g + "</option>"; }).join("") +
        '</select></label>' +
        '<label>Allergies<textarea name="allergies" rows="2" placeholder="Ex : pénicilline"></textarea></label>' +
        '<label>Antécédents<textarea name="antecedents" rows="3" placeholder="Ex : HTA, diabète, chirurgie…"></textarea></label>' +
        '<label>Traitements en cours<textarea name="traitements_en_cours" rows="2"></textarea></label>' +
        '<p class="form__error" role="alert" id="med-form-err"></p>' +
        '<div class="dialog-actions"><button type="button" class="btn btn--ghost" data-close>Annuler</button><button class="btn">Enregistrer</button></div>' +
      '</form></dialog>' +
      // ----- Dialogue constantes -----
      '<dialog id="dlg-const"><form class="form" id="form-const" method="dialog">' +
        '<h2>Prise de constantes</h2><p class="small-muted">Tous les champs sont facultatifs.</p>' + constantesHtml("") +
        '<label>Note<input name="note"></label>' +
        '<p class="form__error" role="alert" id="const-form-err"></p>' +
        '<div class="dialog-actions"><button type="button" class="btn btn--ghost" data-close>Annuler</button><button class="btn">Enregistrer</button></div>' +
      '</form></dialog>' +
      // ----- Dialogue consultation -----
      '<dialog id="dlg-consult" class="dialog--large"><form class="form" id="form-consult" method="dialog">' +
        '<h2 id="consult-title">Nouvelle consultation</h2>' +
        '<label>Motif *<input name="motif" required placeholder="Ex : fièvre depuis 3 jours"></label>' +
        '<details class="consult-const"><summary>Constantes (facultatives)</summary>' + constantesHtml("c_") + '</details>' +
        '<label>Examen clinique<textarea name="examen" rows="3"></textarea></label>' +
        '<label>Diagnostic<textarea name="diagnostic" rows="2"></textarea></label>' +
        '<label>Traitement / prescription<textarea name="traitement" rows="3"></textarea></label>' +
        '<label>Notes<textarea name="notes" rows="2"></textarea></label>' +
        '<p class="form__error" role="alert" id="consult-form-err"></p>' +
        '<div class="dialog-actions"><button type="button" class="btn btn--ghost" data-close>Annuler</button><button class="btn">Enregistrer</button></div>' +
      '</form></dialog>' +
      // ----- Dialogue ordonnance -----
      '<dialog id="dlg-ordo" class="dialog--large"><form class="form" id="form-ordo" method="dialog">' +
        '<h2>Nouvelle ordonnance</h2>' +
        '<p class="small-muted" id="ordo-info"></p>' +
        '<div id="ordo-lignes"></div>' +
        '<datalist id="ordo-articles"></datalist>' +
        '<button type="button" class="btn btn--small btn--ghost" id="ordo-add-ligne">+ Ajouter un médicament</button>' +
        '<label>Conseils / remarques<textarea name="notes" rows="2"></textarea></label>' +
        '<p class="small-muted">Cochez « Délivré » pour les médicaments donnés par le cabinet : ils seront sortis du stock.</p>' +
        '<p class="form__error" role="alert" id="ordo-form-err"></p>' +
        '<div class="dialog-actions"><button type="button" class="btn btn--ghost" data-close>Annuler</button>' +
          '<button class="btn btn--ghost" value="save">Enregistrer</button><button class="btn" value="print">Enregistrer et imprimer</button></div>' +
      '</form></dialog>';

    var timer;
    $("#pat-search", el).addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(chargerListe, 300);
    });
    $("#pat-add", el).addEventListener("click", function () { ouvrirFormPatient(null); });
    $("#pat-body", el).addEventListener("click", function (e) {
      var tr = e.target.closest("tr[data-id]");
      if (tr) ouvrirFiche(tr.dataset.id);
    });
    $("#pat-fiche", el).addEventListener("click", modifierConsultation);
    $("#pat-fiche", el).addEventListener("click", actionsFiche);
    $("#form-patient", el).addEventListener("submit", enregistrerPatient);
    $("#form-medical", el).addEventListener("submit", enregistrerMedical);
    $("#form-const", el).addEventListener("submit", enregistrerConstantes);
    $("#form-consult", el).addEventListener("submit", enregistrerConsultation);
    $("#form-ordo", el).addEventListener("submit", enregistrerOrdonnance);
    $("#ordo-add-ligne", el).addEventListener("click", function () { ajouterLigneOrdo(); });
    $("#ordo-lignes", el).addEventListener("click", function (e) {
      var b = e.target.closest("[data-del-ligne]");
      if (b && $("#ordo-lignes", el).children.length > 1) b.closest(".ordo-ligne").remove();
    });
    $("#ordo-lignes", el).addEventListener("input", majDelivrable);
  }

  // ---------------- Ordonnances ----------------
  var articlesStock = [];

  function ajouterLigneOrdo(l) {
    l = l || {};
    var div = document.createElement("div");
    div.className = "ordo-ligne";
    div.innerHTML =
      '<label>Médicament *<input data-f="medicament" list="ordo-articles" value="' + esc(l.medicament || "") + '" placeholder="Ex : Paracétamol 500 mg"></label>' +
      '<label>Posologie<input data-f="posologie" value="' + esc(l.posologie || "") + '" placeholder="1 cp matin, midi et soir"></label>' +
      '<label>Durée<input data-f="duree" value="' + esc(l.duree || "") + '" placeholder="5 jours"></label>' +
      '<label>Qté<input data-f="quantite" value="' + esc(l.quantite || "") + '" placeholder="1 boîte"></label>' +
      '<label class="ordo-deliv" title="Sortir du stock du cabinet"><input type="checkbox" data-f="delivre" disabled> Délivré</label>' +
      '<button type="button" class="icon-btn" data-del-ligne title="Retirer">✕</button>';
    $("#ordo-lignes", el).appendChild(div);
  }

  function articleDe(nom) {
    nom = (nom || "").trim().toLowerCase();
    return articlesStock.find(function (a) { return a.nom.toLowerCase() === nom; });
  }

  // « Délivré » n'est possible que pour un article existant dans le stock
  function majDelivrable() {
    G.$$(".ordo-ligne", el).forEach(function (row) {
      var a = articleDe($("[data-f=medicament]", row).value);
      var cb = $("[data-f=delivre]", row);
      cb.disabled = !a || a.quantite <= 0;
      if (cb.disabled) cb.checked = false;
      cb.parentElement.title = a ? "En stock : " + a.quantite + " " + (a.unite || "") : "Pas dans le stock du cabinet";
    });
  }

  async function ouvrirOrdonnance(consultationId) {
    var f = $("#form-ordo", el);
    f.reset();
    f.dataset.consultation = consultationId || "";
    $("#ordo-lignes", el).innerHTML = "";
    ajouterLigneOrdo();
    $("#ordo-form-err", el).textContent = "";
    var c = consultationId && patient._consultations.find(function (x) { return x.id === consultationId; });
    $("#ordo-info", el).textContent = patient.prenom + " " + patient.nom + (c ? " — consultation du " + G.fmtDate(c.date) + (c.diagnostic ? " (" + c.diagnostic + ")" : "") : "");
    $("#dlg-ordo", el).showModal();
    var r = await G.db.from("articles").select("id, nom, quantite, unite").order("nom");
    articlesStock = r.error ? [] : r.data;
    $("#ordo-articles", el).innerHTML = articlesStock.map(function (a) { return '<option value="' + esc(a.nom) + '">'; }).join("");
    majDelivrable();
  }

  async function enregistrerOrdonnance(e) {
    e.preventDefault();
    var f = e.target, err = $("#ordo-form-err", el);
    var imprimerApres = e.submitter && e.submitter.value === "print";
    var lignes = [], delivres = [];
    G.$$(".ordo-ligne", el).forEach(function (row) {
      var l = {};
      ["medicament", "posologie", "duree", "quantite"].forEach(function (k) { l[k] = $("[data-f=" + k + "]", row).value.trim(); });
      if (!l.medicament) return;
      lignes.push(l);
      if ($("[data-f=delivre]", row).checked) delivres.push({ article: articleDe(l.medicament), qte: parseInt(l.quantite, 10) || 1 });
    });
    if (!lignes.length) { err.textContent = "Ajoutez au moins un médicament."; return; }
    var r = await G.db.from("ordonnances").insert({
      patient_id: patient.id,
      consultation_id: f.dataset.consultation || null,
      lignes: lignes,
      notes: f.elements.notes.value.trim() || null
    }).select().single();
    if (r.error) { err.textContent = G.errMsg(r.error); return; }

    var echecs = [];
    for (var i = 0; i < delivres.length; i++) {
      var d = delivres[i];
      var m = await G.db.rpc("enregistrer_mouvement", {
        p_article_id: d.article.id, p_type: "out", p_quantite: d.qte,
        p_note: "Ordonnance N° " + r.data.numero + " — " + patient.prenom + " " + patient.nom
      });
      if (m.error) echecs.push(d.article.nom + " (" + G.errMsg(m.error) + ")");
    }
    $("#dlg-ordo", el).close();
    if (echecs.length) G.toast("Ordonnance enregistrée, mais sortie de stock impossible pour : " + echecs.join(", "), true);
    else G.toast("Ordonnance N° " + r.data.numero + " enregistrée." + (delivres.length ? " Stock mis à jour." : ""));
    if (imprimerApres) imprimerOrdonnance(r.data);
    ouvrirFiche(patient.id);
  }

  // Symbole médical (coupe d'Hygie) dessiné en SVG

  // Constantes à reporter sur l'ordonnance : celles de la consultation, sinon les plus récentes du même jour
  function constantesPour(o) {
    var list = patient._constantes || [];
    var c = o.consultation_id && list.find(function (k) { return k.consultation_id === o.consultation_id; });
    if (c) return c;
    var jour = String(o.date).slice(0, 10);
    return list.find(function (k) { return String(k.pris_le).slice(0, 10) === jour; }) || {};
  }
  function dernierPoids() {
    var k = (patient._constantes || []).find(function (x) { return x.poids; });
    return k ? k.poids : null;
  }

  // Ordonnance au modèle du carnet du cabinet (format A5)
  function imprimerOrdonnance(o) {
    var p = patient, cfg = G.cfg, k = constantesPour(o);
    var poids = k.poids || dernierPoids();
    var d = new Date(o.date);
    var champ = function (label, val, cls) {
      return '<div class="ch ' + (cls || "") + '"><span>' + label + ' :</span><b>' + (val ? esc(val) : "&nbsp;") + '</b></div>';
    };
    var fond = cfg.fondOrdonnance || "#f5cde0";
    var css = '' +
      '@page{size:A5;margin:0}' +
      '*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      'html,body{margin:0}body{color:#24408e;font-family:Arial,Helvetica,sans-serif;font-size:12px}' +
      '.page{width:148mm;min-height:210mm;margin:0 auto;padding:9mm 10mm;display:flex;flex-direction:column;background:' + fond + '}' +
      '.tete{display:flex;align-items:center;gap:8px}' +
      '.tete img{flex:none}' +
      '.tete .txt{flex:1;text-align:center}' +
      '.cadre{border:1.5px solid #24408e;border-radius:14px;padding:3px 8px;font-family:Georgia,"Times New Roman",serif;font-weight:700;font-size:16.5px;letter-spacing:.2px;white-space:nowrap}' +
      '.adr{font-weight:700;font-size:10.5px;margin-top:5px}.tel{font-weight:700;font-size:10.5px}' +
      '.champs{display:grid;grid-template-columns:2.3fr 1fr 1.2fr;gap:5px 10px;margin-top:10px}' +
      '.champs2{grid-template-columns:2.3fr 1fr .8fr .8fr}' +
      '.ch{display:flex;gap:4px;align-items:baseline;white-space:nowrap}' +
      '.ch span{font-size:11.5px}.ch b{flex:1;border-bottom:1px dotted #24408e;color:#111;font-weight:600;font-size:12.5px;padding-left:3px;white-space:normal;overflow-wrap:anywhere;min-width:0}' +
      '.trait{border:0;border-top:2px solid #24408e;margin:8px 0 2px}.trait2{border:0;border-top:1px solid #24408e;margin:0 0 6px}' +
      'h1{font-family:"Brush Script MT","Lucida Handwriting","Segoe Script",cursive;font-style:italic;font-weight:700;font-size:26px;text-align:center;margin:2px 0 12px}' +
      'h1 span{border-bottom:2px solid #24408e;padding:0 6px}' +
      '.corps{overflow-wrap:anywhere;flex:1;color:#111;font-size:13px}' +
      '.corps ol{padding-left:20px;margin:0}.corps li{break-inside:avoid;margin-bottom:11px}.corps li strong{font-size:13.5px}' +
      '.pos{color:#333}.note{margin-top:10px;font-style:italic}' +
      '.bas{break-inside:avoid;display:flex;flex-direction:column;align-items:flex-end;margin-top:10px;gap:4px}' +
      '.cachet{width:40mm;height:30mm;margin-right:14mm;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#9fb1db;font-size:9px}' +
      '@media screen{.cachet{border:1px dashed #8c9fd0}}@media print{.cachet{color:transparent}}' +
      '.date{font-weight:700;font-size:12px;text-align:right}.date b{color:#111;font-weight:600}.med{font-size:10.5px;color:#111;margin-top:4px}' +
      '.voeux{margin-top:8px;border:1.5px solid #24408e;border-radius:14px;text-align:center;padding:4px;font-family:"Brush Script MT","Lucida Handwriting","Segoe Script",cursive;font-style:italic;font-size:17px}' +
      '.num{font-size:9px;color:#7a8bb8;text-align:right;margin-top:3px}' +
      '@media screen{body{background:#eef0f6;padding-bottom:20px}.page{box-shadow:0 4px 20px rgba(0,0,0,.15)}}';

    var corps = '<div class="page">' +
      '<div class="tete">' + G.logoImpression("logo-ordonnance", 62, 78) + '<div class="txt">' +
        '<span class="cadre">CABINET MEDICAL « AMIDOU DOUNAKE »</span>' +
        '<div class="adr">' + esc(cfg.adresseOrdonnance || "Banconi Zèkènèkorobougou Face à la Pharmacie Djiguiya au Razel") + '</div>' +
        '<div class="tel">Tél : ' + esc(cfg.telephones || "") + ' Bamako - Mali</div>' +
      '</div></div>' +
      '<div class="champs">' + champ("Prénom", p.prenom) + champ("Age", agePatient(p)) +
        champ("Poids", poids ? poids + " kg" : "") + '</div>' +
      '<div class="champs champs2">' + champ("Nom", p.nom) + champ("Sexe", p.sexe || "") +
        champ("TA", fmtTension(k)) +
        champ("T°", k.temperature ? k.temperature + "°" : "") + '</div>' +
      '<hr class="trait"><hr class="trait2">' +
      '<h1><span>Ordonnance Médicale</span></h1>' +
      '<div class="corps"><ol>' + o.lignes.map(function (l) {
        return '<li><strong>' + esc(l.medicament) + '</strong>' + (l.quantite ? ' — ' + esc(l.quantite) : "") +
          (l.posologie || l.duree ? '<br><span class="pos">' + esc([l.posologie, l.duree ? "pendant " + l.duree : ""].filter(Boolean).join(", ")) + '</span>' : "") + '</li>';
      }).join("") + '</ol>' +
        (o.notes ? '<p class="note">' + G.nl2br(o.notes) + '</p>' : "") + '</div>' +
      '<div class="bas"><div class="cachet">Cachet et signature</div>' +
        '<div class="date">Bamako le, <b>' + String(d.getUTCDate()).padStart(2, "0") + ' / ' + String(d.getUTCMonth() + 1).padStart(2, "0") + ' / ' + d.getUTCFullYear() + '</b>' +
        (o.medecin_nom ? '<div class="med">' + esc(o.medecin_nom) + '</div>' : "") + '</div></div>' +
      '<div class="voeux">' + esc(cfg.voeuxOrdonnance || "Avec nos Vœux de Meilleure Santé") + '</div>' +
      '<div class="num">Ordonnance N° ' + o.numero + ' · Dossier ' + G.numDossier(p.numero) + '</div>' +
    '</div>';
    G.imprimerPage("Ordonnance " + o.numero + " — " + p.prenom + " " + p.nom, css, corps);
  }

  // ---------------- Liste ----------------
  async function chargerListe() {
    var q = $("#pat-search", el).value.trim().replace(/[,()%*\\]/g, " ").trim();
    var req = G.db.from("patients").select("id, numero, nom, prenom, sexe, date_naissance, age_mois, telephone, cree_le");
    if (q) {
      var num = q.replace(/^P-?0*/i, "");
      var filtres = ["nom.ilike.*" + q + "*", "prenom.ilike.*" + q + "*", "telephone.ilike.*" + q.replace(/\s/g, "") + "*"];
      if (/^\d+$/.test(num)) filtres.push("numero.eq." + num);
      // "Awa Traoré" : chercher aussi sur chaque mot
      q.split(/\s+/).filter(function (w) { return w.length > 1; }).forEach(function (w) {
        filtres.push("nom.ilike.*" + w + "*", "prenom.ilike.*" + w + "*");
      });
      req = req.or(filtres.join(",")).order("nom").limit(100);
    } else {
      req = req.order("cree_le", { ascending: false }).limit(50);
    }
    var r = await req;
    if (r.error) { G.status(G.errMsg(r.error), true); return; }
    $("#pat-body", el).innerHTML = r.data.map(function (p) {
      return '<tr data-id="' + p.id + '" class="clickable">' +
        '<td class="mono">' + G.numDossier(p.numero) + '</td>' +
        '<td><button type="button" class="fiche-link">' + esc(p.prenom) + ' ' + esc(p.nom) + '</button></td>' +
        '<td>' + esc(p.sexe || "—") + (agePatient(p) ? " · " + agePatient(p) : "") + '</td>' +
        '<td>' + esc(p.telephone || "—") + '</td>' +
        '<td>' + G.fmtDate(p.cree_le) + '</td></tr>';
    }).join("");
    var vide = $("#pat-empty", el);
    vide.classList.toggle("hidden", r.data.length > 0);
    vide.textContent = q ? "Aucun patient trouvé." : "Aucun patient enregistré. Cliquez sur « + Nouveau patient ».";
  }

  // ---------------- Formulaire identité ----------------
  function champsAge(p) {
    if (!p) return { age_unite: "ans" };
    if (p.age_mois != null) {
      if (p.age_mois < 12 || p.age_mois % 12 !== 0) return { age_valeur: p.age_mois, age_unite: "mois" };
      return { age_valeur: p.age_mois / 12, age_unite: "ans" };
    }
    var historique = G.ageTexte(p.date_naissance);
    return historique
      ? { age_valeur: parseInt(historique, 10), age_unite: historique.endsWith("mois") ? "mois" : "ans" }
      : { age_unite: "ans" };
  }

  function agePatient(p) {
    var age = champsAge(p);
    if (age.age_valeur == null) return "";
    return age.age_valeur + " " + (age.age_unite === "ans" && age.age_valeur === 1 ? "an" : age.age_unite);
  }

  function ouvrirFormPatient(p, prerempli) {
    var dialogue = $("#dlg-patient", el);
    var f = $("#form-patient", dialogue);
    $("h2", dialogue).textContent = p ? "Modifier le patient" : "Nouveau patient";
    var age = champsAge(p);
    G.remplirForm(f, Object.assign({}, p || prerempli, age));
    f.dataset.ageHistorique = p && p.age_mois == null && p.date_naissance
      ? String(age.age_valeur) + ":" + age.age_unite : "";
    f.dataset.id = p ? p.id : "";
    $("#pat-form-err", el).textContent = "";
    dialogue.showModal();
  }

  async function enregistrerPatient(e) {
    e.preventDefault();
    var f = e.target, d = G.lireForm(f), r;
    if (!d.nom || !d.prenom) { $("#pat-form-err", el).textContent = "Nom et prénom obligatoires."; return; }
    var age = d.age_valeur === null ? null : Number(d.age_valeur) * (d.age_unite === "ans" ? 12 : 1);
    if (age !== null && (!Number.isInteger(age) || age < 0 || age > 1560)) {
      $("#pat-form-err", el).textContent = "Saisissez un âge entier compris entre 0 et 130 ans (1 560 mois).";
      return;
    }
    // Une modification d’identité seule conserve le calcul à partir de la date historique.
    if (f.dataset.ageHistorique !== d.age_valeur + ":" + d.age_unite) d.age_mois = age;
    delete d.age_valeur;
    delete d.age_unite;
    if (f.dataset.id) r = await G.db.from("patients").update(d).eq("id", f.dataset.id).select().single();
    else r = await G.db.from("patients").insert(d).select().single();
    if (r.error) { $("#pat-form-err", el).textContent = G.errMsg(r.error); return; }
    $("#dlg-patient", el).close();
    if (rdvALier) {
      await G.db.from("rendez_vous").update({ patient_id: r.data.id }).eq("id", rdvALier);
      rdvALier = null;
    }
    G.toast(f.dataset.id ? "Patient modifié." : "Patient enregistré : " + G.numDossier(r.data.numero));
    ouvrirFiche(r.data.id);
  }

  // ---------------- Fiche ----------------
  async function ouvrirFiche(id) {
    if (!patient || patient.id !== id) ongletFiche = "identite";
    $("#pat-liste", el).classList.add("hidden");
    var fiche = $("#pat-fiche", el);
    fiche.classList.remove("hidden");
    fiche.innerHTML = '<p class="small-muted">Chargement…</p>';

    var vide = Promise.resolve({ data: [] }), rien = Promise.resolve({ data: null });
    var soin = G.soignant(), caisse = G.peut("admin", "medecin", "secretaire");
    var res = await Promise.all([
      G.db.from("patients").select("*").eq("id", id).single(),
      soin ? G.db.from("patients_medical").select("*").eq("patient_id", id).maybeSingle() : rien,
      soin ? G.db.from("constantes").select("*").eq("patient_id", id).order("pris_le", { ascending: false }).limit(20) : vide,
      soin ? G.db.from("consultations").select("*").eq("patient_id", id).order("date", { ascending: false }).limit(100) : vide,
      soin ? G.db.from("ordonnances").select("*").eq("patient_id", id).order("date", { ascending: false }).limit(100) : vide,
      caisse ? G.db.from("paiements").select("*").eq("patient_id", id).order("date", { ascending: false }).limit(100) : vide
    ]);
    var err = res.find(function (r) { return r.error; });
    if (err) { fiche.innerHTML = '<p class="form__error">' + esc(G.errMsg(err.error)) + '</p>'; return; }

    patient = res[0].data;
    patient._medical = res[1].data;
    patient._constantes = res[2].data || [];
    patient._consultations = res[3].data || [];
    patient._ordonnances = res[4].data || [];
    patient._paiements = res[5].data || [];
    renderFiche();
  }

  function info(label, val) {
    return val ? '<div class="kv"><span>' + label + '</span><strong>' + esc(val) + '</strong></div>' : "";
  }

  function renderFiche() {
    var p = patient, m = p._medical || {};
    var html = '' +
      '<div class="toolbar"><button class="btn btn--small btn--ghost" id="pat-back">← Liste des patients</button></div>' +
      '<div class="fiche-head card-box">' +
        '<div><span class="mono muted">' + G.numDossier(p.numero) + '</span>' +
          '<h2>' + esc(p.prenom) + ' ' + esc(p.nom) + '</h2>' +
          '<p class="muted">' + [p.sexe === "F" ? "Femme" : p.sexe === "M" ? "Homme" : "",
            agePatient(p)]
            .filter(Boolean).join(" · ") + '</p></div>' +
        '<div class="actions">' +
          (G.encaisser ? '<button class="btn btn--small" id="pat-pay">Encaisser</button>' : "") +
          '<button type="button" class="btn btn--small btn--ghost" id="pat-edit">Modifier le patient</button>' +
          (G.peut("admin") ? '<button type="button" class="btn btn--small btn--danger" id="pat-delete">Supprimer le dossier</button>' : '') +
        '</div>' +
        (G.soignant() && m.allergies ? '<p class="alert-allergie">⚠️ Allergies : ' + esc(m.allergies) + '</p>' : "") +
      '</div>' +
      '<div class="sections-tabs" role="tablist" aria-label="Sections du dossier"></div>' +
      '<section class="card-box" data-section-onglet="identite" data-label="Identité">' +
        '<h3>Coordonnées</h3><div class="kv-grid">' +
          info("Téléphone", p.telephone) + info("Adresse", p.adresse) +
          info("Profession", p.profession) + info("Personne à prévenir", p.contact_urgence) +
        '</div>' +
      '</section>';

    if (G.soignant()) {
      html += '' +
        '<div class="card-box" data-section-onglet="medical" data-label="Informations médicales">' +
          '<div class="card-box__head"><h3>Informations médicales</h3><button class="btn btn--small btn--ghost" id="med-edit">Modifier</button></div>' +
          '<div class="kv-grid">' +
            info("Groupe sanguin", m.groupe_sanguin) + info("Antécédents", m.antecedents) +
            info("Traitements en cours", m.traitements_en_cours) +
          '</div>' +
          (!m.groupe_sanguin && !m.allergies && !m.antecedents && !m.traitements_en_cours ? '<p class="small-muted">Aucune information renseignée.</p>' : "") +
        '</div>' +

        '<div class="card-box" data-section-onglet="constantes" data-label="Constantes">' +
          '<div class="card-box__head"><h3>Constantes</h3><button class="btn btn--small" id="const-add">+ Prendre les constantes</button></div>' +
          renderConstantes(p._constantes) +
        '</div>' +

        '<div class="card-box" data-section-onglet="consultations" data-label="Consultations">' +
          '<div class="card-box__head"><h3>Consultations (' + p._consultations.length + ')</h3>' +
            (G.peut("admin", "medecin") ? '<button class="btn btn--small" id="consult-add">+ Nouvelle consultation</button>' : "") +
          '</div>' +
          renderConsultations(p._consultations) +
        '</div>' +

        '<div class="card-box" data-section-onglet="ordonnances" data-label="Ordonnances">' +
          '<div class="card-box__head"><h3>Ordonnances (' + p._ordonnances.length + ')</h3>' +
            (G.peut("admin", "medecin") ? '<button class="btn btn--small" id="ordo-add">+ Nouvelle ordonnance</button>' : "") +
          '</div>' +
          renderOrdonnances(p._ordonnances) +
        '</div>' + '<div data-section-onglet="imagerie" data-label="Imagerie"></div>';
    }

    if (G.peut("admin", "medecin", "secretaire")) {
      html += '<div class="card-box" data-section-onglet="paiements" data-label="Paiements"><div class="card-box__head"><h3>Paiements</h3></div>' + renderPaiements(p._paiements) + '</div>';
    }

    var fiche = $("#pat-fiche", el);
    fiche.innerHTML = html;
    G.onglets(fiche, "pat", ongletFiche, function (cle, panneau) {
      ongletFiche = cle;
      if (cle === "imagerie" && !panneau.firstElementChild) G.afficherImagerie(panneau, p);
    });
    $("#pat-back", fiche).addEventListener("click", retourListe);
    $("#pat-edit", fiche).addEventListener("click", function () { ouvrirFormPatient(patient); });
    var supprimer = $("#pat-delete", fiche);
    if (supprimer) supprimer.addEventListener("click", function () { supprimerPatient(p, supprimer); });
    var pay = $("#pat-pay", fiche);
    if (pay) pay.addEventListener("click", function () {
      G.encaisser({ patient_id: patient.id, patient_nom: patient.prenom + " " + patient.nom, apres: function () { ouvrirFiche(patient.id); } });
    });
    var oa = $("#ordo-add", fiche);
    if (oa) oa.addEventListener("click", function () { ouvrirOrdonnance(null); });
    if (G.soignant()) {
      $("#med-edit", fiche).addEventListener("click", function () {
        G.remplirForm($("#form-medical", el), patient._medical);
        $("#med-form-err", el).textContent = "";
        $("#dlg-medical", el).showModal();
      });
      $("#const-add", fiche).addEventListener("click", function () {
        G.remplirForm($("#form-const", el), null);
        $("#const-form-err", el).textContent = "";
        $("#dlg-const", el).showModal();
      });
      var ca = $("#consult-add", fiche);
      if (ca) ca.addEventListener("click", function () {
        var f = $("#form-consult", el);
        G.remplirForm(f, null);
        f.dataset.id = "";
        $("#consult-title", el).textContent = "Nouvelle consultation";
        $("details", f).open = true;
        $("#consult-form-err", el).textContent = "";
        $("#dlg-consult", el).showModal();
      });
    }
  }

  function modifierConsultation(e) {
    var b = e.target.closest("[data-edit-consult]");
    if (!b || !patient) return;
    var c = patient._consultations.find(function (x) { return x.id === b.dataset.editConsult; });
    if (!c) return;
    var f = $("#form-consult", el);
    G.remplirForm(f, c);
    f.dataset.id = c.id;
    $("details", f).open = false;
    $("#consult-title", el).textContent = "Modifier la consultation du " + G.fmtDate(c.date);
    $("#consult-form-err", el).textContent = "";
    $("#dlg-consult", el).showModal();
  }

  function fmtTension(c) {
    if (c.tension_sys == null && c.tension_dia == null) return "";
    var formater = function (valeur) {
      return valeur == null ? "—" : String(valeur / 10).replace(".", ",");
    };
    return formater(c.tension_sys) + "/" + formater(c.tension_dia);
  }

  function fmtConst(c) {
    var parts = [];
    var tension = fmtTension(c);
    if (tension) parts.push("TA " + tension);
    if (c.temperature) parts.push(c.temperature + " °C");
    if (c.pouls) parts.push(c.pouls + " bpm");
    if (c.poids) parts.push(c.poids + " kg");
    if (c.taille) parts.push(c.taille + " cm");
    if (c.saturation) parts.push("SpO₂ " + c.saturation + " %");
    if (c.glycemie) parts.push("Gly " + c.glycemie + " g/L");
    return parts.join(" · ");
  }

  function renderConstantes(list) {
    if (!list.length) return '<p class="small-muted">Aucune constante enregistrée.</p>';
    return '<div class="table-wrap table-wrap--flat"><table class="stock-table"><thead><tr><th>Date</th><th>Mesures</th><th>Par</th><th>Note</th></tr></thead><tbody>' +
      list.map(function (c) {
        var alerte = (c.temperature >= 38) || (c.tension_sys >= 140) || (c.tension_dia >= 90) || (c.saturation && c.saturation < 94);
        return '<tr><td>' + G.fmtDateTime(c.pris_le) + '</td><td' + (alerte ? ' class="val-alerte"' : "") + '>' + esc(fmtConst(c)) + '</td>' +
          '<td>' + esc(c.pris_par_nom || "—") + '</td><td class="motif">' + esc(c.note || "") + '</td></tr>';
      }).join("") + '</tbody></table></div>';
  }

  function renderConsultations(list) {
    if (!list.length) return '<p class="small-muted">Aucune consultation.</p>';
    return '<div data-lots>' + list.map(function (c) {
      var cst = patient._constantes.find(function (k) { return k.consultation_id === c.id; });
      return '<article class="consult">' +
        '<header><strong>' + G.fmtDateTime(c.date) + '</strong> · ' + esc(c.medecin_nom || "") +
          (G.peut("admin", "medecin") ? ' <button class="icon-btn" data-edit-consult="' + c.id + '" title="Modifier">✏️</button>' +
            ' <button class="btn btn--small btn--ghost" data-ordo-consult="' + c.id + '">Ordonnance</button>' : "") +
          (G.encaisser ? ' <button class="btn btn--small btn--ghost" data-pay-consult="' + c.id + '">Encaisser</button>' : "") +
        '</header>' +
        '<p><span class="lbl">Motif</span>' + G.nl2br(c.motif) + '</p>' +
        (cst ? '<p><span class="lbl">Constantes</span>' + esc(fmtConst(cst)) + '</p>' : "") +
        (c.examen ? '<p><span class="lbl">Examen</span>' + G.nl2br(c.examen) + '</p>' : "") +
        (c.diagnostic ? '<p><span class="lbl">Diagnostic</span><strong>' + G.nl2br(c.diagnostic) + '</strong></p>' : "") +
        (c.traitement ? '<p><span class="lbl">Traitement</span>' + G.nl2br(c.traitement) + '</p>' : "") +
        (c.notes ? '<p><span class="lbl">Notes</span>' + G.nl2br(c.notes) + '</p>' : "") +
        '</article>';
    }).join("") + '</div>';
  }

  function renderOrdonnances(list) {
    if (!list.length) return '<p class="small-muted">Aucune ordonnance.</p>';
    return '<div class="table-wrap table-wrap--flat"><table class="stock-table"><thead><tr><th>N°</th><th>Date</th><th>Médicaments</th><th>Médecin</th><th></th></tr></thead><tbody>' +
      list.map(function (o) {
        return '<tr><td class="mono">' + o.numero + '</td><td>' + G.fmtDate(o.date) + '</td>' +
          '<td class="motif">' + esc(o.lignes.map(function (l) { return l.medicament; }).join(", ")) + '</td>' +
          '<td>' + esc(o.medecin_nom || "—") + '</td>' +
          '<td><button class="btn btn--small btn--ghost" data-print-ordo="' + o.id + '">Imprimer</button></td></tr>';
      }).join("") + '</tbody></table></div>';
  }

  var MODES = { especes: "Espèces", orange_money: "Orange Money", moov_money: "Moov Money", autre: "Autre" };
  function renderPaiements(list) {
    if (!list.length) return '<p class="small-muted">Aucun paiement.</p>';
    var total = list.filter(function (x) { return !x.annule; }).reduce(function (s, x) { return s + x.total; }, 0);
    return '<div class="table-wrap table-wrap--flat"><table class="stock-table"><thead><tr><th>Reçu</th><th>Date</th><th>Détail</th><th>Mode</th><th class="r">Montant</th><th></th></tr></thead><tbody>' +
      list.map(function (x) {
        return '<tr' + (x.annule ? ' class="row-off"' : "") + '><td class="mono">' + x.numero + '</td><td>' + G.fmtDate(x.date) + '</td>' +
          '<td class="motif">' + esc(x.lignes.map(function (l) { return l.libelle; }).join(", ")) + (x.annule ? ' <span class="badge badge--out">Annulé</span>' : "") + '</td>' +
          '<td>' + MODES[x.mode] + '</td><td class="r"><strong>' + G.fcfa(x.total) + '</strong></td>' +
          '<td><button class="btn btn--small btn--ghost" data-print-recu="' + x.id + '">Reçu</button></td></tr>';
      }).join("") + '</tbody></table></div><p class="total-ligne">Total payé : <strong>' + G.fcfa(total) + '</strong></p>';
  }

  function actionsFiche(e) {
    if (!patient) return;
    var b;
    if ((b = e.target.closest("[data-ordo-consult]"))) ouvrirOrdonnance(b.dataset.ordoConsult);
    else if ((b = e.target.closest("[data-print-ordo]"))) {
      imprimerOrdonnance(patient._ordonnances.find(function (o) { return o.id === b.dataset.printOrdo; }));
    } else if ((b = e.target.closest("[data-pay-consult]"))) {
      G.encaisser({ patient_id: patient.id, patient_nom: patient.prenom + " " + patient.nom, consultation_id: b.dataset.payConsult,
        apres: function () { ouvrirFiche(patient.id); } });
    } else if ((b = e.target.closest("[data-print-recu]"))) {
      G.imprimerRecu(patient._paiements.find(function (x) { return x.id === b.dataset.printRecu; }));
    }
  }

  async function supprimerPatient(dossier, bouton) {
    if (!G.peut("admin") || bouton.disabled) return;
    var raisonRecu = "Ce dossier contient des reçus protégés. La suppression du dossier est indisponible.";
    if (dossier._paiements.length) { G.toast(raisonRecu, true); return; }
    var confirme = window.confirm(
      "Supprimer définitivement le dossier " + G.numDossier(dossier.numero) + " de " +
      dossier.prenom + " " + dossier.nom + " ?\n\n" +
      "Les informations médicales, consultations, constantes, ordonnances et examens d’imagerie liés seront supprimés. " +
      "Les rendez-vous seront conservés sans lien avec ce dossier."
    );
    if (!confirme) return;
    bouton.disabled = true;
    try {
      var resultat = await G.db.from("patients").delete().eq("id", dossier.id).select("id").maybeSingle();
      if (!bouton.isConnected) return;
      if (resultat.error) throw resultat.error;
      if (!resultat.data) {
        G.toast("Suppression non confirmée. Actualisez la liste et vérifiez vos droits.", true);
        return;
      }
      if (patient && patient.id === dossier.id) retourListe();
      G.toast("Dossier patient supprimé.");
    } catch (erreur) {
      if (bouton.isConnected) {
        var recuProtege = /reçu est déjà annulé|annulation avec motif est autorisée|reçu ne peut pas être modifié/i
          .test(erreur.message || "");
        G.toast(recuProtege ? raisonRecu : G.errMsg(erreur), true);
      }
    } finally {
      bouton.disabled = false;
    }
  }

  function retourListe() {
    patient = null;
    $("#pat-fiche", el).classList.add("hidden");
    $("#pat-liste", el).classList.remove("hidden");
    chargerListe();
  }

  // ---------------- Enregistrements médicaux ----------------
  async function enregistrerMedical(e) {
    e.preventDefault();
    var d = G.lireForm(e.target);
    d.patient_id = patient.id;
    d.modifie_le = new Date().toISOString();
    var r = await G.db.from("patients_medical").upsert(d, { onConflict: "patient_id" });
    if (r.error) { $("#med-form-err", el).textContent = G.errMsg(r.error); return; }
    $("#dlg-medical", el).close();
    G.toast("Informations médicales enregistrées.");
    ouvrirFiche(patient.id);
  }

  function extraireConstantes(d, prefix) {
    var c = {}, rempli = false;
    CONST_CHAMPS.forEach(function (k) {
      var v = d[prefix + k];
      if (v == null) return;
      // La saisie est en cmHg. Le stockage et les seuils restent en mmHg.
      c[k] = k === "tension_sys" || k === "tension_dia" ? Math.round(Number(v) * 10) : Number(v);
      rempli = true;
    });
    return rempli ? c : null;
  }

  async function enregistrerConstantes(e) {
    e.preventDefault();
    var d = G.lireForm(e.target);
    var c = extraireConstantes(d, "");
    if (!c && !d.note) {
      $("#dlg-const", el).close();
      G.toast("Aucune constante ni note saisie.");
      return;
    }
    c = c || {};
    c.patient_id = patient.id;
    c.note = d.note;
    var r = await G.db.from("constantes").insert(c);
    if (r.error) { $("#const-form-err", el).textContent = G.errMsg(r.error); return; }
    $("#dlg-const", el).close();
    G.toast("Constantes enregistrées.");
    ouvrirFiche(patient.id);
  }

  async function enregistrerConsultation(e) {
    e.preventDefault();
    var f = e.target, d = G.lireForm(f), err = $("#consult-form-err", el);
    if (!d.motif) { err.textContent = "Le motif est obligatoire."; return; }
    var cst = extraireConstantes(d, "c_");
    var champs = { motif: d.motif, examen: d.examen, diagnostic: d.diagnostic, traitement: d.traitement, notes: d.notes };
    var r;
    if (f.dataset.id) {
      r = await G.db.from("consultations").update(champs).eq("id", f.dataset.id).select().single();
    } else {
      champs.patient_id = patient.id;
      r = await G.db.from("consultations").insert(champs).select().single();
      if (!r.error && cst) {
        cst.patient_id = patient.id;
        cst.consultation_id = r.data.id;
        var r2 = await G.db.from("constantes").insert(cst);
        if (r2.error) G.toast("Consultation enregistrée, mais pas les constantes : " + G.errMsg(r2.error), true);
      }
    }
    if (r.error) { err.textContent = G.errMsg(r.error); return; }
    $("#dlg-consult", el).close();
    G.toast("Consultation enregistrée.");
    ouvrirFiche(patient.id);
  }

  // ---------------- Point d'entrée ----------------
  // arg : id de patient (ouvrir sa fiche) ou { nouveau: {...}, rdvId } (création depuis un rendez-vous)
  function show(arg) {
    if (typeof arg === "string") { ouvrirFiche(arg); return; }
    if (!patient) chargerListe();
    else if (!arg && ongletFiche === "imagerie") $("#pat-imagerie", el)?.click();
    if (arg && arg.nouveau) {
      rdvALier = arg.rdvId || null;
      if (patient) retourListe();
      ouvrirFormPatient(null, arg.nouveau);
    }
  }

  G.module({
    id: "patients",
    label: "Patients",
    roles: ["admin", "medecin", "infirmier", "secretaire"],
    init: init,
    show: show
  });
})();
