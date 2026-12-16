# Pathway — international job-search workspace

Pathway is a Next.js (App Router) job-search portal prototype, built for candidates comparing international opportunities. The first experience is tailored to the New Zealand school leads supplied by the requester.

## What works in the prototype

- Search and filter 31 school research leads, with saved and locally tracked application views.
- A candidate profile editor and editable, role-specific application-enquiry draft.
- Download/copy a draft and manually mark an application as applied. No application is emailed or submitted automatically.
- A strict green-flag empty state. Seeded schools are research leads only: this repository does not claim that a role is open, an employer is accredited, an international applicant is eligible, remote interviews are offered, or any email address is correct.
- Official careers and public LinkedIn job-search links. The app does not scrape LinkedIn, harvest personal contact details, or guess email addresses.
- Four complete, persisted visual themes — Aurora, Daylight, Atelier and Terminal — with a no-flash boot script and an in-app appearance switcher.
- Agentic mission-control surface with a transparent discover → verify → tailor → human-review pipeline, plus a keyboard command palette.
- Responsive dashboard, accessibility affordances, and baseline HTTP security headers.
- Supabase SQL migration for private profile, employer/evidence/contact/opportunity, CV-version, application, preference, and private resume-storage data.

The dashboard reads its employer names and green-flag status from a read-only Supabase RPC. The 31 names supplied by the requester are seeded as `research` records; no lead is green-flagged. A public publishable key can only call that limited directory RPC. Saved/applied tracking is still local browser storage, and candidate profile/draft data stays in memory. Supabase Auth, persistent candidate data, CV upload, and email sending are not wired. Do not enter sensitive personal data or upload a real CV until those flows are implemented and reviewed.

## Run locally

Requirements: Node.js 20.9+ and npm.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. The app uses Supabase’s read-only directory RPC when the supplied public URL/key are configured; without them, it falls back to the bundled New Zealand lead list. For iframe-based preview environments, start with `ALLOW_PREVIEW_FRAME=1 npm run dev`; this relaxes only the frame-ancestor policy for `*.e2b.app`.

## Visual system and themes

The portal is driven by CSS custom properties rather than per-component colour literals. `app/globals.css` contains the four theme token sets, application shell, theme switcher and command palette; `app/portal.css` contains the mission-control, search, lead, rail and modal surfaces.

- **Aurora** — midnight glass with violet/cyan mesh glows; the default dark environment.
- **Daylight** — crisp white precision with cobalt and teal.
- **Atelier** — warm editorial paper, serif display type and terracotta accents.
- **Terminal** — phosphor-green operator mode with monospace type, scanlines and square geometry.

A validated theme is applied before first paint, defaults to the visitor’s colour-scheme preference, and is saved in `localStorage`. Use the appearance menu in the top bar, `Ctrl/⌘ + Shift + L` to cycle, or the command palette. `Ctrl/⌘ + K` opens the command palette; arrow keys and Enter navigate and run an action.

The “agentic” workspace is a transparent workflow preview: it shows the current pipeline state and available next actions, but does not claim autonomous reasoning, scrape sources, send email, or bypass human review.

## Supabase schema setup

The schema and seed migrations have been applied to the new Supabase project in `ap-southeast-2` (project ref `zyzewxgmykmyfgrnngjb`). Migrations in `supabase/migrations/` create a non-public `private` schema, owner-scoped RLS policies, a private resume bucket, a narrowly scoped read-only public directory RPC, same-employer evidence relationships, and a green-flag check that requires recent vacancy, visa, contact and source evidence. The 31 supplied schools are in the database with `research` status. Keep `private` outside the PostgREST exposed-schema list; the public client must use only `read_research_employers()`. Never expose a service-role key in client-side code.

The migration is additive and version-controlled; it does not silently alter or delete unrelated tables. Apply future schema changes as reviewed migrations. Do not automatically create columns from untrusted user input.

For a production launch, add Supabase Auth (email verification and recovery), server-side owner-scoped data access, private signed resume downloads, upload type/size and malware checks, rate limits, audit logging, consent/retention controls, and tested backups before accepting personal documents. Use a dedicated project, not an unrelated existing database.

## Deploy on Vercel

This repository is a Next.js application (not a Vite app). The Vercel connector denied project creation, and its project-read calls are also denied, so the resulting project state cannot be verified and no deployment URL is available. After reconnecting Vercel with project-create/read/deploy access, verify the project list before retrying, then connect this repository as a Next.js project, use the repository root and npm defaults, and set `NEXT_PUBLIC_SUPABASE_URL` plus `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from `.env.example`. Keep all service-role keys server-only.

## Security checks

```sh
npm run typecheck
npm run lint
npm run build
npm audit --omit=dev
npm audit
```

The security headers are defense-in-depth, not a guarantee that the application is “attack free.” No penetration test has been performed. Before real users or CV uploads, carry out an independent security review and penetration test, test RLS with multiple authenticated accounts and unauthenticated requests, verify privacy/retention obligations in each target jurisdiction, and add monitored dependency updates and incident response.
