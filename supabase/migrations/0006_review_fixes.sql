-- Fixes from the phase-2 review.

-- 1. A team that has matches cannot move to another season/division
--    (it would silently put e.g. a basketball team into futsal matches).
create or replace function private.guard_team_move() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.season_id, new.division_id) is distinct from (old.season_id, old.division_id)
     and exists (select 1 from public.matches m where old.id in (m.home_team_id, m.away_team_id)) then
    raise exception using errcode = 'P0001', message = 'team_has_matches';
  end if;
  return new;
end $$;

create trigger guard_team_move before update on public.teams
for each row execute function private.guard_team_move();

-- 2. Re-check the no-draw rule when a match moves season/division.
create or replace function private.check_match_draw() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and new.home_score is not distinct from old.home_score
     and new.away_score is not distinct from old.away_score
     and new.status = old.status and new.kind = old.kind
     and new.season_id = old.season_id and new.division_id = old.division_id then
    return new;
  end if;
  if new.kind = 'normal' and new.status = 'finished' and new.home_score = new.away_score
     and exists (select 1 from public.points_rules r
                 where r.season_id = new.season_id and r.division_id = new.division_id and r.draw is null) then
    raise exception using errcode = 'P0001', message = 'draw_not_allowed';
  end if;
  return new;
end $$;

-- 3. Only scripts (no signed-in user) may create or flip sample data, so the sample
--    wipe can never be aimed at real rows.
create or replace function private.lock_is_sample() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.current_email() <> ''
     and ((tg_op = 'INSERT' and new.is_sample) or (tg_op = 'UPDATE' and new.is_sample <> old.is_sample)) then
    raise exception using errcode = 'P0001', message = 'is_sample_locked';
  end if;
  return new;
end $$;

create trigger lock_is_sample before insert or update on public.teams
for each row execute function private.lock_is_sample();
create trigger lock_is_sample before insert or update on public.matches
for each row execute function private.lock_is_sample();

-- 4. Admin role requires a confirmed email on the signed-in auth user, not just a JWT claim.
create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select a.role from public.admins a
  where private.current_email() like '%@yorsor.ac.th'
    and a.email = private.current_email()::extensions.citext
    and exists (
      select 1 from auth.users u
      where u.id = auth.uid() and u.email_confirmed_at is not null and lower(u.email) = private.current_email()
    )
$$;

-- 6. A new season gets version rows and a copy of the current season's points rules
--    (spec §6.1), falling back to the defaults when there is no current season.
create or replace function private.init_season_versions() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  src uuid := (select s.id from public.seasons s where s.is_current and s.id <> new.id limit 1);
begin
  insert into public.division_versions (season_id, division_id)
  select new.id, d.id from public.divisions d
  on conflict do nothing;

  if src is not null then
    insert into public.points_rules (season_id, division_id, win, draw, loss)
    select new.id, r.division_id, r.win, r.draw, r.loss from public.points_rules r where r.season_id = src
    on conflict do nothing;
  else
    insert into public.points_rules (season_id, division_id, win, draw, loss)
    select new.id, d.id, x.win, x.draw, x.loss
    from public.divisions d
    join (values ('futsal', 2, 1, 0), ('basketball', 1, null, 0)) x(sport, win, draw, loss) on x.sport = d.sport
    on conflict do nothing;
  end if;
  return null;
end $$;

revoke all on function private.guard_team_move(), private.lock_is_sample() from public, anon, authenticated;
