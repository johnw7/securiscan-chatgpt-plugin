# noamis.fr : nouvelle structure

`index.html` est la nouvelle page d'accueil. Elle utilise les images déjà en ligne
(`/assets`, `/parcours-images`) et renvoie vers les pages existantes.

## Menu

| Menu | Pages |
| --- | --- |
| Services | `/diagnostic`, `/dossier-surete`, `/pilotage`, `/accompagnements#noamis-360` |
| Pour qui | les 4 pages `/solutions/surete-*` |
| Méthode | `/methode` |
| Ressources | `/ressources/`, `/prevention-cambriolage-home-jacking`, `/faq`, `/recommandations` |
| À propos | `/a-propos` |
| Contact | `/#contact` |

Pied de page seulement : `/reseau`, `/mentions`, `/politique-confidentialite`, `/cgv`.

## Pages en double à fusionner

Reprendre d'abord le contenu utile dans la page conservée, puis créer une redirection 301.

| Page à retirer | Page conservée |
| --- | --- |
| `/audit-surete` | `/diagnostic` |
| `/conseil`, `/amoa`, `/selection-prestataires`, `/pilotage-projet`, `/solutions-securite`, `/livrables` | `/dossier-surete` |
| `/assistance` | `/accompagnements` |
| `/commerces` | `/solutions/surete-commerces` |
| `/entreprises`, `/anticipation-analyse-des-risques`, `/gestion-crise` | `/solutions/surete-entreprises` |
| `/diagnostic-surete-maison` | `/solutions/surete-residentielle` |
| `/profils`, `/professionnels`, `/expertises`, `/contact` | `/` |

`/collectivites-prevention-securite` n'est dans aucun menu : à ajouter à « Pour qui »
si les collectivités sont une cible, sinon à retirer.

Après la fusion, retirer ces adresses de `sitemap.xml`.
