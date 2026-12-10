-- YorSor-League core schema (spec §5, §6)
create extension if not exists citext with schema extensions;
create extension if not exists pgtap with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Seasons ------------------------------------------------------------------
create table public.seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 1 and 20),
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index seasons_one_current on public.seasons (is_current) where is_current;

-- Divisions (static catalogue; mirrors packages/core DIVISIONS) --------------
create table public.divisions (
  id text primary key,
  sport text not null check (sport in ('futsal', 'basketball')),
  key text not null check (key in ('lower', 'upper', 'women')),
  label text not null,
  sort int not null unique
);
insert into public.divisions (id, sport, key, label, sort) values
  ('futsal-lower', 'futsal', 'lower', 'ม.ต้น', 1),
  ('futsal-upper', 'futsal', 'upper', 'ม.ปลาย', 2),
  ('basketball-lower', 'basketball', 'lower', 'ม.ต้น', 3),
  ('basketball-upper', 'basketball', 'upper', 'ม.ปลาย', 4),
  ('basketball-women', 'basketball', 'women', 'หญิง', 5);

-- Points rules per division per season (draw null = no draws) ---------------
create table public.points_rules (
  season_id uuid not null references public.seasons (id) on delete cascade,
  division_id text not null references public.divisions (id),
  win int not null check (win >= 0),
  draw int check (draw >= 0),
  loss int not null check (loss >= 0),
  updated_at timestamptz not null default now(),
  primary key (season_id, division_id)
);

-- Teams --------------------------------------------------------------------
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons (id) on delete cascade,
  division_id text not null references public.divisions (id),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  logo_path text not null check (char_length(logo_path) > 0),
  eliminated boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index teams_unique_name on public.teams (season_id, division_id, lower(btrim(name)));
create index teams_division on public.teams (season_id, division_id);

-- Matches ------------------------------------------------------------------
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons (id) on delete cascade,
  division_id text not null references public.divisions (id),
  number int not null check (number >= 1),
  kickoff_at timestamptz,
  home_team_id uuid not null references public.teams (id) on delete restrict,
  away_team_id uuid references public.teams (id) on delete restrict,
  home_score int check (home_score >= 0),
  away_score int check (away_score >= 0),
  status text not null check (status in ('scheduled', 'in_progress', 'finished', 'postponed')),
  kind text not null default 'normal' check (kind in ('normal', 'bye', 'forfeit')),
  forfeit_team_id uuid,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (season_id, division_id, number),
  constraint matches_not_self check (away_team_id is null or away_team_id <> home_team_id),
  constraint matches_bye check (
    kind <> 'bye' or (away_team_id is null and home_score is null and away_score is null
                      and forfeit_team_id is null and status = 'finished')),
  constraint matches_forfeit check (
    kind <> 'forfeit' or (away_team_id is not null and status = 'finished' and home_score is null
                          and away_score is null and forfeit_team_id in (home_team_id, away_team_id))),
  constraint matches_normal check (
    kind <> 'normal' or (away_team_id is not null and forfeit_team_id is null
                         and (status <> 'finished' or (home_score is not null and away_score is not null))))
);
create index matches_division on public.matches (season_id, division_id);
create index matches_kickoff on public.matches (kickoff_at);

-- Site-wide settings (single row) --------------------------------------------
create table public.settings (
  id int primary key default 1 check (id = 1),
  show_played boolean not null default true
);

-- Admin whitelist ------------------------------------------------------------
create table public.admins (
  email extensions.citext primary key check (email ~* '^[^@[:space:]]+@yorsor\.ac\.th$'),
  role text not null check (role in ('super_admin', 'admin')),
  added_by extensions.citext,
  added_at timestamptz not null default now()
);

-- Audit log (written only by triggers) -----------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_email text,
  table_name text not null,
  op text not null,
  row_id text,
  old_data jsonb,
  new_data jsonb
);
create index audit_log_at on public.audit_log (at desc);

-- Realtime change signal per division ------------------------------------------
create table public.division_versions (
  season_id uuid not null references public.seasons (id) on delete cascade,
  division_id text not null references public.divisions (id),
  version bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (season_id, division_id)
);

-- Initial data ------------------------------------------------------------------
with s as (insert into public.seasons (name, is_current) values ('2569', true) returning id)
insert into public.points_rules (season_id, division_id, win, draw, loss)
select s.id, d.id, r.win, r.draw, r.loss
from s cross join public.divisions d
join (values ('futsal', 2, 1, 0), ('basketball', 1, null, 0)) r(sport, win, draw, loss) on r.sport = d.sport;

insert into public.division_versions (season_id, division_id)
select s.id, d.id from public.seasons s cross join public.divisions d where s.is_current;

insert into public.settings (id) values (1);
insert into public.admins (email, role) values ('narawit_lue2@yorsor.ac.th', 'super_admin');
