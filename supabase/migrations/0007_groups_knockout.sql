-- Group stage + knockout bracket + penalties (spec §6.4a, §6.4b, §7.3; changed 11 Dec 2569)

-- Groups (สาย) -------------------------------------------------------------------------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons (id) on delete cascade,
  division_id text not null references public.divisions (id),
  name text not null check (char_length(btrim(name)) between 1 and 10),
  qualifiers int not null default 2 check (qualifiers >= 1),
  tiebreak_order uuid[],
  sort int not null default 0,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (season_id, division_id, name)
);

-- Knockout bracket size per division -------------------------------------------------------
create table public.brackets (
  season_id uuid not null references public.seasons (id) on delete cascade,
  division_id text not null references public.divisions (id),
  size int not null check (size in (4, 8, 16)),
  is_sample boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (season_id, division_id)
);

-- Teams: group + admin override of "eliminated" -----------------------------------------------
alter table public.teams
  add column group_id uuid references public.groups (id) on delete set null,
  add column eliminated_override boolean;
update public.teams set eliminated_override = true where eliminated;
alter table public.teams drop column eliminated;
create index teams_group on public.teams (group_id);

-- Matches: stage, bracket slot, penalties, placeholder labels -------------------------------
alter table public.matches
  add column stage text not null default 'group' check (stage in ('group', 'knockout')),
  add column round text check (round in ('r16', 'qf', 'sf', 'final', 'third')),
  add column slot int check (slot >= 1),
  add column home_penalties int check (home_penalties >= 0),
  add column away_penalties int check (away_penalties >= 0),
  add column home_label text check (char_length(home_label) <= 40),
  add column away_label text check (char_length(away_label) <= 40),
  alter column home_team_id drop not null;

create unique index matches_unique_slot on public.matches (season_id, division_id, slot) where stage = 'knockout';

alter table public.matches drop constraint matches_normal;
alter table public.matches add constraint matches_normal check (
  kind <> 'normal' or (
    forfeit_team_id is null
    and ((home_team_id is not null and away_team_id is not null)
         or (stage = 'knockout' and status in ('scheduled', 'postponed')))
    and (status <> 'finished' or (home_score is not null and away_score is not null))));
alter table public.matches add constraint matches_result_has_team check (kind = 'normal' or home_team_id is not null);
alter table public.matches add constraint matches_stage check (
  (stage = 'group' and round is null and slot is null and home_label is null and away_label is null)
  or (stage = 'knockout' and round is not null and slot is not null));
alter table public.matches add constraint matches_penalties check (
  (home_penalties is null and away_penalties is null)
  or (stage = 'knockout' and kind = 'normal' and status = 'finished' and home_score = away_score
      and home_penalties is not null and away_penalties is not null and home_penalties <> away_penalties));
alter table public.matches add constraint matches_knockout_decided check (
  not (stage = 'knockout' and kind = 'normal' and status = 'finished' and home_score = away_score and home_penalties is null));

-- Round of a slot for a bracket size (mirrors packages/core bracketLayout) -----------------
create or replace function private.slot_round(p_size int, p_slot int) returns text
language sql immutable set search_path = '' as $$
  select case
    when p_slot < 1 or p_slot > p_size then null
    when p_slot = p_size then 'third'
    when p_slot = p_size - 1 then 'final'
    when p_slot >= p_size - 3 then 'sf'
    when p_size = 16 and p_slot >= 9 then 'qf'
    when p_size = 16 then 'r16'
    else 'qf'
  end
$$;

-- Triggers ---------------------------------------------------------------------------------
-- team's group must belong to the team's season/division
create or replace function private.check_team_group() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.group_id is not null and not exists (
    select 1 from public.groups g where g.id = new.group_id and g.season_id = new.season_id and g.division_id = new.division_id
  ) then
    raise exception using errcode = 'P0001', message = 'team_not_in_division';
  end if;
  return new;
end $$;
create trigger validate_team_group before insert or update on public.teams  -- runs after guard_team_move (alphabetical)
for each row execute function private.check_team_group();

-- a team with group-stage matches cannot change group (its table would silently change)
create or replace function private.guard_team_move() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.season_id, new.division_id) is distinct from (old.season_id, old.division_id)
     and exists (select 1 from public.matches m where old.id in (m.home_team_id, m.away_team_id)) then
    raise exception using errcode = 'P0001', message = 'team_has_matches';
  end if;
  if new.group_id is distinct from old.group_id
     and exists (select 1 from public.matches m where m.stage = 'group' and old.id in (m.home_team_id, m.away_team_id)) then
    raise exception using errcode = 'P0001', message = 'team_has_matches';
  end if;
  return new;
end $$;

-- division check (existing) + group-stage teams share one group + knockout slot fits the bracket
create or replace function private.check_match_teams() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  home_group uuid;
  away_group uuid;
  bracket_size int;
begin
  if exists (
    select 1 from public.teams t
    where t.id in (new.home_team_id, new.away_team_id)
      and (t.season_id <> new.season_id or t.division_id <> new.division_id)
  ) then
    raise exception using errcode = 'P0001', message = 'team_not_in_division';
  end if;

  if new.stage = 'group' then
    select t.group_id into home_group from public.teams t where t.id = new.home_team_id;
    select t.group_id into away_group from public.teams t where t.id = new.away_team_id;
    if home_group is null or (new.kind <> 'bye' and away_group is distinct from home_group) then
      raise exception using errcode = 'P0001', message = 'team_not_in_group';
    end if;
  else
    select b.size into bracket_size from public.brackets b where b.season_id = new.season_id and b.division_id = new.division_id;
    if bracket_size is null or private.slot_round(bracket_size, new.slot) is distinct from new.round then
      raise exception using errcode = 'P0001', message = 'slot_invalid';
    end if;
  end if;
  return new;
end $$;

-- the no-draw rule applies to the group stage only
create or replace function private.check_match_draw() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and new.home_score is not distinct from old.home_score
     and new.away_score is not distinct from old.away_score
     and new.status = old.status and new.kind = old.kind and new.stage = old.stage
     and new.season_id = old.season_id and new.division_id = old.division_id then
    return new;
  end if;
  if new.stage = 'group' and new.kind = 'normal' and new.status = 'finished' and new.home_score = new.away_score
     and exists (select 1 from public.points_rules r
                 where r.season_id = new.season_id and r.division_id = new.division_id and r.draw is null) then
    raise exception using errcode = 'P0001', message = 'draw_not_allowed';
  end if;
  return new;
end $$;

-- groups with group-stage matches cannot be deleted
create or replace function private.guard_group_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.matches m join public.teams t on t.id in (m.home_team_id, m.away_team_id)
    where m.stage = 'group' and t.group_id = old.id
  ) then
    raise exception using errcode = 'P0001', message = 'group_has_matches';
  end if;
  return old;
end $$;
create trigger guard_group_delete before delete on public.groups
for each row execute function private.guard_group_delete();

-- a bracket cannot shrink below used slots or disappear while knockout matches exist
create or replace function private.guard_bracket() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.matches m
    where m.stage = 'knockout' and m.season_id = old.season_id and m.division_id = old.division_id
      and (tg_op = 'DELETE' or private.slot_round(new.size, m.slot) is distinct from m.round)
  ) then
    raise exception using errcode = 'P0001', message = case when tg_op = 'DELETE' then 'bracket_has_matches' else 'slot_invalid' end;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger guard_bracket before update or delete on public.brackets
for each row execute function private.guard_bracket();

-- shared housekeeping on the new tables
create trigger touch_updated_at before update on public.groups for each row execute function private.touch_updated_at();
create trigger touch_updated_at before update on public.brackets for each row execute function private.touch_updated_at();
create trigger audit after insert or update or delete on public.groups for each row execute function private.audit();
create trigger audit after insert or update or delete on public.brackets for each row execute function private.audit();
create trigger bump_division_version after insert or update or delete on public.groups for each row execute function private.bump_division_version();
create trigger bump_division_version after insert or update or delete on public.brackets for each row execute function private.bump_division_version();
create trigger lock_is_sample before insert or update on public.groups for each row execute function private.lock_is_sample();
create trigger lock_is_sample before insert or update on public.brackets for each row execute function private.lock_is_sample();

-- Access -------------------------------------------------------------------------------------
alter table public.groups enable row level security;
alter table public.brackets enable row level security;
create policy "public read" on public.groups for select to anon, authenticated using (true);
create policy "public read" on public.brackets for select to anon, authenticated using (true);
create policy "admin insert" on public.groups for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.groups for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.groups for delete to authenticated using (public.is_admin());
create policy "admin insert" on public.brackets for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.brackets for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.brackets for delete to authenticated using (public.is_admin());
revoke insert, update, delete, truncate on public.groups, public.brackets from anon;

-- New default points (spec §6.4, 11 Dec 2569): 3/1/0 everywhere; basketball provisional -------
update public.points_rules set win = 3, draw = 1, loss = 0
where season_id in (select id from public.seasons where is_current);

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
    select new.id, d.id, 3, 1, 0 from public.divisions d
    on conflict do nothing;
  end if;
  return null;
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.current_email() to anon, authenticated;
