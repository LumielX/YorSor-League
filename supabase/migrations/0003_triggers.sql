-- Integrity guards, audit log and realtime change signal (spec §6, §8, §11)

-- updated_at ------------------------------------------------------------------
create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger touch_updated_at before update on public.teams for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.matches for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.points_rules for each row execute function private.touch_updated_at();

-- Match teams belong to the match's season and division ---------------------------
create or replace function private.check_match_teams() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.teams t
    where t.id in (new.home_team_id, new.away_team_id)
      and (t.season_id <> new.season_id or t.division_id <> new.division_id)
  ) then
    raise exception using errcode = 'P0001', message = 'team_not_in_division';
  end if;
  return new;
end $$;

create trigger check_match_teams before insert or update on public.matches
for each row execute function private.check_match_teams();

-- No finished draws where the division's rule has no draws ------------------------
-- Checked on insert, or when score/status/kind change, so legacy draws stay editable.
create or replace function private.check_match_draw() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and new.home_score is not distinct from old.home_score
     and new.away_score is not distinct from old.away_score
     and new.status = old.status and new.kind = old.kind then
    return new;
  end if;
  if new.kind = 'normal' and new.status = 'finished' and new.home_score = new.away_score
     and exists (select 1 from public.points_rules r
                 where r.season_id = new.season_id and r.division_id = new.division_id and r.draw is null) then
    raise exception using errcode = 'P0001', message = 'draw_not_allowed';
  end if;
  return new;
end $$;

create trigger check_match_draw before insert or update on public.matches
for each row execute function private.check_match_draw();

-- Teams with matches cannot be deleted (use "eliminated" instead) --------------------
create or replace function private.guard_team_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.matches m where old.id in (m.home_team_id, m.away_team_id)) then
    raise exception using errcode = 'P0001', message = 'team_has_matches';
  end if;
  return old;
end $$;

create trigger guard_team_delete before delete on public.teams
for each row execute function private.guard_team_delete();

-- Admin whitelist guards -----------------------------------------------------------
create or replace function private.guard_admins() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me text := private.current_email();
  removing_super boolean;
begin
  if lower(old.email::text) = me
     and (tg_op = 'DELETE' or new.role <> old.role or new.email <> old.email) then
    raise exception using errcode = 'P0001', message = 'cannot_change_self';
  end if;

  removing_super := old.role = 'super_admin' and (tg_op = 'DELETE' or new.role <> 'super_admin');
  if removing_super and not exists (
    select 1 from public.admins a where a.role = 'super_admin' and a.email <> old.email
  ) then
    raise exception using errcode = 'P0001', message = 'last_super_admin';
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end $$;

create trigger guard_admins before update or delete on public.admins
for each row execute function private.guard_admins();

-- Audit log ------------------------------------------------------------------------
create or replace function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  j jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  insert into public.audit_log (actor_email, table_name, op, row_id, old_data, new_data)
  values (
    coalesce(nullif(private.current_email(), ''), 'system'),
    tg_table_name,
    tg_op,
    coalesce(j ->> 'id', j ->> 'email', concat_ws(':', j ->> 'season_id', j ->> 'division_id')),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return null;
end $$;

create trigger audit after insert or update or delete on public.teams for each row execute function private.audit();
create trigger audit after insert or update or delete on public.matches for each row execute function private.audit();
create trigger audit after insert or update or delete on public.points_rules for each row execute function private.audit();
create trigger audit after insert or update or delete on public.settings for each row execute function private.audit();
create trigger audit after insert or update or delete on public.admins for each row execute function private.audit();
create trigger audit after insert or update or delete on public.seasons for each row execute function private.audit();

-- Realtime change signal: bump the affected division's version ------------------------
create or replace function private.bump_division_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'settings' then
    update public.division_versions v set version = v.version + 1, updated_at = now()
    where v.season_id in (select s.id from public.seasons s where s.is_current);
    return null;
  end if;

  update public.division_versions v set version = v.version + 1, updated_at = now()
  where (tg_op <> 'DELETE' and v.season_id = new.season_id and v.division_id = new.division_id)
     or (tg_op <> 'INSERT' and v.season_id = old.season_id and v.division_id = old.division_id);
  return null;
end $$;

create trigger bump_division_version after insert or update or delete on public.matches
for each row execute function private.bump_division_version();
create trigger bump_division_version after insert or update or delete on public.teams
for each row execute function private.bump_division_version();
create trigger bump_division_version after insert or update or delete on public.points_rules
for each row execute function private.bump_division_version();
create trigger bump_division_version after update on public.settings
for each row execute function private.bump_division_version();

-- New seasons get their version rows
create or replace function private.init_season_versions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.division_versions (season_id, division_id)
  select new.id, d.id from public.divisions d
  on conflict do nothing;
  return null;
end $$;

create trigger init_season_versions after insert on public.seasons
for each row execute function private.init_season_versions();

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.current_email() to anon, authenticated;

alter publication supabase_realtime add table public.division_versions;
