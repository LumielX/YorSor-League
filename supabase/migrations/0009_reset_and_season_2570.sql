-- Super-admin tools to clear test data before going live, and the first real season (2570).

-- The site goes live next year: the current season is 2570 (rename only; ids and data unchanged)
update public.seasons set name = '2570' where is_current and name = '2569';

create or replace function private.require_super() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_super_admin() then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;
end $$;

-- Clears the current season.
--   'results' → every match deleted; teams, groups and bracket kept; tie orders and elimination overrides cleared
--   'all'     → matches, bracket, teams and groups deleted (points rules, settings and admins stay)
-- Team logo files are removed by the admin site through the storage API.
create or replace function public.reset_competition(p_scope text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  season uuid := (select s.id from public.seasons s where s.is_current);
  n_matches int; n_teams int := 0; n_groups int := 0;
begin
  perform private.require_super();
  if p_scope not in ('results', 'all') then
    raise exception using errcode = 'P0001', message = 'invalid_scope';
  end if;

  delete from public.matches where season_id = season;
  get diagnostics n_matches = row_count;

  if p_scope = 'results' then
    update public.groups set tiebreak_order = null where season_id = season and tiebreak_order is not null;
    update public.teams set eliminated_override = null where season_id = season and eliminated_override is not null;
  else
    delete from public.brackets where season_id = season;
    delete from public.teams where season_id = season;
    get diagnostics n_teams = row_count;
    delete from public.groups where season_id = season;
    get diagnostics n_groups = row_count;
  end if;

  return jsonb_build_object('matches', n_matches, 'teams', n_teams, 'groups', n_groups);
end $$;

-- Empties the audit log, leaving one note of who cleared it and how many rows went.
create or replace function public.clear_audit_log() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform private.require_super();
  delete from public.audit_log;
  get diagnostics n = row_count;
  insert into public.audit_log (actor_email, table_name, op, new_data)
  values (private.current_email(), 'audit_log', 'CLEAR', jsonb_build_object('deleted', n));
  return n;
end $$;

revoke all on function private.require_super() from public, anon, authenticated;
revoke execute on function public.reset_competition(text), public.clear_audit_log() from public, anon;
grant execute on function public.reset_competition(text), public.clear_audit_log() to authenticated;
