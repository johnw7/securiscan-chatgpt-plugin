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

## Direction visuelle et photos

- Police : Hanken Grotesk, hébergée dans `fonts/` (licence OFL, voir `fonts/LICENCE-OFL.txt`).
- Couleurs : noir, or, blanc et gris clair. Boutons noirs sur fond clair, or sur fond sombre.
- Photos : dossier `images/`. Ce sont de vraies photographies d'illustration, sans image générée par IA. Elles viennent d'Unsplash (licence gratuite, usage commercial autorisé), sauf `camera-facade.webp`, reprise des photos déjà présentes sur le site.
- Elles illustrent les sujets : elles ne montrent ni les locaux, ni l'équipe, ni les clients de NOAMIS.
- À la mise en ligne, envoyer aussi `images/` et `fonts/`, et garder les dossiers `assets/`, `parcours-images/` et les PDF du site actuel.
- Univers haut de gamme : demeures, joaillerie, aviation d'affaires, boiseries. Aucune marque lisible. Retouches mineures : immatriculation du jet effacée, barbecue assombri sur la photo d'accueil.

## Prix de départ (proposés d'après le marché, à valider par NOAMIS)

| Mission | Domicile ou petit commerce | Entreprise |
|---|---|---|
| Faire le point (Essentiel) | 390 € | 690 € |
| Préparer et choisir (Projet) | 990 € | 1 690 € |
| Être suivi jusqu'au bout (Sérénité) | 1 690 € | 2 900 € |

NOAMIS 360 : 390 € par mois. Diagnostic express : 690 €. Plan sur mesure : 2 900 €. Aide au choix d'un prestataire : 1 490 €. Atelier de crise : 1 190 €.
Pour changer un prix, le modifier dans `index.html`, `noamis.js`, `accompagnements.html`, `faq.html`, `diagnostic.html` et la page de la mission.
