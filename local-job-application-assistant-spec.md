# Local Job Application Assistant — Build Specification

> **Instructions for the coding agent:** Build this application end-to-end without asking the user questions. Treat this document as the source of truth. Make sensible engineering decisions where implementation details are unspecified. Do not stop after scaffolding: implement, test, document, and provide exact run instructions.

## 1. Product objective

Build a local-first application that helps the user process hiring posts and send one of three predefined, generic job-application emails from the user's Gmail account.

The application must:
1. Accept pasted LinkedIn post text.
2. Extract all email addresses, job title, company, location, experience requirement, and technology keywords where available.
3. Classify the opportunity into exactly one of:
   - `FRONTEND`
   - `FULL_STACK`
   - `BACKEND`
   - `NEEDS_REVIEW` (when ambiguous or insufficient evidence)
4. Select the matching user-configured email template.
5. Show a review screen before sending.
6. Send the selected, unmodified template through Gmail API after explicit user confirmation.
7. Record every processed post and send attempt in a local SQLite database.
8. Detect duplicate recipient/opportunity combinations and warn or block accidental duplicate sends.
9. Run continuously on the user's own PC for optional background ingestion of relevant LinkedIn notification/job-alert emails from Gmail.
10. Never scrape LinkedIn pages, automate LinkedIn browser interactions, or bypass LinkedIn access controls.

The app is a personal productivity tool. It is not a bulk email platform.

## 2. Fixed product decisions (do not ask the user)

- **Framework:** Next.js App Router, TypeScript.
- **Runtime:** Node.js LTS.
- **UI:** React + Tailwind CSS.
- **Database:** SQLite using Prisma ORM.
- **Email:** Official Gmail API using Google OAuth 2.0.
- **Parsing/classification:** Deterministic local TypeScript rules; no LLM or paid AI API.
- **Hosting:** Local machine only, initially `http://localhost:3000`.
- **Background processing:** A separate local Node.js worker process in the same repository, managed by a system service (systemd on Linux) or documented equivalent.
- **Default send policy:** Always require a human to click Send. Never send automatically.
- **Templates:** Stored locally in the database and editable in Settings.
- **Timezone:** Use the machine's local timezone for display; store timestamps in UTC.
- **Currency/cost:** No paid service required. Google account/API quotas and Gmail sending limits still apply.
- **No public deployment** and no externally accessible network listener by default.

## 3. Important LinkedIn discovery constraint

Do **not** implement a LinkedIn scraper.

LinkedIn's User Agreement prohibits scraping/copying its services and unauthorized automated access. LinkedIn's help documentation also warns that third-party crawlers, bots, extensions, and automation can lead to account restrictions. Official API access is permission-scoped and may require approval; do not assume that post-search/feed access is available to an ordinary developer application.

References:
- LinkedIn User Agreement: https://www.linkedin.com/legal/user-agreement
- LinkedIn prohibited software and extensions: https://www.linkedin.com/help/linkedin/answer/a1341387/prohibited-software-and-extensions
- LinkedIn API Terms: https://developer.linkedin.com/legal
- LinkedIn API access overview: https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access

### Permitted/safer discovery design

Implement a pluggable ingestion system. Initial sources:
1. **Manual paste:** user pastes a post into the app.
2. **Gmail notification ingestion (optional):** the user may enable relevant LinkedIn job-alert/notification emails in LinkedIn settings and receive them in Gmail. A local worker periodically checks Gmail for matching messages using Gmail API read-only access. Only process content actually delivered to the user's mailbox.
3. **Manual email forwarding:** user can forward a relevant alert to their own Gmail account or a configured label, then the worker processes that message.
4. **Future approved sources:** allow future adapters for sources with an official API, RSS feed, or explicit permission. Do not implement unsupported LinkedIn endpoints.

Gmail alert emails may not contain the full original post or a recruiter email address. Treat missing fields as missing; never invent them. Provide a button to open the original LinkedIn URL manually if present in the notification.

### Background ingestion safeguards

- Gmail polling default: every 5 minutes; configurable from 5 to 60 minutes.
- Search only a configurable Gmail label or narrowly scoped query, not the entire mailbox.
- Prefer a dedicated label such as `Job-Leads/To-Process`.
- Process only messages after a configurable start date or those with the dedicated label.
- Store Gmail message ID and thread ID to avoid reprocessing.
- Do not mark messages as read, archive, delete, or modify labels unless the user explicitly enables a separate setting. Default is read-only.
- Do not send emails from the background worker.
- Newly ingested opportunities must enter `PENDING_REVIEW`.
- Provide pause/resume for the worker and show last poll time, next poll time, and last error.
- Use bounded retries with exponential backoff for transient Gmail/API errors.
- Never log OAuth tokens, message bodies, or full email addresses unnecessarily.

## 4. Main user workflow

### A. Manual post processing
1. User opens dashboard.
2. User pastes full post text into a large text area.
3. User clicks **Analyze post**.
4. Server extracts structured data and classification.
5. UI displays:
   - Recipient email(s)
   - Job title
   - Company
   - Location
   - Experience requirement
   - Detected technologies
   - Classification and confidence/reason
   - Selected template
   - Any warnings
6. If multiple emails are found, user must select one recipient or choose to create separate opportunities. Never send to all extracted addresses by default.
7. If no email is found, show a clear error and do not enable Send.
8. If classification is `NEEDS_REVIEW`, require manual category selection.
9. User can correct extracted fields and category.
10. User clicks **Send application**.
11. Show a final confirmation dialog with recipient, subject, template name, and a clear statement that the template body will be sent exactly as saved.
12. On confirmation, send through Gmail API.
13. Show success/failure and persist the result.

### B. Gmail alert processing
1. Worker checks configured label/query.
2. Worker fetches eligible new messages.
3. Worker extracts text/plain or sanitized text from text/html.
4. Worker runs the same parser/classifier as manual processing.
5. Worker creates a pending opportunity; it never sends.
6. Dashboard shows a badge/count for new leads.
7. User reviews and sends manually.

### C. Duplicate prevention
Use a normalized key based on recipient email + normalized company + normalized job title. Also retain source message ID and a content hash.
- Exact previously sent recipient + same opportunity: block send by default.
- Same recipient but different role/company: warn, allow after confirmation.
- Duplicate source email/message: do not create a second lead.
- Provide a visible **View existing application** action.

## 5. Classification rules

Implement deterministic scoring, not a single substring check.

### Categories and example signals

**FRONTEND**
- Titles: Frontend Engineer, Frontend Developer, UI Engineer, React Developer, Angular Developer, Vue Developer.
- Skills: React, Angular, Vue, Next.js, HTML, CSS, JavaScript, TypeScript, Tailwind, UI development.
- Explicit frontend title is a strong signal.

**BACKEND**
- Titles: Backend Engineer, Backend Developer, API Developer, Node.js Backend Engineer, Java Backend Developer, Python Backend Developer.
- Skills: Node.js, Express, NestJS, Java, Spring Boot, Python, Django, FastAPI, Go, REST APIs, GraphQL, databases, microservices.
- Backend-only title is a strong signal.

**FULL_STACK**
- Titles: Full Stack Engineer/Developer, MERN Developer, MEAN Developer, Fullstack.
- Skills: combinations of frontend and backend technologies, e.g. React + Node, Angular + Java, Vue + Django.
- Explicit Full Stack/MERN/MEAN title is a strong signal.
- Do not classify a role as Full Stack solely because the post mentions both frontend and backend in a generic company description.

### Scoring requirements
- Normalize case, punctuation, Unicode dashes, and whitespace.
- Give explicit role-title matches more weight than skill mentions.
- Give framework/stack combinations supporting evidence.
- Return category, numeric confidence 0–1, matched signals, and explanation.
- If top two category scores are too close (default margin < 2 points), classify as `NEEDS_REVIEW`.
- If no meaningful evidence exists, classify as `NEEDS_REVIEW`.
- Make scoring weights centralized and documented in `src/lib/classifier/rules.ts`.
- Include unit tests for ambiguous cases.

### Example supplied post
For a post titled **“Senior Developer – MERN Stack”** with MongoDB, Express, React, Node, JavaScript and TypeScript:
- Category: `FULL_STACK`
- Role title: `Senior Developer`
- Stack: `MERN`
- Recipient: extract `thamizharasi@taglynk.com`
- Company: `Taglynk` (only if supported by the post text)
- Location: `Gurugram`
- Experience: `6+ years`
- Never infer that this is a frontend or backend-only role.

## 6. Email templates

Create exactly three default template records:
- `FRONTEND`
- `FULL_STACK`
- `BACKEND`

The user has not supplied the actual template text yet. Therefore:
- Seed clearly marked editable placeholder templates, not fabricated claims about the user's experience.
- On first launch, Settings must require the user to replace placeholders before sending.
- The Send button must remain disabled for a template containing unresolved placeholders such as `{{REPLACE_ME}}`, `[YOUR NAME]`, or `[ADD RESUME LINK]`.
- Allow editing template name, subject, and body.
- Store templates in SQLite.
- Do not rewrite, personalize, paraphrase, or append content at send time.
- Send the exact saved subject/body, apart from required MIME encoding and newline normalization.
- Do not automatically attach a resume. Add an optional, disabled-by-default attachment setting only if straightforward; require the user to select a local file and confirm it.
- Support plain-text and HTML-safe rendering. Plain text is the canonical saved body.

Template variables should be avoided by default because the user's stated requirement is a generic email without modification. If variables are later supported, make them explicitly opt-in and show the fully rendered email before sending.

## 7. Gmail OAuth and API

Use Google's official Gmail API and OAuth 2.0.

### Required setup documentation
Create `docs/GMAIL_SETUP.md` with exact current Google Cloud Console steps:
1. Create/select a Google Cloud project.
2. Enable Gmail API.
3. Configure OAuth consent screen / Google Auth Platform as applicable.
4. Add the user's Gmail address as a test user if the app remains in Testing.
5. Create OAuth client credentials appropriate for a local installed application, or use a secure local web-app OAuth redirect flow if that is the chosen implementation.
6. Configure redirect URI exactly as used by the app.
7. Download client credentials into a private local config directory.
8. Add credentials and token files to `.gitignore`.
9. Connect Gmail from Settings.
10. Explain OAuth token refresh and revocation.

### OAuth scopes
Request the minimum scopes:
- `https://www.googleapis.com/auth/gmail.send` for sending.
- `https://www.googleapis.com/auth/gmail.readonly` only when the user enables Gmail notification ingestion.

Do not request full mailbox access or modify scopes without necessity. Explain that Gmail restricted/sensitive scope verification requirements can depend on deployment and app status. For a private local personal-use app, follow Google's current testing and consent requirements; do not promise that every OAuth configuration will work without verification.

### Sending implementation
- Use official Gmail API `users.messages.send`.
- Construct RFC 2822/MIME message correctly.
- Base64url encode message bytes.
- Set `To`, `Subject`, `MIME-Version`, `Content-Type`.
- Validate recipient email.
- Prevent header injection: reject CR/LF in recipient/subject fields.
- Never put access tokens in browser code.
- Never send from client-side React.
- Add a configurable per-day safety cap (default 15 sends/day) even if Gmail permits more.
- Add a short cooldown between sends (default 30 seconds).
- Record Gmail API response message ID and timestamp.
- Handle revoked/expired credentials with a reconnect prompt.
- Never retry a send blindly if the result is uncertain; first check the send record/state to avoid duplicates.

## 8. Data model

Use Prisma + SQLite. Create migrations and seed data.

Suggested models:

### `EmailTemplate`
- `id`
- `category` (enum/string)
- `name`
- `subject`
- `body`
- `isActive`
- `isConfigured`
- `createdAt`
- `updatedAt`

### `Opportunity`
- `id`
- `source` (`MANUAL`, `GMAIL_ALERT`, `OTHER_APPROVED`)
- `sourceReference` (nullable URL or Gmail message ID)
- `sourceMessageId` (nullable, unique where applicable)
- `rawText`
- `contentHash`
- `recipientEmail` (nullable until selected)
- `allExtractedEmails` (JSON)
- `jobTitle`
- `company`
- `location`
- `experience`
- `technologies` (JSON)
- `category`
- `classificationConfidence`
- `classificationExplanation`
- `status` (`PENDING_REVIEW`, `READY`, `SENT`, `FAILED`, `IGNORED`, `NEEDS_REVIEW`)
- `createdAt`
- `updatedAt`

### `EmailSend`
- `id`
- `opportunityId`
- `recipientEmail`
- `templateId`
- `subjectSnapshot`
- `bodySnapshot`
- `status` (`PENDING`, `SENT`, `FAILED`, `UNKNOWN`)
- `gmailMessageId` (nullable)
- `errorCode` (nullable)
- `errorMessageSafe` (nullable)
- `sentAt` (nullable)
- `createdAt`

### `AppSetting`
- `key` (unique)
- `value` (JSON/string)
- `updatedAt`

### `IngestionState`
- `id`
- `source`
- `lastSuccessfulPollAt`
- `lastAttemptAt`
- `lastErrorSafe`
- `isEnabled`
- `pollIntervalMinutes`
- `updatedAt`

Use indexes for status, createdAt, recipientEmail, category, and sourceMessageId. Use transactions around state transitions and send-record creation.

## 9. Pages and UI requirements

### Dashboard `/`
- Summary cards: Pending review, Ready to send, Sent, Failed.
- Large paste-post textarea.
- Analyze button.
- Recent opportunities table.
- Background worker status panel.
- Gmail connection status.

### Review `/opportunities/[id]`
- Editable extracted fields.
- Original post text in collapsible panel.
- Classification explanation and matched signals.
- Recipient selector if multiple emails.
- Template selector (default category template).
- Email preview with exact subject and body.
- Send button and confirmation modal.
- Duplicate warning.

### History `/history`
- Search/filter by recipient, company, role, category, status, date.
- Show send timestamp and Gmail message ID.
- Re-open opportunity details.
- Export CSV.

### Settings `/settings`
- Gmail connect/disconnect status.
- Template editor for all three categories.
- Gmail alert ingestion toggle.
- Gmail label/query configuration.
- Poll interval.
- Daily send cap and cooldown.
- Data export and local database backup.
- Clear explanation of where secrets are stored.

### UI quality
- Responsive desktop-first layout.
- Clear loading, empty, success, and error states.
- Accessible labels and keyboard navigation.
- No fake/demo buttons.
- Never show Send as enabled when prerequisites are missing.
- Use a confirmation dialog for destructive actions.

## 10. API routes

Use Next.js Route Handlers under `src/app/api`.

Suggested endpoints:
- `POST /api/opportunities/analyze` — parse and classify pasted post; create opportunity.
- `GET /api/opportunities` — list/filter opportunities.
- `GET /api/opportunities/[id]` — retrieve one opportunity.
- `PATCH /api/opportunities/[id]` — update corrected fields/category.
- `POST /api/opportunities/[id]/send` — validate and send after explicit UI confirmation.
- `GET /api/templates` — list templates.
- `PUT /api/templates/[id]` — update template.
- `GET /api/gmail/status` — connection status, never tokens.
- `POST /api/gmail/connect` — begin OAuth.
- `GET /api/gmail/callback` — OAuth callback.
- `POST /api/gmail/disconnect` — revoke/delete local credentials as appropriate.
- `GET /api/history` — send history.
- `GET /api/worker/status` — worker health/status.
- `POST /api/worker/pause` and `/api/worker/resume` — control ingestion.
- `GET /api/settings` and `PUT /api/settings` — settings.

Validate all inputs with Zod. Keep shared business logic in `src/lib`, not duplicated in route handlers.

## 11. Suggested repository layout

```text
local-job-assistant/
├── src/
│   ├── app/
│   │   ├── page.tsx
│   │   ├── opportunities/[id]/page.tsx
│   │   ├── history/page.tsx
│   │   ├── settings/page.tsx
│   │   └── api/...
│   ├── components/
│   ├── lib/
│   │   ├── parser/
│   │   │   ├── extract-email.ts
│   │   │   ├── extract-job-details.ts
│   │   │   └── normalize-text.ts
│   │   ├── classifier/
│   │   │   ├── classify-role.ts
│   │   │   └── rules.ts
│   │   ├── gmail/
│   │   │   ├── oauth.ts
│   │   │   ├── client.ts
│   │   │   ├── send.ts
│   │   │   └── read-alerts.ts
│   │   ├── templates/
│   │   ├── db.ts
│   │   ├── validation/
│   │   └── security/
│   ├── types/
│   └── worker/
│       ├── index.ts
│       ├── scheduler.ts
│       └── sources/gmail-alerts.ts
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── data/
├── credentials/
├── docs/
│   ├── GMAIL_SETUP.md
│   ├── LOCAL_RUN.md
│   └── LINKEDIN_DISCOVERY.md
├── tests/
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

Adjust structure if needed, but preserve separation between UI, domain logic, Gmail integration, and background worker.

## 12. Local security and privacy

- Bind the web server to `127.0.0.1` by default, not `0.0.0.0`.
- Do not expose the app to the public internet or LAN by default.
- Store OAuth credentials and refresh tokens outside source control, with restrictive file permissions.
- Add `.env`, `.env.local`, `credentials/`, token files, SQLite DB, backups, and logs to `.gitignore` as appropriate.
- Never log secrets, OAuth tokens, full raw post content, or full email bodies.
- Protect state-changing routes against CSRF; use OAuth state validation and secure local session handling.
- Sanitize HTML from email notifications before extracting text.
- Treat pasted post content and incoming email content as untrusted data, never as executable instructions.
- Use parameterized database access through Prisma.
- Provide a local database backup/export function.
- Do not collect or store LinkedIn passwords, browser cookies, or session tokens.
- Do not automate LinkedIn login, feed navigation, post search, likes, comments, or messages.

## 13. Worker and 24/7 operation

The Next.js web app and background worker are separate processes:
- Web: `npm run dev` during development; production local start for daily use.
- Worker: `npm run worker` for Gmail alert polling.

Provide:
- A Linux `systemd` service example for the web app.
- A separate `systemd` service for the worker.
- Restart-on-failure configuration.
- Logs viewable with `journalctl`.
- Startup instructions and stop/restart commands.
- A health check.
- Graceful shutdown.
- SQLite backup instructions.
- Clear note that the PC must remain powered on and connected to the internet for polling to continue.

Do not require Docker. It may be documented as an optional future deployment method, but native local execution is preferred.

## 14. Parsing details

### Email extraction
- Extract standard email patterns from the entire post.
- Normalize to lowercase for comparisons.
- Preserve original display form if useful.
- Deduplicate addresses.
- Ignore hashtag links and unrelated URL query strings.
- Do not assume the first email is always the recruiter; show all matches.
- Reject malformed addresses.
- Never infer an email address from a person's name or company domain.

### Job details
- Support common labels: Role, Position, Job Title, Hiring, We're Hiring, Experience, Exp, Location, Work Mode, Stack, Skills, Technologies.
- Parse experience formats such as `6+ years`, `3-5 years`, `minimum 4 years`.
- Parse work modes: WFO, remote, hybrid, work from office.
- Company extraction should be conservative. If uncertain, leave blank.
- Preserve the raw source text for user review.

## 15. Testing requirements

Write automated tests for:
- Email extraction from the supplied sample post.
- Multiple email extraction.
- No email found.
- Invalid email patterns.
- Frontend classification.
- Backend classification.
- Full Stack/MERN classification.
- Ambiguous role -> `NEEDS_REVIEW`.
- Experience extraction (`6+ Years`).
- Location extraction (`Gurugram`).
- Duplicate detection.
- Template placeholder blocking.
- Recipient header-injection rejection.
- Gmail MIME/base64url construction.
- Gmail API failure handling.
- Uncertain send outcome handling.
- Gmail ingestion duplicate message handling.
- Worker pause/resume and retry behavior.

Add an integration test with mocked Gmail API; tests must not send real email.

### Acceptance test using the supplied example post
Use this exact test fixture in tests (do not hardcode its recipient into production logic):
- Text includes “Senior Developer – MERN Stack”.
- Email: `thamizharasi@taglynk.com`.
- Company: Taglynk.
- Location: Gurugram.
- Experience: 6+ Years.
- Skills: MongoDB, Express.js, React.js, Node.js, JavaScript, TypeScript, REST APIs, Docker, AWS/Azure, Nginx.
Expected classification: `FULL_STACK`.
Expected behavior: select Full Stack template, show preview, require user confirmation, then send.

## 16. Build order

Implement in this order, completing and testing each stage:

1. Inspect environment and create Next.js TypeScript project.
2. Configure Tailwind, linting, formatting, and test framework.
3. Create Prisma schema, SQLite setup, migrations, and seed script.
4. Implement parser and classifier as pure functions with tests.
5. Build dashboard and opportunity review UI using local fixture data.
6. Implement template management and placeholder validation.
7. Implement Gmail OAuth and connection status.
8. Implement Gmail send flow with explicit confirmation and mocked tests.
9. Implement history, duplicate prevention, and CSV export.
10. Implement optional Gmail alert ingestion worker.
11. Add worker status/pause/resume UI.
12. Add systemd service files and local run docs.
13. Run lint, typecheck, unit tests, integration tests, and production build.
14. Fix all errors; do not leave TODOs for core functionality.
15. Provide a concise final report with implemented features, test results, exact Google setup steps, and exact commands to run.

## 17. Environment variables

Create `.env.example` with placeholders only, such as:

```env
DATABASE_URL="file:./data/app.db"
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_REDIRECT_URI="http://127.0.0.1:3000/api/gmail/callback"
APP_BASE_URL="http://127.0.0.1:3000"
APP_TIMEZONE="Asia/Kolkata"
GMAIL_INGESTION_ENABLED="false"
```

Do not commit actual credentials. Verify the chosen OAuth client type and redirect URI are compatible with Google's current OAuth configuration. If the selected flow needs a different redirect URI, update both the code and setup guide consistently.

## 18. Definition of done

The project is complete only when:
- It starts locally with documented commands.
- User can paste the sample post and see the correct extracted data.
- It classifies the sample as Full Stack.
- User can configure all three templates.
- It refuses to send while a template still has placeholders.
- Gmail can be connected through OAuth.
- User can send a test application after reviewing and confirming.
- Sent email is visible in Gmail Sent.
- Application history persists after restart.
- Duplicate protection works.
- Optional Gmail alert ingestion works without LinkedIn scraping.
- Worker can run continuously and recover after restart.
- No LinkedIn scraper, browser automation, credential harvesting, or bypass logic exists.
- Lint, typecheck, tests, and production build pass.
- README and setup docs are complete.

## 19. Final instruction to the coding agent

Do not ask the user questions. Make the decisions above. If a real Google credential, OAuth consent, or template text is required, implement the complete feature and provide a clearly labeled setup screen/instructions for the user to supply it. Do not fabricate credentials or email-template content. Do not claim Gmail is connected or that an email was sent until the actual Google API confirms it.

Prioritize a reliable, secure, usable local application over unnecessary abstractions.
