select * from no_plan();

insert into public.admins (email, role) values ('coach@yorsor.ac.th', 'admin');

-- before-user-created hook ------------------------------------------------------
select is(public.hook_before_user_created('{"user":{"email":"x@gmail.com"}}') -> 'error' ->> 'http_code', '403', 'hook rejects non-school email');
select is(public.hook_before_user_created('{"user":{"email":"student99@yorsor.ac.th"}}') -> 'error' ->> 'http_code', '403', 'hook rejects non-whitelisted school email');
select is(public.hook_before_user_created('{"user":{"email":"Narawit_Lue2@YorSor.ac.th"}}'), '{}'::jsonb, 'hook allows whitelisted admin, case-insensitive');
select is(public.hook_before_user_created('{"user":{"email":"coach@yorsor.ac.th.evil.com"}}') -> 'error' ->> 'http_code', '403', 'hook rejects look-alike domain');
select is(public.hook_before_user_created('{"user":{}}') -> 'error' ->> 'http_code', '403', 'hook rejects missing email');
select is(public.hook_before_user_created('{"user":{"email":"x@gmail.com"}}') -> 'error' ->> 'message', 'ไม่มีสิทธิ์เข้าถึง', 'hook message in Thai');
select ok(has_function_privilege('supabase_auth_admin', 'public.hook_before_user_created(jsonb)', 'execute'), 'auth service can call hook');
select ok(not has_function_privilege('anon', 'public.hook_before_user_created(jsonb)', 'execute'), 'anon cannot call auth hook');
select ok(not has_function_privilege('authenticated', 'public.hook_before_user_created(jsonb)', 'execute'), 'users cannot call auth hook');

-- logo bucket ----------------------------------------------------------------------
select results_eq($$select public, file_size_limit from storage.buckets where id = 'team-logos'$$,
  $$values (true, 1048576::bigint)$$, 'team-logos bucket is public with 1 MB limit');
select ok((select allowed_mime_types @> array['image/webp', 'image/png', 'image/jpeg', 'image/svg+xml'] from storage.buckets where id = 'team-logos'),
  'bucket accepts webp/png/jpeg/svg');

select pg_temp.as_user('student99@yorsor.ac.th');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('team-logos', 'hack.webp')$$, '42501', null, 'non-admin cannot upload logo');
select pg_temp.as_anon();
select throws_ok($$insert into storage.objects (bucket_id, name) values ('team-logos', 'hack.webp')$$, '42501', null, 'anon cannot upload logo');
select pg_temp.as_user('coach@yorsor.ac.th');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('team-logos', 'ok.webp')$$, 'admin can upload logo');
select results_eq($$with u as (update storage.objects set name = 'ok2.webp' where bucket_id = 'team-logos' and name = 'ok.webp' returning 1) select count(*)::int from u$$,
  array[1], 'admin can replace logo');
select pg_temp.as_user('student99@yorsor.ac.th');
select results_eq($$with u as (update storage.objects set name = 'pwn.webp' where bucket_id = 'team-logos' returning 1) select count(*)::int from u$$,
  array[0], 'non-admin cannot touch logos');

select pg_temp.as_service();
select * from finish();
