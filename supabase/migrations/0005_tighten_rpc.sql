-- Supabase advisor 0028: anon has no use for the role checks (every write policy targets `authenticated`).
revoke execute on function public.is_admin(), public.is_super_admin() from anon, public;
grant execute on function public.is_admin(), public.is_super_admin() to authenticated;
