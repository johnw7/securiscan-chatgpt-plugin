-- NOAMIS INTELLIGENCE — 0003 : stockage privé
-- Un seul bucket, PRIVÉ. Convention de chemin : {org_id}/{mission_id}/{fichier}.
-- Les téléchargements passent par des URL signées à durée limitée, émises côté serveur
-- après contrôle d'autorisation. Aucun accès public, aucun accès `anon`.

insert into storage.buckets (id, name, public)
values ('noamis-private', 'noamis-private', false)
on conflict (id) do update set public = false;

create or replace function public.storage_object_allowed(p_name text, p_write boolean) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  parts text[] := string_to_array(p_name, '/');
  uuid_re constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_org uuid;
  v_mission uuid;
begin
  if array_length(parts, 1) is null or array_length(parts, 1) < 3
     or parts[1] !~ uuid_re or parts[2] !~ uuid_re then
    return false;
  end if;
  v_org := parts[1]::uuid;
  v_mission := parts[2]::uuid;
  if p_write then
    if not public.can_write(v_org) then return false; end if;
  elsif not public.is_staff(v_org) then
    return false;
  end if;
  return exists (select 1 from public.missions m where m.id = v_mission and m.org_id = v_org)
         and public.staff_can_access_mission(v_mission);
end $$;
revoke all on function public.storage_object_allowed(text, boolean) from public, anon;
grant execute on function public.storage_object_allowed(text, boolean) to authenticated;

create policy noamis_private_select on storage.objects for select to authenticated
  using (bucket_id = 'noamis-private' and public.storage_object_allowed(name, false));
create policy noamis_private_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'noamis-private' and public.storage_object_allowed(name, true));
create policy noamis_private_update on storage.objects for update to authenticated
  using (bucket_id = 'noamis-private' and public.storage_object_allowed(name, true))
  with check (bucket_id = 'noamis-private' and public.storage_object_allowed(name, true));
create policy noamis_private_delete on storage.objects for delete to authenticated
  using (bucket_id = 'noamis-private' and public.storage_object_allowed(name, true));
