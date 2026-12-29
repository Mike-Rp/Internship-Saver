-- Run once after the initial workspace migration. Configure the reviewer separately.
begin;
create table private.archive_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null references auth.users(id) on delete cascade
);

create table private.archive_listings (
  id text primary key default gen_random_uuid()::text,
  type text not null check (type in ('job','internship')),
  organization text not null check (length(organization) between 1 and 120),
  title text not null check (length(title) between 1 and 140),
  location text not null check (length(location) between 1 and 140),
  details text not null check (length(details) between 1 and 2000),
  url text not null unique check (
    length(url) <= 2048 and url ~ '^https?://[a-zA-Z0-9.-]+\.[a-zA-Z0-9-]+(:[0-9]{1,5})?([/?#][^[:space:][:cntrl:]]*)?$'
    and strpos(url, chr(92)) = 0
  ),
  created_at timestamptz not null default now(),
  published_at timestamptz
);
alter table private.archive_owner enable row level security;
alter table private.archive_listings enable row level security;
revoke all on private.archive_owner, private.archive_listings from public, anon, authenticated;

-- Preserve existing public links. No private workspace data is imported.
insert into private.archive_listings(id,type,organization,title,location,details,url,published_at) values
  ('asti-research', 'internship', 'DOST-ASTI', 'Research and development internships', 'Quezon City, Philippines', 'Explore technology research projects in Diliman. Look for Intern listings on the careers page and check the qualifications and documents for each project.', 'https://asti.dost.gov.ph/Careers/', now() - interval '1 seconds'),
  ('accenture-technology-manila', 'job', 'Accenture', 'Entry Level Technology', 'Manila, Philippines', 'Full-time technology roles include application development and analytics. This posting is for walk-in candidates at the Cybergate and Gateway recruitment hubs. Check the listing before visiting.', 'https://www.accenture.com/ph-en/careers/jobdetails?id=R00343169_en&title=Entry+Level+Technology+-+for+MANILA+Recruitment+Hub+applications+only', now() - interval '2 seconds'),
  ('explore-microsoft', 'internship', 'Microsoft', 'Explore Microsoft', 'India and United States', 'First- and second-year college students work in teams on software projects. The summer program runs for eight weeks in India or twelve weeks in the United States.', 'https://careers.microsoft.com/v2/global/en/exploremicrosoft', now() - interval '3 seconds'),
  ('iscale-manual-qa', 'job', 'iScale Solutions', 'Junior Manual QA', 'Cebu City, Philippines', 'Full-time software testing role covering desktop applications, test planning and documentation. The posting lists a computer science degree or relevant testing experience.', 'https://jobs.smartrecruiters.com/IScaleSolutions/102465085-jr-manual-qa', now() - interval '4 seconds'),
  ('unicef-internships', 'internship', 'UNICEF', 'Humanitarian internships', 'Worldwide', 'Students and recent graduates can explore humanitarian work across a range of disciplines. Check each vacancy for the duty station and language requirements.', 'https://www.unicef.org/careers/internships', now() - interval '5 seconds'),
  ('dfa-student-program', 'internship', 'Department of Foreign Affairs', 'Student Internship Program', 'Philippines', 'College students can review the application checklist on page 87 of the 2025 Citizen’s Charter. It covers the university endorsement, résumé, training plan and schedule. Confirm current requirements with the department.', 'https://dfa.gov.ph/images/2025/transparency/DFA_Citizens_Charter_2025_1st_Edition_1.pdf#page=87', now() - interval '6 seconds'),
  ('adb-research', 'internship', 'Asian Development Bank', 'Graduate research internships', 'Varies by assignment', 'Research assignments in international development for master’s and doctoral students. Check the bank’s member-country requirements and the application window for the next intake.', 'https://www.adb.org/work-with-us/careers/internship-program', now() - interval '7 seconds');

create function private.archive_is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from private.archive_owner where user_id = auth.uid());
$$;
revoke all on function private.archive_is_owner() from public, anon, authenticated;

-- The public page never requests the review queue, even for its owner.
create function public.read_archive(p_manage boolean default false) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  reviewer boolean := coalesce(p_manage,false) and private.archive_is_owner();
begin
  return jsonb_build_object('reviewer', reviewer, 'entries', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',id,'type',type,'organization',organization,'title',title,
      'location',location,'details',details,'url',url,'pending',published_at is null
    ) order by published_at desc nulls first, created_at desc, id), '[]'::jsonb)
    from private.archive_listings where published_at is not null or reviewer
  ));
end;
$$;

-- All submissions, including the owner's, start unpublished.
create function public.submit_archive(p_type text, p_organization text, p_title text,
  p_location text, p_details text, p_url text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from private.archive_owner) then
    raise exception 'Archive reviewer not configured';
  end if;
  -- Bound the anonymous queue and serialize concurrent checks.
  perform pg_advisory_xact_lock(7164004);
  if (select count(*) from private.archive_listings where published_at is null) >= 250 then
    raise exception 'Review queue full';
  end if;
  insert into private.archive_listings(type,organization,title,location,details,url)
  values (p_type,btrim(p_organization),btrim(p_title),btrim(p_location),
    btrim(p_details, E' \t\n\r'),btrim(p_url));
end;
$$;

create function public.moderate_archive(p_id text, p_action text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.archive_is_owner() then
    raise exception 'Reviewer access required' using errcode = '42501';
  end if;
  if p_action = 'approve' then
    update private.archive_listings set published_at = now() where id=p_id and published_at is null;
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
revoke all on function public.read_archive(boolean), public.submit_archive(text,text,text,text,text,text),
  public.moderate_archive(text,text) from public, anon, authenticated;
grant execute on function public.read_archive(boolean), public.submit_archive(text,text,text,text,text,text)
  to anon, authenticated;
grant execute on function public.moderate_archive(text,text) to authenticated;
commit;
