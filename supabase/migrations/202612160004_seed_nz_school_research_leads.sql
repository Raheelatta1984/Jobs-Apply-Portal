-- Names only were supplied by the requester. These rows intentionally remain unverified research leads.
with seeds(name) as (values
  ('Taradale High School'),
  ('Tauhara College'),
  ('Tauranga Boys'' College'),
  ('Tauranga Intermediate'),
  ('Tauriko School'),
  ('Te Akau ki Papamoa Primary School'),
  ('Te Kamo High School'),
  ('Te Puke High School'),
  ('Timaru Boys'' High School'),
  ('Timaru Girls'' High School'),
  ('Trinity Catholic College'),
  ('UP International College New Zealand'),
  ('Upper Hutt College'),
  ('Waiheke High School'),
  ('Waihī College'),
  ('Waikato Diocesan School for Girls'),
  ('Waimea College'),
  ('Wairarapa College'),
  ('Waiuku College'),
  ('Wakatipu High School'),
  ('Wellington East Girls'' College'),
  ('Wellington Girls'' College'),
  ('Wellington High School'),
  ('Western Heights High School'),
  ('Western Springs College'),
  ('Westlake Boys High School'),
  ('Westlake Girls High School'),
  ('Westland High School'),
  ('Whakatāne High School'),
  ('Whanganui High School'),
  ('William Colenso College')
)
insert into private.employers (name, country_code, employer_type, verification_status)
select seeds.name, 'NZ', 'school', 'research'::private.verification_status
from seeds
where not exists (
  select 1 from private.employers existing
  where lower(existing.name) = lower(seeds.name) and existing.country_code = 'NZ'
);
