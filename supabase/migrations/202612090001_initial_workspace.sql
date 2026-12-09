-- Run this file in the Supabase SQL Editor for the Internship Saver project.
begin;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.invite_codes (
  code text primary key,
  enabled boolean not null default true
);
-- Generate an initial invitation rather than shipping a public access code.
insert into private.invite_codes(code)
select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
where not exists (select 1 from private.invite_codes);

create or replace function private.check_invitation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from private.invite_codes
    where code = upper(trim(new.raw_user_meta_data ->> 'access_code')) and enabled
  ) then
    raise exception 'A valid invitation is required to create an account.';
  end if;
  new.raw_user_meta_data := new.raw_user_meta_data - 'access_code';
  return new;
end;
$$;
revoke all on function private.check_invitation() from public, anon, authenticated;
drop trigger if exists internship_saver_check_invitation on auth.users;
create trigger internship_saver_check_invitation before insert on auth.users
for each row execute function private.check_invitation();

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 200),
  goal integer not null default 20 check (goal between 5 and 60),
  dismissed text[] not null default '{}'
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists applications_user_id_idx on public.applications(user_id);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists notes_user_id_idx on public.notes(user_id);

alter table public.profiles enable row level security;
alter table public.applications enable row level security;
alter table public.notes enable row level security;
revoke all on public.profiles, public.applications, public.notes from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.applications, public.notes to authenticated;

drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for all to authenticated
using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists own_applications on public.applications;
create policy own_applications on public.applications for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists own_notes on public.notes;
create policy own_notes on public.notes for all to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function private.create_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'name', ''), 200));
  return new;
end;
$$;
revoke all on function private.create_profile() from public, anon, authenticated;
drop trigger if exists internship_saver_create_profile on auth.users;
create trigger internship_saver_create_profile after insert on auth.users
for each row execute function private.create_profile();
insert into public.profiles(id, name)
select id, left(coalesce(raw_user_meta_data ->> 'name', ''), 200) from auth.users
on conflict (id) do nothing;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists own_attachment_read on storage.objects;
create policy own_attachment_read on storage.objects for select to authenticated
using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid()::text));
drop policy if exists own_attachment_insert on storage.objects;
create policy own_attachment_insert on storage.objects for insert to authenticated
with check (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid()::text));
drop policy if exists own_attachment_delete on storage.objects;
create policy own_attachment_delete on storage.objects for delete to authenticated
using (bucket_id = 'attachments' and (storage.foldername(name))[1] = (select auth.uid()::text));

commit;

-- Only project administrators can read this table. Keep invitation codes private.
select code as initial_access_code from private.invite_codes where enabled;
