-- Run after the initial setup. Moving a note and creating its application either
-- both succeed or both roll back, including when the note has been deleted.
begin;
create or replace function public.create_application_from_note(
  p_id uuid, p_data jsonb, p_note_id uuid
) returns uuid
language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into public.applications(id, user_id, data)
  values (p_id, auth.uid(), p_data);
  update public.notes set data = jsonb_set(data, '{status}', '"applied"'::jsonb)
  where id = p_note_id and user_id = auth.uid();
  if not found then raise exception 'This note no longer exists in your account.'; end if;
  return p_id;
end;
$$;
revoke all on function public.create_application_from_note(uuid, jsonb, uuid) from public, anon;
grant execute on function public.create_application_from_note(uuid, jsonb, uuid) to authenticated;
commit;
