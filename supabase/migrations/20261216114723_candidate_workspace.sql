-- Candidate workspace: owner-scoped profile sync, private CV metadata, company records,
-- and rate-limited outreach. Private documents and personal data are never public directory data.

alter table private.profiles
  add column if not exists email text,
  add column if not exists phone text,
  add column if not exists address_line text,
  add column if not exists city text,
  add column if not exists region text,
  add column if not exists postal_code text,
  add column if not exists linkedin_url text,
  add column if not exists target_countries text[] not null default '{}',
  add column if not exists target_industries text[] not null default '{}',
  add column if not exists qualifications text[] not null default '{}',
  add column if not exists salary_expectation text,
  add column if not exists remote_interview_preferred boolean not null default true,
  add column if not exists visa_sponsorship_required boolean not null default true;

create table private.user_employers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 180),
  country_code char(2) not null check (country_code ~ '^[A-Z]{2}$'),
  industry text not null check (length(trim(industry)) between 1 and 100),
  website text,
  careers_url text,
  address_line text,
  city text,
  region text,
  postal_code text,
  contact_email text,
  contact_phone text,
  contact_source_url text,
  contact_verified_at timestamptz,
  role_title text,
  job_url text,
  job_status text not null default 'research' check (job_status in ('research', 'open', 'closed')),
  job_closes_at timestamptz,
  job_verified_at timestamptz,
  visa_support_status text not null default 'unknown' check (visa_support_status in ('unknown', 'confirmed', 'not_supported')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_employer_email_format check (contact_email is null or contact_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  constraint user_employer_open_role_has_url check (job_status <> 'open' or (job_url is not null and job_verified_at is not null))
);

create index user_employers_owner_country_idx on private.user_employers (user_id, country_code, industry);
create index user_employers_open_role_idx on private.user_employers (user_id, job_status, job_closes_at);
create trigger user_employers_updated_at before update on private.user_employers for each row execute function private.set_updated_at();
alter table private.user_employers enable row level security;
create policy user_employers_owner_all on private.user_employers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table private.outreach_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  employer_id uuid not null references private.user_employers(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  provider_id text,
  error_message text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index outreach_events_rate_limit_idx on private.outreach_events (user_id, created_at desc) where status in ('pending', 'sent');
alter table private.outreach_events enable row level security;
create policy outreach_events_owner_read on private.outreach_events for select to authenticated
  using (user_id = (select auth.uid()));

-- Profile RPCs keep the private schema out of PostgREST while preserving owner scoping.
create or replace function public.get_my_candidate_profile()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', p.display_name,
    'email', p.email,
    'phone', p.phone,
    'address', p.address_line,
    'city', p.city,
    'region', p.region,
    'postalCode', p.postal_code,
    'linkedinUrl', p.linkedin_url,
    'currentRole', p.current_job_title,
    'targetRole', coalesce(p.target_roles[1], ''),
    'country', p.current_country,
    'targetCountry', p.target_country,
    'targetCountries', to_jsonb(p.target_countries),
    'industries', to_jsonb(p.target_industries),
    'qualifications', to_jsonb(p.qualifications),
    'years', p.years_experience::text,
    'salaryExpectation', p.salary_expectation,
    'remoteInterviewPreferred', p.remote_interview_preferred,
    'visaSponsorshipRequired', p.visa_sponsorship_required,
    'summary', p.experience_summary
  )
  from private.profiles p
  where p.user_id = (select auth.uid());
$$;

create or replace function public.save_my_candidate_profile(p_profile jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_years numeric;
  v_countries text[];
  v_industries text[];
  v_qualifications text[];
  v_roles text[];
begin
  if v_user_id is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  if p_profile is null or pg_column_size(p_profile) > 50000 then
    raise exception 'Profile payload is missing or too large.' using errcode = '22023';
  end if;
  if nullif(p_profile->>'years', '') is not null then
    if (p_profile->>'years') !~ '^([0-9]{1,2})(\.[0-9])?$' then
      raise exception 'Years of experience must be a number from 0 to 80.' using errcode = '22023';
    end if;
    v_years := (p_profile->>'years')::numeric;
    if v_years < 0 or v_years > 80 then raise exception 'Years of experience must be from 0 to 80.' using errcode = '22023'; end if;
  end if;
  select coalesce(array_agg(value), '{}') into v_countries
    from jsonb_array_elements_text(coalesce(p_profile->'targetCountries', '[]'::jsonb)) as item(value);
  select coalesce(array_agg(value), '{}') into v_industries
    from jsonb_array_elements_text(coalesce(p_profile->'industries', '[]'::jsonb)) as item(value);
  select coalesce(array_agg(value), '{}') into v_qualifications
    from jsonb_array_elements_text(coalesce(p_profile->'qualifications', '[]'::jsonb)) as item(value);
  if nullif(trim(p_profile->>'targetRole'), '') is null then v_roles := '{}';
  else v_roles := array[trim(p_profile->>'targetRole')]; end if;

  insert into private.profiles (
    user_id, display_name, email, phone, address_line, city, region, postal_code, linkedin_url,
    current_country, current_job_title, target_country, target_countries, target_roles,
    target_industries, qualifications, years_experience, salary_expectation,
    remote_interview_preferred, visa_sponsorship_required, experience_summary
  ) values (
    v_user_id,
    nullif(trim(p_profile->>'name'), ''),
    nullif(trim(p_profile->>'email'), ''),
    nullif(trim(p_profile->>'phone'), ''),
    nullif(trim(p_profile->>'address'), ''),
    nullif(trim(p_profile->>'city'), ''),
    nullif(trim(p_profile->>'region'), ''),
    nullif(trim(p_profile->>'postalCode'), ''),
    nullif(trim(p_profile->>'linkedinUrl'), ''),
    nullif(trim(p_profile->>'country'), ''),
    nullif(trim(p_profile->>'currentRole'), ''),
    nullif(trim(p_profile->>'targetCountry'), ''),
    v_countries, v_roles, v_industries, v_qualifications, v_years,
    nullif(trim(p_profile->>'salaryExpectation'), ''),
    coalesce((p_profile->>'remoteInterviewPreferred')::boolean, true),
    coalesce((p_profile->>'visaSponsorshipRequired')::boolean, true),
    nullif(trim(p_profile->>'summary'), '')
  )
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    email = excluded.email,
    phone = excluded.phone,
    address_line = excluded.address_line,
    city = excluded.city,
    region = excluded.region,
    postal_code = excluded.postal_code,
    linkedin_url = excluded.linkedin_url,
    current_country = excluded.current_country,
    current_job_title = excluded.current_job_title,
    target_country = excluded.target_country,
    target_countries = excluded.target_countries,
    target_roles = excluded.target_roles,
    target_industries = excluded.target_industries,
    qualifications = excluded.qualifications,
    years_experience = excluded.years_experience,
    salary_expectation = excluded.salary_expectation,
    remote_interview_preferred = excluded.remote_interview_preferred,
    visa_sponsorship_required = excluded.visa_sponsorship_required,
    experience_summary = excluded.experience_summary;

  return public.get_my_candidate_profile();
end;
$$;

-- A candidate's own employer/company research is private and separate from the shared, evidence-gated directory.
create or replace function public.list_my_employers()
returns table (
  id uuid, name text, country_code text, industry text, website text, careers_url text,
  address_line text, city text, region text, postal_code text, contact_email text,
  contact_phone text, contact_source_url text, contact_verified_at timestamptz,
  role_title text, job_url text, job_status text, job_closes_at timestamptz,
  job_verified_at timestamptz, visa_support_status text, notes text,
  created_at timestamptz, updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.name, e.country_code::text, e.industry, e.website, e.careers_url,
    e.address_line, e.city, e.region, e.postal_code, e.contact_email, e.contact_phone,
    e.contact_source_url, e.contact_verified_at, e.role_title, e.job_url, e.job_status,
    e.job_closes_at, e.job_verified_at, e.visa_support_status, e.notes, e.created_at, e.updated_at
  from private.user_employers e
  where e.user_id = (select auth.uid())
  order by e.updated_at desc, e.name;
$$;

create or replace function public.save_my_employer(p_id uuid, p_employer jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_status text := coalesce(nullif(p_employer->>'jobStatus', ''), 'research');
  v_contact_verified boolean := coalesce((p_employer->>'contactVerified')::boolean, false);
  v_job_verified boolean := coalesce((p_employer->>'jobVerified')::boolean, false);
  v_result jsonb;
begin
  if v_user_id is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  if p_id is null or p_employer is null or pg_column_size(p_employer) > 20000 then
    raise exception 'Company details are missing or too large.' using errcode = '22023';
  end if;
  if nullif(trim(p_employer->>'name'), '') is null or length(trim(p_employer->>'name')) > 180 then
    raise exception 'Enter a company name of 1 to 180 characters.' using errcode = '22023';
  end if;
  if coalesce(p_employer->>'countryCode', '') !~ '^[A-Z]{2}$' then
    raise exception 'Select a valid two-letter country code.' using errcode = '22023';
  end if;
  if nullif(trim(p_employer->>'industry'), '') is null or length(trim(p_employer->>'industry')) > 100 then
    raise exception 'Select an industry.' using errcode = '22023';
  end if;
  if v_status not in ('research', 'open', 'closed') then raise exception 'Invalid role status.' using errcode = '22023'; end if;
  if v_status = 'open' and (nullif(trim(p_employer->>'jobUrl'), '') is null or not v_job_verified) then
    raise exception 'An open role needs a job URL and a recent manual availability check.' using errcode = '22023';
  end if;
  if nullif(trim(p_employer->>'contactEmail'), '') is not null
      and trim(p_employer->>'contactEmail') !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Enter a valid company contact email.' using errcode = '22023';
  end if;

  insert into private.user_employers (
    id, user_id, name, country_code, industry, website, careers_url, address_line,
    city, region, postal_code, contact_email, contact_phone, contact_source_url,
    contact_verified_at, role_title, job_url, job_status, job_closes_at, job_verified_at,
    visa_support_status, notes
  ) values (
    p_id, v_user_id, trim(p_employer->>'name'), upper(p_employer->>'countryCode'), trim(p_employer->>'industry'),
    nullif(trim(p_employer->>'website'), ''), nullif(trim(p_employer->>'careersUrl'), ''),
    nullif(trim(p_employer->>'address'), ''), nullif(trim(p_employer->>'city'), ''),
    nullif(trim(p_employer->>'region'), ''), nullif(trim(p_employer->>'postalCode'), ''),
    nullif(trim(p_employer->>'contactEmail'), ''), nullif(trim(p_employer->>'contactPhone'), ''),
    nullif(trim(p_employer->>'contactSourceUrl'), ''),
    case when v_contact_verified then coalesce(nullif(p_employer->>'contactVerifiedAt', '')::timestamptz, now()) else null end,
    nullif(trim(p_employer->>'roleTitle'), ''), nullif(trim(p_employer->>'jobUrl'), ''), v_status,
    nullif(p_employer->>'jobClosesAt', '')::timestamptz,
    case when v_job_verified and v_status = 'open' then coalesce(nullif(p_employer->>'jobVerifiedAt', '')::timestamptz, now()) else null end,
    coalesce(nullif(p_employer->>'visaSupportStatus', ''), 'unknown'),
    nullif(trim(p_employer->>'notes'), '')
  )
  on conflict (id) do update set
    name = excluded.name,
    country_code = excluded.country_code,
    industry = excluded.industry,
    website = excluded.website,
    careers_url = excluded.careers_url,
    address_line = excluded.address_line,
    city = excluded.city,
    region = excluded.region,
    postal_code = excluded.postal_code,
    contact_email = excluded.contact_email,
    contact_phone = excluded.contact_phone,
    contact_source_url = excluded.contact_source_url,
    contact_verified_at = case when v_contact_verified then coalesce(nullif(p_employer->>'contactVerifiedAt', '')::timestamptz, now()) else null end,
    role_title = excluded.role_title,
    job_url = excluded.job_url,
    job_status = excluded.job_status,
    job_closes_at = excluded.job_closes_at,
    job_verified_at = case when v_job_verified and v_status = 'open' then coalesce(nullif(p_employer->>'jobVerifiedAt', '')::timestamptz, now()) else null end,
    visa_support_status = excluded.visa_support_status,
    notes = excluded.notes,
    updated_at = now()
  where user_employers.user_id = v_user_id;

  select to_jsonb(e) - 'user_id' into v_result
  from private.user_employers e
  where e.id = p_id and e.user_id = v_user_id;
  if v_result is null then raise exception 'Company not found in this account.' using errcode = '42501'; end if;
  return v_result;
end;
$$;

create or replace function public.save_my_employers(p_employers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_id uuid;
  v_saved jsonb;
  v_results jsonb := '[]'::jsonb;
  v_count integer;
begin
  if v_user_id is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  if p_employers is null or jsonb_typeof(p_employers) <> 'array' or pg_column_size(p_employers) > 1048576 then
    raise exception 'Company import must be a JSON array no larger than 1 MB.' using errcode = '22023';
  end if;
  select count(*) into v_count from jsonb_array_elements(p_employers);
  if v_count < 1 or v_count > 500 then raise exception 'Import between 1 and 500 companies at a time.' using errcode = '22023'; end if;
  for v_item in select value from jsonb_array_elements(p_employers) as item(value)
  loop
    v_id := nullif(v_item->>'id', '')::uuid;
    if v_id is null then v_id := gen_random_uuid(); end if;
    v_saved := public.save_my_employer(v_id, v_item);
    v_results := v_results || jsonb_build_array(v_saved);
  end loop;
  return v_results;
end;
$$;

create or replace function public.delete_my_employer(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_deleted integer;
begin
  if v_user_id is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  delete from private.user_employers where id = p_id and user_id = v_user_id;
  get diagnostics v_deleted = row_count;
  return v_deleted = 1;
end;
$$;

-- Resume metadata may be read only through owner-scoped RPCs; object storage remains private.
create or replace function public.list_my_resumes()
returns table (id uuid, label text, storage_path text, mime_type text, file_size_bytes bigint, is_base boolean, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.label, r.storage_path, r.mime_type, r.file_size_bytes, r.is_base, r.created_at
  from private.resume_versions r
  where r.user_id = (select auth.uid())
  order by r.is_base desc, r.created_at desc;
$$;

create or replace function public.register_my_resume(
  p_id uuid, p_label text, p_storage_path text, p_mime_type text, p_file_size_bytes bigint, p_is_base boolean default false
)
returns table (id uuid, label text, storage_path text, mime_type text, file_size_bytes bigint, is_base boolean, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  if p_id is null or p_label is null or length(trim(p_label)) not between 1 and 180
    or p_storage_path is null or left(p_storage_path, length(v_user_id::text) + 1) <> v_user_id::text || '/'
    or p_storage_path like '%..%' or p_mime_type not in ('application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    or p_file_size_bytes is null or p_file_size_bytes < 1 or p_file_size_bytes > 10485760 then
    raise exception 'Invalid CV metadata.' using errcode = '22023';
  end if;
  if p_is_base then update private.resume_versions set is_base = false where user_id = v_user_id; end if;
  insert into private.resume_versions (id, user_id, label, storage_path, mime_type, file_size_bytes, is_base)
  values (p_id, v_user_id, trim(p_label), p_storage_path, p_mime_type, p_file_size_bytes, coalesce(p_is_base, false));
  return query select r.id, r.label, r.storage_path, r.mime_type, r.file_size_bytes, r.is_base, r.created_at
    from private.resume_versions r where r.id = p_id and r.user_id = v_user_id;
end;
$$;

create or replace function public.set_my_base_resume(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_updated integer;
begin
  if v_user_id is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  update private.resume_versions set is_base = (p_id is not null and id = p_id) where user_id = v_user_id;
  get diagnostics v_updated = row_count;
  return p_id is not null and exists (select 1 from private.resume_versions r where r.id = p_id and r.user_id = v_user_id) and v_updated > 0;
end;
$$;

create or replace function public.delete_my_resume(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_deleted integer;
begin
  if v_user_id is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  delete from private.resume_versions where id = p_id and user_id = v_user_id;
  get diagnostics v_deleted = row_count;
  return v_deleted = 1;
end;
$$;

-- A single submission can send at most 10 one-to-one messages; each account is capped at 25/day.
-- Sending is allowed only for a candidate-owned, currently open role and a recent public work contact.
create or replace function public.reserve_my_outreach(p_employer_ids uuid[])
returns table (event_id uuid, employer_id uuid, company_name text, contact_email text, role_title text, job_url text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_ids_count integer;
  v_eligible_count integer;
  v_used integer;
  v_employer record;
  v_event_id uuid;
begin
  if v_user_id is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  v_ids_count := coalesce(cardinality(p_employer_ids), 0);
  if v_ids_count < 1 or v_ids_count > 10 then raise exception 'Choose between 1 and 10 recipients per batch.' using errcode = '22023'; end if;
  if (select count(distinct x) from unnest(p_employer_ids) as ids(x)) <> v_ids_count then
    raise exception 'Duplicate company recipients are not allowed.' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user_id::text, 0));
  select count(*) into v_used from private.outreach_events e
    where e.user_id = v_user_id and e.created_at > now() - interval '24 hours' and e.status in ('pending', 'sent');
  if v_used + v_ids_count > 25 then raise exception 'Daily outreach limit reached. Try again later.' using errcode = '54000'; end if;
  select count(*) into v_eligible_count
  from private.user_employers e
  where e.user_id = v_user_id and e.id = any(p_employer_ids)
    and e.job_status = 'open'
    and nullif(trim(e.role_title), '') is not null
    and e.job_url ~* '^https?://'
    and e.job_verified_at >= now() - interval '7 days'
    and (e.job_closes_at is null or e.job_closes_at > now())
    and e.contact_email is not null
    and e.contact_source_url ~* '^https?://'
    and e.contact_verified_at >= now() - interval '90 days';
  if v_eligible_count <> v_ids_count then
    raise exception 'Every recipient needs a current open-role check and a recent public work email source.' using errcode = '22023';
  end if;
  for v_employer in
    select e.id, e.name, e.contact_email, e.role_title, e.job_url
    from private.user_employers e
    where e.user_id = v_user_id and e.id = any(p_employer_ids)
    order by array_position(p_employer_ids, e.id)
  loop
    insert into private.outreach_events (user_id, employer_id, status)
    values (v_user_id, v_employer.id, 'pending') returning id into v_event_id;
    return query select v_event_id, v_employer.id, v_employer.name, v_employer.contact_email, v_employer.role_title, v_employer.job_url;
  end loop;
end;
$$;

create or replace function public.list_my_outreach_history()
returns table (id uuid, company_name text, role_title text, status text, created_at timestamptz, sent_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, e.name, coalesce(e.role_title, ''), o.status, o.created_at, o.sent_at
  from private.outreach_events o
  join private.user_employers e on e.id = o.employer_id and e.user_id = o.user_id
  where o.user_id = (select auth.uid())
  order by o.created_at desc
  limit 50;
$$;

create or replace function public.record_my_outreach_result(p_event_id uuid, p_status text, p_provider_id text default null, p_error text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_updated integer;
begin
  if v_user_id is null then raise exception 'Sign in is required.' using errcode = '28000'; end if;
  if p_status not in ('sent', 'failed') then raise exception 'Invalid outreach status.' using errcode = '22023'; end if;
  update private.outreach_events set
    status = p_status,
    provider_id = left(p_provider_id, 200),
    error_message = left(p_error, 500),
    sent_at = case when p_status = 'sent' then now() else null end
  where id = p_event_id and user_id = v_user_id and status = 'pending';
  get diagnostics v_updated = row_count;
  return v_updated = 1;
end;
$$;

revoke all on function public.get_my_candidate_profile() from public, anon;
revoke all on function public.save_my_candidate_profile(jsonb) from public, anon;
revoke all on function public.list_my_employers() from public, anon;
revoke all on function public.save_my_employer(uuid, jsonb) from public, anon;
revoke all on function public.save_my_employers(jsonb) from public, anon;
revoke all on function public.delete_my_employer(uuid) from public, anon;
revoke all on function public.list_my_resumes() from public, anon;
revoke all on function public.register_my_resume(uuid, text, text, text, bigint, boolean) from public, anon;
revoke all on function public.set_my_base_resume(uuid) from public, anon;
revoke all on function public.delete_my_resume(uuid) from public, anon;
revoke all on function public.reserve_my_outreach(uuid[]) from public, anon;
revoke all on function public.list_my_outreach_history() from public, anon;
revoke all on function public.record_my_outreach_result(uuid, text, text, text) from public, anon;
grant execute on function public.get_my_candidate_profile() to authenticated;
grant execute on function public.save_my_candidate_profile(jsonb) to authenticated;
grant execute on function public.list_my_employers() to authenticated;
grant execute on function public.save_my_employer(uuid, jsonb) to authenticated;
grant execute on function public.save_my_employers(jsonb) to authenticated;
grant execute on function public.delete_my_employer(uuid) to authenticated;
grant execute on function public.list_my_resumes() to authenticated;
grant execute on function public.register_my_resume(uuid, text, text, text, bigint, boolean) to authenticated;
grant execute on function public.set_my_base_resume(uuid) to authenticated;
grant execute on function public.delete_my_resume(uuid) to authenticated;
grant execute on function public.reserve_my_outreach(uuid[]) to authenticated;
grant execute on function public.list_my_outreach_history() to authenticated;
grant execute on function public.record_my_outreach_result(uuid, text, text, text) to authenticated;
