/* Démarrage : connexion, chargement du profil et du rôle, puis construction de l'interface. */
(function () {
  "use strict";
  var G = window.G, $ = G.$;

  function afficher(id) {
    ["no-config", "lock-screen", "no-profile", "app"].forEach(function (x) {
      $("#" + x).classList.toggle("hidden", x !== id);
    });
    $("#user-box").classList.toggle("hidden", id !== "app");
  }

  if (!G.cfg.supabaseUrl || !G.cfg.supabaseAnonKey || !window.supabase) {
    afficher("no-config");
    return;
  }
  G.db = window.supabase.createClient(G.cfg.supabaseUrl, G.cfg.supabaseAnonKey);
  var sessionVersion = 0;

  function fermerSession() {
    sessionVersion++;
    G.moi = null;
    G.$$("dialog[open]").forEach(function (dialogue) { dialogue.close(); });
    $("#views").replaceChildren();
    $("#tabs").replaceChildren();
    $("#user-name").textContent = "";
    $("#user-role").textContent = "";
    $("#lock-screen").querySelector("#password").value = "";
    afficher("lock-screen");
  }

  async function chargerProfil(user) {
    var version = sessionVersion;
    try {
      var r = await G.db.from("profils").select("id, email, nom, role, actif").eq("id", user.id).maybeSingle();
      if (version !== sessionVersion) return;
      if (r.error) throw r.error;
      if (!r.data || !r.data.actif || !Object.hasOwn(G.ROLES, r.data.role)) {
        afficher("no-profile");
        return;
      }
      G.moi = r.data;
      $("#user-name").textContent = G.moi.nom;
      $("#user-role").textContent = G.ROLES[G.moi.role];
      afficher("app");
      G.construireInterface();
    } catch (error) {
      if (version !== sessionVersion) return;
      fermerSession();
      $("#login-error").textContent = "Le profil n’a pas pu être chargé. Vérifiez votre connexion et réessayez.";
    }
  }

  G.db.auth.onAuthStateChange(function (event) {
    if (event === "SIGNED_OUT") fermerSession();
  });

  G.db.auth.getSession().then(function (r) {
    if (r.error) throw r.error;
    if (r.data && r.data.session) chargerProfil(r.data.session.user);
    else afficher("lock-screen");
  }).catch(function () {
    afficher("lock-screen");
    $("#login-error").textContent = "La session n’a pas pu être vérifiée. Reconnectez-vous.";
  });

  $("#login-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = $("#login-btn");
    if (btn.disabled) return;
    btn.disabled = true;
    btn.textContent = "Connexion en cours…";
    $("#login-error").textContent = "";
    try {
      var r = await G.db.auth.signInWithPassword({ email: $("#email").value.trim(), password: $("#password").value });
      if (r.error) throw r.error;
      $("#password").value = "";
      await chargerProfil(r.data.user);
    } catch (error) {
      var message = error.message || "";
      $("#login-error").textContent = /Invalid login/i.test(message) ? "E-mail ou mot de passe incorrect."
        : /banned/i.test(message) ? "Ce compte a été désactivé."
        : "La connexion a échoué. Vérifiez votre connexion Internet et réessayez.";
    } finally {
      btn.disabled = false;
      btn.textContent = "Se connecter";
    }
  });

  async function deconnexion(e) {
    var bouton = e.currentTarget;
    bouton.disabled = true;
    try {
      var r = await G.db.auth.signOut();
      if (r.error) throw r.error;
      location.reload();
    } catch (error) {
      G.toast("La déconnexion a échoué. Réessayez.", true);
    } finally {
      bouton.disabled = false;
    }
  }
  $("#btn-logout").addEventListener("click", deconnexion);
  $("#btn-logout-2").addEventListener("click", deconnexion);
})();
