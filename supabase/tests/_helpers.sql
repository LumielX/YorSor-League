-- Role switching for tests (temporary functions, gone after the session).
create or replace function pg_temp.as_anon() returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
end $$;

-- Signs in as `email`. Creates the auth user (confirmed unless confirmed = false) inside the test transaction.
create or replace function pg_temp.as_user(p_email text, confirmed boolean default true) returns void language plpgsql as $$
declare uid uuid;
begin
  perform set_config('role', 'postgres', true);
  select u.id into uid from auth.users u where lower(u.email) = lower(p_email);
  if uid is null then
    uid := gen_random_uuid();
    insert into auth.users (id, email, email_confirmed_at, aud, role)
    values (uid, lower(p_email), case when confirmed then now() end, 'authenticated', 'authenticated');
  end if;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'email', p_email)::text, true);
end $$;

create or replace function pg_temp.as_service() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

-- Creates (or reuses) a group in the current season and puts the given teams in it. Runs as service.
create or replace function pg_temp.group_of(p_division text, p_name text, p_teams uuid[]) returns uuid language plpgsql as $$
declare gid uuid;
begin
  perform set_config('role', 'postgres', true);
  insert into public.groups (season_id, division_id, name)
  values ((select id from public.seasons where is_current), p_division, p_name)
  on conflict (season_id, division_id, name) do update set name = excluded.name
  returning id into gid;
  update public.teams set group_id = gid where id = any (p_teams);
  return gid;
end $$;
