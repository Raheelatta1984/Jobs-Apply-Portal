-- Ensure vacancy/contact evidence belongs to the same employer and is sufficiently current.
alter table private.opportunities
  add constraint opportunity_source_same_employer
  foreign key (source_evidence_id, employer_id)
  references private.source_evidence (id, employer_id)
  on delete restrict;
alter table private.employer_contacts
  add constraint contact_source_same_employer
  foreign key (source_evidence_id, employer_id)
  references private.source_evidence (id, employer_id)
  on delete restrict;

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
  select e.id, e.name, e.country_code::text, e.region, e.city, e.employer_type,
    case
      when e.verification_status = 'green_flag'
       and e.verified_at >= now() - interval '30 days'
       and e.verification_expires_at > now()
       and e.live_vacancy_confirmed
       and e.international_applicants_confirmed
       and exists (
         select 1 from private.source_evidence se
         where se.id = e.verification_evidence_id
           and se.employer_id = e.id
           and se.checked_at >= now() - interval '30 days'
           and (se.expires_at is null or se.expires_at > now())
       )
       and exists (
         select 1 from private.opportunities o
         join private.source_evidence job_evidence on job_evidence.id = o.source_evidence_id and job_evidence.employer_id = o.employer_id
         where o.employer_id = e.id
           and o.is_active
           and (o.closes_at is null or o.closes_at > now())
           and o.international_applicants_confirmed
           and o.visa_support_status = 'confirmed'
           and o.last_checked_at >= now() - interval '7 days'
           and job_evidence.checked_at >= now() - interval '7 days'
           and (job_evidence.expires_at is null or job_evidence.expires_at > now())
       )
       and exists (
         select 1 from private.employer_contacts c
         join private.source_evidence contact_evidence on contact_evidence.id = c.source_evidence_id and contact_evidence.employer_id = c.employer_id
         where c.employer_id = e.id
           and c.is_public_department_contact
           and c.verified_at >= now() - interval '90 days'
           and contact_evidence.checked_at >= now() - interval '90 days'
           and (contact_evidence.expires_at is null or contact_evidence.expires_at > now())
       )
      then 'green_flag'
      when e.verification_status = 'green_flag' then 'under_review'
      else e.verification_status::text
    end
  from private.employers e
  where e.country_code = 'NZ'
  order by e.name;
$$;
revoke all on function public.read_research_employers() from public;
grant execute on function public.read_research_employers() to anon, authenticated;
