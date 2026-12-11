select * from no_plan();

select has_table('public', 'matches', 'matches exists');
select has_table('public', 'audit_log', 'audit_log exists');
select results_eq('select count(*)::int from public.divisions', array[5], 'five divisions');
select results_eq($$select name from public.seasons where is_current$$, array['2569'], 'current season 2569');
select results_eq(
  $$select pr.win, pr.draw, pr.loss from public.points_rules pr join public.seasons s on s.id = pr.season_id
    where s.is_current and pr.division_id = 'basketball-women'$$,
  $$values (3, 1, 0)$$, 'basketball default rule (provisional, same as futsal)');
select results_eq(
  $$select pr.win, pr.draw, pr.loss from public.points_rules pr join public.seasons s on s.id = pr.season_id
    where s.is_current and pr.division_id = 'futsal-lower'$$,
  $$values (3, 1, 0)$$, 'futsal default rule');
select results_eq($$select role from public.admins where email = 'narawit_lue2@yorsor.ac.th'$$, array['super_admin'], 'owner is super admin');
select results_eq('select count(*)::int from public.division_versions', array[5], 'version row per division');
select results_eq('select show_played from public.settings', array[true], 'played column shown by default');

-- fixtures for constraint tests
create temp table t_season as select id from public.seasons where is_current;
insert into public.teams (id, season_id, division_id, name, color, logo_path)
select v.id::uuid, (select id from t_season), v.div, v.name, '#103D7A', 'x.webp'
from (values
  ('00000000-0000-0000-0000-0000000000a1', 'futsal-lower', 'ม.1/1 ทดสอบ A'),
  ('00000000-0000-0000-0000-0000000000a2', 'futsal-lower', 'ม.1/2 ทดสอบ B'),
  ('00000000-0000-0000-0000-0000000000b1', 'basketball-lower', 'ม.1/1 บาส')
) v(id, div, name);
select pg_temp.group_of('futsal-lower', 'T1', array['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2']::uuid[]);
select pg_temp.group_of('basketball-lower', 'T1', array['00000000-0000-0000-0000-0000000000b1']::uuid[]);

select throws_ok(
  $$insert into public.teams (season_id, division_id, name, color, logo_path)
    values ((select id from t_season), 'futsal-lower', '  ม.1/1 ทดสอบ a ', '#103D7A', 'y.webp')$$,
  '23505', null, 'duplicate team name ignoring case and spaces');
select lives_ok(
  $$insert into public.teams (season_id, division_id, name, color, logo_path)
    values ((select id from t_season), 'futsal-upper', 'ม.1/1 ทดสอบ A', '#103D7A', 'y.webp')$$,
  'same name allowed in another division');
select throws_ok(
  $$insert into public.teams (season_id, division_id, name, color, logo_path)
    values ((select id from t_season), 'futsal-lower', 'สีผิด', 'red', 'y.webp')$$,
  '23514', null, 'invalid colour rejected');
select throws_ok(
  $$insert into public.teams (season_id, division_id, name, color, logo_path)
    values ((select id from t_season), 'futsal-lower', '   ', '#103D7A', 'y.webp')$$,
  '23514', null, 'blank team name rejected');

create temp table t_m (n int);
select throws_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kind)
    values ((select id from t_season), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'finished', 'bye')$$,
  '23514', null, 'bye cannot have opponent');
select throws_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kind)
    values ((select id from t_season), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a1', null, 'scheduled', 'bye')$$,
  '23514', null, 'bye must be finished');
select throws_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kind)
    values ((select id from t_season), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'finished', 'normal')$$,
  '23514', null, 'finished normal needs scores');
select throws_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kind, forfeit_team_id)
    values ((select id from t_season), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'finished', 'forfeit', '00000000-0000-0000-0000-0000000000b1')$$,
  '23514', null, 'forfeit team must be in match');
select throws_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kind, home_score, away_score, forfeit_team_id)
    values ((select id from t_season), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'finished', 'forfeit', 3, 0, '00000000-0000-0000-0000-0000000000a2')$$,
  '23514', null, 'forfeit has no scores');
select throws_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kind)
    values ((select id from t_season), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1', 'scheduled', 'normal')$$,
  '23514', null, 'team cannot play itself');
select throws_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, home_score, away_score)
    values ((select id from t_season), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'in_progress', -1, 0)$$,
  '23514', null, 'negative score rejected');
select lives_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at)
    values ((select id from t_season), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'scheduled', now())$$,
  'valid scheduled match');
select throws_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at)
    values ((select id from t_season), 'futsal-lower', 9001, '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'scheduled', now())$$,
  '23505', null, 'match number unique per division');
select lives_ok(
  $$insert into public.matches (season_id, division_id, number, home_team_id, status, kind)
    values ((select id from t_season), 'basketball-lower', 9001, '00000000-0000-0000-0000-0000000000b1', 'finished', 'bye')$$,
  'same number allowed in other division; valid bye');
select throws_ok($$insert into public.admins(email, role) values ('x@gmail.com', 'admin')$$, '23514', null, 'admin email must be yorsor');
select lives_ok($$insert into public.admins(email, role) values ('Coach@YorSor.ac.th', 'admin')$$, 'school email accepted (any case)');
select throws_ok($$insert into public.admins(email, role) values ('coach@yorsor.ac.th', 'admin')$$, '23505', null, 'admin emails are case-insensitive unique');
select throws_ok($$insert into public.seasons(name, is_current) values ('2570', true)$$, '23505', null, 'only one current season');

select * from finish();
