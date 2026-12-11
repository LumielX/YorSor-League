-- clear_audit_log failed from the admin site with "DELETE requires a WHERE clause":
-- Supabase's API role preloads pg_safeupdate, which rejects a DELETE without WHERE.
-- Same behaviour as 0009, with an explicit always-true WHERE.
create or replace function public.clear_audit_log() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  perform private.require_super();
  delete from public.audit_log where true;
  get diagnostics n = row_count;
  insert into public.audit_log (actor_email, table_name, op, new_data)
  values (private.current_email(), 'audit_log', 'CLEAR', jsonb_build_object('deleted', n));
  return n;
end $$;
