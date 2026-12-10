-- Auth hook: only whitelisted @yorsor.ac.th admins can ever get an account (Google or email OTP).
-- Enable in Dashboard → Authentication → Hooks → "Before User Created" → Postgres function public.hook_before_user_created.
create or replace function public.hook_before_user_created(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_email text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  if v_email ~ '^[^@[:space:]]+@yorsor\.ac\.th$'
     and exists (select 1 from public.admins a where a.email = v_email::extensions.citext) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'ไม่มีสิทธิ์เข้าถึง'));
end $$;

revoke all on function public.hook_before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;

-- Team logo bucket: public read, admin-only write ---------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-logos', 'team-logos', true, 1048576, array['image/webp', 'image/png', 'image/jpeg', 'image/svg+xml'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- (select is needed for update/upsert/delete via the API; public downloads use the public URL and need no policy)
create policy "team logos admin select" on storage.objects for select to authenticated
  using (bucket_id = 'team-logos' and public.is_admin());
create policy "team logos admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'team-logos' and public.is_admin());
create policy "team logos admin update" on storage.objects for update to authenticated
  using (bucket_id = 'team-logos' and public.is_admin()) with check (bucket_id = 'team-logos' and public.is_admin());
create policy "team logos admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'team-logos' and public.is_admin());
