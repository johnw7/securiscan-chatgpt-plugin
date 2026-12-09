# NOAMIS INTELLIGENCE

*La sécurité se conçoit avant de s'acheter. — L'intelligence au service de votre protection.*
BUSINESS · RETAIL · RESIDENTIAL · EXECUTIVE · PRIVATE — *Analyser. Concevoir. Visualiser. Accompagner.*

Bureau d'études numérique de NOAMIS ([noamis.fr](https://www.noamis.fr)) : gestion de l'ensemble d'une mission de conseil en sûreté, de la qualification à la livraison.

**État : Phase 1 (socle) terminée — voir [ROADMAP.md](ROADMAP.md) pour l'état réel de chaque fonctionnalité.**

## Démarrage rapide (mode démonstration, sans configuration)

```bash
cd noamis-intelligence
npm install
npm run dev          # http://localhost:3000
```

Hors production et tant que Supabase n'est pas configuré, la page de connexion propose le **mode démonstration** (données entièrement fictives, en mémoire, réinitialisées au redémarrage). Choisissez un rôle (consultant, collaborateur, validateur, administrateur, client) pour tester les autorisations.

## Mode connecté (Supabase)

1. Créer un projet Supabase ; activer l'extension `vector`.
2. Appliquer dans l'ordre les migrations de `supabase/migrations/` (`supabase db push` ou éditeur SQL).
3. Créer l'organisation, les utilisateurs et leurs `memberships` (rôle, habilitation) — la gestion des membres dans l'interface est prévue en phase 7 (voir DATABASE.md pour un exemple SQL).
4. Copier `.env.example` vers `.env.local` et renseigner `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (serveur uniquement).
5. En production : ne pas définir `NOAMIS_DEMO_MODE` (le mode démo reste inactif).

⚠️ Le code d'accès Supabase (`src/server/repo/supabase.ts`) n'a **pas encore été exécuté contre une instance réelle** ; le schéma et la RLS sont, eux, testés sur PostgreSQL.

## Intelligence artificielle (optionnelle)
Sans clé, l'application fonctionne : la qualification, la recommandation commerciale, les risques, les audits et les scénarios (saisie manuelle) n'utilisent pas l'IA, et l'assistant l'indique clairement. Pour activer la rédaction assistée : renseigner `ANTHROPIC_API_KEY` (et/ou `OPENAI_API_KEY` + `OPENAI_MODEL`), **puis approuver explicitement** le fournisseur via `AI_APPROVED_PROVIDERS`. Renseigner les tarifs (`AI_PRICE_*`) pour obtenir un coût estimé ; sans eux, le coût reste « non évalué ». Chaque transfert de données exige une case de confirmation.

## Qualité

```bash
npm run typecheck && npm run lint && npm test && npm run build
PW_CHROMIUM=/chemin/vers/chromium npm run test:e2e   # PW_CHROMIUM facultatif
```

## Documentation
[CLAUDE.md](CLAUDE.md) règles du projet · [ARCHITECTURE.md](ARCHITECTURE.md) décisions techniques · [SECURITY.md](SECURITY.md) menaces et contrôles · [DATABASE.md](DATABASE.md) schéma et RLS · [ROADMAP.md](ROADMAP.md) état réel.
