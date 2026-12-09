-- NOAMIS INTELLIGENCE — 0002 : isolation (RLS), garde-fous de validation, journal d'audit
-- Principe : refus par défaut. Aucune politique pour `anon`. Le contrôle ne repose JAMAIS
-- uniquement sur l'interface : chaque règle ci-dessous est appliquée par PostgreSQL.

-- ───────────── Cohérence multi-organisation (clés étrangères composites) ─────────────
alter table public.clients add constraint clients_id_org_uk unique (id, org_id);
alter table public.missions add constraint missions_id_org_uk unique (id, org_id);
alter table public.missions
  add constraint missions_client_org_fk foreign key (client_id, org_id) references public.clients (id, org_id);

do $$
declare t text;
begin
  foreach t in array array[
    'audits','observations','risks','recommendations','protection_scenarios','quotes','budgets',
    'media_assets','visual_simulations','video_projects','generation_jobs','documents','tasks',
    'appointments','approvals','ai_runs','ai_usage','questionnaire_responses','consents','client_notes']
  loop
    execute format('alter table public.%I add constraint %I foreign key (mission_id, org_id)
                    references public.missions (id, org_id)', t, t || '_mission_org_fk');
  end loop;
end $$;

-- ───────────── Fonctions d'autorisation (SECURITY DEFINER, search_path verrouillé) ─────────────
create or replace function public.org_role(p_org uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role_key from public.memberships where org_id = p_org and user_id = auth.uid() limit 1
$$;

create or replace function public.is_staff(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.org_role(p_org) in ('super_admin','admin','consultant','collaborator','validator'), false)
$$;

create or replace function public.can_write(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.org_role(p_org) in ('super_admin','admin','consultant','collaborator'), false)
$$;

create or replace function public.is_org_admin(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.org_role(p_org) in ('super_admin','admin'), false)
$$;

create or replace function public.has_clearance(p_org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select sensitive_clearance from public.memberships
                   where org_id = p_org and user_id = auth.uid() limit 1), false)
$$;

create or replace function public.my_client_id(p_org uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select client_id from public.memberships
  where org_id = p_org and user_id = auth.uid() and role_key = 'client' limit 1
$$;

-- Le personnel accède aux missions EXECUTIVE / PRIVATE uniquement avec habilitation.
create or replace function public.staff_can_access_mission(p_mission uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.missions m
    where m.id = p_mission and public.is_staff(m.org_id)
      and (m.clientele not in ('executive','private') or public.has_clearance(m.org_id)))
$$;

create or replace function public.staff_can_access_client(p_client uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.clients c
    where c.id = p_client and public.is_staff(c.org_id)
      and (c.clientele not in ('executive','private') or public.has_clearance(c.org_id)))
$$;

create or replace function public.client_owns_mission(p_mission uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.missions m
    where m.id = p_mission and m.client_id = public.my_client_id(m.org_id))
$$;

create or replace function public.shares_staff_org_with(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships a join public.memberships b on a.org_id = b.org_id
    where a.user_id = auth.uid() and a.role_key <> 'client' and b.user_id = p_user)
$$;

revoke all on function public.org_role(uuid), public.is_staff(uuid), public.can_write(uuid),
  public.is_org_admin(uuid), public.has_clearance(uuid), public.my_client_id(uuid),
  public.staff_can_access_mission(uuid), public.staff_can_access_client(uuid),
  public.client_owns_mission(uuid), public.shares_staff_org_with(uuid) from public, anon;
grant execute on function public.org_role(uuid), public.is_staff(uuid), public.can_write(uuid),
  public.is_org_admin(uuid), public.has_clearance(uuid), public.my_client_id(uuid),
  public.staff_can_access_mission(uuid), public.staff_can_access_client(uuid),
  public.client_owns_mission(uuid), public.shares_staff_org_with(uuid) to authenticated;

-- ───────────── Activation RLS sur TOUTES les tables ─────────────
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ───────────── Tables rattachées à une mission : personnel habilité uniquement ─────────────
do $$
declare
  t text;
  read_cond text := '(public.is_staff(org_id) and (mission_id is null or public.staff_can_access_mission(mission_id)))';
  write_cond text := '(public.can_write(org_id) and (mission_id is null or public.staff_can_access_mission(mission_id)))';
begin
  foreach t in array array[
    'audits','observations','risks','recommendations','protection_scenarios','quotes','budgets',
    'media_assets','visual_simulations','video_projects','generation_jobs','documents','tasks',
    'appointments','approvals','questionnaire_responses']
  loop
    execute format('create policy staff_select on public.%I for select to authenticated using %s', t, read_cond);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check %s', t, write_cond);
    execute format('create policy staff_update on public.%I for update to authenticated using %s with check %s', t, write_cond, write_cond);
    execute format('create policy staff_delete on public.%I for delete to authenticated using %s', t, write_cond);
  end loop;
end $$;

-- Consommation IA : lecture seule côté utilisateur (écriture par le serveur uniquement).
create policy staff_select on public.ai_runs for select to authenticated
  using (public.is_staff(org_id) and (mission_id is null or public.staff_can_access_mission(mission_id)));
create policy staff_select on public.ai_usage for select to authenticated
  using (public.is_staff(org_id) and (mission_id is null or public.staff_can_access_mission(mission_id)));

-- Validateur : peut valider (les triggers imposent l'identité), sans écrire le reste.
create policy validator_update on public.documents for update to authenticated
  using (public.org_role(org_id) = 'validator' and public.staff_can_access_mission(mission_id))
  with check (public.org_role(org_id) = 'validator' and public.staff_can_access_mission(mission_id));
create policy validator_update on public.approvals for update to authenticated
  using (public.org_role(org_id) = 'validator' and (mission_id is null or public.staff_can_access_mission(mission_id)))
  with check (public.org_role(org_id) = 'validator' and (mission_id is null or public.staff_can_access_mission(mission_id)));
create policy validator_update on public.missions for update to authenticated
  using (public.org_role(org_id) = 'validator' and public.staff_can_access_mission(id))
  with check (public.org_role(org_id) = 'validator' and public.staff_can_access_mission(id));

-- ───────────── Clients (personnes) et missions ─────────────
create policy staff_select on public.clients for select to authenticated
  using (public.is_staff(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)));
create policy staff_insert on public.clients for insert to authenticated
  with check (public.can_write(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)));
create policy staff_update on public.clients for update to authenticated
  using (public.can_write(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)))
  with check (public.can_write(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)));
create policy staff_delete on public.clients for delete to authenticated
  using (public.is_org_admin(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)));
create policy client_self_select on public.clients for select to authenticated
  using (id = public.my_client_id(org_id));

create policy staff_select on public.missions for select to authenticated
  using (public.is_staff(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)));
create policy staff_insert on public.missions for insert to authenticated
  with check (public.can_write(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)));
create policy staff_update on public.missions for update to authenticated
  using (public.can_write(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)))
  with check (public.can_write(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)));
create policy staff_delete on public.missions for delete to authenticated
  using (public.is_org_admin(org_id) and (clientele not in ('executive','private') or public.has_clearance(org_id)));
create policy client_select on public.missions for select to authenticated
  using (client_id = public.my_client_id(org_id));

-- Notes confidentielles : personnel uniquement, jamais le client.
create policy staff_select on public.client_notes for select to authenticated
  using (public.staff_can_access_client(client_id) and (mission_id is null or public.staff_can_access_mission(mission_id)));
create policy staff_insert on public.client_notes for insert to authenticated
  with check (public.can_write(org_id) and public.staff_can_access_client(client_id));
create policy staff_update on public.client_notes for update to authenticated
  using (public.can_write(org_id) and public.staff_can_access_client(client_id))
  with check (public.can_write(org_id) and public.staff_can_access_client(client_id));
create policy staff_delete on public.client_notes for delete to authenticated
  using (public.can_write(org_id) and public.staff_can_access_client(client_id));

create policy staff_select on public.consents for select to authenticated
  using (public.staff_can_access_client(client_id));
create policy staff_write on public.consents for all to authenticated
  using (public.can_write(org_id) and public.staff_can_access_client(client_id))
  with check (public.can_write(org_id) and public.staff_can_access_client(client_id));
create policy client_self_select on public.consents for select to authenticated
  using (client_id = public.my_client_id(org_id));

-- ───────────── Accès client (portail) : strictement limité à ses propres missions ─────────────
create policy client_select on public.documents for select to authenticated
  using (client_visible and status in ('validated','delivered') and public.client_owns_mission(mission_id));
create policy client_select on public.media_assets for select to authenticated
  using (client_visible and public.client_owns_mission(mission_id));
create policy client_select on public.questionnaire_responses for select to authenticated
  using (client_id = public.my_client_id(org_id));
create policy client_insert on public.questionnaire_responses for insert to authenticated
  with check (client_id = public.my_client_id(org_id) and submitted_at is null);
create policy client_update on public.questionnaire_responses for update to authenticated
  using (client_id = public.my_client_id(org_id) and submitted_at is null)
  with check (client_id = public.my_client_id(org_id));

-- ───────────── Tables d'organisation (sans mission) ─────────────
do $$
declare t text;
begin
  foreach t in array array['suppliers','equipment_categories','equipment_catalog','document_templates',
                           'questionnaires','questionnaire_questions','prospects']
  loop
    execute format('create policy staff_select on public.%I for select to authenticated using (public.is_staff(org_id))', t);
    execute format('create policy staff_insert on public.%I for insert to authenticated with check (public.can_write(org_id))', t);
    execute format('create policy staff_update on public.%I for update to authenticated using (public.can_write(org_id)) with check (public.can_write(org_id))', t);
    execute format('create policy staff_delete on public.%I for delete to authenticated using (public.can_write(org_id))', t);
  end loop;
end $$;

-- Tables filles : héritent de la visibilité du parent (la sous-requête est elle-même filtrée par RLS).
create policy staff_all on public.quote_items for all to authenticated
  using (public.is_staff(org_id) and exists (select 1 from public.quotes q where q.id = quote_id))
  with check (public.can_write(org_id) and exists (select 1 from public.quotes q where q.id = quote_id));
create policy staff_all on public.budget_items for all to authenticated
  using (public.is_staff(org_id) and exists (select 1 from public.budgets b where b.id = budget_id))
  with check (public.can_write(org_id) and exists (select 1 from public.budgets b where b.id = budget_id));
create policy staff_all on public.video_scenes for all to authenticated
  using (public.is_staff(org_id) and exists (select 1 from public.video_projects v where v.id = video_project_id))
  with check (public.can_write(org_id) and exists (select 1 from public.video_projects v where v.id = video_project_id));
create policy staff_all on public.document_versions for all to authenticated
  using (public.is_staff(org_id) and exists (select 1 from public.documents d where d.id = document_id))
  with check (public.can_write(org_id) and exists (select 1 from public.documents d where d.id = document_id));

-- Base de connaissances : droits d'accès par rôle, par source.
create policy role_select on public.knowledge_sources for select to authenticated
  using (public.org_role(org_id) = any (allowed_roles));
create policy staff_insert on public.knowledge_sources for insert to authenticated
  with check (public.can_write(org_id));
create policy staff_update on public.knowledge_sources for update to authenticated
  using (public.can_write(org_id)) with check (public.can_write(org_id));
create policy staff_delete on public.knowledge_sources for delete to authenticated
  using (public.is_org_admin(org_id));
create policy role_select on public.knowledge_chunks for select to authenticated
  using (exists (select 1 from public.knowledge_sources s where s.id = source_id));
create policy staff_write on public.knowledge_chunks for all to authenticated
  using (public.can_write(org_id) and exists (select 1 from public.knowledge_sources s where s.id = source_id))
  with check (public.can_write(org_id) and exists (select 1 from public.knowledge_sources s where s.id = source_id));

-- ───────────── Organisations, profils, rôles, appartenances, paramètres ─────────────
create policy member_select on public.organizations for select to authenticated
  using (public.org_role(id) is not null);
create policy admin_update on public.organizations for update to authenticated
  using (public.is_org_admin(id)) with check (public.is_org_admin(id));

create policy self_or_colleague_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_staff_org_with(id));
create policy self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy roles_select on public.roles for select to authenticated using (true);

create policy self_or_admin_select on public.memberships for select to authenticated
  using (user_id = auth.uid() or public.is_org_admin(org_id));
-- Anti-élévation : seul un super administrateur peut créer/promouvoir un super administrateur.
create policy admin_insert on public.memberships for insert to authenticated
  with check (public.is_org_admin(org_id) and (role_key <> 'super_admin' or public.org_role(org_id) = 'super_admin'));
create policy admin_update on public.memberships for update to authenticated
  using (public.is_org_admin(org_id))
  with check (public.is_org_admin(org_id) and (role_key <> 'super_admin' or public.org_role(org_id) = 'super_admin'));
create policy admin_delete on public.memberships for delete to authenticated
  using (public.is_org_admin(org_id) and user_id <> auth.uid());

create policy staff_select on public.organization_settings for select to authenticated using (public.is_staff(org_id));
create policy admin_write on public.organization_settings for all to authenticated
  using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

create policy own_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy own_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Journal d'audit : lecture par les administrateurs, écriture par triggers uniquement.
create policy admin_select on public.audit_logs for select to authenticated
  using (org_id is not null and public.is_org_admin(org_id));

-- ───────────── Droits SQL : aucun accès `anon`, journal immuable ─────────────
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate on public.audit_logs from authenticated;
revoke insert, update, delete, truncate on public.ai_runs, public.ai_usage from authenticated;

-- ───────────── Garde-fous de validation humaine (identité imposée par la base) ─────────────
create or replace function public.enforce_validation_gate() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  validated_states text[] := array['validated','delivered','transmitted','exported'];
  became_validated boolean;
begin
  became_validated := new.status = any (validated_states)
    and (tg_op = 'INSERT' or not (old.status = any (validated_states)));
  if became_validated and auth.uid() is not null then
    if public.org_role(new.org_id) not in ('validator','admin','super_admin') then
      raise exception 'Validation humaine requise : rôle validateur ou administrateur nécessaire'
        using errcode = '42501';
    end if;
    new.validated_by := auth.uid();
    new.validated_at := now();
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['recommendations','protection_scenarios','budgets','visual_simulations',
                           'video_projects','documents']
  loop
    execute format('create trigger validation_gate before insert or update on public.%I
                    for each row execute function public.enforce_validation_gate()', t);
  end loop;
end $$;

create or replace function public.enforce_approval_decision() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r text;
begin
  if new.status <> 'pending' and (tg_op = 'INSERT' or old.status = 'pending') and auth.uid() is not null then
    r := public.org_role(new.org_id);
    if not (r = 'super_admin'
            or (r = 'admin' and new.required_role in ('validator','admin'))
            or (r = 'validator' and new.required_role = 'validator')) then
      raise exception 'Rôle insuffisant pour décider cette validation (requis : %)', new.required_role
        using errcode = '42501';
    end if;
    new.decided_by := auth.uid();
    new.decided_at := now();
  end if;
  return new;
end $$;
create trigger approval_decision before insert or update on public.approvals
  for each row execute function public.enforce_approval_decision();

-- Passage de mission : validation finale et livraison réservées aux validateurs/admins ;
-- missions EXECUTIVE/PRIVATE : validation des préconisations également (validation renforcée).
create or replace function public.enforce_mission_status_gate() returns trigger
language plpgsql security definer set search_path = '' as $$
declare gated text[] := array['validation_finale','livraison'];
begin
  if new.clientele in ('executive','private') then
    gated := array_append(gated, 'validation_preconisations');
  end if;
  if (tg_op = 'INSERT' or new.status is distinct from old.status)
     and new.status = any (gated) and auth.uid() is not null
     and public.org_role(new.org_id) not in ('validator','admin','super_admin') then
    raise exception 'Étape "%" réservée à un validateur ou administrateur', new.status using errcode = '42501';
  end if;
  return new;
end $$;
create trigger mission_status_gate before insert or update on public.missions
  for each row execute function public.enforce_mission_status_gate();

-- Intégrité de la clientèle : une mission suit la clientèle de son client.
create or replace function public.enforce_mission_clientele() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  select clientele into c from public.clients where id = new.client_id;
  if c is distinct from new.clientele then
    raise exception 'La clientèle de la mission doit correspondre à celle du client' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger mission_clientele before insert or update of client_id, clientele on public.missions
  for each row execute function public.enforce_mission_clientele();

-- ───────────── Journal d'audit (append-only) ─────────────
create or replace function public.audit_row_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r jsonb := to_jsonb(coalesce(new, old));
  o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  changed text[];
  meta jsonb;
begin
  select coalesce(array_agg(k), array[]::text[]) into changed
  from jsonb_object_keys(n || o) k
  where k <> 'updated_at' and (n -> k) is distinct from (o -> k);
  meta := jsonb_build_object('changed', changed);
  if tg_table_name = 'missions' and tg_op = 'UPDATE' and (o ->> 'status') is distinct from (n ->> 'status') then
    meta := meta || jsonb_build_object('status_from', o ->> 'status', 'status_to', n ->> 'status');
  end if;
  insert into public.audit_logs (org_id, actor_id, action, entity_type, entity_id, mission_id, metadata)
  values ((r ->> 'org_id')::uuid, auth.uid(), lower(tg_op), tg_table_name, (r ->> 'id')::uuid,
          case when tg_table_name = 'missions' then (r ->> 'id')::uuid else (r ->> 'mission_id')::uuid end, meta);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['clients','missions','documents','approvals','consents','media_assets',
                           'memberships','risks','recommendations','protection_scenarios','budgets',
                           'quotes','organization_settings','client_notes']
  loop
    execute format('create trigger audit_change after insert or update or delete on public.%I
                    for each row execute function public.audit_row_change()', t);
  end loop;
end $$;

create or replace function public.protect_audit_logs() returns trigger
language plpgsql as $$
begin
  -- La purge de rétention doit être explicite : set local app.allow_audit_purge = 'on'.
  if tg_op = 'DELETE' and current_setting('app.allow_audit_purge', true) = 'on' then
    return old;
  end if;
  raise exception 'audit_logs est en ajout seul (append-only)' using errcode = '42501';
end $$;
create trigger audit_logs_immutable before update or delete on public.audit_logs
  for each row execute function public.protect_audit_logs();

-- Création automatique du profil à l'inscription Supabase Auth.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
