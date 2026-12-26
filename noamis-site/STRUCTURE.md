# noamis.fr : nouvelle structure

24 pages, un seul menu, un seul style (`noamis.css`) et un seul script (`noamis.js`).
Les images et les PDF restent ceux déjà en ligne (`/assets`, `/parcours-images`, `/ressources/*.pdf`) :
ne pas les supprimer lors de la mise en ligne.

## Pages

| Rubrique | Pages |
| --- | --- |
| Accueil | `/` (pré-diagnostic et contact inclus) |
| Offres | `/accompagnements` (tous les prix), `/second-avis-devis`, `/diagnostic` (Faire le point), `/dossier-surete` (Préparer et choisir), `/pilotage` (Être suivi), `/confidentiel` |
| Options entreprises | `/plan-surete-sur-mesure`, `/atelier-preparation-crise` |
| Pour qui | `/solutions/surete-residentielle`, `/solutions/surete-commerces`, `/solutions/surete-entreprises`, `/solutions/surete-personnes-exposees`, `/collectivites-prevention-securite` |
| Ressources | `/ressources/`, `/prevention-cambriolage-home-jacking`, `/faq`, `/recommandations` |
| Cabinet | `/methode`, `/a-propos`, `/reseau` |
| Légal | `/mentions`, `/politique-confidentialite`, `/cgv` |

`/demande-transmise` s'affiche après l'envoi du formulaire et n'est pas référencée.

## Pages fusionnées

`_redirects` contient les 19 redirections 301. Si l'hébergeur ne lit pas ce fichier,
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
- `documents/noamis-exemple-fictif-rapport-commerce.pdf` : exemple de rapport, entièrement inventé, proposé sur `/diagnostic` et `/solutions/surete-commerces`.
- À la mise en ligne, envoyer aussi `images/`, `fonts/` et `documents/`, et garder les dossiers `assets/`, `parcours-images/` et les PDF du site actuel.
- Univers haut de gamme : demeures, joaillerie, aviation d'affaires, boiseries. Aucune marque lisible. Retouches mineures : immatriculation du jet effacée, barbecue assombri sur une photo de demeure. Accueil : immeubles d'affaires (`immeubles-accueil.webp`), deux enseignes de banque effacées. Entreprises : La Défense (`la-defense.webp`), deux noms d'entreprises effacés. Carte Commerces : `bijouterie.webp`, vraie bijouterie, licence CC0, nom du magasin effacé (source : https://commons.wikimedia.org/wiki/File:Juwelier-seeger-schaufenster.jpg).

## Prix de départ (validés par NOAMIS le 25 décembre 2026)

| Offre | Domicile ou petit commerce | Entreprise |
|---|---|---|
| Second avis sur devis | 190 € | 190 € |
| Faire le point | 390 € | 690 € |
| Préparer et choisir (recommandé) | 990 € | 1 690 € |
| Être suivi | 1 690 € | 2 900 € |
| Confidentiel | 2 900 € | sur devis |

Suivi à l'année (NOAMIS 360) : 390 € par mois. Plan de sûreté sur 12 mois : 2 900 €. Atelier de crise : 1 190 €.
Préparer et choisir : le prix de départ comprend la comparaison de trois devis. Au-delà, sur devis.
Être suivi : le prix de départ comprend trois points d'avancement et une visite de réception. Au-delà, sur devis.
Déduction : si le client continue dans les 60 jours pour le même site, le prix de l'étape est déduit de l'offre suivante (voir CGV, article 4).
Pour changer un prix, chercher l'ancien montant dans tous les fichiers `.html` et dans `noamis.js`.

Indépendance : le site affirme que NOAMIS ne reçoit aucune commission des prestataires (confirmé le 25 décembre 2026). Si cela change, corriger toutes les pages : chercher « commission » dans les fichiers `.html`.
