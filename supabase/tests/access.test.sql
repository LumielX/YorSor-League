select * from no_plan();

-- data prepared as service (postgres)
insert into public.teams (id, season_id, division_id, name, color, logo_path)
select v.id::uuid, (select id from public.seasons where is_current), 'futsal-lower', v.name, '#103D7A', 'x.webp'
from (values ('00000000-0000-0000-0000-0000000000a1', 'ทีม A'), ('00000000-0000-0000-0000-0000000000a2', 'ทีม B')) v(id, name);
select pg_temp.group_of('futsal-lower', 'T1', array['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2']::uuid[]);
insert into public.matches (id, season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at)
values ('00000000-0000-0000-0000-0000000000c1', (select id from public.seasons where is_current), 'futsal-lower', 9001,
        '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'scheduled', now());
insert into public.admins (email, role) values ('coach@yorsor.ac.th', 'admin');
insert into public.audit_log (table_name, op) values ('test', 'TEST');

-- anonymous visitor -------------------------------------------------------
select pg_temp.as_anon();
select isnt_empty('select * from public.teams', 'anon can read teams');
select isnt_empty('select * from public.matches', 'anon can read matches');
select isnt_empty('select * from public.points_rules', 'anon can read points rules');
select isnt_empty('select * from public.division_versions', 'anon can read division versions');
select throws_ok($$insert into public.teams (season_id, division_id, name, color, logo_path)
  values ((select id from public.seasons where is_current), 'futsal-lower', 'แฮก', '#103D7A', 'x')$$, '42501', null, 'anon cannot write');
select is_empty('select * from public.admins', 'anon cannot see admins');
select is_empty('select * from public.audit_log', 'anon cannot see audit log');
select throws_ok('select public.is_admin()', '42501', null, 'anon cannot call is_admin');
select throws_ok('select public.is_super_admin()', '42501', null, 'anon cannot call is_super_admin');

-- school account not on the whitelist ----------------------------------------
select pg_temp.as_user('student99@yorsor.ac.th');
select throws_ok($$insert into public.teams (season_id, division_id, name, color, logo_path)
  values ((select id from public.seasons where is_current), 'futsal-lower', 'แฮก', '#103D7A', 'x')$$, '42501', null, 'outsider cannot write anything');
select results_eq($$with u as (update public.matches set home_score = 9 returning 1) select count(*)::int from u$$, array[0], 'outsider update touches nothing');
select results_eq($$with d as (delete from public.matches returning 1) select count(*)::int from d$$, array[0], 'outsider delete touches nothing');
select results_eq($$with u as (update public.settings set show_played = false returning 1) select count(*)::int from u$$, array[0], 'outsider cannot change settings');
select is(public.is_admin(), false, 'school email not on whitelist is not admin');
select is(public.my_role(), null, 'my_role null for outsider');

-- non-school email that somehow matches a whitelist local part ---------------
select pg_temp.as_user('coach@gmail.com');
select is(public.is_admin(), false, 'non-school email is never admin');

-- whitelisted admin --------------------------------------------------------
select pg_temp.as_user('Coach@YorSor.ac.th');
select is(public.is_admin(), true, 'admin recognised case-insensitively');
select is(public.my_role(), 'admin', 'my_role for admin');
select lives_ok($$insert into public.teams (season_id, division_id, name, color, logo_path)
  values ((select id from public.seasons where is_current), 'futsal-lower', 'ทีมใหม่', '#103D7A', 'x')$$, 'admin can write teams');
select lives_ok($$update public.matches set status = 'in_progress', home_score = 1, away_score = 0 where id = '00000000-0000-0000-0000-0000000000c1'$$, 'admin can update matches');
select results_eq($$with u as (update public.points_rules set win = 3 where division_id = 'futsal-lower' returning 1) select count(*)::int from u$$, array[1], 'admin can change points rules');
select throws_ok($$insert into public.admins (email, role) values ('new@yorsor.ac.th', 'admin')$$, '42501', null, 'admin cannot manage admins');
select is_empty('select * from public.audit_log', 'admin cannot read audit log');
select throws_ok($$insert into public.seasons (name) values ('2570')$$, '42501', null, 'admin cannot create seasons');
select throws_ok($$insert into public.divisions (id, sport, key, label, sort) values ('x', 'futsal', 'lower', 'x', 9)$$, '42501', null, 'nobody writes divisions');
select is(public.is_super_admin(), false, 'admin is not super admin');

-- super admin -----------------------------------------------------------------
select pg_temp.as_user('narawit_lue2@yorsor.ac.th');
select is(public.is_super_admin(), true, 'super admin recognised');
select is(public.my_role(), 'super_admin', 'my_role for super admin');
select lives_ok($$insert into public.admins (email, role) values ('new@yorsor.ac.th', 'admin')$$, 'super admin manages admins');
select isnt_empty('select * from public.audit_log', 'super admin reads audit log');
select lives_ok($$insert into public.seasons (name) values ('2570')$$, 'super admin creates seasons');
select throws_ok($$insert into public.audit_log (table_name, op) values ('x', 'x')$$, '42501', null, 'nobody writes audit log directly');

select pg_temp.as_service();
select * from finish();
