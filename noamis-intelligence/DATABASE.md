# Base de données (PostgreSQL / Supabase)

Migrations dans `supabase/migrations/`, à appliquer dans l'ordre. Validées automatiquement sur PostgreSQL (PGlite) : `npm run db:check` (43 tables, RLS sur toutes) et `npm test` (32 tests de sécurité).

| Fichier | Contenu |
|---|---|
| `0001_schema.sql` | 43 tables : les 41 du cahier des charges + `client_notes` (notes réservées au personnel) et `reference_counters` (0004). UUID, FK, contraintes CHECK, index, `created_at`/`updated_at` (trigger). pgvector (`knowledge_chunks.embedding vector(1536)`, index HNSW) et recherche plein texte française (`fts`). |
| `0002_rls.sql` | RLS activée sur **toutes** les tables ; fonctions d'autorisation `SECURITY DEFINER` ; politiques par rôle ; FK composites anti-fuite inter-organisations ; triggers de validation humaine ; journal d'audit append-only ; création de profil à l'inscription. |
| `0003_storage.sql` | Bucket privé `noamis-private` ; chemins `{org_id}/{mission_id}/{fichier}` ; politiques `storage.objects`. |
| `0004_references.sql` | Références séquentielles sans collision (`CLI-2026-001`, `NOA-2026-001`) via `next_reference()`. |

## Modèle d'accès
- **Organisation** : toute table métier porte `org_id`. Un utilisateur n'agit que dans les organisations où il a un `membership`.
- **Rôles** (`roles`) : `super_admin`, `admin`, `consultant`, `collaborator`, `validator`, `client`.
  - Lecture : personnel (tous sauf client). Écriture : super_admin, admin, consultant, collaborator. Validateur : lecture + validation.
  - Client : lecture limitée à sa fiche, ses missions, ses documents *validés et marqués visibles*, ses consentements et réponses.
- **Habilitation** `memberships.sensitive_clearance` : sans elle, aucune ligne EXECUTIVE/PRIVATE (clients, missions et tout objet rattaché) n'est visible — administrateurs compris.
- **Validation humaine** : passer en `validated/delivered/transmitted/exported` exige validateur/admin ; `validated_by`/`validated_at` sont écrits par la base. `validation_finale` et `livraison` sont réservés aux validateurs ; `validation_preconisations` aussi pour EXECUTIVE/PRIVATE.
- **Matrice de risques** : `risks.score = probability × impact` (colonne générée) ; `NULL` = « non évalué ». Seuils configurables dans `organization_settings.risk_thresholds`.
- **Journal** : `audit_logs` alimenté par triggers (clients, missions, documents, approvals, consents, media_assets, memberships, risks, recommendations, scénarios, budgets, devis, paramètres, notes). Purge de rétention uniquement via `set local app.allow_audit_purge = 'on'`.
- Les écritures `ai_runs`/`ai_usage` sont réservées au serveur (service role).

## Amorçage d'une organisation (mode connecté)
Créer l'utilisateur dans Supabase Auth (le profil se crée automatiquement), puis, avec le service role ou l'éditeur SQL :
```sql
insert into public.organizations (name, slug) values ('NOAMIS', 'noamis') returning id;
insert into public.organization_settings (org_id) values ('<org_id>');
insert into public.memberships (org_id, user_id, role_key, sensitive_clearance)
values ('<org_id>', '<user_id>', 'admin', true);
```

## Limites
- Les politiques ont été testées avec un shim de `auth.uid()` sur PGlite, pas avec de vrais JWT Supabase.
- `pgvector` n'a pas pu être exercé dans les tests (absent de PGlite 0.6) : la migration utilise l'extension réelle sur Supabase mais la création de l'index HNSW n'est pas testée ici.
- Un utilisateur = une organisation active (premier `membership`) ; le multi-organisation par utilisateur est une évolution.
