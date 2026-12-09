-- NOAMIS INTELLIGENCE — 0004 : références séquentielles sans collision (CLI-2026-001, NOA-2026-001)
create table public.reference_counters (
  org_id uuid not null references public.organizations(id) on delete cascade,
  kind text not null check (kind in ('client','mission')),
  year int not null,
  last_value int not null default 0,
  primary key (org_id, kind, year)
);
alter table public.reference_counters enable row level security;
-- Aucune politique : accès exclusivement via la fonction ci-dessous.

create or replace function public.next_reference(p_org uuid, p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  y int := extract(year from now())::int;
  n int;
begin
  if not public.can_write(p_org) then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  insert into public.reference_counters as rc (org_id, kind, year, last_value)
  values (p_org, p_kind, y, 1)
  on conflict (org_id, kind, year) do update set last_value = rc.last_value + 1
  returning last_value into n;
  return (case p_kind when 'client' then 'CLI' else 'NOA' end) || '-' || y || '-' || lpad(n::text, 3, '0');
end $$;
revoke all on function public.next_reference(uuid, text) from public, anon;
grant execute on function public.next_reference(uuid, text) to authenticated;
revoke all on public.reference_counters from anon, authenticated;
