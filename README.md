# Pathway — international job-search workspace

Pathway is a Next.js (App Router) job-search portal prototype, built for candidates comparing international opportunities. The first experience is tailored to the New Zealand school leads supplied by the requester.

## What works in the prototype

- Search and filter 30 school research leads, with saved and locally tracked application views.
- A candidate profile editor and editable, role-specific application-enquiry draft.
- Download/copy a draft and manually mark an application as applied. No application is emailed or submitted automatically.
- A strict green-flag empty state. Seeded schools are research leads only: this repository does not claim that a role is open, an employer is accredited, an international applicant is eligible, remote interviews are offered, or any email address is correct.
- Official careers and public LinkedIn job-search links. The app does not scrape LinkedIn, harvest personal contact details, or guess email addresses.
- Responsive dashboard, accessibility affordances, and baseline HTTP security headers.
- Supabase SQL migration for private profile, employer/evidence/contact/opportunity, CV-version, application, preference, and private resume-storage data.

The current interactive dashboard is a browser-only demo. Its application tracking uses local browser storage; the candidate profile and draft stay in memory. The SQL migration is a production-oriented starting point, but it is **not applied to a Supabase project**, and the interface is not yet wired to Supabase Auth or private storage. Do not upload real CVs or personal data until authentication, server-side access, retention, consent, and operational monitoring are configured.

## Run locally

Requirements: Node.js 20.9+ and npm.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. The dashboard works without environment variables. The current prototype does not make Supabase requests.

## Supabase schema setup

Review `supabase/migrations/202612160001_create_pathway_portal.sql` and apply it to the explicitly selected Supabase project using the Supabase CLI or SQL editor. The migration creates a non-public `private` schema, user-scoped row-level security policies, a private resume bucket, and a constraint that prevents an employer from being labelled green without the required verification fields. The `private` schema must remain outside the PostgREST exposed-schema list unless there is a deliberate, security-reviewed API design. Never expose a service-role key in client-side code.

The migration is additive and version-controlled; it does not silently alter or delete unrelated tables. Apply future schema changes as reviewed migrations. Do not automatically create columns from untrusted user input.

For a production launch, add Supabase Auth (email verification and recovery), server-side owner-scoped data access, private signed resume downloads, upload type/size and malware checks, rate limits, audit logging, consent/retention controls, and tested backups before accepting personal documents. Use a dedicated project, not an unrelated existing database.

## Deploy on Vercel

This repository is a Next.js application (not a Vite app). Import it as a Next.js project in Vercel, keep the root directory at the repository root, use the npm install/build defaults, and set only reviewed environment variables. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` only after the selected project and Auth/RLS integration are ready. Keep `SUPABASE_SERVICE_ROLE_KEY` server-only and do not configure it until required.

## Security checks

```sh
npm run typecheck
npm run lint
npm run build
npm audit --omit=dev
npm audit
```

The security headers are defense-in-depth, not a guarantee that the application is “attack free.” No penetration test has been performed. Before real users or CV uploads, carry out an independent security review and penetration test, test RLS with multiple authenticated accounts and unauthenticated requests, verify privacy/retention obligations in each target jurisdiction, and add monitored dependency updates and incident response.
