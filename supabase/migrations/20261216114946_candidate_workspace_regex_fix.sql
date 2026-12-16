-- Normalize the email and decimal-year regexes to a single escaped dot. This keeps
-- valid addresses and fractional experience values accepted by PostgreSQL's regex engine.
alter table private.user_employers drop constraint if exists user_employer_email_format;
alter table private.user_employers
  add constraint user_employer_email_format
  check (contact_email is null or contact_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$');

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
