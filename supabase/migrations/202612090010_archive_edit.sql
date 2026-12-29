begin;

create or replace function public.edit_archive(
  p_id text, p_pending boolean, p_type text, p_organization text,
  p_title text, p_location text, p_details text, p_url text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.archive_is_owner() then
    raise exception 'Reviewer access required' using errcode = '42501';
  end if;

  -- Prevent a stale review draft from editing a now-public listing.
  update private.archive_listings
  set type = p_type, organization = btrim(p_organization), title = btrim(p_title),
      location = btrim(p_location), details = btrim(p_details), url = btrim(p_url)
  where id = p_id and (published_at is null) = p_pending;
  if not found then
    raise exception 'Listing unavailable or review status changed' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.edit_archive(text,boolean,text,text,text,text,text,text) from public, anon;
grant execute on function public.edit_archive(text,boolean,text,text,text,text,text,text) to authenticated;

commit;
