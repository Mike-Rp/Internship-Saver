-- Checks one submitted invitation without exposing the private invitation table.
begin;
create or replace function public.validate_access_code(p_code text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.invite_codes
    where code = upper(trim(p_code)) and enabled
      and char_length(p_code) between 1 and 128
  );
$$;
revoke all on function public.validate_access_code(text) from public;
grant execute on function public.validate_access_code(text) to anon, authenticated;
commit;
