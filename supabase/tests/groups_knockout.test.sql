select * from no_plan();

-- independent of sample data: start futsal-lower without a bracket (rolled back afterwards)
delete from public.matches where division_id = 'futsal-lower' and stage = 'knockout';
delete from public.brackets where division_id = 'futsal-lower';

insert into public.teams (id, season_id, division_id, name, color, logo_path)
select v.id::uuid, (select id from public.seasons where is_current), v.div, v.name, '#103D7A', 'x.webp'
from (values
  ('00000000-0000-0000-0000-0000000000a1', 'futsal-lower', 'กล A'),
  ('00000000-0000-0000-0000-0000000000a2', 'futsal-lower', 'กล B'),
  ('00000000-0000-0000-0000-0000000000a3', 'futsal-lower', 'กล C'),
  ('00000000-0000-0000-0000-0000000000a4', 'futsal-lower', 'กล D'),
  ('00000000-0000-0000-0000-0000000000b1', 'basketball-lower', 'กล บาส')
) v(id, div, name);
select pg_temp.group_of('futsal-lower', 'T1', array['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2']::uuid[]);
select pg_temp.group_of('futsal-lower', 'T2', array['00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000a4']::uuid[]);
insert into public.admins (email, role) values ('coach@yorsor.ac.th', 'admin');
create temp table t_ids as select
  (select id from public.seasons where is_current) as season,
  (select id from public.groups where name = 'T1' and division_id = 'futsal-lower') as g1;
grant select on t_ids to authenticated, anon;

-- defaults -----------------------------------------------------------------------
-- a season created with no current season to copy from gets 3/1/0 everywhere (admins may change the live rules)
select pg_temp.as_service();
update public.seasons set is_current = false where is_current;
insert into public.seasons (name) values ('2598');
select results_eq($$select distinct win, draw, loss from public.points_rules pr join public.seasons s on s.id = pr.season_id where s.name = '2598'$$,
  $$values (3, 1, 0)$$, 'defaults are 3/1/0 for every division');
update public.seasons set is_current = true where id = (select season from t_ids);

-- groups ---------------------------------------------------------------------------
select throws_ok($$update public.teams set group_id = (select g1 from t_ids) where id = '00000000-0000-0000-0000-0000000000b1'$$,
  'P0001', 'team_not_in_division', 'team group must match division');
select throws_ok($$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at)
  values ((select season from t_ids), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'scheduled', now())$$,
  'P0001', 'team_not_in_group', 'group match needs same group');
select lives_ok($$insert into public.matches (id, season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at, home_score, away_score)
  values ('00000000-0000-0000-0000-0000000000c1', (select season from t_ids), 'futsal-lower', 9002, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'finished', now(), 1, 1)$$,
  'group match within a group');
select throws_ok($$update public.teams set group_id = (select id from public.groups where name = 'T2' and division_id = 'futsal-lower') where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'P0001', 'team_has_matches', 'team with group matches cannot change group');
select throws_ok($$delete from public.groups where id = (select g1 from t_ids)$$, 'P0001', 'group_has_matches', 'group with matches cannot be deleted');
select throws_ok($$update public.matches set home_penalties = 4, away_penalties = 3 where id = '00000000-0000-0000-0000-0000000000c1'$$,
  '23514', null, 'penalties only on drawn knockout');

-- legacy: a group match from before groups existed (teams without a group) must not lock its teams
insert into public.teams (id, season_id, division_id, name, color, logo_path)
values ('00000000-0000-0000-0000-0000000000a5', (select season from t_ids), 'futsal-lower', 'เก่า E', '#103D7A', 'x.webp'),
       ('00000000-0000-0000-0000-0000000000a6', (select season from t_ids), 'futsal-lower', 'เก่า F', '#103D7A', 'x.webp');
alter table public.matches disable trigger check_match_teams;
insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at)
values ((select season from t_ids), 'futsal-lower', 9030, '00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000a6', 'scheduled', now());
alter table public.matches enable trigger check_match_teams;
select lives_ok($$update public.teams set group_id = (select id from public.groups where name = 'T2' and division_id = 'futsal-lower')
  where id in ('00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000a6')$$,
  'teams of a legacy match can be given their first group');

-- knockout -----------------------------------------------------------------------------
select throws_ok($$insert into public.matches (season_id, division_id, number, stage, round, slot, status)
  values ((select season from t_ids), 'futsal-lower', 9010, 'knockout', 'qf', 1, 'scheduled')$$,
  'P0001', 'slot_invalid', 'no knockout match before a bracket exists');
insert into public.brackets (season_id, division_id, size) values ((select season from t_ids), 'futsal-lower', 8);
select lives_ok($$insert into public.matches (season_id, division_id, number, stage, round, slot, status, home_label, away_label)
  values ((select season from t_ids), 'futsal-lower', 9011, 'knockout', 'qf', 1, 'scheduled', 'ที่ 1 สาย T1', 'ที่ 2 สาย T2')$$,
  'knockout placeholder may have no teams while scheduled');
select throws_ok($$insert into public.matches (season_id, division_id, number, stage, round, slot, status)
  values ((select season from t_ids), 'futsal-lower', 9012, 'knockout', 'qf', 1, 'scheduled')$$, '23505', null, 'slot unique per division');
select throws_ok($$insert into public.matches (season_id, division_id, number, stage, round, slot, status)
  values ((select season from t_ids), 'futsal-lower', 9013, 'knockout', 'qf', 9, 'scheduled')$$, 'P0001', 'slot_invalid', 'slot within bracket size');
select throws_ok($$insert into public.matches (season_id, division_id, number, stage, round, slot, status)
  values ((select season from t_ids), 'futsal-lower', 9014, 'knockout', 'final', 5, 'scheduled')$$, 'P0001', 'slot_invalid', 'slot round must match layout');
select throws_ok($$insert into public.matches (season_id, division_id, number, stage, round, slot, status, home_team_id, away_team_id, home_score, away_score, kickoff_at)
  values ((select season from t_ids), 'futsal-lower', 9015, 'knockout', 'qf', 2, 'in_progress', '00000000-0000-0000-0000-0000000000a1', null, 0, 0, now())$$,
  '23514', null, 'placeholder cannot be in progress');
select throws_ok($$insert into public.matches (season_id, division_id, number, stage, round, slot, status, home_team_id, away_team_id, home_score, away_score, kickoff_at)
  values ((select season from t_ids), 'futsal-lower', 9016, 'knockout', 'qf', 2, 'finished', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 2, 2, now())$$,
  '23514', null, 'drawn finished knockout requires penalties');
select lives_ok($$insert into public.matches (season_id, division_id, number, stage, round, slot, status, home_team_id, away_team_id, home_score, away_score, home_penalties, away_penalties, kickoff_at)
  values ((select season from t_ids), 'futsal-lower', 9017, 'knockout', 'qf', 2, 'finished', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 2, 2, 4, 3, now())$$,
  'knockout decided on penalties (teams from different groups allowed)');
select throws_ok($$update public.brackets set size = 4 where division_id = 'futsal-lower' and season_id = (select season from t_ids)$$,
  'P0001', 'slot_invalid', 'bracket cannot shrink below used slots');

-- access ---------------------------------------------------------------------------------
select pg_temp.as_anon();
select isnt_empty('select * from public.groups', 'anon reads groups');
select isnt_empty('select * from public.brackets', 'anon reads brackets');
select pg_temp.as_user('student99@yorsor.ac.th');
select throws_ok($$insert into public.groups (season_id, division_id, name) values ((select id from public.seasons where is_current), 'futsal-upper', 'X')$$,
  '42501', null, 'outsider cannot create groups');
select results_eq($$with u as (update public.brackets set size = 16 returning 1) select count(*)::int from u$$, array[0], 'outsider cannot change brackets');
select pg_temp.as_user('coach@yorsor.ac.th');
select lives_ok($$insert into public.groups (season_id, division_id, name, qualifiers) values ((select id from public.seasons where is_current), 'futsal-upper', 'X', 1)$$,
  'admin creates groups');
select lives_ok($$update public.groups set tiebreak_order = array['00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1']::uuid[] where name = 'T1'$$,
  'admin sets manual tie order');
select pg_temp.as_service();
select ok((select count(*) from public.audit_log where table_name = 'groups') >= 1, 'group changes are audited');

select * from finish();
