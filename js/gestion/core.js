/*
 * Noyau de l'application de gestion : connexion Supabase, utilisateur, rôle,
 * utilitaires communs et navigation entre modules.
 * Chaque module s'enregistre avec G.module({ id, label, roles, init(el), show() }).
 */
(function () {
  "use strict";

  var cfg = window.CABINET || {};
  var G = (window.G = {
    cfg: cfg,
    db: null,
    moi: null,          // { id, email, nom, role }
    modules: [],
    ROLES: { admin: "Administrateur", medecin: "Médecin", infirmier: "Infirmier(e)", secretaire: "Secrétaire" }
  });

  G.$ = function (sel, root) { return (root || document).querySelector(sel); };
  G.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  G.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  G.nl2br = function (s) { return G.esc(s).replace(/\n/g, "<br>"); };
  G.today = function () { return new Date().toISOString().slice(0, 10); };
  G.fmtDate = function (iso) { return iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "—"; };
  G.fmtDateTime = function (iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    return d.toLocaleDateString("fr-FR", { timeZone: "Africa/Bamako" }) + " " +
      d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Bamako" });
  };
  G.age = function (iso) {
    if (!iso) return null;
    var b = new Date(iso + "T00:00:00"), n = new Date();
    var a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
    return a;
  };
  G.ageTexte = function (iso) {
    var a = G.age(iso);
    if (a === null) return "";
    if (a >= 2) return a + " ans";
    var b = new Date(iso + "T00:00:00"), n = new Date();
    var mois = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth() - (n.getDate() < b.getDate() ? 1 : 0);
    return Math.max(mois, 0) + " mois";
  };
  G.numDossier = function (n) { return "P-" + String(n).padStart(5, "0"); };

  G.errMsg = function (e) {
    var m = (e && (e.message || e.error)) || "Erreur inconnue";
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Pas de connexion Internet. Réessayez.";
    if (/row-level security|permission denied/i.test(m)) return "Votre rôle ne permet pas cette action.";
    return m;
  };

  var toastTimer;
  G.toast = function (msg, isErr) {
    var t = G.$("#toast");
    t.textContent = msg;
    t.className = "toast is-visible" + (isErr ? " toast--err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = "toast"; }, isErr ? 6000 : 3000);
  };
  G.status = function (msg, isErr) {
    var el = G.$("#sync-status");
    el.textContent = msg || "";
    el.style.color = isErr ? "var(--danger)" : "";
  };

  G.peut = function () {
    if (!G.moi) return false;
    for (var i = 0; i < arguments.length; i++) if (arguments[i] === G.moi.role) return true;
    return false;
  };
  G.soignant = function () { return G.peut("admin", "medecin", "infirmier"); };

  // Lit les champs d'un formulaire → objet (chaînes vides → null)
  G.lireForm = function (form) {
    var o = {};
    G.$$("[name]", form).forEach(function (el) {
      if (el.type === "checkbox") o[el.name] = el.checked;
      else o[el.name] = el.value.trim() === "" ? null : el.value.trim();
    });
    return o;
  };
  G.remplirForm = function (form, data) {
    G.$$("[name]", form).forEach(function (el) {
      var v = data ? data[el.name] : null;
      if (el.type === "checkbox") el.checked = !!v;
      else el.value = v == null ? "" : (el.type === "date" ? String(v).slice(0, 10) : v);
    });
  };

  // Boutons [data-close] des dialogues
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-close]");
    if (b) b.closest("dialog").close();
  });

  G.fcfa = function (n) { return Number(n || 0).toLocaleString("fr-FR").replace(/ | /g, " ") + " FCFA"; };

  G.logoImpression = function (nom, largeur, hauteur) {
    var url = new URL("img/" + nom + ".svg", document.baseURI).href;
    return '<img alt="" src="' + G.esc(url) + '" width="' + largeur + '" height="' + hauteur + '">';
  };

  async function lancerImpression(w) {
    var images = Array.from(w.document.images);
    var chargements = images.map(function (image) {
      return new Promise(function (valider) {
        if (image.complete) { valider(image.naturalWidth > 0); return; }
        image.addEventListener("load", function () { valider(true); }, { once: true });
        image.addEventListener("error", function () { valider(false); }, { once: true });
      });
    });
    w.document.close();
    w.focus();
    var resultats = await Promise.all(chargements);
    if (w.closed) return;
    if (resultats.includes(false)) {
      G.toast("Le logo n’a pas pu être chargé. Rouvrez le document avant d’imprimer.", true);
      return;
    }
    w.print();
  }

  // Impression d'un document (ordonnance, reçu) dans une fenêtre dédiée, à l'en-tête du cabinet
  // Page d'impression entièrement personnalisée (ex. ordonnance au modèle du carnet du cabinet)
  G.imprimerPage = function (titre, css, corps) {
    var w = window.open("", "_blank", "width=820,height=900");
    if (!w) { G.toast("Autorisez les fenêtres pop-up pour imprimer.", true); return; }
    w.document.write('<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>' + G.esc(titre) + '</title><style>' + css +
      '@media screen{.noprint{text-align:center;margin:10px 0 16px}.noprint button{font-size:15px;padding:8px 18px;cursor:pointer}}' +
      '@media print{.noprint{display:none}}</style></head><body>' +
      '<div class="noprint"><button onclick="window.print()">Imprimer</button></div>' + corps + '</body></html>');
    lancerImpression(w);
  };

  G.imprimer = function (titre, corps, format) {
    var w = window.open("", "_blank", "width=820,height=900");
    if (!w) { G.toast("Autorisez les fenêtres pop-up pour imprimer.", true); return; }
    var c = G.cfg;
    w.document.write('<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><title>' + G.esc(titre) + '</title><style>' +
      '@page{size:' + (format || "A5") + ';margin:12mm}' +
      'body{font-family:system-ui,Segoe UI,Arial,sans-serif;color:#111;font-size:13px;margin:0}' +
      '.ent{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0f766e;padding-bottom:8px;margin-bottom:14px}' +
      '.ent h1{margin:0;font-size:18px;color:#0f766e}.ent p{margin:2px 0;font-size:11px;color:#444}' +
      '.ent img{flex:none;margin-left:12px}' +
      'h2{text-align:center;letter-spacing:.15em;font-size:16px;margin:10px 0 14px}' +
      '.meta{display:flex;justify-content:space-between;gap:10px;margin-bottom:12px}.meta div{line-height:1.5}' +
      'table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:6px 4px;border-bottom:1px solid #ddd;vertical-align:top}' +
      'th{font-size:11px;text-transform:uppercase;color:#555}.r{text-align:right}' +
      'ol{padding-left:18px}ol li{margin-bottom:10px}ol li strong{font-size:14px}.pos{color:#333}' +
      '.tot td{font-weight:700;font-size:15px;border-top:2px solid #111;border-bottom:none}' +
      '.sign{margin-top:36px;text-align:right}.sign span{display:inline-block;border-top:1px solid #111;padding-top:4px;min-width:180px;text-align:center}' +
      '.pied{margin-top:24px;font-size:10px;color:#666;text-align:center}.annule{color:#b91c1c;font-weight:700;text-align:center;font-size:18px;border:2px solid #b91c1c;padding:6px;margin-bottom:10px}' +
      '@media screen{body{padding:20px;max-width:560px;margin:auto}.noprint{text-align:center;margin-bottom:16px}.noprint button{font-size:15px;padding:8px 18px;cursor:pointer}}' +
      '@media print{.noprint{display:none}}' +
      '</style></head><body>' +
      '<div class="noprint"><button onclick="window.print()">Imprimer</button></div>' +
      '<div class="ent"><div><h1>' + G.esc(c.nom) + '</h1><p>' + G.esc(c.adresse || "") + '</p><p>Tél : ' + G.esc(c.telephones || "") + '</p></div>' + G.logoImpression("logo", 35, 44) + '</div>' +
      corps + '</body></html>');
    lancerImpression(w);
  };

  G.module = function (m) { G.modules.push(m); };

  var app = G.$("#app");
  var menu = G.$("#module-menu");
  var sidebar = G.$("#gestion-sidebar");
  var navigation = G.$("#tabs");
  var fondMenu = G.$("#menu-scrim");
  var espace = G.$(".workspace", app);
  var mobile = matchMedia("(max-width: 900px)");
  var replier = G.$("#menu-collapse");

  function afficherMenu(ouvert) {
    sidebar.classList.toggle("is-open", ouvert);
    menu.setAttribute("aria-expanded", String(ouvert));
    fondMenu.hidden = !ouvert;
    espace.inert = ouvert;
  }
  function fermerMenu() {
    afficherMenu(false);
    menu.focus();
  }
  menu.addEventListener("click", function () {
    afficherMenu(true);
    (navigation.querySelector('[aria-current="page"]') || G.$("#menu-close")).focus();
  });
  G.$("#menu-close").addEventListener("click", fermerMenu);
  fondMenu.addEventListener("click", fermerMenu);
  mobile.addEventListener("change", function () {
    if (sidebar.classList.contains("is-open")) {
      afficherMenu(false);
      (mobile.matches ? menu : replier).focus();
    }
  });
  replier.addEventListener("click", function () {
    var reduit = app.classList.toggle("sidebar-collapsed");
    replier.setAttribute("aria-expanded", String(!reduit));
    replier.setAttribute("aria-label", reduit ? "Développer le menu" : "Réduire le menu");
  });
  sidebar.addEventListener("keydown", function (e) {
    if (!sidebar.classList.contains("is-open")) return;
    if (e.key === "Escape") { fermerMenu(); return; }
    if (e.key !== "Tab") return;
    var controles = G.$$("button, a", sidebar);
    var limite = e.shiftKey ? controles[0] : controles[controles.length - 1];
    if (document.activeElement !== limite) return;
    e.preventDefault();
    (e.shiftKey ? controles[controles.length - 1] : controles[0]).focus();
  });

  var icones = {
    patients: '<circle cx="12" cy="7" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    imagerie: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M6 13h3l2-4 3 7 2-3h2"/>',
    rdv: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h3"/>',
    caisse: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18m-14 5h3"/>',
    stock: '<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10m-4.5-16 9 4"/>',
    utilisateurs: '<circle cx="9" cy="7" r="3"/><path d="M2 21v-2a7 7 0 0 1 14 0v2m2-7a5 5 0 0 1 4 5v2m-5-17a3 3 0 0 1 0 6"/>'
  };

  G.onglets = function (conteneur, prefixe, selection, apres) {
    var barre = G.$(".sections-tabs", conteneur);
    var panneaux = G.$$("[data-section-onglet]", conteneur);
    var boutons = panneaux.map(function (panneau) {
      var cle = panneau.dataset.sectionOnglet;
      var bouton = document.createElement("button");
      bouton.type = "button";
      bouton.id = prefixe + "-" + cle;
      bouton.textContent = panneau.dataset.label;
      bouton.setAttribute("role", "tab");
      panneau.id = prefixe + "-panel-" + cle;
      panneau.setAttribute("role", "tabpanel");
      panneau.setAttribute("aria-labelledby", bouton.id);
      bouton.setAttribute("aria-controls", panneau.id);
      bouton.addEventListener("click", function () { activer(cle); });
      barre.appendChild(bouton);
      return bouton;
    });

    function activer(cle) {
      panneaux.forEach(function (panneau, index) {
        var actif = panneau.dataset.sectionOnglet === cle;
        panneau.hidden = !actif;
        boutons[index].tabIndex = actif ? 0 : -1;
        boutons[index].setAttribute("aria-selected", String(actif));
        if (actif && apres) apres(cle, panneau);
      });
    }

    barre.addEventListener("keydown", function (event) {
      var index = boutons.indexOf(event.target);
      if (index === -1) return;
      switch (event.key) {
        case "ArrowRight": index = (index + 1) % boutons.length; break;
        case "ArrowLeft": index = (index + boutons.length - 1) % boutons.length; break;
        case "Home": index = 0; break;
        case "End": index = boutons.length - 1; break;
        default: return;
      }
      event.preventDefault();
      activer(panneaux[index].dataset.sectionOnglet);
      boutons[index].focus();
    });
    var initial = panneaux.find(function (panneau) { return panneau.dataset.sectionOnglet === selection; }) || panneaux[0];
    activer(initial.dataset.sectionOnglet);
  };

  // Les tableaux conservent leurs cellules et leurs contrôles dans la présentation mobile.
  function etiqueter(table) {
    var entetes = table.tHead && table.tHead.rows[0];
    if (!entetes) return;
    table.setAttribute("role", "table");
    table.tHead.setAttribute("role", "rowgroup");
    entetes.setAttribute("role", "row");
    Array.from(entetes.cells).forEach(function (cellule) {
      cellule.setAttribute("role", "columnheader");
    });
    Array.from(table.tBodies).forEach(function (corps) {
      corps.setAttribute("role", "rowgroup");
      Array.from(corps.rows).forEach(function (ligne) {
        ligne.setAttribute("role", "row");
        Array.from(ligne.cells).forEach(function (cellule, index) {
          cellule.setAttribute("role", "cell");
          if (cellule.colSpan !== 1 || cellule.hasAttribute("data-colonne")) return;
          var entete = entetes.cells[index];
          if (entete) cellule.dataset.colonne = entete.textContent.trim();
        });
      });
    });
  }

  var vues = G.$("#views");
  var contenu = G.$(".workspace-content", app);
  var listesPagines = ".table-wrap > .stock-table > tbody, [data-lots]";
  var paginations = new WeakMap();

  function paginer(liste, renouveler) {
    var lignes = Array.from(liste.children);
    var listeTableau = liste.tagName === "TBODY";
    var apres = listeTableau ? liste.closest("table") : liste;
    var lot = mobile.matches ? 2 : 6;
    var pagination = paginations.get(liste);

    if (!pagination && lignes.length <= lot) return;
    if (!pagination) {
      var barre = document.createElement("nav");
      barre.className = "liste-pages";
      barre.setAttribute("aria-label", "Pagination de la liste");
      barre.innerHTML = '<button type="button" class="btn btn--small btn--ghost">Précédent</button>' +
        '<span role="status"></span>' +
        '<button type="button" class="btn btn--small btn--ghost">Suivant</button>';
      apres.after(barre);
      pagination = { barre: barre, page: 0 };
      paginations.set(liste, pagination);
      barre.firstElementChild.addEventListener("click", function () {
        pagination.page--;
        paginer(liste);
        if (barre.firstElementChild.disabled) barre.lastElementChild.focus();
      });
      barre.lastElementChild.addEventListener("click", function () {
        pagination.page++;
        paginer(liste);
        if (barre.lastElementChild.disabled) barre.firstElementChild.focus();
      });
    }
    if (renouveler) pagination.page = 0;
    var pages = Math.max(1, Math.ceil(lignes.length / lot));
    pagination.page = Math.min(Math.max(pagination.page, 0), pages - 1);
    var debut = pagination.page * lot;
    lignes.forEach(function (ligne, index) {
      ligne.hidden = index < debut || index >= debut + lot;
    });
    var commandes = pagination.barre;
    commandes.hidden = pages <= 1;
    commandes.firstElementChild.disabled = pagination.page === 0;
    commandes.lastElementChild.disabled = pagination.page === pages - 1;
    commandes.children[1].textContent = "Page " + (pagination.page + 1) + " / " + pages;
  }

  mobile.addEventListener("change", function () {
    G.$$(listesPagines, vues).forEach(function (liste) { paginer(liste, true); });
  });

  new MutationObserver(function (mutations) {
    var tables = new Set(), listes = new Set();
    mutations.forEach(function (mutation) {
      if (mutation.target.matches(listesPagines)) listes.add(mutation.target);
      var parent = mutation.target.closest("table");
      if (parent) tables.add(parent);
      mutation.addedNodes.forEach(function (element) {
        if (element.nodeType !== 1) return;
        if (element.matches(listesPagines)) listes.add(element);
        element.querySelectorAll(listesPagines).forEach(function (liste) { listes.add(liste); });
        if (element.matches("table")) tables.add(element);
        element.querySelectorAll("table").forEach(function (table) { tables.add(table); });
      });
    });
    tables.forEach(etiqueter);
    listes.forEach(function (liste) { if (vues.contains(liste)) paginer(liste, true); });
  }).observe(vues, { childList: true, subtree: true });
  G.ouvrir = function (id, arg) {
    var m = G.modules.find(function (x) { return x.id === id; });
    if (!m || !m.el || m.roles.indexOf(G.moi.role) === -1) return;
    G.$("#module-title").textContent = m.label;
    afficherMenu(false);
    G.$$(".tab", navigation).forEach(function (t) {
      var actif = t.dataset.tab === id;
      t.classList.toggle("is-active", actif);
      if (actif) t.setAttribute("aria-current", "page");
      else t.removeAttribute("aria-current");
    });
    // "view-off" (et non display:none) : les dialogues d'un onglet masqué restent utilisables depuis les autres
    G.modules.forEach(function (x) { if (x.el) x.el.classList.toggle("view-off", x.id !== id); });
    G.status("");
    contenu.scrollTop = 0;
    try { localStorage.setItem("gestion_onglet", id); } catch (e) { /* stockage indisponible */ }
    if (m.show) m.show(arg);
  };

  G.construireInterface = function () {
    var tabs = G.$("#tabs"), views = G.$("#views");
    tabs.innerHTML = ""; views.innerHTML = "";
    var visibles = G.modules.filter(function (m) { return m.roles.indexOf(G.moi.role) > -1; });
    visibles.forEach(function (m) {
      var b = document.createElement("button");
      b.className = "tab"; b.dataset.tab = m.id; b.setAttribute("aria-controls", "view-" + m.id);
      b.setAttribute("aria-label", m.label);
      b.title = m.label;
      b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">' +
        icones[m.id] + '</svg><span class="tab__label">' + G.esc(m.label) + '</span><span class="tab__count" id="count-' + m.id + '"></span>';
      b.addEventListener("click", function () {
        G.ouvrir(m.id);
        afficherMenu(false);
        G.$("#module-title").focus({ preventScroll: true });
      });
      tabs.appendChild(b);
      var sec = document.createElement("section");
      sec.id = "view-" + m.id; sec.className = "view-off";
      views.appendChild(sec);
      m.el = sec;
      m.init(sec);
      G.$$("dialog", sec).forEach(function (dialogue) {
        var titre = dialogue.querySelector("h2");
        if (!titre) return;
        if (!titre.id) titre.id = dialogue.id + "-titre";
        dialogue.setAttribute("aria-labelledby", titre.id);
      });
    });
    var dernier = null;
    try { dernier = localStorage.getItem("gestion_onglet"); } catch (e) { /* ignore */ }
    var depart = visibles.some(function (m) { return m.id === dernier; }) ? dernier : (visibles[0] && visibles[0].id);
    if (depart) G.ouvrir(depart);
  };
})();
