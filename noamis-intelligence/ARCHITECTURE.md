# Architecture — décisions techniques

## Vue d'ensemble
```
Navigateur ──► Middleware (redirection si non connecté)
                 └► Pages / Server Actions (src/app)
                       └► Services (src/server/services.ts)  ← autorisations + validation Zod + filtrage d'habilitation
                             └► Repository (interface)
                                   ├─ demo      : mémoire, données fictives
                                   └─ supabase  : client lié à la session ⇒ RLS + triggers PostgreSQL
```
Domaine pur (`src/lib`) : permissions, schémas Zod, calcul du tableau de bord — sans I/O, entièrement testé.

## Décisions
| # | Décision | Raison |
|---|----------|--------|
| 1 | Application dans le sous-répertoire `noamis-intelligence/` | Le dépôt contient déjà une application sans rapport à la racine ; interdiction de supprimer/écraser. |
| 2 | **Autorisation en trois couches** : middleware (filet), services (règle métier), PostgreSQL (RLS + triggers) | Le contrôle ne repose jamais sur l'interface. Les règles critiques (validation humaine, habilitation) sont dupliquées volontairement en base. |
| 3 | Interface `Repository` à deux implémentations | Permet un mode démonstration 100 % fictif sans jamais mélanger données fictives et réelles (le choix dépend de `actor.demo`). |
| 4 | Client Supabase **lié à la session utilisateur** pour toutes les lectures/écritures ; service role limité au journal d'accès | La RLS s'applique réellement ; le service role ne sert qu'aux opérations système. |
| 5 | Habilitation `sensitive_clearance` par membership, exigée même des administrateurs | Exigence EXECUTIVE/PRIVATE : moindre privilège. |
| 6 | Notes confidentielles dans `client_notes` (table distincte) | Un client lit sa fiche `clients` ; une colonne de notes y serait exposée. |
| 7 | Clés étrangères composites `(mission_id, org_id)` | Empêche, même hors RLS, de rattacher une donnée à une mission d'une autre organisation. |
| 8 | Statuts de validation imposés par triggers, identité du validateur écrite par la base (`auth.uid()`) | Impossible d'usurper un validateur ou de marquer « validé » sans validation humaine. |
| 9 | Tailwind v4 + composants de style shadcn écrits localement ; polices `@fontsource` | Pas de dépendance réseau au build ni de CDN ; charte maîtrisée par variables CSS. |
| 10 | Graphiques Recharts, formulaires React Hook Form + Zod | Stack demandée. |
| 11 | Tests SQL sur PGlite (PostgreSQL WASM) avec un shim des schémas `auth`/`storage` | Valider réellement RLS et triggers sans instance Supabase. `pgvector` n'y est pas disponible : neutralisé uniquement dans le harnais. |
| 12 | Kanban sans glisser-déposer : changement d'étape via une liste, arbitré par le serveur | Simplicité et accessibilité ; le glisser-déposer pourra s'ajouter sans changer la logique d'autorisation. |

| 13 | Domaine métier pur dans `src/lib` (risque, questionnaires, recommandation, garde-fous et coûts IA) | Testable sans I/O ; règles lisibles et auditables, sans IA pour les décisions déterministes (recommandation, score). |
| 14 | IA : `TextProvider` (Anthropic, OpenAI) avec `fetch` injectable ; orchestration unique `runAgent` (interdiction → autorisation de transfert → fournisseur approuvé → budget → appel → journal) | Un seul chemin d'exécution, donc un seul endroit où appliquer les garde-fous. Aucun tarif ni modèle OpenAI codé en dur. |
| 15 | Claude moteur principal si configuré et approuvé, sinon OpenAI, sinon fonctionnalité indisponible | Exigence du cahier des charges ; pas de repli silencieux vers un fournisseur non approuvé. |
| 16 | NOAMIS CORE route les demandes par motifs ; les cibles inexistantes répondent « phase N » | Pas de réponse inventée pour un module non livré. |

## À venir (voir ROADMAP.md)
Images, vidéo, voix ; file de tâches asynchrones ; génération documentaire ; RAG pgvector.
