-- Run after 0007. Legacy and anonymous submissions keep their names private.
begin;
alter table private.archive_listings add column if not exists contributor_name text
  check (char_length(contributor_name) between 1 and 80);

-- Only the explicit opt-in path stores a separate public credit.
create or replace function public.submit_credited_listing(
  p_type text, p_organization text, p_title text, p_location text, p_details text,
  p_url text, p_submitter_name text, p_images text[] default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_images is null then
    perform public.submit_archive(p_type,p_organization,p_title,p_location,p_details,p_url,p_submitter_name);
  else
    perform public.submit_archive_gallery(p_type,p_organization,p_title,p_location,p_details,p_url,p_submitter_name,p_images);
  end if;
  update private.archive_listings set contributor_name=submitter_name
    where url=btrim(p_url) and published_at is null;
  if not found then raise exception 'Submission missing'; end if;
end;
$$;
revoke all on function public.submit_credited_listing(text,text,text,text,text,text,text,text[]) from public, anon, authenticated;
grant execute on function public.submit_credited_listing(text,text,text,text,text,text,text,text[]) to anon, authenticated;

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
      then jsonb_build_object('submitterName',submitter_name) when published_at is not null and contributor_name is not null
      then jsonb_build_object('contributorName',contributor_name)
      else '{}'::jsonb end
      order by published_at desc nulls first, created_at desc, id), '[]'::jsonb)
    from private.archive_listings where published_at is not null or reviewer
  ));
end;
$$;


commit;
