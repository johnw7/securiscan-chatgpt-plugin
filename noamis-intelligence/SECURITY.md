# Sécurité — modèle de menace, contrôles, limites connues

Les informations traitées sont potentiellement très sensibles (dispositifs de sûreté, domiciles, personnes exposées). Ce document décrit ce qui est **réellement implémenté et testé** en Phase 1, et ce qui reste à faire. Il ne garantit aucune conformité (RGPD, etc.) : il décrit des fonctionnalités qui y contribuent.

## Menaces principales
| Menace | Contrôle en place | Preuve |
|---|---|---|
| Accès aux données d'un autre cabinet | RLS par `org_id` ; clés composites `(mission_id, org_id)` ; filtrage serveur | `tests/unit/rls.test.ts`, `services.test.ts`, e2e |
| Un client voit un autre client / les notes internes | Politiques `client_*` limitées à `my_client_id()` ; notes dans une table réservée au personnel | rls.test.ts « portail client » |
| Fuite de dossiers EXECUTIVE/PRIVATE | Habilitation nominative en RLS **et** services ; 404 uniforme (pas de fuite d'existence) | rls.test.ts, permissions.test.ts, e2e |
| Contournement de l'interface (appel direct API/SQL) | Contrôles serveur + RLS + triggers | tests ci-dessus |
| Faux « validé » / usurpation d'un validateur | Triggers `enforce_validation_gate`, `enforce_approval_decision`, contrainte CHECK ; identité = `auth.uid()` | rls.test.ts « validation humaine » |
| Élévation de privilège (s'attribuer admin/habilitation) | Politiques `memberships` réservées aux admins ; seul un super admin crée un super admin | rls.test.ts « gestion des rôles » |
| Falsification du journal | `audit_logs` en ajout seul (trigger + révocation des droits) | rls.test.ts « journal d'audit » |
| Accès anonyme | `anon` : tous droits révoqués, aucune politique | rls.test.ts |
| Bourrage d'identifiants | Limiteur de tentatives (5 / 10 min / IP+e-mail), message d'échec générique | rate-limit.test.ts |
| Injection SQL | Aucune requête construite par concaténation côté app (client Supabase paramétré) ; validation Zod | revue + schemas.test.ts |
| XSS / clickjacking | React échappe par défaut ; en-têtes `X-Frame-Options`, `nosniff`, HSTS, Referrer-Policy, Permissions-Policy | e2e (en-têtes) |
| Fichiers confidentiels exposés | Bucket **privé** ; chemins `{org}/{mission}/…` contrôlés par `storage_object_allowed` ; URL signées côté serveur (à implémenter en phase 3/4) | rls.test.ts « stockage privé » |
| Clés API exposées | Aucune clé en `NEXT_PUBLIC_*` hors Supabase anon ; `server-only` ; `/api/health` ne renvoie que des booléens | e2e |
| Mode démo en production | `demoEnabled()` faux en production sans `NOAMIS_DEMO_MODE=true` | `src/server/env.ts` |

## Injection de prompts et transferts vers des fournisseurs IA (phase 2)
| Contrôle | Mise en œuvre | Test |
|---|---|---|
| Documents = données non fiables | `wrapUntrusted` : bloc délimité, balises de fermeture neutralisées ; règle système explicite ; `detectInjection` signale les motifs usuels (indicatif, ne remplace pas l'isolation) | phase2-domain |
| Aucun transfert implicite | `confirmTransfer` exigé à chaque demande ; fournisseur configuré **et** approuvé (`AI_APPROVED_PROVIDERS`) ; sinon refus avant tout appel réseau | phase2-services |
| Missions EXECUTIVE/PRIVATE | Contexte limité à la clientèle et à l'étape (ni titre, ni réponses, ni texte libre) ; habilitation nominative requise | phase2-services |
| Demandes interdites | `forbiddenReason` : contournement de dispositifs, plans de protection rapprochée, ciblage de personnes → refus journalisé sans appel externe | phase2-domain/services |
| Validation humaine | Sortie IA marquée « Généré par IA — à vérifier », jamais enregistrée automatiquement ; scénarios validés uniquement par un validateur (trigger SQL) ; risque non évalué non validable | phase2-services, e2e |
| Coûts | Limites mensuelles, confirmation au-delà d'un seuil de tokens, tarif jamais supposé | phase2-domain |
| Clés | Lues côté serveur uniquement ; le corps des erreurs fournisseur n'est jamais relayé | phase2-domain |
| Journalisation | Chaque exécution (y compris bloquée/échouée) écrite dans `ai_runs` via le client service, sans le contenu des prompts | — |

**Limites** : la détection d'injection est heuristique (contournable) ; un texte généré peut contenir des erreurs ou des affirmations non fondées malgré les consignes — la relecture du consultant reste le contrôle décisif. Les fournisseurs externes reçoivent le contexte autorisé : vérifier leurs conditions de conservation et de sous-traitance (RGPD) avant d'approuver un fournisseur.

## Limites connues
- **Authentification multifacteur** : colonne `mfa_required` prévue, non appliquée. À implémenter (TOTP Supabase) en phase 7.
- Le limiteur de tentatives est **en mémoire** : insuffisant en serverless multi-instances (prévoir Redis/Upstash).
- Le middleware ne vérifie que la présence d'une session ; l'autorisation fine est dans les services/RLS.
- Pas de gestion des membres dans l'interface (invitations, révocation de sessions).
- Pas encore : politique de conservation exécutée, export/suppression RGPD d'un client, sauvegardes documentées, procédure d'incident, suppression des métadonnées EXIF, validation de fichiers importés, CSP stricte.
- L'implémentation `repo/supabase.ts` n'a pas été exécutée contre une instance Supabase réelle.
- Le harnais de test SQL (PGlite) simule `auth.uid()` ; le comportement des JWT Supabase réels n'est pas testé.
- `npm audit --omit=dev` signale 2 vulnérabilités (PostCSS embarqué par Next 15, avis GHSA-qx2v-qp2m-jg93 et apparentés : XSS/lecture de fichier via CSS ou *source maps* contrôlés par un attaquant). Dans ce projet PostCSS ne traite que notre propre CSS au build, l'exposition pratique est donc faible ; la correction proposée par npm impose Next 16 (changement majeur), **à décider avant la mise en production**.
