/* Session d’invitation isolée de la session de gestion sur cet appareil. */
(function () {
  "use strict";
  var etat = document.querySelector("#invitation-etat");
  var form = document.querySelector("#invitation-form");
  var erreur = document.querySelector("#invitation-erreur");
  var jetons = new URLSearchParams(location.hash.slice(1));
  var messageLien = "Ce lien d’invitation est incomplet ou expiré. Demandez à l’administrateur de vous donner accès.";
  history.replaceState(null, "", location.pathname);
  if (jetons.get("type") !== "invite" || !jetons.get("access_token") || !jetons.get("refresh_token")) {
    etat.textContent = messageLien;
    return;
  }

  async function activer() {
    try {
      var cfg = window.CABINET;
      var db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: { storageKey: "cabinet-invitation", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
      });
      var session = await db.auth.setSession({
        access_token: jetons.get("access_token"),
        refresh_token: jetons.get("refresh_token")
      });
      jetons = null;
      if (session.error || !session.data.session) {
        etat.textContent = messageLien;
        return;
      }
      etat.textContent = "Choisissez un mot de passe d’au moins 8 caractères.";
      form.classList.remove("hidden");
      form.elements.password.focus();
      form.addEventListener("submit", async function (event) {
        event.preventDefault();
        var bouton = form.querySelector("button");
        if (bouton.disabled) return;
        erreur.textContent = "";
        var password = form.elements.password.value;
        if (password !== form.elements.confirmation.value) {
          erreur.textContent = "Les deux mots de passe doivent être identiques.";
          return;
        }
        bouton.disabled = true;
        try {
          var resultat = await db.auth.updateUser({ password: password });
          if (resultat.error) {
            erreur.textContent = resultat.error.message;
            return;
          }
          form.reset();
          form.classList.add("hidden");
          etat.textContent = "Mot de passe enregistré. Vous pouvez maintenant vous connecter.";
          await db.auth.signOut({ scope: "local" });
        } catch (e) {
          if (!form.classList.contains("hidden")) erreur.textContent = "Enregistrement impossible. Réessayez.";
        } finally {
          bouton.disabled = false;
        }
      });
    } catch (e) {
      etat.textContent = "Impossible de vérifier l’invitation. Ouvrez à nouveau le lien reçu par e-mail.";
    }
  }

  activer();
})();
