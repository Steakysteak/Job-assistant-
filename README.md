# Local Job Application Assistant

A private, local-first tool that turns hiring posts into reviewed job applications sent from **your own Gmail**.

Paste a post (or let the worker import LinkedIn job-alert emails from a Gmail label). The app pulls out the recipient email, role, company, location, work mode, experience and tech stack, and classifies the role as **Frontend / Full Stack / Backend / GenAI**. It then shows the matching template **exactly as you saved it**. Nothing is sent until you press *Send* and confirm.

- **No LLM or paid API:** deterministic local rules only.
- **No LinkedIn scraping:** only manual paste or your own mailbox (read-only).
- **Runs only on your machine** at `http://127.0.0.1:3000`. Data is in SQLite in `data/`.
- **Safety rails:** confirmation dialog, duplicate blocking, daily cap, cooldown, one attempt per opportunity, and an explicit flow for resolving uncertain sends.

## Quick start

Requirements: **Node.js 20.9+**, npm and git.

```bash
git clone <your-repo-url> local-job-assistant
cd local-job-assistant
npm ci
cp .env.example .env && chmod 600 .env
mkdir -p data credentials backups
npm run setup        # create the SQLite database and default rows
npm run dev          # → open http://127.0.0.1:3000
```

The dashboard opens with a **Finish setup** checklist that links to each step:

1. **Google OAuth values in `.env`**: follow [docs/GMAIL_SETUP.md](docs/GMAIL_SETUP.md) (about 10 minutes, free), then restart.
2. **Connect Gmail**: Settings → *Connect Gmail*.
3. **Write your four templates**: Settings → templates. Replace `{{REPLACE_ME}}`, `[YOUR NAME]` and `[ADD RESUME LINK]`. Send stays disabled while any remain.
4. *(Optional)* **Alert import**: enable it in Settings, reconnect Gmail, run `npm run worker`.

You can paste and analyze posts immediately. Only sending needs steps 1–3.

## Environment variables

| Variable | Required | Default | What it is |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | `file:../data/app.db` | SQLite path, relative to `prisma/`. |
| `GOOGLE_CLIENT_ID` | to send | — | OAuth client ID (Google Cloud → Google Auth Platform → Clients). |
| `GOOGLE_CLIENT_SECRET` | to send | — | OAuth client secret from the same client. Keep it private. |
| `GOOGLE_REDIRECT_URI` | to send | `http://127.0.0.1:3000/api/gmail/callback` | Must match the client's authorized redirect URI exactly. |
| `APP_BASE_URL` | recommended | `http://127.0.0.1:3000` | Address you open the app at. Use the same host as the redirect URI. |
| `APP_TIMEZONE` | no | machine zone | IANA zone (for example `Asia/Kolkata`) for the "sends per day" cap. |
| `GMAIL_INGESTION_ENABLED` | no | `false` | Initial alert-import state at first seed. Afterwards Settings controls it. |
| `GMAIL_TOKEN_PATH` | no | `credentials/gmail-token.json` | Where the OAuth token file is written (mode 600). |

Exact steps for getting the Google values are in [docs/GMAIL_SETUP.md](docs/GMAIL_SETUP.md).

## How you use it

| Page | What you do there |
| --- | --- |
| **Dashboard** `/` | See setup progress, status counters (click to filter History) and today's send budget. Work through **Needs your action**: resolve uncertain sends, choose categories, review details, send ready items, retry failures, ignore noise. Paste new posts. Monitor or pause alert intake. |
| **Review** `/opportunities/:id` | Correct extracted fields, pick one recipient (or split into one opportunity per email), pick the category, see the exact email and the list of anything blocking Send, then confirm and send. |
| **History** `/history` | Search by recipient, company or role; filter by status, category and date; see Gmail message IDs; export CSV. |
| **Settings** `/settings` | Edit templates, set the daily cap and cooldown, configure alert import (label query, interval), connect or disconnect Gmail, view worker health, back up the database. |

## Commands

```bash
npm run dev        # development server (127.0.0.1:3000)
npm run build      # production build
npm run start      # production server (127.0.0.1 only)
npm run worker     # optional Gmail alert importer (read-only, never sends)
npm run setup      # apply DB migrations + idempotent seed (safe to repeat)
npm run health     # check the web app + database (+ worker heartbeat)
npm run check      # lint + typecheck + tests (Gmail is mocked)
```

To run it 24/7 with systemd, and for backups, restore and updates, see [docs/LOCAL_RUN.md](docs/LOCAL_RUN.md).

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): HLD, LLD, data model, sequence and state diagrams, security model.
- [docs/GMAIL_SETUP.md](docs/GMAIL_SETUP.md): Google Cloud + OAuth setup, token expiry, troubleshooting.
- [docs/LOCAL_RUN.md](docs/LOCAL_RUN.md): local and production runs, systemd, health, backups.
- [docs/LINKEDIN_DISCOVERY.md](docs/LINKEDIN_DISCOVERY.md): what the app will and will not do with LinkedIn.

## Privacy

Everything stays on your PC. Git ignores `.env`, `credentials/`, `data/`, `backups/` and logs; never commit them. OAuth tokens are never sent to the browser or written to logs. The worker reads only messages matching your label query and never modifies your mailbox.
