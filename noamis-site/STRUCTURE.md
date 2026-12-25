# noamis.fr : nouvelle structure

25 pages, un seul menu, un seul style (`noamis.css`) et un seul script (`noamis.js`).
Les images et les PDF restent ceux déjà en ligne (`/assets`, `/parcours-images`, `/ressources/*.pdf`) :
ne pas les supprimer lors de la mise en ligne.

## Pages

| Rubrique | Pages |
| --- | --- |
| Accueil | `/` (pré-diagnostic et contact inclus) |
| Services | `/diagnostic`, `/dossier-surete`, `/pilotage`, `/accompagnements` (formules, NOAMIS 360, missions ciblées) |
| Missions ciblées | `/diagnostic-surete-express`, `/plan-surete-sur-mesure`, `/choisir-prestataire-securite`, `/atelier-preparation-crise` |
| Pour qui | `/solutions/surete-residentielle`, `/solutions/surete-commerces`, `/solutions/surete-entreprises`, `/solutions/surete-personnes-exposees`, `/collectivites-prevention-securite` |
| Mission liée aux entreprises et dirigeants | `/anticipation-analyse-des-risques` |
| Ressources | `/ressources/`, `/prevention-cambriolage-home-jacking`, `/faq`, `/recommandations` |
| Cabinet | `/methode`, `/a-propos`, `/reseau` |
| Légal | `/mentions`, `/politique-confidentialite`, `/cgv` |

`/demande-transmise` s'affiche après l'envoi du formulaire et n'est pas référencée.

## Pages fusionnées

`_redirects` contient les 16 redirections 301. Si l'hébergeur ne lit pas ce fichier,
la page HTML du même nom renvoie quand même le visiteur vers la nouvelle adresse.

## Mise en ligne

1. Garder une copie du site actuel.
2. Remplacer les fichiers HTML par ceux de ce dossier et ajouter `noamis.css`, `noamis.js`, `_redirects` et `sitemap.xml`.
3. Vérifier que `/diagnostic` s'ouvre sans `.html`, puis envoyer une demande de test avec le formulaire.
