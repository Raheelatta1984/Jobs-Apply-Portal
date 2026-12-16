-- Pathway Portal: private-by-default schema. Apply with the Supabase CLI or SQL editor.
-- Keep `private` out of the API's exposed schemas. Server-side access must use authenticated,
-- owner-scoped queries; never put a service-role key in browser code.

create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create type private.verification_status as enum ('research', 'under_review', 'green_flag', 'not_eligible', 'closed');
create type private.application_status as enum ('draft', 'ready_for_review', 'applied', 'interview', 'rejected', 'withdrawn', 'offer');
create type private.contact_channel as enum ('email', 'phone', 'application_form', 'careers_page');

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table private.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  current_country text,
  current_job_title text,
  target_country text,
  target_roles text[] not null default '{}',
  years_experience numeric(4,1) check (years_experience is null or years_experience between 0 and 80),
  skills text[] not null default '{}',
  experience_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table private.employers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country_code char(2) not null,
  region text,
  city text,
  employer_type text,
  official_url text,
  careers_url text,
  verification_status private.verification_status not null default 'research',
  live_vacancy_confirmed boolean not null default false,
  international_applicants_confirmed boolean not null default false,
  visa_pathway text,
  accreditation_checked_at timestamptz,
  verified_at timestamptz,
  verification_expires_at timestamptz,
  verification_summary text,
  verification_evidence_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint employer_green_flag_requires_evidence check (
    verification_status <> 'green_flag' or (
      official_url is not null and careers_url is not null and verified_at is not null
      and verification_expires_at is not null and verification_evidence_id is not null and live_vacancy_confirmed
      and international_applicants_confirmed and visa_pathway is not null
      and length(trim(visa_pathway)) > 0
    )
  )
);

create table private.source_evidence (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references private.employers(id) on delete cascade,
  source_type text not null check (source_type in ('official_employer', 'immigration_authority', 'public_job_board', 'other')),
  source_url text not null,
  claim_checked text not null,
  checked_at timestamptz not null default now(),
  expires_at timestamptz,
  checked_by uuid references auth.users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  unique (id, employer_id)
);

alter table private.employers
  add constraint employer_verification_evidence_same_employer
  foreign key (verification_evidence_id, id)
  references private.source_evidence (id, employer_id)
  on delete restrict;

create table private.employer_contacts (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references private.employers(id) on delete cascade,
  contact_label text not null,
  channel private.contact_channel not null,
  email text,
  phone text,
  contact_url text,
  is_public_department_contact boolean not null default false,
  source_evidence_id uuid references private.source_evidence(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contact_has_channel_value check (
    (channel = 'email' and email is not null) or
    (channel = 'phone' and phone is not null) or
    (channel in ('application_form', 'careers_page') and contact_url is not null)
  )
);

create table private.opportunities (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references private.employers(id) on delete cascade,
  title text not null,
  occupation_code text,
  description text,
  location text,
  employment_type text,
  salary_min numeric(12,2),
  salary_max numeric(12,2),
  salary_currency char(3),
  job_url text not null,
  source_evidence_id uuid references private.source_evidence(id) on delete set null,
  first_published_at timestamptz,
  closes_at timestamptz,
  international_applicants_confirmed boolean not null default false,
  visa_support_status text not null default 'unknown' check (visa_support_status in ('unknown', 'confirmed', 'not_supported')),
  last_checked_at timestamptz,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunity_salary_order check (salary_min is null or salary_max is null or salary_min <= salary_max)
);

create table private.resume_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  storage_path text not null,
  mime_type text,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes between 0 and 10485760),
  extracted_text text,
  is_base boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, storage_path)
);

create table private.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid references private.opportunities(id) on delete set null,
  employer_id uuid not null references private.employers(id) on delete restrict,
  resume_version_id uuid references private.resume_versions(id) on delete set null,
  role_title text not null,
  status private.application_status not null default 'draft',
  tailored_subject text,
  tailored_body text,
  cv_summary text,
  applied_at timestamptz,
  interview_mode text check (interview_mode is null or interview_mode in ('remote', 'onsite', 'hybrid', 'unknown')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table private.search_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  current_country text,
  target_countries text[] not null default '{}',
  current_job_title text,
  target_roles text[] not null default '{}',
  preferred_regions text[] not null default '{}',
  remote_interview_preferred boolean not null default true,
  visa_sponsorship_required boolean not null default true,
  salary_floor numeric(12,2),
  salary_currency char(3),
  updated_at timestamptz not null default now()
);

create index employers_country_verification_idx on private.employers (country_code, verification_status);
create index evidence_employer_checked_idx on private.source_evidence (employer_id, checked_at desc);
create index opportunities_employer_active_idx on private.opportunities (employer_id, is_active, closes_at);
create index applications_owner_status_idx on private.applications (user_id, status, updated_at desc);
create index resumes_owner_created_idx on private.resume_versions (user_id, created_at desc);

create trigger profiles_updated_at before update on private.profiles for each row execute function private.set_updated_at();
create trigger employers_updated_at before update on private.employers for each row execute function private.set_updated_at();
create trigger contacts_updated_at before update on private.employer_contacts for each row execute function private.set_updated_at();
create trigger opportunities_updated_at before update on private.opportunities for each row execute function private.set_updated_at();
create trigger applications_updated_at before update on private.applications for each row execute function private.set_updated_at();
create trigger preferences_updated_at before update on private.search_preferences for each row execute function private.set_updated_at();

alter table private.profiles enable row level security;
alter table private.employers enable row level security;
alter table private.source_evidence enable row level security;
alter table private.employer_contacts enable row level security;
alter table private.opportunities enable row level security;
alter table private.resume_versions enable row level security;
alter table private.applications enable row level security;
alter table private.search_preferences enable row level security;

-- A user can manage only their own personal/profile/application data.
create policy profiles_owner_all on private.profiles for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy resumes_owner_all on private.resume_versions for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy applications_owner_all on private.applications for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy preferences_owner_all on private.search_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Shared directory data is readable only after authentication. Writes are reserved for
-- trusted server-side/admin ingestion, which must verify official public sources.
create policy employers_authenticated_read on private.employers for select to authenticated using (true);
create policy evidence_authenticated_read on private.source_evidence for select to authenticated using (true);
create policy contacts_authenticated_read on private.employer_contacts for select to authenticated using (is_public_department_contact = true);
create policy opportunities_authenticated_read on private.opportunities for select to authenticated using (true);

grant select, insert, update, delete on private.profiles, private.resume_versions, private.applications, private.search_preferences to authenticated;
grant select on private.employers, private.source_evidence, private.employer_contacts, private.opportunities to authenticated;
revoke all on all tables in schema private from anon;

-- Private resume object storage. Place each object's first folder segment at auth.uid().
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resume-files', 'resume-files', false, 10485760, array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = 10485760,
  allowed_mime_types = array['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

create policy resume_files_owner_read on storage.objects for select to authenticated
using (bucket_id = 'resume-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resume_files_owner_insert on storage.objects for insert to authenticated
with check (bucket_id = 'resume-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resume_files_owner_update on storage.objects for update to authenticated
using (bucket_id = 'resume-files' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'resume-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy resume_files_owner_delete on storage.objects for delete to authenticated
using (bucket_id = 'resume-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
