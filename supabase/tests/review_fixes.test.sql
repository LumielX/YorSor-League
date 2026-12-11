select * from no_plan();

insert into public.teams (id, season_id, division_id, name, color, logo_path)
select v.id::uuid, (select id from public.seasons where is_current), v.div, v.name, '#103D7A', 'x.webp'
from (values
  ('00000000-0000-0000-0000-0000000000a1', 'futsal-lower', 'รีวิว A'),
  ('00000000-0000-0000-0000-0000000000a2', 'futsal-lower', 'รีวิว B'),
  ('00000000-0000-0000-0000-0000000000a3', 'futsal-lower', 'รีวิว ไม่มีแมตช์')
) v(id, div, name);
select pg_temp.group_of('futsal-lower', 'T1', array['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2']::uuid[]);
insert into public.matches (id, season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at, home_score, away_score)
values ('00000000-0000-0000-0000-0000000000c1', (select id from public.seasons where is_current), 'futsal-lower', 9001,
        '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'finished', now(), 2, 2);
insert into public.admins (email, role) values ('coach@yorsor.ac.th', 'admin'), ('pending@yorsor.ac.th', 'admin');

-- 1. moving a team that has matches
select pg_temp.as_user('coach@yorsor.ac.th');
select throws_ok($$update public.teams set division_id = 'basketball-lower' where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'P0001', 'team_has_matches', 'team with matches cannot change division');
select lives_ok($$update public.teams set division_id = 'futsal-upper' where id = '00000000-0000-0000-0000-0000000000a3'$$,
  'team without matches can change division');
select lives_ok($$update public.teams set name = 'รีวิว A ใหม่' where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'team with matches can still be renamed');

-- 2. draw check when a match moves division
select pg_temp.as_service();
update public.points_rules set draw = null where division_id = 'basketball-lower';
select pg_temp.as_user('coach@yorsor.ac.th');
select throws_ok($$update public.matches set division_id = 'basketball-lower' where id = '00000000-0000-0000-0000-0000000000c1'$$,
  'P0001', 'draw_not_allowed', 'draw re-checked when match moves to a no-draw division');

-- 3. is_sample is locked for signed-in users
select throws_ok($$update public.teams set is_sample = true where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'P0001', 'is_sample_locked', 'admin cannot mark real team as sample');
select throws_ok($$insert into public.teams (season_id, division_id, name, color, logo_path, is_sample)
  values ((select id from public.seasons where is_current), 'futsal-lower', 'ปลอม', '#103D7A', 'x', true)$$,
  'P0001', 'is_sample_locked', 'admin cannot create sample team');
select throws_ok($$update public.matches set is_sample = true where id = '00000000-0000-0000-0000-0000000000c1'$$,
  'P0001', 'is_sample_locked', 'admin cannot mark real match as sample');
select pg_temp.as_service();
select lives_ok($$update public.teams set is_sample = true where id = '00000000-0000-0000-0000-0000000000a3'$$, 'scripts (no JWT) may set is_sample');

-- 4. unconfirmed email is never admin
select pg_temp.as_user('pending@yorsor.ac.th', false);
select is(public.is_admin(), false, 'unconfirmed whitelisted email is not admin');
select throws_ok($$insert into public.teams (season_id, division_id, name, color, logo_path)
  values ((select id from public.seasons where is_current), 'futsal-lower', 'แฮก', '#103D7A', 'x')$$, '42501', null, 'unconfirmed email cannot write');
select pg_temp.as_user('coach@yorsor.ac.th');
select is(public.is_admin(), true, 'confirmed whitelisted email is admin');

-- 6. new season copies the current season's points rules
select pg_temp.as_service();
update public.points_rules set win = 3, draw = case when division_id = 'basketball-lower' then null else 1 end, loss = 0
where season_id = (select id from public.seasons where is_current);
update public.points_rules set win = 4 where division_id = 'futsal-lower' and season_id = (select id from public.seasons where is_current);
insert into public.seasons (name) values ('2599');
select results_eq($$select pr.division_id, pr.win, pr.draw, pr.loss from public.points_rules pr join public.seasons s on s.id = pr.season_id
  where s.name = '2599' order by pr.division_id$$,
  $$values ('basketball-lower', 3, null::int, 0), ('basketball-upper', 3, 1, 0), ('basketball-women', 3, 1, 0),
           ('futsal-lower', 4, 1, 0), ('futsal-upper', 3, 1, 0)$$,
  'new season copies current points rules');

select * from finish();
