-- Run after the public archive setup. Existing listings keep working without a name.
begin;
alter table private.archive_listings add column if not exists submitter_name text
  check (length(submitter_name) between 1 and 80 and submitter_name !~ '[[:cntrl:]]');

drop function if exists public.submit_archive(text,text,text,text,text,text);
create or replace function public.read_archive(p_manage boolean default false) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  reviewer boolean := coalesce(p_manage,false) and private.archive_is_owner();
begin
  return jsonb_build_object('reviewer', reviewer, 'entries', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'type',type,'organization',organization,'title',title,
      'location',location,'details',details,'url',url,'pending',published_at is null
    ) || case when reviewer and published_at is null and submitter_name is not null
      then jsonb_build_object('submitterName',submitter_name) else '{}'::jsonb end
      order by published_at desc nulls first, created_at desc, id), '[]'::jsonb)
    from private.archive_listings where published_at is not null or reviewer
  ));
end;
$$;

-- All submissions, including the owner's, start unpublished.
create or replace function public.submit_archive(p_type text, p_organization text, p_title text,
  p_location text, p_details text, p_url text, p_submitter_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from private.archive_owner) then
    raise exception 'Archive reviewer not configured';
  end if;
  if p_submitter_name is null or p_submitter_name !~ '[^[:space:]]' then
    raise exception 'Enter a name or nickname';
  end if;
  -- Bound the anonymous queue and serialize concurrent checks.
  perform pg_advisory_xact_lock(7164004);
  if (select count(*) from private.archive_listings where published_at is null) >= 250 then
    raise exception 'Review queue full';
  end if;
  insert into private.archive_listings(type,organization,title,location,details,url,submitter_name)
  values (p_type,btrim(p_organization),btrim(p_title),btrim(p_location),
    btrim(p_details, E' \t\n\r'),btrim(p_url),btrim(p_submitter_name));
end;
$$;

create or replace function public.moderate_archive(p_id text, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.archive_is_owner() then
    raise exception 'Reviewer access required' using errcode = '42501';
  end if;
  if p_action = 'approve' then
    update private.archive_listings set published_at = now(), submitter_name = null where id=p_id and published_at is null;
  elsif p_action = 'decline' then
    delete from private.archive_listings where id=p_id and published_at is null;
  elsif p_action = 'delete' then
    delete from private.archive_listings where id=p_id and published_at is not null;
  else
    raise exception 'Invalid decision';
  end if;
  if not found then raise exception 'Listing already changed'; end if;
end;
$$;

revoke all on function public.submit_archive(text,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.submit_archive(text,text,text,text,text,text,text) to anon, authenticated;
commit;
