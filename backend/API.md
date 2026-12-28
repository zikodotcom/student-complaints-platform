# API contract

Base URL: `http://127.0.0.1:8080`. JSON property names use camelCase; enums are strings, and integers are rejected. User-facing validation text is Arabic. Dates are ISO 8601; write deadlines with a UTC offset. Error responses use Problem Details. `401` means missing/invalid/expired credentials, `403` means a forbidden role, and inaccessible case IDs return `404`. Workflow validation uses `400`, stale writes `409`, request limits `429`, and unavailable scanning `503`.

Send `Authorization: Bearer <token>` for authenticated requests. Student and staff tokens are separate principals and cannot substitute for each other. Keep tokens in memory and erase them on logout/inactivity; do not put credentials in URLs. Student idle expiry is 15 minutes, staff 30 minutes, with an absolute eight-hour expiry. No cookies or public staff signup are used. Configure an exact CORS origin. Use HTTPS through a trusted reverse proxy before deployment.

## Public and student endpoints

| Method | Path | Body / result |
| --- | --- | --- |
| GET | `/health/live`, `/health/ready` | Process liveness; PostgreSQL connectivity and migration readiness |
| GET | `/api/institutions` | Configured institutions with university and optional branch |
| GET | `/api/guide?language=ar` | Published articles; languages `ar`, `fr`, `zgh` |
| POST | `/api/student/complaints` | Filing payload below; returns trackingNumber, warning, recoveryAvailable=false |
| POST | `/api/student/sessions` | `{ trackingNumber, secretCode }`; returns token, expiresAt, idleTimeoutSeconds |
| GET | `/api/student/complaint` | Own case, public messages and dated status events; excludes contact fields, credentials and internal notes |
| POST | `/api/student/messages` | `{ body }`; reopens Closed to Review and restores the previous status from Info |
| PUT | `/api/student/consents` | Full replacement `{ branch, administration, parliament, mediator }` |
| POST | `/api/student/attachments` | Raw `application/pdf` request body, max 5 MiB, max 10 attachments/case; requires live ClamAV |
| GET | `/api/student/attachments` | Own attachment metadata |
| GET | `/api/student/attachments/{id}` | Own attachment as download |
| POST | `/api/sessions/logout` | Revokes the supplied student or staff token |

Example filing payload (use an institution ID returned by `/api/institutions`):

```json
{
  "category": "Academic",
  "institutionId": "00000000-0000-0000-0000-000000000001",
  "title": "Synthetic grade appeal",
  "description": "Synthetic description for local development only.",
  "secretCode": "482971",
  "confirmSecretCode": "482971",
  "sensitive": false,
  "consentBranch": false,
  "consentAdministration": false,
  "consentParliament": false,
  "consentMediator": false
}
```

`name` and `phone` are optional. Categories: `Academic`, `Administrative`, `Social`, `Infrastructure`, `Digital`, `Guidance`, `Rights`. Title is at most 80 characters; description is 15–10,000 trimmed characters. The secret has six ASCII digits; repeated and sequential patterns are rejected. Five wrong attempts lock a case for 15 minutes. Missing, wrong-code and locked cases receive the same login response. Sensitive complaints require category Rights and a configured intake roster. Intake requires two active Platform officers for owner and deputy.

The receipt does not authenticate the student. Request a student session before uploading attachments or reading the case. No recovery endpoint exists until a verified phone/SMS provider and recovery policy are approved. The client must display the receipt warning before collecting real submissions.

## Staff endpoints

Staff roles: `Platform`, `Branch`, `Central`. Disabled accounts lose access immediately. Staff passwords require 12–256 characters; five failures lock an account for 15 minutes. Staff must be provisioned by the organization.

| Method | Path | Body / result |
| --- | --- | --- |
| POST | `/api/staff/sessions` | `{ username, password }`; returns token, expiry, idle timeout and safe user fields |
| GET | `/api/staff/directory` | Active staff names, roles and branch IDs for assignment |
| GET | `/api/staff/complaints?page=1&pageSize=25` | Scoped cases, max page size 100 |
| POST | `/api/staff/complaints/search` | `{ q?, bucket?, category?, institutionId?, page?, pageSize? }`; returns `{ items, total, page, pageSize, counts }` |
| GET | `/api/staff/complaints/{id}` | Case, all messages and history; first Platform opening moves Open to Review |
| PUT | `/api/staff/complaints/{id}/qualification` | Platform: `{ category, legalAnswer, version }` approves category and records public legal answer |
| POST | `/api/staff/complaints/{id}/status` | `{ status, message?, version, ownerId?, deputyId?, sensitiveReaderIds? }` |
| PUT | `/api/staff/complaints/{id}/assignment` | Platform: `{ ownerId, deputyId, sensitiveReaderIds, version }` |
| POST | `/api/staff/complaints/{id}/messages` | `{ body, isInternal }` |
| GET | `/api/staff/complaints/{id}/audit` | Platform: latest 500 audit events for an accessible case |
| GET | `/api/staff/complaints/{id}/attachments` | Accessible attachment metadata |
| GET | `/api/staff/complaints/{id}/attachments/{attachmentId}` | Rechecks case scope before download |
| GET, POST | `/api/staff/users` | Platform list/provision; POST `{ username, password, role, branchId? }` |
| PUT | `/api/staff/users/{id}/active` | Platform `{ isActive }`; disabling revokes existing sessions |
| GET, POST | `/api/staff/branches` | Staff list; Platform POST `{ name }` |
| POST | `/api/staff/institutions` | Platform `{ name, university, branchId? }` |
| PUT | `/api/staff/guide/{id}` | Platform upsert `{ language, title, body, published }` |
| GET | `/api/staff/guide` | Platform list of all guide articles, including drafts |

Use the latest returned `version` for edits. Branch/Central referrals require a named owner and deputy from the receiving team. A sensitive referral must atomically supply 2–3 active reader IDs containing the receiving pair and a Platform officer. Sensitive access is restricted by both the roster and the role scope. Revoking branch consent removes branch access and returns the case to Platform officers. Platform account administration is an explicit privileged capability; executive/legal roles have no implicit access.

Statuses: `Open`, `Review`, `Info`, `Branch`, `Central`, `Wait`, `Exec`, `Mps`, `Call`, `Closed`. Platform approves categories before Branch/Central referrals and alone closes cases. Branch may return to Review or escalate to Central. Central chooses Exec/Mps or returns to Review. Info and Closed require a public reason; Call requires a phone. Closed files must be reopened by a student reply before another transition. Internal notes do not become student timeline events.

Case search uses a JSON request body so search text stays out of request URLs. `q` matches the title or tracking number (case insensitive, maximum 120 characters). Buckets are `all`, `active` (not closed), `waiting` (Info or Wait), and `closed`. Counts reflect the search, category and institution filters within the authenticated account’s scope. List items omit names, phone numbers, descriptions and sensitive reader IDs; the authorized detail endpoint supplies the complete staff view. Defaults: page 1, page size 20, maximum 100 per page.

## Correspondence, advocacy and indicators

| Method | Path | Body / result |
| --- | --- | --- |
| GET, POST | `/api/staff/complaints/{id}/correspondence` | Accessible sent-log records; POST fields below |
| PUT | `/api/staff/complaints/{id}/correspondence/{letterId}/reply` | `{ reply }` records response and timestamp |
| GET | `/api/staff/correspondence/overdue` | Accessible unanswered records past their deadline, max 200 |
| GET, POST | `/api/staff/advocacy` | Central list of accessible groups; create with `{ title, publicSummary, complaintIds }`, 1–100 accessible, approved cases |
| GET | `/api/staff/advocacy/{id}/export` | Central rechecks every member case and exports controlled category/status counts only |
| GET | `/api/staff/indicators` | Counts scoped to the staff user's visible cases |

Correspondence POST: `{ recipient, body, destination, deadline, shareIdentity, shareDocuments }`. Destinations are `Administration`, `Parliament`, `Mediator`; the latter two require Central. Identity/documents require the matching student consent. Every recorded letter receives the initiative disclaimer. This endpoint logs correspondence handled by staff; it does not send email, SMS or documents to external parties. Staff must review the body for identifying details and check current consent before actual dispatch. Deadlines are explicitly chosen follow-up dates rather than calculated statutory deadlines. The overdue query supplies the reminder queue.

Advocacy grouping stores an internal working title/summary. The export omits free text, student names, phones, source IDs, locations, tracking numbers and attachments to avoid copying identifying material into the output. A substantive narrative export needs a separate redaction and human approval workflow. Indicators report Closed as closed, not solved: closure can mean unresolved or out of scope.
