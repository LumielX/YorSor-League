select * from no_plan();

-- fixture: one group with two teams, a finished group match, a knockout match and a bracket
insert into public.teams (id, season_id, division_id, name, color, logo_path, eliminated_override)
select v.id::uuid, (select id from public.seasons where is_current), 'basketball-women', v.name, '#103D7A', 'x.webp', v.elim
from (values ('00000000-0000-0000-0000-0000000000d1', 'รีเซ็ต A', null::boolean),
             ('00000000-0000-0000-0000-0000000000d2', 'รีเซ็ต B', true)) v(id, name, elim);
select pg_temp.group_of('basketball-women', 'RS', array['00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2']::uuid[]);
update public.groups set tiebreak_order = array['00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d1']::uuid[] where name = 'RS';
insert into public.brackets (season_id, division_id, size)
values ((select id from public.seasons where is_current), 'basketball-women', 4) on conflict do nothing;
insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at, home_score, away_score)
values ((select id from public.seasons where is_current), 'basketball-women', 9201,
        '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2', 'finished', now(), 1, 0);
insert into public.matches (season_id, division_id, number, stage, round, slot, home_team_id, away_team_id, status, kickoff_at)
values ((select id from public.seasons where is_current), 'basketball-women', 9202, 'knockout', 'sf', 1,
        '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2', 'scheduled', now());
-- an older season that must survive every reset
insert into public.seasons (id, name) values ('00000000-0000-0000-0000-0000000005e0', '2590');
insert into public.groups (id, season_id, division_id, name)
values ('00000000-0000-0000-0000-0000000006e0', '00000000-0000-0000-0000-0000000005e0', 'basketball-women', 'OLD');
insert into public.teams (id, season_id, division_id, name, color, logo_path, group_id)
values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000005e0', 'basketball-women', 'เก่า A', '#103D7A', 'x.webp', '00000000-0000-0000-0000-0000000006e0'),
       ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000005e0', 'basketball-women', 'เก่า B', '#103D7A', 'x.webp', '00000000-0000-0000-0000-0000000006e0');
insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at, home_score, away_score)
values ('00000000-0000-0000-0000-0000000005e0', 'basketball-women', 9203,
        '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2', 'finished', now(), 3, 0);
insert into public.admins (email, role) values ('boss@yorsor.ac.th', 'super_admin'), ('helper@yorsor.ac.th', 'admin');

-- only a super admin may reset or clear the log
select pg_temp.as_anon();
select throws_ok($$select public.reset_competition('results')$$, '42501', null, 'anon cannot call reset_competition');
select throws_ok($$select public.clear_audit_log()$$, '42501', null, 'anon cannot call clear_audit_log');
select pg_temp.as_user('helper@yorsor.ac.th');
select throws_ok($$select public.reset_competition('all')$$, 'P0001', 'forbidden', 'admin cannot reset');
select throws_ok($$select public.clear_audit_log()$$, 'P0001', 'forbidden', 'admin cannot clear the log');

-- results: matches gone, teams and groups stay, manual decisions cleared
select pg_temp.as_user('boss@yorsor.ac.th');
select throws_ok($$select public.reset_competition('everything')$$, 'P0001', 'invalid_scope', 'unknown scope refused');
select is((public.reset_competition('results') ->> 'season')::uuid, (select id from public.seasons where is_current), 'reset reports which season it cleared');
select pg_temp.as_service();
select is((select count(*) from public.matches where season_id = (select id from public.seasons where is_current))::int, 0, 'results: no matches left in the season');
select is((select count(*) from public.teams where name like 'รีเซ็ต %')::int, 2, 'results: teams kept');
select is((select tiebreak_order from public.groups where name = 'RS'), null, 'results: tie order cleared');
select is((select count(*) from public.teams where name like 'รีเซ็ต %' and eliminated_override is not null)::int, 0, 'results: elimination overrides cleared');
select is((select count(*) from public.points_rules where season_id = (select id from public.seasons where is_current))::int, 5, 'points rules untouched');

-- all: teams, groups and brackets gone too
select pg_temp.as_user('boss@yorsor.ac.th');
select lives_ok($$select public.reset_competition('all')$$, 'super admin resets everything');
select pg_temp.as_service();
select is((select count(*) from public.teams where season_id = (select id from public.seasons where is_current))::int, 0, 'all: no teams left');
select is((select count(*) from public.groups where season_id = (select id from public.seasons where is_current))::int, 0, 'all: no groups left');
select is((select count(*) from public.brackets where season_id = (select id from public.seasons where is_current))::int, 0, 'all: no brackets left');
select is((select count(*) from public.admins where email in ('boss@yorsor.ac.th', 'helper@yorsor.ac.th'))::int, 2, 'all: admins untouched');
select is((select count(*) from public.teams where season_id = '00000000-0000-0000-0000-0000000005e0')::int, 2, 'other season: teams untouched');
select is((select count(*) from public.matches where season_id = '00000000-0000-0000-0000-0000000005e0')::int, 1, 'other season: matches untouched');
select is((select count(*) from public.groups where season_id = '00000000-0000-0000-0000-0000000005e0')::int, 1, 'other season: groups untouched');

-- clear log: everything removed except one note saying who cleared it
select pg_temp.as_user('boss@yorsor.ac.th');
select lives_ok($$select public.clear_audit_log()$$, 'super admin clears the log');
select pg_temp.as_service();
select results_eq($$select actor_email, table_name, op from public.audit_log$$,
  $$values ('boss@yorsor.ac.th', 'audit_log', 'CLEAR')$$, 'only the clear note remains');

select * from finish();
