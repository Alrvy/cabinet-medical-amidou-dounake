# Cabinet Médical Amidou Dounake — Site web et logiciel de gestion

Cabinet Médical Amidou Dounake — Banconi Zekenekorobougou, face à la pharmacie Djiguiya au Razel, Bamako (Mali)
Tél : 66 88 60 33 / 76 44 40 52

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | Site public : présentation, services, horaires, demande de rendez-vous (enregistrement en base, WhatsApp facultatif), contact |
| `gestion.html` | Logiciel de gestion (connexion obligatoire) : Patients (consultations, ordonnances), Rendez-vous, Caisse, Stock, Utilisateurs |
| `js/gestion/*.js` | Modules du logiciel (`core.js` = noyau commun, un fichier par module) |
| `supabase/schema.sql` | Base : stock, mouvements, rendez-vous |
| `supabase/002_roles_patients.sql` | Rôles du personnel, patients, dossier médical, constantes, consultations, journal |
| `supabase/003_ordonnances_caisse.sql` | Ordonnances, tarifs des actes, caisse (reçus non modifiables, annulation admin) |
| `supabase/functions/gerer-utilisateurs/` | Fonction serveur : création et gestion des comptes (réservée à l'admin) |
| `js/config.js` | WhatsApp, horaires, connexion Supabase |

HTML/CSS/JavaScript sans étape de build. Base de données : [Supabase](https://supabase.com) (PostgreSQL).

## Rôles

| Rôle | Accès |
|---|---|
| Administrateur | Tout + création/désactivation des comptes + journal d'activité |
| Médecin | Patients, dossier médical, consultations, ordonnances, constantes, caisse, stock, rendez-vous |
| Infirmier(e) | Patients, dossier médical, constantes, stock ; consultations, ordonnances et rendez-vous en lecture |
| Secrétaire | Identité des patients, rendez-vous, caisse ; aucun accès au médical ni au stock |

Les droits sont appliqués **par la base de données** (Row Level Security), pas seulement par l'interface.
Personne ne peut s'inscrire seul : seuls les administrateurs créent des comptes (onglet Utilisateurs).

## Installation de la base (dans l'ordre, une seule fois)

1. **SQL Editor** : exécuter dans l'ordre `supabase/schema.sql`, `002_roles_patients.sql`, `003_ordonnances_caisse.sql`, `004_imagerie.sql`, `005_age_patients.sql`.
   Tous les comptes existant au moment de la migration 002 deviennent administrateurs.
2. **Edge Functions → Deploy a new function → Via Editor** : nom `gerer-utilisateurs`, coller
   `supabase/functions/gerer-utilisateurs/index.ts`, **Deploy**.
3. **Authentication → Sign In / Providers** : désactiver *Allow new users to sign up*.
4. `js/config.js` : *Project URL* et clé *publishable* (jamais la clé *secret / service_role*).

## Imagerie

Dans **Patients**, ouvrir un dossier puis choisir **Imagerie**. Les médecins et administrateurs peuvent ajouter un examen, renseigner son type (radiographie ou échographie), suivre son statut et saisir un compte rendu. Un examen réalisé doit avoir une date. L’onglet **Imagerie** présente le registre et ses filtres. Les infirmiers ont accès à la lecture.

Pour une installation déjà en service, appliquer uniquement la [migration 004](supabase/004_imagerie.sql) dans une base de recette, vérifier les droits des quatre rôles, puis planifier son application avant la publication du frontend. Les opérations sont journalisées. Les comptes rendus sont enregistrés comme texte. Le module ne stocke pas les clichés ni les fichiers PDF.

## Âge dans le dossier patient

L’âge déclaré est facultatif. Il peut être saisi en années ou en mois. Une valeur déclarée reste celle saisie jusqu’à sa mise à jour. Pour les dossiers historiques, le logiciel utilise l’âge calculé tant qu’aucun âge n’a été saisi à sa place.

Pour une installation déjà en service, appliquer la [migration 005](supabase/005_age_patients.sql) avant de publier l’interface correspondante.

## Invitations du personnel

Dans **Utilisateurs**, l’administrateur renseigne le nom, le rôle et l’adresse e-mail. La personne invitée choisit son mot de passe depuis le lien reçu. La fonction serveur crée le profil avec le rôle sélectionné.

1. Dans Supabase, ajouter `https://alrvy.github.io/cabinet-medical-amidou-dounake/invitation.html` sous **Authentication → URL Configuration → Redirect URLs**.
2. Dans **Authentication → Email Templates**, vérifier que **Invite user** utilise `{{ .ConfirmationURL }}`. Configurer un SMTP personnalisé sous **Authentication → SMTP Settings** pour inviter les adresses du personnel. Le service SMTP intégré de Supabase limite l’envoi aux adresses autorisées du projet.
3. Redéployer la fonction `gerer-utilisateurs` et publier le frontend dans la même fenêtre de mise en service. Vérifier de bout en bout avec une adresse de test contrôlée par le cabinet.

## Lancer en local

Double-cliquer sur `index.html` ou `gestion.html`, ou :

```bash
python3 -m http.server 8000
```

## Déploiement (GitHub Pages)

Settings → Pages → Source : branche `main`, dossier `/ (root)`.

## Recette de livraison

Voir [Finalisation, tests et impression A5](docs/FINALISATION.md).
