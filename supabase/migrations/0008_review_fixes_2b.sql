-- Review fix: a team that has no group yet may always receive its first group,
-- even if it already has (legacy) group-stage matches; changing an existing group stays blocked.
create or replace function private.guard_team_move() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.season_id, new.division_id) is distinct from (old.season_id, old.division_id)
     and exists (select 1 from public.matches m where old.id in (m.home_team_id, m.away_team_id)) then
    raise exception using errcode = 'P0001', message = 'team_has_matches';
  end if;
  if old.group_id is not null and new.group_id is distinct from old.group_id
     and exists (select 1 from public.matches m where m.stage = 'group' and old.id in (m.home_team_id, m.away_team_id)) then
    raise exception using errcode = 'P0001', message = 'team_has_matches';
  end if;
  return new;
end $$;
revoke all on function private.guard_team_move() from public, anon, authenticated;
