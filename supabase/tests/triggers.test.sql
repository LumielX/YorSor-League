select * from no_plan();

-- fixtures (service)
insert into public.teams (id, season_id, division_id, name, color, logo_path)
select v.id::uuid, (select id from public.seasons where is_current), v.div, v.name, '#103D7A', 'x.webp'
from (values
  ('00000000-0000-0000-0000-0000000000a1', 'futsal-lower', 'ฟุต A'),
  ('00000000-0000-0000-0000-0000000000a2', 'futsal-lower', 'ฟุต B'),
  ('00000000-0000-0000-0000-0000000000a3', 'futsal-lower', 'ฟุต ไม่มีแมตช์'),
  ('00000000-0000-0000-0000-0000000000b1', 'basketball-lower', 'บาส A'),
  ('00000000-0000-0000-0000-0000000000b2', 'basketball-lower', 'บาส B')
) v(id, div, name);
select pg_temp.group_of('futsal-lower', 'T1', array['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a3']::uuid[]);
select pg_temp.group_of('basketball-lower', 'T1', array['00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2']::uuid[]);
insert into public.matches (id, season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at, home_score, away_score)
values ('00000000-0000-0000-0000-0000000000c1', (select id from public.seasons where is_current), 'futsal-lower', 9001,
        '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'in_progress', now(), 1, 0);
insert into public.admins (email, role) values ('coach@yorsor.ac.th', 'admin');

-- integrity -------------------------------------------------------------------
select throws_ok($$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at)
  values ((select id from public.seasons where is_current), 'futsal-lower', 9002,
          '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1', 'scheduled', now())$$,
  'P0001', 'team_not_in_division', 'rejects team from another division');
update public.points_rules set draw = null where division_id = 'basketball-lower';
select throws_ok($$insert into public.matches (season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at, home_score, away_score)
  values ((select id from public.seasons where is_current), 'basketball-lower', 9001,
          '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2', 'finished', now(), 50, 50)$$,
  'P0001', 'draw_not_allowed', 'no draws in basketball');
select lives_ok($$insert into public.matches (id, season_id, division_id, number, home_team_id, away_team_id, status, kickoff_at, home_score, away_score)
  values ('00000000-0000-0000-0000-0000000000c2', (select id from public.seasons where is_current), 'futsal-lower', 9003,
          '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1', 'finished', now(), 2, 2)$$,
  'draws allowed in futsal');
update public.points_rules set draw = null where division_id = 'futsal-lower';
select lives_ok($$update public.matches set kickoff_at = now() + interval '1 hour' where id = '00000000-0000-0000-0000-0000000000c2'$$,
  'legacy draw can still be rescheduled');
select throws_ok($$update public.matches set home_score = 3, away_score = 3 where id = '00000000-0000-0000-0000-0000000000c2'$$,
  'P0001', 'draw_not_allowed', 'editing a legacy draw score is checked again');
update public.points_rules set draw = 1 where division_id = 'futsal-lower';

select throws_ok($$delete from public.teams where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'P0001', 'team_has_matches', 'team with matches cannot be deleted');
select lives_ok($$delete from public.teams where id = '00000000-0000-0000-0000-0000000000a3'$$, 'unused team can be deleted');

-- admins guard -----------------------------------------------------------------
select pg_temp.as_user('narawit_lue2@yorsor.ac.th');
select throws_ok($$delete from public.admins where email = 'narawit_lue2@yorsor.ac.th'$$, 'P0001', 'cannot_change_self', 'super admin cannot remove self');
select throws_ok($$update public.admins set role = 'admin' where email = 'narawit_lue2@yorsor.ac.th'$$, 'P0001', 'cannot_change_self', 'super admin cannot demote self');
select lives_ok($$update public.admins set role = 'super_admin' where email = 'coach@yorsor.ac.th'$$, 'super admin can promote another admin');
select lives_ok($$update public.admins set role = 'admin' where email = 'coach@yorsor.ac.th'$$, 'super admin can demote another super admin');
select pg_temp.as_service();
select throws_ok($$update public.admins set role = 'admin' where email = 'narawit_lue2@yorsor.ac.th'$$, 'P0001', 'last_super_admin', 'cannot remove last super admin');
select throws_ok($$delete from public.admins where email = 'narawit_lue2@yorsor.ac.th'$$, 'P0001', 'last_super_admin', 'cannot delete last super admin');

-- version signal + audit -------------------------------------------------------
create temp table t_v as select division_id, version from public.division_versions;
select pg_temp.as_user('coach@yorsor.ac.th');
update public.matches set home_score = 5 where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.as_service();
select ok((select v.version from public.division_versions v where v.division_id = 'futsal-lower')
        > (select t.version from t_v t where t.division_id = 'futsal-lower'), 'score edit bumps version and logs old/new');
select results_eq($$select actor_email, old_data ->> 'home_score', new_data ->> 'home_score' from public.audit_log
  where row_id = '00000000-0000-0000-0000-0000000000c1' and op = 'UPDATE' order by id desc limit 1$$,
  $$values ('coach@yorsor.ac.th'::text, '1'::text, '5'::text)$$, 'audit has actor and old/new');
select results_eq($$select count(*)::int from public.audit_log where table_name = 'teams' and op = 'DELETE' and row_id = '00000000-0000-0000-0000-0000000000a3'$$, array[1], 'team delete is audited');

drop table t_v;
create temp table t_v as select division_id, version from public.division_versions;
update public.points_rules set win = 3 where division_id = 'futsal-upper';
select results_eq($$select v.division_id, v.version - t.version from public.division_versions v join t_v t using (division_id) order by v.division_id$$,
  $$values ('basketball-lower', 0::bigint), ('basketball-upper', 0::bigint), ('basketball-women', 0::bigint), ('futsal-lower', 0::bigint), ('futsal-upper', 1::bigint)$$,
  'rule change bumps its division only');

drop table t_v;
create temp table t_v as select division_id, version from public.division_versions;
update public.settings set show_played = false;
select results_eq($$select count(*)::int from public.division_versions v join t_v t using (division_id) where v.version = t.version + 1$$,
  array[5], 'settings change bumps every division');

select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'division_versions'),
  'division_versions is published to realtime');

insert into public.seasons (name) values ('2595');
select results_eq($$select count(*)::int from public.division_versions v join public.seasons s on s.id = v.season_id where s.name = '2595'$$,
  array[5], 'new season gets a version row per division');

select * from finish();
