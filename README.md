# Pathway — international job-search workspace

Pathway is a Next.js job-search workspace for candidates who need to reuse profile details, manage company contacts and role links, attach a CV, and prepare individual or batch application emails. The employer directory is candidate-managed: Pathway does not invent companies, scrape personal contact information, or claim a role is open without a recent user check.

## Candidate workflow

- **Save your profile once.** Name, email, phone, address, current/target role, experience, qualifications, salary preference and summary prefill later application messages. In device-only mode the profile and employer list stay in browser storage; with Supabase Auth they sync to the owner’s account.
- **Attach one or more CVs.** PDF and DOCX files up to 10 MB are stored in IndexedDB on the current device, or in the private `resume-files` Supabase Storage bucket when signed in. A default CV can be selected. Device-only CVs are copied to the signed-in private bucket if the candidate chooses to send one.
- **Use 249 ISO country and territory options** for current location, multiple destinations, and each company. The industry taxonomy covers education, healthcare, technology, finance, engineering, government, hospitality, logistics, trades and other common sectors.
- **Manage a private company and role directory.** Record industry, country, postal address, company/careers URLs, a published work email/phone, its source URL, role title, direct job URL, closing date and visa notes. Records are private to the candidate and can be edited or deleted; CSV import supports up to 500 company rows per file.
- **Send one-to-one emails or a reviewed batch of up to 10.** Each recipient gets a separate personalized email (never a shared CC/BCC). A role must be marked open and checked in the last 7 days; the public work email/source must be checked in the last 90 days. A batch also has a 25-message per account/24-hour server-side cap. Sending requires explicit human confirmation and a configured Resend sender.
- **Review recent delivery activity.** Outreach status is recorded without storing message bodies or CV contents in the activity log.
- **Four themes** — Aurora, Daylight, Atelier and Terminal — remain available, alongside responsive layouts and security headers.

A saved “open” role/contact is a candidate-entered check, not independent verification by Pathway. Always verify the employer, job listing, work authorization, visa pathway and any application instructions on official sources before applying. The initial database contains the supplied New Zealand school research names only; it intentionally does not fabricate addresses, contacts, open vacancies or visa eligibility. Add verified company records yourself or through your own import process.

## Run locally

Requirements: Node.js 20.9+ and npm.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Without Supabase settings, profile and company data can be saved in this browser and CV files are stored in its private IndexedDB vault. Cross-device account sync and server email require the configuration below. For Arena’s embedded preview, use `ALLOW_PREVIEW_FRAME=1 npm run dev`; this relaxes only the frame-ancestor policy for `*.e2b.app`.

## Supabase setup

The connected Supabase project has all checked-in migrations applied through `20261216114946_candidate_workspace_regex_fix.sql`. For another environment, apply the files under `supabase/migrations/` in filename order before using account sync, private CV uploads, company records or outreach. Use the Supabase SQL editor or your normal reviewed migration workflow; do not expose the `private` schema to PostgREST. The candidate-workspace migrations add profile fields, private owner-scoped employer/contact records, CV metadata RPCs, and a rate-limited outreach log. Public RPCs verify `auth.uid()` and are executable only by authenticated users; the browser uses only the publishable key.

Set the public browser values in `.env.local` / Vercel:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

Set the Supabase Auth Site URL to the deployed app and add its origin (plus `http://localhost:3000/**` for local work) to the allowed redirect URLs. Signup confirmation redirects to the current site origin, so add each deployment origin that should receive confirmation links. Enable the desired email-confirmation and password-recovery settings. The original migration provisions the private `resume-files` bucket (PDF/DOCX, 10 MB) and user-folder RLS policies. Never expose `SUPABASE_SERVICE_ROLE_KEY` in browser code or a `NEXT_PUBLIC_` variable; this application does not require a service-role key for its normal owner-scoped flows.

## Email delivery setup

Individual and batch email is disabled until a server-side sender is configured. Create a Resend account, verify the sending domain, and configure these **server-only** variables in `.env.local` or Vercel:

```env
RESEND_API_KEY=<server-only-resend-api-key>
RESEND_FROM_EMAIL="Pathway <applications@your-verified-domain.example>"
```

The API route verifies the Supabase user token, validates all selected company IDs against the authenticated user’s private directory, requires current role/contact checks, reserves the account’s daily send allowance, downloads an optional CV from the private bucket, and sends each message separately through Resend. The API does not accept arbitrary recipient addresses or a service-role key. Configure SPF/DKIM/DMARC, test with your own address, set appropriate Supabase sign-up policies, and review applicable privacy and email laws before sending to real employers.

If the sender is not configured, the UI keeps the email actions disabled and displays the missing setup. No credentials are included in the client bundle.

## Visual themes

The theme tokens and existing visual components live in `app/globals.css` and `app/portal.css`; the focused candidate workflow uses `app/workspace.css`. Aurora is the default, with Daylight, Atelier and Terminal selectable from the top bar. The validated theme is applied before first paint and saved in `localStorage`.

## Deploy on Vercel

Connect the repository as a Next.js project using the repository root and npm defaults. Set the Supabase public variables and the server-only Resend variables above. Apply the Supabase migration before enabling account features. Keep all email provider keys and any Supabase service-role key server-only.

## Checks

```sh
npm run typecheck
npm run lint
npm run build
npm audit --omit=dev
npm audit
```

Security headers and owner-scoped functions are defense-in-depth, not a security guarantee. Before accepting real candidate documents or sending at scale, review RLS with multiple authenticated users, upload and retention controls, account recovery, provider quotas, privacy obligations in each destination jurisdiction, backups and incident response. CV file malware scanning is not included in this prototype; do not upload a file you would not send to the selected employer.
