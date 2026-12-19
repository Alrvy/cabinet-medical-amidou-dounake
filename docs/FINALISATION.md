# Finalisation du Cabinet Médical Amidou Dounake

## Périmètre

- Site public et gestion en HTML, CSS et JavaScript, servis directement par GitHub Pages.
- Coupe d’Hygie d’origine dans le site, la gestion, le favicon et les impressions. Variantes turquoise, claire et bleu ordonnance.
- Horaires d’ouverture uniformisés à 24 h/24, 7 j/7. Les demandes de rendez-vous sont confirmées à l’écran après acceptation HTTP. WhatsApp s’ouvre via un lien distinct, sans recopier le nom, le téléphone ni le motif.
- Navigation de gestion construite selon le rôle. Les listes Patients, Rendez-vous, Caisse, Stock et Utilisateurs passent en fiches sur smartphone. Les actions et champs restent dans les mêmes vues.
- Les scripts SQL, les fichiers de démonstration, la page héritée `stock.html` et les paramètres de connexion Supabase sont conservés. Le favicon partagé est actualisé.

## Reproduire les tests

Depuis la racine du dépôt, démarrer `python3 -m http.server 8000`. Dans un autre terminal, exécuter `python3 tests/finalisation.py` avec Playwright pour Python, Chromium (`CHROMIUM_PATH` pour un chemin alternatif) et les outils Poppler `pdfinfo` et `pdftotext`.

Les tests remplacent le SDK Supabase dans le navigateur. Ils simulent les réponses du formulaire public et bloquent les autres requêtes externes. Les comptes, dossiers, ordonnances et reçus utilisés sont fictifs.

## Résultats de la recette

Recette réussie avec Playwright et Chromium 156 sous Linux.

| Périmètre | Vérification exécutée |
| --- | --- |
| Site public | Chargement, logo, fermeture du menu au clavier, trois mentions des horaires, validation du formulaire requis, réponse HTTP 201, refus HTTP 400, coupure réseau simulée, prévention de la double soumission, conservation des champs après échec et lien WhatsApp séparé. |
| Sessions | Connexion, mot de passe refusé, coupure réseau, profil désactivé, fin de session simulée et déconnexion. |
| Modules | Visibilité exacte selon les quatre rôles, chargement des cinq modules, filtre rendez-vous, recherches Patients et Stock, ouverture et fermeture de dialogues, encaissement ouvert depuis Patients et erreur de formulaire conservant la saisie. |
| Confidentialité | Aucun appel aux tables médicales dans le parcours secrétaire. Un nom fictif contenant des chevrons est rendu comme texte. Aucune exception JavaScript dans les parcours exercés. |
| Largeurs | 320, 360, 375, 390, 412, 768, 1024, 1366 et 1920 px sur le site et les cinq modules en administrateur. Les trois autres rôles ont été vérifiés à 390 px. Vérification également en paysage à 390 × 320 px dans le module Rendez-vous, en contexte tactile simulé. Aucun débordement horizontal de la page dans ces écrans. |
| Impression | Logo chargé avant le déclenchement d’impression, export PDF Chromium A5. Ordonnance standard et reçu sur une page. L’ordonnance longue contient le dernier élément et le pied de page. |

### Points ouverts

- Les tests navigateur simulent Supabase. Les écritures réelles, les migrations déployées, les règles RLS en exécution et les liens qui exigent un service externe restent à valider hors production.
- La politique Stock de la migration 002 autorise les opérations sur les articles pour les trois rôles soignants et administratifs concernés, sous réserve des privilèges SQL. L’interface réserve le bouton de suppression à l’administrateur et au médecin. L’écart doit être vérifié en recette et toute modification des droits doit être approuvée par le propriétaire.
- Le PDF Chromium a été vérifié. L’aperçu natif et le rendu physique restent à contrôler sur le matériel du cabinet.
- Safari iOS et Chrome Android sur appareils physiques restent à vérifier. Les résultats actuels concernent Chromium sous Linux.

## Captures

- [Site public sur mobile](captures/site-mobile.png)
- [Connexion sur mobile](captures/connexion-mobile.png)
- [Gestion sur mobile](captures/gestion-mobile.png)
- [Gestion sur ordinateur](captures/gestion-desktop.png)

## Refonte de l’espace de gestion

La connexion utilise l’identité du cabinet. Le menu latéral se replie sur ordinateur et s’ouvre en panneau sur téléphone. Le dossier patient, la caisse et les utilisateurs présentent leurs sections par onglets. Le bouton soleil ou lune de la connexion ou de la gestion permet de choisir le thème. Le navigateur mémorise ce choix localement.

La suite Playwright couvre les quatre rôles sur ordinateur et téléphone simulé. Elle vérifie notamment les onglets au clavier, la fermeture du menu mobile, la recherche et la création d’un dossier fictif, les rendez-vous, l’imagerie, l’ouverture du formulaire de caisse et la préférence de thème. L’ordonnance et le reçu de référence ont été exportés en A5 avant et après la refonte. Le texte extrait et les pixels rendus à 150 ppp sont identiques en thème clair et en thème sombre.

- [Connexion sur ordinateur](captures/connexion-desktop.png)
- [Dossier patient sur ordinateur](captures/fiche-patient-desktop.png)
- [Dossier patient sur téléphone](captures/fiche-patient-mobile.png)
- [Menu ouvert sur téléphone](captures/menu-mobile.png)
- [Caisse en mode sombre sur ordinateur](captures/gestion-sombre-desktop.png)
- [Imagerie en mode sombre sur téléphone](captures/gestion-sombre-mobile.png)

## Impression de l’ordonnance A5

1. Dans le dossier, ouvrir l’ordonnance puis choisir **Imprimer**. Autoriser la fenêtre d’impression pour cette page si le navigateur la bloque.
2. Sélectionner **A5**, **portrait**, **échelle 100 %** et **marges aucune** si le pilote accepte l’impression sans marge. Désactiver les en-têtes et pieds de page du navigateur.
3. Activer **Graphiques d’arrière-plan** pour reproduire le fond rose `#f5cde0`. Si le papier est déjà rose, désactiver cette option selon le rendu souhaité.
4. Contrôler l’aperçu et les zones de cachet et signature. Pour archiver, choisir **Enregistrer au format PDF**. Les marges physiques et les couleurs dépendent de l’imprimante et de son pilote. Tester un tirage sur l’imprimante du cabinet avant la remise au client.

## Checklist de livraison

- [ ] Examiner la branche et la pull request avant toute fusion dans `main`.
- [ ] Vérifier l’affichage sur un appareil Android et un iPhone physiques.
- [ ] Effectuer une recette des écritures, des quatre rôles et des politiques RLS dans une instance Supabase de recette.
- [ ] Valider un tirage A5 sur l’imprimante du cabinet.
- [ ] Organiser séparément la sauvegarde, le nettoyage des données de démonstration et l’importation. Faire contrôler les opérations par le propriétaire.
- [ ] Après fusion approuvée, vérifier la publication GitHub Pages et les liens publics.
