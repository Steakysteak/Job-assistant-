# Architecture: Local Job Application Assistant

This document has two parts:

- **High-Level Design (HLD):** what the system is, its parts and how they talk.
- **Low-Level Design (LLD):** modules, data model, key flows and the rules that keep sending safe.

Diagrams use Mermaid, which renders on GitHub, GitLab and in VS Code.

---

## 1. High-Level Design

### 1.1 Purpose and constraints

A **personal, local-first** tool that turns hiring posts into reviewed job applications sent from the user's own Gmail.

| Constraint | How it is met |
| --- | --- |
| No LLM / paid AI | Parsing and classification are deterministic TypeScript rules (`src/lib/parser`, `src/lib/classifier`). |
| Never auto-send | Only the review page can send, and only after a confirmation dialog. The worker has no send code path. |
| Exact template text | The saved subject/body is sent byte-for-byte, apart from MIME encoding and CRLF line endings. |
| No LinkedIn scraping | Intake is manual paste or the user's own Gmail (read-only). No LinkedIn requests are ever made. |
| Local only | Bound to `127.0.0.1`. A proxy rejects non-loopback `Host` headers. Data lives in SQLite on disk. |
| Secrets stay private | OAuth secret in `.env`, refresh token in `credentials/` (mode 600). Both are git-ignored and never sent to the browser. |

### 1.2 System context

```mermaid
flowchart LR
    user([You, in a browser<br/>http://127.0.0.1:3000])
    subgraph pc[Your PC]
        web[Next.js web app<br/>UI + API routes]
        worker[Background worker<br/>npm run worker]
        db[(SQLite<br/>data/app.db)]
        creds[[credentials/gmail-token.json<br/>.env]]
    end
    google[(Google OAuth +<br/>Gmail API)]

    user -- paste post, review, confirm send --> web
    web <--> db
    worker <--> db
    web -- OAuth consent, users.messages.send --> google
    worker -- users.messages.list/get<br/>read-only --> google
    web -. reads/writes .-> creds
    worker -. reads .-> creds
```

### 1.3 Containers

| Container | Tech | Responsibility |
| --- | --- | --- |
| **Web app** | Next.js 16 App Router, React 19, Tailwind | Dashboard, review, history and settings pages, plus JSON route handlers under `src/app/api`. |
| **Domain library** | TypeScript in `src/lib` | All business logic: parsing, classification, sending, settings, Gmail. Shared by web and worker. |
| **Worker** | Node.js via `tsx` (`src/worker`) | Every 30s: heartbeat, then polls ingestion sources when due. Creates `PENDING_REVIEW` opportunities only. |
| **Database** | SQLite through Prisma | Opportunities, send attempts, templates, settings, ingestion state. |
| **Google** | OAuth 2.0 + Gmail REST API | `gmail.send` for sending; `gmail.readonly` only when alert import is enabled. |

### 1.4 Main user journeys

1. **Manual post:** paste → analyze (local rules) → review/correct → preview the exact email → confirm → Gmail send → stored result.
2. **Alert import:** Gmail filter labels the LinkedIn alert → worker reads it → same parser/classifier → `PENDING_REVIEW` lead appears in the dashboard queue → journey 1 from "review".
3. **Uncertain send:** Gmail never confirms (network drop) → attempt stored as `UNKNOWN` → re-sending is blocked → the user checks Gmail Sent and clicks *It was sent* or *Not sent*.

### 1.5 Security model

| Threat | Control | Where |
| --- | --- | --- |
| Remote access | Server binds to `127.0.0.1` | `package.json` scripts, systemd |
| DNS rebinding | Proxy returns 421 unless `Host` is loopback | `src/proxy.ts` |
| CSRF on mutations | `Origin` host must equal `Host`, and both must be loopback | `src/lib/security/local-request.ts` |
| OAuth CSRF | Random `state` in an httpOnly cookie scoped to the callback path, single use | `api/gmail/connect`, `api/gmail/callback` |
| Header injection | CR/LF rejected in recipient/subject; Zod email validation | `src/lib/gmail/mime.ts` |
| Untrusted HTML in alerts | Converted to text (`html-to-text`), rendered as text only | `src/lib/gmail/message-text.ts` |
| CSV formula injection | Cells beginning `= + - @` are prefixed with `'` | `src/lib/opportunities/history-csv.ts` |
| Token leakage | Tokens only on disk (0600); status API returns booleans | `src/lib/gmail/token-store.ts`, `connection.ts` |
| Over-broad mailbox access | Query must use `label:` or `from:`+`subject:`; read-only scope | `src/lib/settings/settings-service.ts` |
| Accidental bulk email | Human confirm, daily cap, cooldown, duplicate guard, one attempt per opportunity | `src/lib/sending/*` |

---

## 2. Low-Level Design

### 2.1 Folder layout

```text
src/
├── app/                         # Next.js routes (thin: parse → call lib → respond)
│   ├── page.tsx                 # Dashboard
│   ├── opportunities/[id]/      # Review & send
│   ├── history/  settings/
│   └── api/                     # Route handlers (see 2.5)
├── components/                  # Presentational React components
│   ├── ui/                      # Badge, notice, stat card, section, text field
│   ├── dashboard/ review/ history/ settings/ worker/
├── hooks/                       # Client state + data loading per page/feature
├── types/api.ts                 # JSON shapes shared by client code
├── proxy.ts                     # Loopback Host guard (DNS rebinding)
├── lib/
│   ├── domain/enums.ts          # Categories, statuses, sources: single source of truth
│   ├── parser/                  # Emails, title, company, location, work mode, experience, technologies
│   ├── classifier/              # rules.ts (weights & patterns) + classify-role.ts (scoring)
│   ├── opportunities/           # Analyze/store, review edits, split, ignore, history, CSV, summary
│   ├── sending/                 # Preconditions, duplicates, limits, repository, orchestrator, resolve
│   ├── gmail/                   # OAuth, token store, MIME, send, error mapping, alert reader
│   ├── ingestion/               # Ingestion state, poll schedule, worker status
│   ├── settings/                # AppSetting key/value + settings service
│   ├── templates/               # Placeholder detection + template service
│   ├── dashboard/               # Overview aggregation + setup checklist
│   ├── review/send-readiness.ts # Client-side "why is Send disabled" list
│   ├── api-client/              # Browser fetch wrappers (never throw)
│   ├── http/route-helpers.ts    # CSRF rejection, JSON body parsing, errors
│   ├── security/ time/ retry/ backup/
│   └── db.ts                    # Prisma singleton
└── worker/
    ├── index.ts                 # Tick loop, heartbeat, graceful shutdown
    └── sources/                 # IngestionSource interface + Gmail alert adapter
```

Layering rule: **routes and hooks orchestrate, `lib` decides, components render.** Route handlers contain no business rules, and components contain no fetch calls.

### 2.2 Component diagram

```mermaid
flowchart TB
    subgraph Browser
        pages[Pages<br/>app/*/page.tsx] --> hooks[hooks/*]
        hooks --> apiClient[lib/api-client]
        pages --> components[components/*]
    end

    apiClient -- fetch JSON --> proxy[proxy.ts<br/>Host must be loopback]
    proxy --> routes[app/api/* route handlers]

    subgraph Server["Server (Node.js)"]
        routes --> helpers[http/route-helpers<br/>CSRF + Zod]
        routes --> opp[opportunities/*]
        routes --> sending[sending/*]
        routes --> settingsSvc[settings/* · templates/*]
        routes --> dash[dashboard/*]
        routes --> gmailConn[gmail/connection + oauth]
        opp --> analyze[analyze-post]
        analyze --> parser[parser/*]
        analyze --> classifier[classifier/*]
        sending --> gmailSend[gmail/send + mime]
        sending --> limits[send-limits · duplicate-check]
        gmailSend --> oauth[gmail/oauth + token-store]
    end

    subgraph Worker["Worker (Node.js)"]
        loop[worker/index.ts] --> source[sources/gmail-alert-source]
        source --> importer[import-alert-messages]
        importer --> reader[gmail/alert-reader]
        importer --> opp
        reader --> oauth
    end

    opp & sending & settingsSvc & dash --> prisma[(Prisma → SQLite)]
    source --> prisma
```

### 2.3 Data model

```mermaid
erDiagram
    Opportunity ||--o{ EmailSend : "has attempts"
    EmailTemplate ||--o{ EmailSend : "used by"

    Opportunity {
        string id PK
        string source "MANUAL | GMAIL_ALERT | OTHER_APPROVED"
        string sourceMessageId UK "Gmail message ID (dedupe)"
        string sourceThreadId
        string sourceReference "LinkedIn URL, opened manually"
        string rawText "untrusted original"
        string contentHash "sha256, manual-paste dedupe"
        string recipientEmail "must be one of allExtractedEmails"
        string allExtractedEmails "JSON array"
        string jobTitle
        string company
        string location
        string workMode
        string experience
        string technologies "JSON array"
        string category "FRONTEND | FULL_STACK | BACKEND | NEEDS_REVIEW"
        float classificationConfidence
        string classificationExplanation
        string matchedSignals "JSON array"
        string status "PENDING_REVIEW | NEEDS_REVIEW | READY | SENT | FAILED | IGNORED"
    }
    EmailSend {
        string id PK
        string opportunityId FK
        string recipientEmail
        string templateId FK
        string subjectSnapshot "exact text sent"
        string bodySnapshot "exact text sent"
        string status "PENDING | SENT | FAILED | UNKNOWN"
        string gmailMessageId
        string errorCode
        string errorMessageSafe
        datetime sentAt
    }
    EmailTemplate {
        string id PK
        string category UK
        string name
        string subject
        string body
        bool isActive
        bool isConfigured "no placeholders left"
    }
    AppSetting {
        string key PK "dailySendCap | sendCooldownSeconds | workerHeartbeatAt"
        string value
    }
    IngestionState {
        string id PK
        string source UK "GMAIL_ALERT"
        bool isEnabled
        bool isPaused
        int pollIntervalMinutes "5-60"
        string query "label:... (scoped)"
        datetime lastAttemptAt
        datetime lastSuccessfulPollAt
        datetime nextPollAt
        string lastErrorSafe
    }
```

Indexes: `Opportunity(status, createdAt)`, `(recipientEmail)`, `(category)`, `(contentHash)`, `(source, status)`; `EmailSend(status, createdAt)`, `(recipientEmail)`, `(opportunityId, status)`. All timestamps are stored in UTC and shown in local time.

### 2.4 Opportunity state machine

```mermaid
stateDiagram-v2
    [*] --> PENDING_REVIEW: analyze / import
    PENDING_REVIEW --> NEEDS_REVIEW: saved with category NEEDS_REVIEW
    NEEDS_REVIEW --> PENDING_REVIEW: category chosen, recipient missing
    PENDING_REVIEW --> READY: category + extracted recipient
    NEEDS_REVIEW --> READY: category + extracted recipient
    READY --> SENT: Gmail confirmed / user confirmed uncertain send
    READY --> FAILED: Gmail definitively refused
    FAILED --> READY: corrections saved / retry
    READY --> READY: send UNKNOWN (blocked until resolved)
    PENDING_REVIEW --> IGNORED: Ignore
    READY --> IGNORED: Ignore
    FAILED --> IGNORED: Ignore
    IGNORED --> PENDING_REVIEW: Restore (status re-derived)
    SENT --> [*]
```

The rule is `deriveReviewStatus` in `src/lib/opportunities/review-status.ts`. `SENT` and `IGNORED` are never overwritten by review edits.

### 2.5 API surface

| Method & path | Purpose | Service |
| --- | --- | --- |
| `GET /api/dashboard` | Checklist, counters, send budget, worker, action queues | `dashboard/dashboard-service` |
| `GET /api/health` | Liveness for scripts/systemd (503 if DB down) | inline |
| `POST /api/opportunities/analyze` | Parse + classify + store (dedupe by hash) | `opportunities/create-opportunity` |
| `GET /api/opportunities` | Recent opportunities | `opportunities/opportunity-summary` |
| `GET·PATCH /api/opportunities/:id` | Detail; save corrections | `opportunities/opportunity-service` |
| `POST·DELETE /api/opportunities/:id/ignore` | Ignore / restore | `opportunities/opportunity-service` |
| `POST /api/opportunities/:id/split` | One opportunity per extracted email | `opportunities/split-by-recipient` |
| `POST /api/opportunities/:id/send` | Guarded send (needs `confirmed: true`) | `sending/send-application` |
| `POST /api/sends/:id/resolve` | Record the outcome of an uncertain send | `sending/resolve-uncertain-send` |
| `GET /api/templates`, `PUT /api/templates/:id` | List / edit templates | `templates/template-service` |
| `GET·PUT /api/settings` | Limits + intake config | `settings/settings-service` |
| `GET /api/history[?format=csv]` | Filtered history / CSV export | `opportunities/history`, `history-csv` |
| `GET /api/gmail/status` · `POST /connect` · `GET /callback` · `POST /disconnect` | OAuth lifecycle | `gmail/connection`, `gmail/oauth` |
| `GET /api/worker/status` · `POST /pause` · `POST /resume` | Intake control | `ingestion/*` |
| `GET /api/backup` | SQLite snapshot download | `backup/database-backup` |

Every mutation goes through `rejectUntrustedMutation` (CSRF and loopback check) and a Zod schema.

### 2.6 Analyze flow

```mermaid
sequenceDiagram
    actor U as You
    participant UI as Dashboard
    participant API as POST /api/opportunities/analyze
    participant S as create-opportunity
    participant P as parser/*
    participant C as classifier
    participant DB as SQLite

    U->>UI: paste post, click Analyze
    UI->>API: { rawText }
    API->>API: CSRF check + Zod (20–50k chars)
    API->>S: analyzeAndStoreOpportunity(rawText)
    S->>DB: same contentHash already stored?
    alt duplicate paste
        DB-->>S: existing row
        S-->>UI: { opportunityId, isDuplicate: true }
    else new
        S->>P: extractEmails / extractJobDetails
        S->>C: classifyRole(text, title)
        S->>DB: create Opportunity (PENDING_REVIEW)
        S-->>UI: { opportunityId, isDuplicate: false }
    end
    UI->>U: open /opportunities/:id
```

### 2.7 Send flow (the critical path)

```mermaid
sequenceDiagram
    actor U as You
    participant R as Review page
    participant API as POST /send
    participant SA as send-application
    participant Repo as send-repository
    participant G as Gmail API
    participant DB as SQLite

    U->>R: Review and send → dialog → "Send through Gmail"
    R->>R: save corrections (PATCH) first
    R->>API: recipient, templateId, subject/body snapshot, confirmed: true
    API->>SA: sendApplication()
    SA->>DB: load opportunity + template
    SA->>SA: findSendBlocker: status, extracted recipient, category,<br/>active template, snapshot == saved, no placeholders, header safety
    SA->>DB: prior SENT/UNKNOWN sends to this recipient
    SA->>SA: duplicate? exact → 409 block · same recipient → 409 warning
    SA->>DB: sent today + last send
    SA->>SA: daily cap / cooldown → 429
    SA->>Repo: claimSendAttempt (tx: insert PENDING, count active ≤ 1)
    Repo->>DB: EmailSend PENDING with exact snapshots
    SA->>G: users.messages.send(raw) — once, never retried
    alt Gmail returns message ID
        SA->>DB: tx: EmailSend SENT + gmailMessageId, Opportunity SENT
        SA-->>R: 200 SENT
    else definite failure (4xx, auth, DNS)
        SA->>DB: tx: EmailSend FAILED, Opportunity FAILED
        SA-->>R: 502 + safe message
    else no confirmation (reset, timeout, 5xx)
        SA->>DB: EmailSend UNKNOWN (opportunity stays blocked)
        SA-->>R: 202 UNKNOWN → "check Gmail Sent"
    end
```

The invariants this flow guarantees:

1. Nothing is sent without `confirmed: true` from the dialog, and the preview text must still equal the saved template.
2. At most one `PENDING`/`SENT`/`UNKNOWN` attempt can exist per opportunity. This is enforced inside a SQLite transaction, so a double click cannot send twice.
3. `UNKNOWN` is never auto-retried. Only the user's *It was sent / Not sent* answer unblocks it.
4. The recipient must be one of the addresses printed in the post.

### 2.8 Worker and ingestion flow

```mermaid
sequenceDiagram
    participant W as worker/index.ts
    participant S as gmail-alert-source
    participant DB as SQLite
    participant I as import-alert-messages
    participant M as Gmail (read-only)

    loop every 30s until SIGTERM
        W->>DB: upsert workerHeartbeatAt
        W->>S: pollIfDue(now)
        S->>DB: IngestionState
        alt disabled, paused or nextPollAt in future
            S-->>W: skip
        else due
            S->>DB: lastAttemptAt, nextPollAt = now + interval
            S->>M: messages.list(q = configured label query) (paged, ≤100, retried 3x on transient errors)
            loop each message ID
                I->>DB: sourceMessageId already stored?
                alt known
                    I-->>I: skip (no fetch)
                else new
                    I->>M: messages.get(full)
                    I->>I: text/plain or HTML→text, LinkedIn URL
                    I->>DB: analyzeAndStoreOpportunity (PENDING_REVIEW)
                end
            end
            S->>DB: lastSuccessfulPollAt / lastErrorSafe
        end
    end
```

Extending intake: implement `IngestionSource` (`src/worker/sources/ingestion-source.ts`) for an approved source (official API, RSS, the user's own mailbox) and register it in `INGESTION_SOURCES`.

### 2.9 Classification algorithm

Implemented in `src/lib/classifier/classify-role.ts`. All weights and patterns live in `src/lib/classifier/rules.ts`.

```mermaid
flowchart LR
    T[title + post text] --> N[normalize<br/>NFKC, dashes, spaces]
    N --> D[detect technologies<br/>TECHNOLOGY_RULES]
    N --> FE[FRONTEND score<br/>title 6 + 1 per FE skill]
    N --> BE[BACKEND score<br/>title 6 + 1 per BE skill]
    N --> FS[FULL_STACK score<br/>title 6 · MERN/MEAN/MEVN 8 · FE+BE combo 3]
    D --> FE & BE & FS
    FE & BE & FS --> R{best ≥ 2 and<br/>best − second ≥ 2?}
    R -- yes --> OK[category, confidence = best / best+second+2, signals]
    R -- no --> NR[NEEDS_REVIEW, confidence 0]
```

Word-level false positives are avoided on purpose: "Go ahead", "I mean", "express interest" and "rest" never count as technologies or stacks.

### 2.10 Frontend structure

- **Pages** (`src/app/**/page.tsx`) compose components and call one feature hook.
- **Hooks** (`src/hooks`) hold state, loading and actions: `useDashboard` (auto-refresh every 30s), `useOpportunityReview`, `useSendApplication`, `useHistory`, `useTemplateEditor`, `useSettingsForm`, `useConnectionStatus`, `useActionRunner` (a generic "busy + feedback" wrapper).
- **API client** (`src/lib/api-client`) returns `{ ok, data | error }` and never throws, so components never need try/catch.
- **Components** stay presentational. The dashboard has a setup checklist, status cards (each links to filtered History), an action queue (resolve uncertain sends, choose category, review, send, retry, ignore), the paste box, and sending/intake health panels.

### 2.11 Testing strategy

| Layer | File | What it proves |
| --- | --- | --- |
| Parser | `tests/parser.test.ts` | Spec fixture fields, multi/no/invalid emails, labels, work modes, conservative company |
| Classifier | `tests/classifier.test.ts` | FE/BE/FS, MERN sample, ambiguous → review, English-word false positives |
| Gmail safety | `tests/gmail-safety.test.ts` | Header injection, MIME/base64url, placeholders, failure mapping, HTML sanitizing, CSRF |
| Rules | `tests/send-rules.test.ts` | Duplicates, cap/cooldown, time-zone day start, status derivation, send blockers, checklist, CSV |
| Worker | `tests/worker.test.ts` | Pause/resume/due logic, heartbeat, bounded retries, duplicate-message import |
| Integration | `tests/send-application.test.ts` | Full send route with mocked Prisma + Gmail: success, every refusal, FAILED vs UNKNOWN |

No test sends real email.
