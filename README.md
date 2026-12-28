# Tawassol — student complaints platform

An integrated React, TypeScript and Vite website with an ASP.NET Core 10 API, EF Core and PostgreSQL 17. Students can file and track complaints, exchange public messages, manage consent and upload scanned PDFs. Authorized staff can qualify, refer and close cases, record correspondence and manage the guide and staff directory according to role.

## Run with Docker Compose

Copy `.env.example` to `.env` and set a unique random `POSTGRES_PASSWORD`. Set distinct `READER_ONE_ID` and `READER_TWO_ID` UUIDs for the two initial Platform officers. Keep the environment file private.

```sh
umask 077
cp -n .env.example .env
docker compose up -d --build
docker compose ps -a
curl -fsS http://127.0.0.1:8080/health/ready
```

Configure `.env` before running `up`. The website is at [http://localhost:8081](http://localhost:8081) and the API at [http://127.0.0.1:8080](http://127.0.0.1:8080). Compose migrates the database before starting the API. Readiness checks database connectivity and migrations.

An empty installation requires two active Platform accounts before intake. Follow the [staff provisioning instructions](backend/README.md#provision-staff) using the UUIDs in `.env`. Sign in through **Bureau de suivi** or the team link in the footer. Platform staff can use **Gestion** to create branches, institutions and staff accounts and publish guide articles. Associate institutions with branches to enable branch referrals. No sample accounts, institutions or guide articles are installed.

PDF uploads require ClamAV. Set `FILES_SCANNER_HOST=clamav` in `.env`, then run `docker compose --profile uploads up -d --build`. Uploads fail closed until the scanner is available. See [backend setup](backend/README.md#files) for storage and keyring details.

## Local development

Use Node.js 22+, .NET SDK 10 and PostgreSQL. Follow the [backend SDK setup](backend/README.md#local-sdk-workflow) to migrate and provision two Platform accounts. Configure the sensitive reader UUIDs to match those accounts.

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Vite proxies `/api` and `/health` to `http://127.0.0.1:8080` by default. Set `API_PROXY_TARGET` in `.env` to change the development target. For a separately hosted API, build the frontend with `VITE_API_BASE_URL` set to the API origin and configure the API’s exact `Cors__Origins__0` origin. The Compose frontend proxies requests internally.

Sessions live in browser memory. Reloading requires a new login. The receipt and secret code must be saved by the student because phone recovery is unavailable. The interface supports Arabic RTL, French and provisional Amazigh Tifinagh copy. Native-speaker review remains necessary.

After staff login, a dedicated dashboard provides sidebar navigation for the overview, cases, correspondence, role-specific advocacy and administration. The sidebar moves to the right for Arabic and becomes a keyboard-accessible drawer on phones. The public student website retains its own navigation.

The administration page separates team accounts, branches, institutions and guide articles into searchable tabs. Add/edit forms open in focused dialogs. New guide articles start as drafts until explicitly published.

The complaint workspace searches all permitted cases and filters them by state, category and institution. Opening a case provides separate tabs for its summary, follow-up, messages, correspondence and history. Search and filters are retained when returning to the list. Public student messages and internal team notes are shown separately.

## Verification

```sh
npm test
npm run build
dotnet test backend/Complaints.slnx
```

For browser regression, use an isolated migrated PostgreSQL database and running API and Vite servers. Provision two Platform accounts with configured sensitive reader IDs. Install Playwright and Chromium, then set `E2E_BASE_URL`, `E2E_API_URL`, `E2E_STAFF_USERNAME` and `E2E_STAFF_PASSWORD` in the process environment.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:e2e
node scripts/check-staff-admin.cjs
```

Allow at least one minute between suites for the API’s credential rate limit. These tests create persistent synthetic records and must never target production. Browser screenshots go to `tmp/e2e/`. CI also runs the PostgreSQL HTTP smoke test. See the [API contract](backend/API.md) and [implementation notes](backend/IMPLEMENTATION.md).

## Design and deployment

Routes use `?view=home|file|track|guide|desk&lang=ar|fr|zgh`. Palette variables live in `src/styles.css`. The bundled Noto Sans Tifinagh font uses the SIL Open Font License in `public/fonts/OFL.txt`.

The PDF and screenshots under `output/` document the earlier interface prototype. Their export scripts refer to that historical design. Before handling real complaints, complete legal and translation review, deploy HTTPS and staff MFA, establish retention and recovery policies, and test backup and restore procedures. See the backend notes for operational limits.
