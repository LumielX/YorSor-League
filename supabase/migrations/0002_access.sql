-- Access control (spec §8): everyone reads public data; only whitelisted
-- @yorsor.ac.th admins write; only super admins manage admins, seasons, audit log.

create or replace function private.current_email() returns text
language sql stable set search_path = '' as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select a.role from public.admins a
  where private.current_email() like '%@yorsor.ac.th'
    and a.email = private.current_email()::extensions.citext
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.my_role() is not null
$$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() = 'super_admin', false)
$$;

revoke all on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;
grant execute on function public.is_admin(), public.is_super_admin() to anon, authenticated;
grant usage on schema private to anon, authenticated;
revoke all on all functions in schema private from public;
grant execute on function private.current_email() to anon, authenticated;

-- Row level security ----------------------------------------------------------------
alter table public.seasons enable row level security;
alter table public.divisions enable row level security;
alter table public.points_rules enable row level security;
alter table public.teams enable row level security;
alter table public.matches enable row level security;
alter table public.settings enable row level security;
alter table public.admins enable row level security;
alter table public.audit_log enable row level security;
alter table public.division_versions enable row level security;

-- public read
create policy "public read" on public.seasons for select to anon, authenticated using (true);
create policy "public read" on public.divisions for select to anon, authenticated using (true);
create policy "public read" on public.points_rules for select to anon, authenticated using (true);
create policy "public read" on public.teams for select to anon, authenticated using (true);
create policy "public read" on public.matches for select to anon, authenticated using (true);
create policy "public read" on public.settings for select to anon, authenticated using (true);
create policy "public read" on public.division_versions for select to anon, authenticated using (true);

-- admin write
create policy "admin insert" on public.teams for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.teams for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.teams for delete to authenticated using (public.is_admin());

create policy "admin insert" on public.matches for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.matches for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.matches for delete to authenticated using (public.is_admin());

create policy "admin insert" on public.points_rules for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.points_rules for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "admin update" on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- super admin
create policy "super admin insert" on public.seasons for insert to authenticated with check (public.is_super_admin());
create policy "super admin update" on public.seasons for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

create policy "super admin read" on public.admins for select to authenticated using (public.is_super_admin());
create policy "super admin insert" on public.admins for insert to authenticated with check (public.is_super_admin());
create policy "super admin update" on public.admins for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy "super admin delete" on public.admins for delete to authenticated using (public.is_super_admin());

create policy "super admin read" on public.audit_log for select to authenticated using (public.is_super_admin());

-- Belt and braces: anon never writes anything, and nobody writes the log or catalogue directly.
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke insert, update, delete, truncate on public.audit_log, public.divisions, public.division_versions from authenticated;
