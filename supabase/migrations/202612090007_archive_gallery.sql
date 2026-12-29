-- Run after archive screenshots (0006). Keep the first image compatible with older clients.
begin;
alter table private.archive_listings add column if not exists extra_images bytea[] not null default '{}'
  check (cardinality(extra_images) <= 7);

create or replace function public.submit_archive_gallery(
  p_type text, p_organization text, p_title text, p_location text,
  p_details text, p_url text, p_submitter_name text, p_images text[]
) returns void language plpgsql security definer set search_path = '' as $$
declare
  photo bytea;
  extras bytea[] := '{}';
begin
  if p_images is null or array_ndims(p_images) is distinct from 1
     or array_lower(p_images,1) <> 1 or cardinality(p_images) not between 1 and 8 then
    raise exception 'Expected 1 to 8 images';
  end if;
  perform public.submit_archive_with_image(p_type,p_organization,p_title,p_location,
    p_details,p_url,p_submitter_name,p_images[1]);
  for i in 2..cardinality(p_images) loop
    if p_images[i] is null or length(p_images[i]) > 682668 then
      raise exception 'Invalid screenshot';
    end if;
    photo := decode(p_images[i],'base64');
    if octet_length(photo) not between 4 and 512000
      or substring(photo from 1 for 3) <> decode('ffd8ff','hex')
      or substring(photo from octet_length(photo)-1) <> decode('ffd9','hex') then
      raise exception 'Invalid screenshot';
    end if;
    extras := array_append(extras, photo);
  end loop;
  update private.archive_listings set extra_images=extras
    where url=btrim(p_url) and published_at is null;
  if not found then raise exception 'Submission missing'; end if;
end;
$$;

create or replace function public.read_archive_gallery(p_id text) returns text[]
language sql stable security definer set search_path = '' as $$
  select array(
    select replace(encode(photo,'base64'), E'\n','')
    from unnest(array_prepend(screenshot,extra_images)) with ordinality as gallery(photo,idx)
    order by idx
  )
  from private.archive_listings
  where id=p_id and screenshot is not null and (published_at is not null or private.archive_is_owner());
$$;

revoke all on function public.submit_archive_gallery(text,text,text,text,text,text,text,text[]),
  public.read_archive_gallery(text) from public, anon, authenticated;
grant execute on function public.submit_archive_gallery(text,text,text,text,text,text,text,text[]),
  public.read_archive_gallery(text) to anon, authenticated;
commit;
