-- Count the original screenshot and additional images without returning the gallery.
begin;
create or replace function public.read_archive(p_manage boolean default false) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  reviewer boolean := coalesce(p_manage,false) and private.archive_is_owner();
begin
  return jsonb_build_object('reviewer', reviewer, 'entries', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'type',type,'organization',organization,'title',title,
      'location',location,'details',details,'url',url,'pending',published_at is null,
      'hasImage',screenshot is not null,
      'imageCount',case when screenshot is null then 0 else 1 + cardinality(extra_images) end
    ) || case when reviewer and published_at is null and submitter_name is not null
      then jsonb_build_object('submitterName',submitter_name)
      when published_at is not null and contributor_name is not null
      then jsonb_build_object('contributorName',contributor_name)
      else '{}'::jsonb end
      order by published_at desc nulls first, created_at desc, id), '[]'::jsonb)
    from private.archive_listings where published_at is not null or reviewer
  ));
end;
$$;


commit;
