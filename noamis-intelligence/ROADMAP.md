# Feuille de route — état réel

Légende : ✅ implémenté et testé · 🟡 partiel / non testé en conditions réelles · ⬜ à faire (affiché « Non disponible » dans l'application).
Dernière mise à jour : fin de Phase 2.

## Phase 1 — Socle (terminée, validée)
- ✅ Architecture, design system, thèmes sombre/clair, polices locales
- ✅ Schéma PostgreSQL complet (43 tables), RLS sur toutes, triggers de validation, audit append-only, stockage privé (testés sur PostgreSQL/PGlite)
- ✅ Contrôle d'accès : rôles, habilitation EXECUTIVE/PRIVATE, isolation inter-organisations et inter-clients (tests unitaires, SQL, e2e)
- ✅ Mode démonstration explicite (données fictives, désactivé par défaut en production)
- ✅ Connexion démo ; limitation des tentatives ; en-têtes de sécurité
- 🟡 Connexion Supabase (e-mail + mot de passe) et dépôt Supabase (`repo/supabase.ts`) : écrits, **jamais exécutés contre une instance réelle**
- ✅ Tableau de bord : 10 indicateurs calculés + 3 marqués indisponibles ; graphiques ; filtres période/clientèle/statut
- ✅ Menu latéral (27 entrées : les 26 demandées + « Univers métiers ») ; modules futurs signalés « Non disponible — phase N »
- ✅ Clients/prospects : liste, recherche, création, fiche
- ✅ Missions : parcours 15 étapes, vue Kanban et tableau, création, changement d'étape contrôlé côté serveur et en base
- ✅ Cinq univers métiers (fiches, fonctionnalités prévues, garde-fous EXECUTIVE/PRIVATE)
- ✅ Journal d'activité (admin) ; page Administration (matrice des droits en lecture seule)
- ⬜ Édition / archivage d'un client ; édition d'une mission ; glisser-déposer Kanban ; fiche client complète (documents, photos, devis, notes confidentielles, consentements)
- ⬜ Authentification multifacteur ; gestion des membres/habilitations dans l'interface ; sessions
- ⬜ Rôle client : aucune page portail (redirigé vers ses missions en lecture seule)

## Phase 2 — Intelligence métier (terminée, en attente de validation)
- ✅ Matrice de risques 5×5 : score = probabilité × impact, seuils configurables (admin), « Non évalué » si information insuffisante, impossible de valider un risque non évalué, modification = retrait de la validation (tests unitaires, services, e2e)
- ✅ Questionnaires dynamiques : questions conditionnelles, validation serveur, 5 questionnaires de qualification (un par clientèle), vue publique sans question sensible, aucun questionnaire public pour EXECUTIVE/PRIVATE
- 🟡 Autres questionnaires (devis, suivi, après incident) : **définis dans le code mais sans écran de saisie** ; ⬜ création/modification de questionnaires par le consultant
- ✅ Recommandation commerciale : règles explicites sans IA, raisons, prestations, livrables, options, informations manquantes, prochaines étapes ; surcharge par le consultant avec motif obligatoire ; le risque n'est jamais converti en prix
- ✅ Assistance aux audits : checklists par clientèle (questions à poser, jamais des constats) ; saisie d'observations typées (fait observé / déclaré / hypothèse / manquant / à vérifier)
- ✅ Scénarios Essentiel / Renforcé / Complet : saisie manuelle (brouillon), familles techniques conceptuelles sans marque ni performance, validation réservée aux validateurs/admin
- ✅ Couche d'abstraction IA : Anthropic et OpenAI, fetch injectable, erreurs normalisées, aucun tarif codé en dur
- 🟡 **Adaptateurs Anthropic/OpenAI testés uniquement avec un `fetch` simulé** : jamais appelés pour de vrai. Le modèle OpenAI n'a pas de valeur par défaut (`OPENAI_MODEL` obligatoire) car aucun identifiant n'a été vérifié
- ✅ NOAMIS CORE : routage des demandes, accès limité à la mission désignée, brouillons marqués « Généré par IA — à vérifier », demandes des phases futures refusées honnêtement
- ✅ Garde-fous IA : fournisseurs approuvés (`AI_APPROVED_PROVIDERS`), autorisation explicite du transfert à chaque demande, documents entourés comme données non fiables + détection d'injection, refus de contournement/protection rapprochée, contexte minimal pour EXECUTIVE/PRIVATE
- ✅ Suivi des coûts IA : requêtes, tokens, coût estimé **seulement si le tarif est configuré** (sinon « non évalué »), limites mensuelles, alerte à 80 %, confirmation avant génération coûteuse, répartition par agent et par mission (page Paramètres IA)
- 🟡 Agents Concierge/Analyst/Auditor/Architect : prompts et orchestration en place, **rédaction IA jamais exécutée avec un vrai fournisseur** ; le texte généré n'est affiché que comme brouillon et n'est pas enregistré automatiquement
- ⬜ Agent Vision, Cinema, Budget, Procurement, Document, Manager (phases 3 à 6)
- ⬜ Coûts par client, générations d'images/vidéo, alertes budgétaires par e-mail
- 🟡 Dépôt Supabase de la phase 2 : colonnes vérifiées contre le schéma, **non exécuté sur une instance réelle**

## Phase 3 — Documents
⬜ Modèles NOA-01…16 · ⬜ Éditeur · ⬜ Dossier de Sûreté (26 sections) · ⬜ Cahiers des charges · ⬜ Budgets · ⬜ Export PDF/DOCX/XLSX/JSON/CSV · ⬜ Workflow de validation humaine (garde-fous en base déjà en place)

## Phase 4 — Vision
⬜ Import/annotation photo & plans · ⬜ Génération d'images · ⬜ Comparateur avant/après · ⬜ Three.js · ⬜ EXIF

## Phase 5 — Cinéma
⬜ Storyboard/script · ⬜ Connecteurs vidéo (selon API réellement disponibles) · ⬜ Voix · ⬜ Montage FFmpeg · ⬜ Export MP4 · ⬜ File de tâches asynchrones

## Phase 6 — Automatisation
⬜ RAG (pgvector) · ⬜ Analyse des devis · ⬜ Fournisseurs · ⬜ CRM (HubSpot) · ⬜ Espace client · ⬜ Suivi/notifications · ⬜ Calendrier

## Phase 7 — Production
⬜ Tests complets · ⬜ Audit de sécurité · ⬜ MFA · ⬜ RGPD (export/suppression/conservation) · ⬜ Sauvegardes · ⬜ Déploiement Vercel (dev/préprod/prod)
