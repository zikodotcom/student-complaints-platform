# Complaints API

The .NET 10 API uses EF Core 10 and Npgsql with PostgreSQL 17. Domain holds the case model, Application implements workflow and projections, Infrastructure maps records and credentials, and Api handles HTTP authorization, validation and file access.

## Local Compose setup

From the repository root, use Docker Compose v2 and a fresh local configuration. Use synthetic data only.

```sh
umask 077
cp -n .env.example .env
```

Set `POSTGRES_PASSWORD` in the local .env to a unique random value before starting. The two reader UUIDs identify staff and grant no access by themselves. Replace both with distinct UUIDs for your own deployment before provisioning. Set `CORS_ORIGIN` to the frontend's exact origin.

```sh
docker compose up -d --build
docker compose ps -a
curl -fsS http://127.0.0.1:8080/health/ready
```

PostgreSQL starts on a private network. The one-shot `migrate` container applies committed EF migrations after PostgreSQL becomes healthy. Its successful exit lets Compose start the API on loopback. The liveness endpoint is `/health/live`. Readiness checks connectivity and pending migrations. It does not check staff provisioning or scanner availability.

## Provision staff

A new database needs two active Platform staff for intake. Sensitive cases additionally require two or three configured readers including at least two active Platform officers. Compose uses the UUIDs from .env for these two readers. Use this Bash function twice with distinct usernames and unique passwords. It prompts silently and only passes the password to the temporary container via environment.

```bash
provision() (
  set -e
  export Seed__Username="$1" Seed__Id="$2" Seed__Role=Platform
  read -rs -p "Password for $1 (12–256 characters): " Seed__Password
  echo
  export Seed__Password
  docker compose run --rm --no-deps \
    -e Seed__Username -e Seed__Id -e Seed__Role -e Seed__Password \
    api --seed-staff
)
provision officer1 "$(sed -n 's/^READER_ONE_ID=//p' .env)"
provision officer2 "$(sed -n 's/^READER_TWO_ID=//p' .env)"
```

The command creates active accounts and rejects duplicate IDs or usernames. It never resets existing credentials. For additional accounts, set `Seed__Username` and `Seed__Password` in the process environment. `Seed__Id` defaults to a generated UUID. `Seed__Role` accepts Platform (default), Central or Branch. Only Branch staff require `Seed__BranchId`, which must reference an existing branch. Pass each variable by name with `-e` to the temporary container. Keep staff secrets out of .env and command arguments.

## Add a branch and institution

Sign in through the website’s team desk with a Platform account. Open **Gestion** to create branches and institutions, provision staff and publish guide articles. Associate each institution with its branch to enable branch referrals. The equivalent API steps follow.

Use a Platform account to sign in via `POST /api/staff/sessions` with JSON fields `username` and `password`. Send the returned token as `Authorization: Bearer <token>` for the next two JSON requests.

1. Send `POST /api/staff/branches` with `{"name":"Example branch"}`. Copy the returned `id` for branch staff and the institution.
2. Send `POST /api/staff/institutions` with `{"name":"Example faculty","university":"Example university","branchId":"<returned UUID>"}`. Set `branchId` to null for an institution without a branch.
3. Verify the public list at `GET /api/institutions`. Use the institution's ID when submitting a complaint.

End the session with `POST /api/sessions/logout` using the same bearer token.

## Files

Uploads require a reachable malware scanner. To enable the local ClamAV service, set `FILES_SCANNER_HOST=clamav` in .env and run `docker compose --profile uploads up -d --build`. Wait for signature updates and clamd startup with `docker compose logs clamav`. The scanner uses private TCP port 3310. The API rejects uploads if scanning is unavailable. PDF is the initial supported format. Image uploads require a metadata removal pipeline.

The official ClamAV stable image publishes an amd64 build. Compose explicitly selects `linux/amd64` so Docker Desktop can emulate it on Apple Silicon; `CLAMAV_PLATFORM` can override this setting. PostgreSQL and the application images use the host architecture. Allow extra time for the first image download and signature update.

PostgreSQL, encrypted uploads and the ASP.NET Core Data Protection key ring use separate named volumes. Preserve all three across upgrades and restore drills. Losing the key ring can make existing files unreadable. `docker compose down` retains the volumes. Restrict access to the Docker host and key material.

## Local SDK workflow

Use .NET SDK 10 with a separate PostgreSQL database. Set `ConnectionStrings__Default` through the environment, for example `Host=localhost;Database=complaints;Username=complaints`, with `PGPASSWORD` supplied by a secret manager. Set `Files__Root` and `DataProtection__KeyPath` to private writable directories and `Sensitive__ReaderIds__0` and `Sensitive__ReaderIds__1` to provisioned staff UUIDs. From the repository root run the migration once per deployment. Run the seed command once per new staff account with the environment variables above.

```sh
dotnet run --project backend/src/Complaints.Api -- --migrate
dotnet run --project backend/src/Complaints.Api -- --seed-staff
dotnet run --project backend/src/Complaints.Api -- --urls http://127.0.0.1:8080
```

Run tests with `dotnet test backend/tests/Complaints.Tests` or `docker build --target test -f backend/Dockerfile .`. To scaffold a model change, install dotnet-ef 10 matching EF Core and run `dotnet ef migrations add ChangeName --project backend/src/Complaints.Infrastructure`. Review the SQL and back up existing data before deploying.

The [API contract](API.md) lists payloads and routes. [Implementation notes](IMPLEMENTATION.md) explain the module boundaries and remaining launch decisions. The React website connects to the API through Vite’s development proxy or the Compose frontend’s Nginx proxy.

## Verification

The repository includes domain and HTTP integration tests, frontend transport tests, a PostgreSQL HTTP smoke test and browser regressions. CI runs the build and tests against PostgreSQL 17. Browser checks exercise the integrated UI with synthetic data, including staff administration and scoped referrals. See the [root README](../README.md#verification) for commands and rate-limit timing. Live ClamAV scanning requires the optional scanner service.

To repeat the HTTP smoke against an isolated migrated database, provision two Platform accounts, start the API, and set `SMOKE_BASE_URL`, `SMOKE_STAFF_USERNAME`, and `SMOKE_STAFF_PASSWORD` in the process environment. Run `python3 backend/scripts/smoke.py` from the repository root. It creates synthetic records and must not target production.

## Operational limits

Staff passwords and tracking secrets use ASP.NET Core Identity password hashing. The database stores only SHA-256 digests of random bearer tokens. A session belongs to exactly one staff member or one case. The API checks expiry and inactivity on access. Schedule deletion of expired sessions under the approved retention policy.

Before handling real cases, deploy HTTPS, staff MFA, a verified recovery process for lost tracking codes, and managed private storage with protected, backed-up encryption keys. SMS recovery is unavailable. Establish retention and deletion rules, audit review, database and file restore tests, and incident response procedures. The local PostgreSQL account has bootstrap privileges. Use separate least-privileged runtime and migration accounts and a secret manager in production.
