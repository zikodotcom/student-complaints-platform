# Project brief: National Student Complaints Platform

**Arabic name:** المنصة الوطنية لمنظمة التجديد الطلابي (منصة شكايات الطلبة)
**Owner:** منظمة التجديد الطلابي, a Moroccan student organization acting as a legally registered association
**Status:** concept paper for discussion (December 2026) plus a clickable front-end prototype

**Source files (keep them next to this brief):**
- `3_-_الورقة__للقراءة_في_الهاتف_.md`: the concept paper. Its Arabic text is damaged by extraction and its diagrams are lost.
- `4_-_النموذج_التفاعلي.html`: the interactive prototype. It is the best source for exact Arabic UI wording.

## 0. Instructions for the agent

1. Read this brief and the prototype before writing code.
2. The goal is to turn the prototype into a real, secure web application. The prototype is a demonstration and must not be deployed as is.
3. Build in the phases of section 12. Stop after each phase for review.
4. Do not invent answers to the open questions in section 13. Ask.
5. Use only fake data in development, tests and screenshots.
6. All user-facing text is in clear Arabic, right to left. Reuse the prototype's wording.

## 1. Purpose

The current form collects student complaints and produces basic statistics, then stops. The platform replaces "collecting opinions" with "accompanying and advocating". Every complaint gets:

- a tracking number
- a first legal answer (is this a right, and what procedure applies?)
- a responsible person inside the organization
- follow-up with the competent body
- an outcome the student can see

Recurring problems become documented advocacy files, raised to the Ministry of Higher Education through members of parliament.

**Constraints to respect everywhere:**
- It is an unofficial civic initiative. It is not endorsed by the state and does not replace administrative or judicial procedures. Say so on the site and in every letter.
- The organization promises an answer and follow-up, **not** a result. It cannot force an administration to reply.
- It serves all students, members or not. Complaint data is never used for recruitment or election campaigns.
- Universities and the ministry are bodies the organization addresses, not platform partners.

## 2. Complaint categories

| Category (UI value) | Meaning | Examples | Usual competent body |
|---|---|---|---|
| بيداغوجي | Academic | late results, grading errors, grade appeals, crowded lecture halls | department, dean, university presidency |
| إداري | Administrative | registration, late certificates, file errors | student affairs office |
| اجتماعي | Social | grant, dormitory, meals, health cover | ONOUSC (المكتب الوطني للأعمال الجامعية الاجتماعية والثقافية) and its regional services |
| بنية تحتية | Infrastructure | rooms, labs, libraries, internet, accessibility | university presidency, institution |
| خدمات رقمية | Digital services | registration and results platforms, university accounts | university IT services |
| توجيه وإدماج | Guidance and employment | master's selection, internships, job integration | institution, guidance centers |
| حقوق وكرامة | Rights and dignity | discrimination, harassment, abuse of authority | listening unit, university mediator, courts |

## 3. Roles

| Role | Login | Sees | Does |
|---|---|---|---|
| Student | none, no email needed | own case only | files, tracks, replies, adds documents, objects to closure |
| Platform officer (مسؤول المنصة), inside the central struggle committee (لجنة النضال المركزية) | personal account | all cases | checks and approves the category, gives the legal qualification, refers, closes |
| Branch officer (مسؤول لجنة النضال في الفرع) | personal account | cases referred to own branch | verifies facts, contacts the local administration, escalates |
| Central committee head (مسؤول لجنة النضال المركزية) | personal account | cases beyond branch level | chooses the mechanism: letter, Mediator, MPs, executive committee |
| Executive committee (اللجنة التنفيذية) | to be decided | to be decided | decides advocacy files and struggle actions |
| Legal team (الفرع القانوني, proposed) | to be decided | to be decided | law students or lawyers helping with legal qualification |

Staff accounts are created by the organization. There is no open sign-up. An account is disabled as soon as the person's mission ends.

## 4. Six modules

1. **Student portal:** filing by institution and category, attachments, optional name and phone, consent choices.
2. **Triage and legal qualification (the core):** a team reads and answers every complaint. The system must never be a silent store.
3. **Tracking:** a number per complaint and a visible update at each step.
4. **Correspondence:** letter templates, a log of what was sent, reminders when a reply deadline passes.
5. **Inventory and advocacy files:** merge similar complaints, gather testimonies and photos, produce one file per general problem.
6. **Rights and procedures guide:** plain-language rights and deadlines (grade appeals, grant, housing, registration).

## 5. Student flows

### Filing (3 steps)
1. Category, university, institution. For حقوق وكرامة: a "sensitive case" flag (harassment or violence) and a separate consent for the local branch to see it.
2. Short title (max 80 characters), description (min 15 characters), optional documents or photos.
3. Contact choice (platform only, or platform and phone), optional name (with phone), consent to share identity with the administration, 6-digit secret code entered twice.

Then show a receipt with the tracking number.

### Tracking number and secret code
- The number is random, never sequential, formatted `XXXX-XXXX`, with no look-alike characters. The prototype alphabet is `ABCDEFGHJKMNPQRTUVWXY2346789`.
- The code is chosen by the student. Reject easy codes such as `123456` or `111111`.
- The number alone never opens a file.
- 5 wrong attempts lock the file for **15 minutes** (the prototype uses 30 seconds for demo purposes).
- Recovery is possible only through a phone number the student left. Otherwise they must file again, and must be warned before submitting.
- The tracking page does not show the student's name or phone and closes after inactivity.

### Follow-up
The student sees the current status, a dated timeline, and messages from the organization. They can reply and add documents. Replying to a closed file reopens it and sends it back to the platform officer.

## 6. Statuses

| Key | Label shown | Meaning | Set by |
|---|---|---|---|
| open | ملف مفتوح | registered | system |
| review | قيد المراجعة | category being checked | platform officer (on first opening) |
| info | نحتاج معطيات إضافية | something specific is missing | current owner |
| branch | لدى الفرع | followed by the branch | platform officer |
| central | لدى اللجنة المركزية | mechanism being studied | platform or branch officer |
| wait | في انتظار رد الجهة | sent, no answer yet | whoever sent the letter |
| exec | لدى اللجنة التنفيذية | advocacy file or action under decision | central head |
| mps | لدى البرلمانيين | handed over for advocacy | central head |
| call | انتظر اتصالا منا | the organization will phone (only if a number exists) | person in charge |
| closed | مغلق | solved, not solvable, or out of scope, with the reason | platform officer |

**Rules:**
- No referral to branch or central committee before the platform officer approves the category.
- A sensitive case cannot go to the branch without the student's consent.
- `info` and `closed` require a message to the student.
- A reply to `info` restores the previous status.
- Branch and central officers do not close cases. They return them to the platform officer.
- Every status change keeps history (who, what, when).
- Internal notes are never visible to students.

## 7. Legal tools and privacy

The references below are **as cited in the concept paper**. Have a lawyer confirm them against official texts before they appear in the product.

| Tool | Who uses it | Reply deadline | Basis cited |
|---|---|---|---|
| National complaints portal chikaya.ma | student, helped by the organization | 60 days max | Decree 2.17.265, art. 8 |
| Access to information request | a citizen | 20 working days, extendable once | Law 31.13, art. 16 |
| Parliamentary question | an MP, using the organization's file | 20 days | Constitution, art. 100 |

Students can also go directly to the Mediator institution (مؤسسة الوسيط).

**Data protection (Law 09.08):**
- No name or document goes to a university or MP without prior consent (art. 4).
- Declare the processing to the CNDP before launch.
- Collecting national ID numbers or sensitive data such as health requires prior authorization (art. 12). **Do not collect the national ID number.**
- Advocacy files contain no names.

## 8. Required safeguards

- One named person responsible for each file, with a deputy.
- Audit log of approvals, category changes and referrals, plus an access log.
- Sensitive cases visible to only 2 or 3 named people, never through the branch without consent.
- Permissions enforced on the server for every request and every attachment.
- Hashed passwords and secret codes, rate limiting, HTTPS, encrypted private file storage, backups.
- Strip photo metadata and check uploads (type, size, malware).
- Two-factor code by phone for staff (proposed).
- Security audit before launch.

## 9. What the prototype already does

A single HTML file in vanilla JavaScript. Data lives in `localStorage`.

It covers: the home page, 3-step filing, receipt, tracking with lockout, student replies and reopening, staff login, three staff dashboards (platform, branch, central), category approval, referrals, internal notes, undo, and light and dark modes.

**Demo data only:** staff `platform`, `branch`, `central` with password `demo2026`; case `T7K4-M9XQ` with code `274913`.

**Design to keep:** RTL, mobile first. Fonts: Dubai, with IBM Plex Sans Arabic and Readex Pro as fallbacks. Deep green `#17663b`, orange accent `#f39c12`, pale cream `#f6f2d3`, dark background `#0c2417`.

## 10. Gaps between prototype and paper

| Area | Gap |
|---|---|
| Backend | none: authentication, permissions and data are all in the browser |
| Attachments | only file names are saved |
| Branch scope | the branch account sees every branch case, not only its own institution's |
| Assignment | cases belong to a role, not to a named person with a deputy |
| Sensitive cases | no restriction to 2 or 3 people |
| Consent | one consent for the administration; nothing separate for MPs or the Mediator |
| Executive committee | a status exists, but no account or screen |
| Modules 4, 5, 6 | correspondence, advocacy files and rights guide are missing |
| Access | no code recovery, inactivity timeout or staff two-factor |
| Languages | Arabic only; the paper asks for Arabic, French and Amazigh |
| Indicators | no statistics |

## 11. Suggested technical direction

This is a suggestion, not a decision from the source files. Confirm before starting.

- Next.js with TypeScript, PostgreSQL, an ORM with migrations.
- Server-side sessions and role checks. Private object storage for attachments.
- Internationalization from day one, with RTL support.
- Responsive website first. A mobile app may come later.

**Core entities:** Case, StatusHistory, Message, InternalNote, Attachment, Consent, StaffUser, Branch, Institution, Assignment, Correspondence, AdvocacyFile, AuditLog.

## 12. Delivery phases

| Phase | Scope | Done when |
|---|---|---|
| 1. Foundation | schema, staff accounts, roles, audit log, i18n | tests prove each role sees only what it may |
| 2. Student side | filing, attachments, receipt, tracking, replies | a student completes the whole flow on a phone |
| 3. Case desk | dashboards, status rules, assignment, sensitive path | every rule in section 6 is tested |
| 4. Correspondence | templates, send log, deadline reminders | overdue replies are flagged |
| 5. Advocacy and guide | grouping, anonymized files, rights guide, indicators | an exported file contains no identity |
| 6. Launch readiness | security audit, legal review, CNDP formalities, French and Amazigh | all checks signed off |

**Success indicators:** share of complaints given a legal answer; share of letters answered; share of cases solved by category; advocacy files raised in parliament and answers received; number of institutions covered. Targets are not set yet.

## 13. Open questions

1. The paper's diagram of the **three complaint paths** is lost. Only "path C" survives in the text: verified, merged, anonymized complaints handed to MPs. What are paths A and B?
2. How many similar complaints trigger an advocacy file? The other proposed criteria are severity (health, safety, dignity, even one case), failure of local follow-up and letters, and verified documentation.
3. What access do the executive committee and legal team have?
4. Who are the 2 or 3 people for sensitive cases, and may the platform officer see them by default?
5. Where will data be hosted? Check the Law 09.08 rules if it is outside Morocco.
6. Complaints and photos may contain health information. Does that require CNDP prior authorization?
7. How will phone verification and code recovery work, and who pays for SMS?
8. How long are cases and attachments kept, and can a student request deletion?
9. What is the full list of institutions and branches? The prototype lists only 12 universities.
10. What are the budget, team and target launch date?

## 14. Other risks to plan for

| Risk | Response |
|---|---|
| Administration does not reply | use tools with legal deadlines, then move recurring cases to advocacy |
| Seen as a party political tool (MPs are mainly from the PJD, العدالة والتنمية) | open to all students, allow MPs from other parties, separate complaint data from organizational work |
| Mistaken for an official platform | organization name in the platform name, clear disclaimer, no official-looking branding |
| False complaints or photos | local branch verifies before any letter or file |
| Volunteer team overloaded | distribute local cases to branches, answer common cases from the guide |
