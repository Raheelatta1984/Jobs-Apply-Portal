-- Expose only non-sensitive employer directory fields to the public UI.
-- Personal profiles, contacts, resumes and applications remain in the private schema.
create or replace function public.read_research_employers()
returns table (
  id uuid,
  name text,
  country_code text,
  region text,
  city text,
  employer_type text,
  verification_status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.name, e.country_code::text, e.region, e.city, e.employer_type, e.verification_status::text
  from private.employers as e
  where e.country_code = 'NZ'
  order by e.name;
$$;
revoke all on function public.read_research_employers() from public;
grant execute on function public.read_research_employers() to anon, authenticated;
