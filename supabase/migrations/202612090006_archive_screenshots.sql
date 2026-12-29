-- Optional screenshot for a public archive entry. Run after 0005.
begin;
alter table private.archive_listings add column if not exists screenshot bytea
  check (octet_length(screenshot) between 4 and 512000
    and substring(screenshot from 1 for 3) = decode('ffd8ff','hex')
    and substring(screenshot from octet_length(screenshot)-1) = decode('ffd9','hex'));

-- Keep image data out of list responses.
create or replace function public.read_archive(p_manage boolean default false) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  reviewer boolean := coalesce(p_manage,false) and private.archive_is_owner();
begin
  return jsonb_build_object('reviewer', reviewer, 'entries', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'type',type,'organization',organization,'title',title,
      'location',location,'details',details,'url',url,'pending',published_at is null,
      'hasImage',screenshot is not null
    ) || case when reviewer and published_at is null and submitter_name is not null
      then jsonb_build_object('submitterName',submitter_name) else '{}'::jsonb end
      order by published_at desc nulls first, created_at desc, id), '[]'::jsonb)
    from private.archive_listings where published_at is not null or reviewer
  ));
end;
$$;


create or replace function public.submit_archive_with_image(
  p_type text, p_organization text, p_title text, p_location text,
  p_details text, p_url text, p_submitter_name text, p_image text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_image is null or length(p_image) > 682668 then
    raise exception 'Invalid screenshot';
  end if;
  -- The URL is unique. Both writes roll back if validation fails.
  perform public.submit_archive(p_type,p_organization,p_title,p_location,p_details,p_url,p_submitter_name);
  update private.archive_listings set screenshot = decode(p_image,'base64')
    where url=btrim(p_url) and published_at is null;
  if not found then raise exception 'Submission missing'; end if;
end;
$$;

create or replace function public.read_archive_image(p_id text) returns text
language sql stable security definer set search_path = '' as $$
  select replace(encode(screenshot,'base64'), E'\n','')
  from private.archive_listings
  where id=p_id and (published_at is not null or private.archive_is_owner());
$$;
revoke all on function public.submit_archive_with_image(text,text,text,text,text,text,text,text),
  public.read_archive_image(text) from public, anon, authenticated;
grant execute on function public.submit_archive_with_image(text,text,text,text,text,text,text,text),
  public.read_archive_image(text) to anon, authenticated;
commit;
