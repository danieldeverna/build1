# Jarvis · Build 1

A private, single-user command-center web app for schedule, academic work, recruiting, and personal projects.

## Current slice

- Responsive authenticated app shell and dark mode
- Calendar-first dashboard with live current-time indicator
- Day, week, and month calendar views
- Live Google Calendar connection with secure OAuth, automatic refresh, and read-only event sync
- Read-only Gmail connection with a recent-mail preview and server-side message access for future briefings
- Private Jarvis calendar overlays for event creation, edits, moves, and deletions
- Persistent Work tabs with task create, edit, complete, reopen, and archive interactions plus private lifecycle logs
- Dedicated Health, Fitness, Weather, and Settings pages
- Google Calendar, Canvas, and Weather adapter boundaries
- PostgreSQL schema for settings, connections, imported data, tasks, drafts, and activity logs
- Unit, component, end-to-end, and CI foundations

Calendar preview data is replaced by live Google events after connection. Canvas remains in setup-pending preview mode.

## Dashboard

Today puts Morning Brief above a larger daily agenda. Calendar and Work sit beside the agenda on wide screens and stack on smaller screens. The week preview counts the same events as Calendar, labels preview and failed-sync states, and uses Georgetown dates. Weather, Recruiting, Fitness, and Health remain direct links below. Calendar and Gmail provider access remains read-only.

## Recruiting

Open `/recruiting` for networking, application tracking, outreach drafts, calls, and technical review. Recruiting and Daily Brief are available in the sidebar and mobile More menu. Import the BIG workbook through its reviewed XLSX/CSV flow. Study uses a private question bank with reveal-and-assess progress. No paid AI service is required.

See [docs/recruiting-workspace.md](docs/recruiting-workspace.md) for import, Gmail, scheduler, and private-data setup.

## Morning Brief

The home page includes dedicated Morning Brief and Recruiting tiles. `/morning-brief` opens with a two-paragraph overview of today's calendar, priority work, fitness, weather, recruiting, and headlines. It uses the shared calendar in America/New_York and explicitly identifies preview, stale, or unavailable sources.

CRE Daily uses the signed-in browser's existing read-only Gmail connection. Jarvis searches only recent CRE Daily senders and reads newsletter subjects and preview snippets, with links back to Gmail. It requires no additional Gmail permission and does not depend on enabling recruiting mail checks. A missing connection or newsletter is shown explicitly.

Finance headlines use public RSS without an API key. Yahoo Finance is attempted first, followed by CNBC Business and BBC Business when a source fails or has no recent usable stories. The displayed publisher always identifies the source actually used. Public feeds are cached for 15 minutes. Newsletter metadata is private and never enters that shared cache. Refresh retries sources and retains the last useful headlines with a stale label after a temporary error.

Firm information supports name, industry, contact-count, and application-count sorting, plus an industry filter. Target firms and suggestions remain separate.

## Local development

Requirements: Node.js 24 or later and npm 11 or later.

```bash
npm install
cp .env.example .env.local
```

For the credential-free local preview, set `APP_URL=http://localhost:3000` and `DEV_AUTH_BYPASS=true` in `.env.local`, then run. The bypass requires a loopback `APP_URL` and is restricted to localhost by the request proxy; never configure it in a deployed environment. If `DATABASE_URL` is blank in this mode, Jarvis automatically uses a private on-device database under `.jarvis/`; production still requires PostgreSQL.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Connect Google Calendar

1. In Google Cloud, enable the Google Calendar API and create an OAuth 2.0 Web application client.
2. Add `http://localhost:3000/api/integrations/google-calendar/callback` as an authorized redirect URI.
3. Add the client ID and secret to `GOOGLE_CALENDAR_CLIENT_ID` and `GOOGLE_CALENDAR_CLIENT_SECRET` in `.env.local`.
4. Generate `CREDENTIAL_ENCRYPTION_KEY` with `openssl rand -base64 32` and add it to `.env.local`.
5. Restart `npm run dev`, open Jarvis Settings, and select **Connect Google Calendar**.

Jarvis requests email identity and read-only access to calendar events. Google is never modified: event creation, edits, moves, deletions, and automated workouts stay on Jarvis's private calendar layer. Existing connections should be reconnected after this update to refresh consent. Local OAuth credentials are encrypted in an HttpOnly cookie; production database persistence remains a separate deployment step.

## Connect Gmail (read-only)

1. In the same or a separate Google Cloud project, enable the Gmail API and create an OAuth 2.0 Web application client.
2. Add `http://localhost:3000/api/integrations/gmail/callback` as an authorized redirect URI for local use.
3. Set `GMAIL_CLIENT_ID` and `GMAIL_CLIENT_SECRET` in `.env.local`, restart Jarvis, then select **Connect Gmail** from Settings.

Jarvis requests only Gmail's read-only scope. The integration has no routes for send, archive, trash, or delete actions; it can list message metadata and retrieve a selected message body for future private briefing features.

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Playwright browser binaries are installed separately when end-to-end tests are needed:

```bash
npx playwright install chromium
npm run test:e2e
```

## Environment variables

All supported variables are documented without values in `.env.example`. Never commit `.env.local` or provider credentials.

Production requires:

- `APP_URL`
- `AUTH_SECRET`
- `AUTH_ALLOWED_EMAIL`
- `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`
- `DATABASE_URL`
- `CREDENTIAL_ENCRYPTION_KEY`

Google Calendar credentials are required for its Connect button. Canvas credentials remain optional.

## Deployment target

The planned production target is Vercel with Neon PostgreSQL. Deployment begins after the local preview and persistence layer are accepted and the production OAuth callback URLs are known.

See [docs/architecture.md](docs/architecture.md) for service boundaries and security decisions.
