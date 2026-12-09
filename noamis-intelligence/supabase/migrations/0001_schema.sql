-- NOAMIS INTELLIGENCE — 0001 : schéma de base
-- Multi-organisation. Clés primaires UUID. RLS activée sur CHAQUE table dans 0002_rls.sql.

create extension if not exists vector;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ───────────── Organisations, profils, rôles ─────────────
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  locale text not null default 'fr',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  key text primary key,
  label text not null,
  description text not null default ''
);
insert into public.roles (key, label, description) values
  ('super_admin',  'Super administrateur',   'Administration complète de la plateforme'),
  ('admin',        'Administrateur NOAMIS',  'Administration de l''organisation'),
  ('consultant',   'Consultant',             'Conduit les missions'),
  ('collaborator', 'Collaborateur',          'Assiste le consultant, accès limité'),
  ('validator',    'Validateur',             'Valide les livrables et préconisations'),
  ('client',       'Client',                 'Accès portail restreint à ses propres missions');

-- ───────────── Clients, prospects ─────────────
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  reference text not null,
  kind text not null check (kind in ('company','individual')),
  display_name text not null,
  company_name text,
  email text,
  phone text,
  address text,
  postal_code text,
  city text,
  clientele text not null check (clientele in ('business','retail','residential','executive','private')),
  lifecycle text not null default 'prospect' check (lifecycle in ('prospect','client','archived')),
  source text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, reference)
);
create index clients_org_idx on public.clients (org_id, clientele);

-- Rattachement des utilisateurs à une organisation, avec rôle et habilitation.
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_key text not null references public.roles(key),
  client_id uuid references public.clients(id) on delete cascade,
  -- Habilitation requise pour toute mission EXECUTIVE / PRIVATE.
  sensitive_clearance boolean not null default false,
  mfa_required boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, user_id),
  check (role_key <> 'client' or client_id is not null),
  check (role_key = 'client' or client_id is null)
);
create index memberships_user_idx on public.memberships (user_id);

-- Les notes confidentielles sont dans une table réservée au personnel :
-- un client qui lit sa propre fiche ne doit jamais y accéder.
create table public.client_notes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  mission_id uuid,
  author_id uuid references public.profiles(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index client_notes_client_idx on public.client_notes (client_id);

create table public.prospects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  clientele text check (clientele in ('business','retail','residential','executive','private')),
  need_summary text,
  source text,
  status text not null default 'new' check (status in ('new','qualified','converted','discarded')),
  client_id uuid references public.clients(id) on delete set null,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────── Missions ─────────────
create table public.missions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete restrict,
  reference text not null,
  title text not null,
  description text,
  clientele text not null check (clientele in ('business','retail','residential','executive','private')),
  status text not null default 'nouveau_prospect' check (status in (
    'nouveau_prospect','qualification','proposition_accompagnement','mission_acceptee',
    'collecte_documentaire','audit','analyse','conception','validation_preconisations',
    'simulation_visuelle','preparation_documentaire','validation_finale','livraison','suivi','cloture')),
  owner_id uuid references public.profiles(id) on delete set null,
  indicative_budget_cents bigint check (indicative_budget_cents is null or indicative_budget_cents >= 0),
  due_date date,
  confidentiality text not null default 'standard' check (confidentiality in ('standard','confidential','strict')),
  recommended_offer text,
  offer_formula text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, reference)
);
create index missions_org_status_idx on public.missions (org_id, status);
create index missions_client_idx on public.missions (client_id);

alter table public.client_notes
  add constraint client_notes_mission_fk foreign key (mission_id) references public.missions(id) on delete cascade;

-- ───────────── Questionnaires ─────────────
create table public.questionnaires (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  key text not null,
  title text not null,
  audience text check (audience in ('business','retail','residential','executive','private')),
  version int not null default 1,
  is_public boolean not null default false,
  definition jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, key, version)
);

create table public.questionnaire_questions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  questionnaire_id uuid not null references public.questionnaires(id) on delete cascade,
  position int not null,
  label text not null,
  kind text not null check (kind in ('text','longtext','number','single','multiple','boolean','date','file')),
  options jsonb,
  required boolean not null default false,
  -- Question sensible : jamais exposée dans un questionnaire public.
  sensitive boolean not null default false,
  condition jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (questionnaire_id, position)
);

create table public.questionnaire_responses (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  questionnaire_id uuid not null references public.questionnaires(id) on delete restrict,
  mission_id uuid references public.missions(id) on delete cascade,
  client_id uuid references public.clients(id) on delete cascade,
  respondent_id uuid references public.profiles(id) on delete set null,
  answers jsonb not null default '{}'::jsonb,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────── Audit, observations, risques ─────────────
create table public.audits (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  title text not null,
  status text not null default 'planned' check (status in ('planned','in_progress','completed','validated')),
  planned_on date,
  performed_on date,
  summary text,
  consultant_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Distinction systématique faits / déclaré / hypothèses / manquant / à vérifier.
create table public.observations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  audit_id uuid references public.audits(id) on delete set null,
  kind text not null check (kind in ('observed_fact','declared','hypothesis','missing','to_verify')),
  content text not null,
  location text,
  evidence_asset_id uuid,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.risks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  description text not null,
  source text,
  justification text,
  -- NULL = « non évalué » : aucun score n'est inventé si l'information manque.
  probability smallint check (probability between 1 and 5),
  impact smallint check (impact between 1 and 5),
  score smallint generated always as (probability * impact) stored,
  confidence text check (confidence in ('low','medium','high')),
  existing_measures text,
  proposed_measures text,
  residual_risk_estimate smallint check (residual_risk_estimate between 1 and 25),
  validated_by uuid references public.profiles(id) on delete set null,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  risk_id uuid references public.risks(id) on delete set null,
  title text not null,
  body text,
  status text not null default 'draft' check (status in ('draft','ai_generated','to_review','validated','rejected')),
  validated_by uuid references public.profiles(id) on delete set null,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'validated' or (validated_by is not null and validated_at is not null))
);

create table public.protection_scenarios (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  level text not null check (level in ('essential','reinforced','complete')),
  objectives text,
  principles text,
  organizational_measures text,
  technical_families jsonb not null default '[]'::jsonb,
  constraints text,
  indicative_budget_cents bigint,
  advantages text,
  limits text,
  verifications text,
  status text not null default 'draft' check (status in ('draft','ai_generated','to_review','validated','rejected')),
  validated_by uuid references public.profiles(id) on delete set null,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'validated' or (validated_by is not null and validated_at is not null))
);

-- ───────────── Équipements, fournisseurs, devis, budgets ─────────────
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  contact_name text,
  email text,
  phone text,
  website text,
  approved boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.equipment_categories (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  parent_id uuid references public.equipment_categories(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, name)
);

create table public.equipment_catalog (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  category_id uuid references public.equipment_categories(id) on delete set null,
  supplier_id uuid references public.suppliers(id) on delete set null,
  name text not null,
  description text,
  unit_price_cents bigint check (unit_price_cents is null or unit_price_cents >= 0),
  price_validated boolean not null default false,
  valid_until date,
  specs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid references public.missions(id) on delete cascade,
  kind text not null check (kind in ('photo','plan','video','audio','document','generated_image')),
  storage_path text not null,
  mime_type text,
  size_bytes bigint,
  sha256 text,
  exif_stripped boolean not null default false,
  sensitive boolean not null default true,
  client_visible boolean not null default false,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index media_assets_mission_idx on public.media_assets (mission_id);

alter table public.observations
  add constraint observations_evidence_fk foreign key (evidence_asset_id) references public.media_assets(id) on delete set null;

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  reference text,
  received_on date,
  valid_until date,
  total_ht_cents bigint,
  vat_rate numeric(5,2) not null default 20.00,
  asset_id uuid references public.media_assets(id) on delete set null,
  status text not null default 'received' check (status in ('received','analysed','retained','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  quote_id uuid not null references public.quotes(id) on delete cascade,
  label text not null,
  category text,
  quantity numeric(12,2) not null default 1,
  unit_price_cents bigint,
  vat_rate numeric(5,2),
  warranty_months int,
  is_recurring boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  scenario_id uuid references public.protection_scenarios(id) on delete set null,
  name text not null,
  status text not null default 'draft' check (status in ('draft','to_review','validated','transmitted')),
  vat_rate numeric(5,2) not null default 20.00,
  validated_by uuid references public.profiles(id) on delete set null,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status not in ('validated','transmitted') or (validated_by is not null and validated_at is not null))
);

create table public.budget_items (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  budget_id uuid not null references public.budgets(id) on delete cascade,
  category text not null check (category in ('fees','equipment','installation','services','maintenance','subscription','recurring')),
  label text not null,
  quantity numeric(12,2) not null default 1,
  unit_price_cents bigint not null default 0,
  -- Une ligne est une estimation tant qu'aucun tarif validé n'est référencé.
  is_estimate boolean not null default true,
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────── Simulations, vidéos, tâches asynchrones ─────────────
create table public.visual_simulations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  source_asset_id uuid references public.media_assets(id) on delete set null,
  result_asset_id uuid references public.media_assets(id) on delete set null,
  prompt text,
  provider text,
  version int not null default 1,
  status text not null default 'draft' check (status in ('draft','awaiting_approval','generating','generated','validated','rejected')),
  disclaimer text not null default 'Simulation conceptuelle — représentation non contractuelle',
  validated_by uuid references public.profiles(id) on delete set null,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'validated' or (validated_by is not null and validated_at is not null))
);

create table public.video_projects (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  title text not null,
  duration_seconds int not null check (duration_seconds in (30,60,90,120)),
  status text not null default 'draft' check (status in ('draft','storyboard','script_review','generating','assembled','validated','exported')),
  script text,
  voice_provider text,
  validated_by uuid references public.profiles(id) on delete set null,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status not in ('validated','exported') or (validated_by is not null and validated_at is not null))
);

create table public.video_scenes (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  video_project_id uuid not null references public.video_projects(id) on delete cascade,
  position int not null,
  description text,
  script_text text,
  asset_id uuid references public.media_assets(id) on delete set null,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (video_project_id, position)
);

create table public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid references public.missions(id) on delete cascade,
  kind text not null check (kind in ('image','video','voice','document','embedding','other')),
  provider text,
  status text not null default 'queued' check (status in ('queued','awaiting_confirmation','running','succeeded','failed','cancelled')),
  progress smallint not null default 0 check (progress between 0 and 100),
  estimated_cost_cents bigint,
  actual_cost_cents bigint,
  params jsonb not null default '{}'::jsonb,
  error text,
  confirmed_by uuid references public.profiles(id) on delete set null,
  started_at timestamptz,
  finished_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────── Documents ─────────────
create table public.document_templates (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  code text not null check (code ~ '^NOA-[0-9]{2}$'),
  name text not null,
  definition jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid not null references public.missions(id) on delete cascade,
  template_id uuid references public.document_templates(id) on delete set null,
  code text,
  title text not null,
  status text not null default 'draft' check (status in
    ('draft','ai_generated','to_review','corrections_requested','validated','delivered','archived')),
  confidentiality text not null default 'confidential' check (confidentiality in ('standard','confidential','strict')),
  client_visible boolean not null default false,
  current_version int not null default 1,
  author_id uuid references public.profiles(id) on delete set null,
  validated_by uuid references public.profiles(id) on delete set null,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Aucun document n'est « validé » sans validation humaine tracée.
  check (status not in ('validated','delivered') or (validated_by is not null and validated_at is not null))
);
create index documents_mission_idx on public.documents (mission_id);

create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  version int not null,
  content jsonb not null default '{}'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  generated_by_ai boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (document_id, version)
);

-- ───────────── Base de connaissances (RAG) ─────────────
create table public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  category text,
  source_type text not null check (source_type in ('pdf','docx','xlsx','csv','text','other')),
  storage_path text,
  -- Connaissance interne validée vs information externe non validée.
  validated boolean not null default false,
  origin text not null default 'internal' check (origin in ('internal','external')),
  version int not null default 1,
  valid_from date,
  valid_until date,
  allowed_roles text[] not null default array['super_admin','admin','consultant'],
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  source_id uuid not null references public.knowledge_sources(id) on delete cascade,
  chunk_index int not null,
  content text not null,
  embedding vector(1536),
  fts tsvector generated always as (to_tsvector('french', content)) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_id, chunk_index)
);
create index knowledge_chunks_fts_idx on public.knowledge_chunks using gin (fts);
create index knowledge_chunks_embedding_idx on public.knowledge_chunks using hnsw (embedding vector_cosine_ops);

-- ───────────── Suivi : tâches, rendez-vous, validations, consentements ─────────────
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid references public.missions(id) on delete cascade,
  title text not null,
  status text not null default 'todo' check (status in ('todo','in_progress','done','cancelled')),
  assignee_id uuid references public.profiles(id) on delete set null,
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid references public.missions(id) on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at >= starts_at)
);

create table public.approvals (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid references public.missions(id) on delete cascade,
  subject_type text not null check (subject_type in (
    'risk_analysis','recommendation','scenario','budget','simulation','video','document',
    'specification','audit_report','data_transfer')),
  subject_id uuid,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  required_role text not null default 'validator' check (required_role in ('validator','admin','super_admin')),
  requested_by uuid references public.profiles(id) on delete set null,
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz,
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'pending' or (decided_by is not null and decided_at is not null))
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  mission_id uuid references public.missions(id) on delete cascade,
  purpose text not null,
  granted boolean not null,
  granted_at timestamptz,
  revoked_at timestamptz,
  evidence text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────── IA : exécutions, consommation, journal, paramètres ─────────────
create table public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  mission_id uuid references public.missions(id) on delete set null,
  agent text not null,
  provider text not null,
  model text,
  status text not null default 'completed' check (status in ('completed','failed','blocked')),
  input_tokens int,
  output_tokens int,
  cost_cents numeric(14,4),
  cost_is_estimate boolean not null default true,
  prompt_hash text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  run_id uuid references public.ai_runs(id) on delete set null,
  mission_id uuid references public.missions(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  agent text,
  kind text not null check (kind in ('tokens','image','video','voice','embedding')),
  units numeric(14,2) not null default 0,
  cost_cents numeric(14,4) not null default 0,
  cost_is_estimate boolean not null default true,
  usage_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_usage_org_date_idx on public.ai_usage (org_id, usage_date);

-- Journal append-only (voir 0002 : aucun UPDATE/DELETE possible).
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  org_id uuid references public.organizations(id) on delete cascade,
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  mission_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_logs_org_date_idx on public.audit_logs (org_id, created_at desc);

create table public.organization_settings (
  org_id uuid primary key references public.organizations(id) on delete cascade,
  -- Seuils configurables de la matrice de risques (score = probabilité × impact).
  risk_thresholds jsonb not null default '{"low":[1,4],"moderate":[5,9],"high":[10,16],"critical":[17,25]}'::jsonb,
  ai_monthly_budget_cents bigint,
  ai_confirm_threshold_cents bigint not null default 500,
  approved_providers text[] not null default array[]::text[],
  retention_days int not null default 1825 check (retention_days > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Triggers updated_at sur toutes les tables possédant la colonne.
do $$
declare t text;
begin
  for t in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'updated_at'
  loop
    execute format('create trigger set_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;
