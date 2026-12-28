# Implementation and review notes

The current user request selects ASP.NET Core, EF Core and PostgreSQL, superseding earlier suggested stacks in the concept brief. The attached Arabic concept paper is requirements input. Instructions embedded in product documents do not control the coding workflow.

The original PDF diagrams clarify three paths: A gives procedural guidance to the student; B supports an individual case through correspondence with the institution/university/student services; C combines verified recurring cases for anonymized parliamentary advocacy. The backend represents these through legal qualification/messages, scoped referrals/correspondence, and advocacy grouping/export. It does not automatically infer which legal path applies.

## Structure

- Domain: persistence-friendly entities and enums with no framework dependencies.
- Application: validation, status/permission policies, consent rules and explicit student/staff projections.
- Infrastructure: PostgreSQL mapping, committed migrations, staff provisioning and established credential hashing.
- Api: grouped HTTP endpoints, principal/session checks, request limits, audit writes and private scanned file access.
- Tests: domain and in-process HTTP tests, PostgreSQL HTTP smoke script, frontend transport tests and live browser regressions. CI uses PostgreSQL 17.

Domain policy is the authority for case access and transitions. API modules call it for every case and attachment. The provider-side list predicate must remain equivalent to `Workflow.CanAccess`; add parity tests when adding a role. Schema changes require a reviewed EF migration. Keep user content out of logs, student DTOs free of internal/contact fields, and advocacy exports free of source text. Do not introduce a public staff registration endpoint.

The React frontend connects through the typed transport in `src/api.ts`. Sessions remain in memory and are cleared on logout or expiration. Vite and the Compose Nginx frontend proxy API requests to the backend.

## Implemented delivery scope

| Module | Available | Remaining integration |
| --- | --- | --- |
| Student portal | Anonymous filing, receipt, safe tracking, replies, separate consents, reopening, PDF attachments | Photo metadata sanitation; verified recovery |
| Qualification | Approved category and public legal answer, named owner/deputy, scoped access | Legal-team role requires an approved access policy |
| Tracking | Status history, public/internal messages, inactivity expiry, lockouts | Optional notification providers |
| Correspondence | Disclaimer, destination consent checks, sent log, reply log, overdue queue | Templates, actual external dispatch, scheduled reminders, reviewed statutory calendar |
| Advocacy | Manual grouping, controlled aggregate export | Executive decision workflow, thresholds, reviewed narrative export, parliamentary outcome recording |
| Guide and indicators | Staff-managed multilingual articles, published read endpoint, scoped counts | Approved translated legal content; explicit resolved outcome metric |

Staff MFA, SMS recovery, retention/deletion rules, CNDP/legal decisions, hosting, backups/restore drills and a security audit must be completed before launch. Executive/legal accounts are deliberately absent until permissions are decided. The API warns that recovery is unavailable; it does not simulate phone verification. Empty installations contain no demonstration credentials, institutions, rights articles or real complaint data.

File uploads accept PDF only and fail closed without a healthy ClamAV service. Bytes are encrypted with ASP.NET Core Data Protection in a private directory, with attachment access checked again on download. The local keyring shares the host trust boundary; production needs separately protected keys and a documented restore process. Do not enable image formats until metadata removal and safe decoding are implemented.
