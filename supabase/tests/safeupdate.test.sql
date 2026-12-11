select * from no_plan();

-- Requests from the sites run as `authenticator`, which preloads pg_safeupdate: any DELETE or UPDATE
-- without a WHERE clause fails with "DELETE requires a WHERE clause". Direct test connections don't load it,
-- so scan our own function bodies instead (a WHERE-less statement passes every other test here).
select is_empty($$
  select p.oid::regprocedure::text || ': ' || left(regexp_replace(m[1], '\s+', ' ', 'g'), 80)
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  cross join lateral regexp_matches(p.prosrc, '((?:delete\s+from|update\s+[a-z_.]+\s+set)\s[^;]*;)', 'gi') m
  where n.nspname in ('public', 'private') and p.prolang = (select oid from pg_language where lanname = 'plpgsql')
    and m[1] !~* '\mwhere\M'
$$, 'no function runs DELETE/UPDATE without WHERE (blocked by safeupdate for site requests)');

select * from finish();
