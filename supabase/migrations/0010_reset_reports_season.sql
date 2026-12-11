-- reset_competition reports which season it cleared, so the admin site removes that season's logo files
-- (not the season that was current when the page loaded).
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

  return jsonb_build_object('season', season, 'matches', n_matches, 'teams', n_teams, 'groups', n_groups);
end $$;
