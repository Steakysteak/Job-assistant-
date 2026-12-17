# Running locally and 24/7

The app is two processes. Neither needs Docker or public hosting:

| Process | Command | Purpose |
| --- | --- | --- |
| **Web** | `npm run dev` (development) or `npm run start` (production build) | UI and API on `http://127.0.0.1:3000` only |
| **Worker** | `npm run worker` | Optional. Imports Gmail job-alert emails every N minutes. Never sends. |

## First-time setup

Requirements: **Node.js 20.9+** (`node -v`), npm and git. Linux, macOS and Windows (WSL) all work.

```bash
git clone <your-repo-url> local-job-assistant
cd local-job-assistant
npm ci                       # install exact dependency versions (also generates the Prisma client)
cp .env.example .env         # then edit it (docs/GMAIL_SETUP.md)
chmod 600 .env
mkdir -p data credentials backups
npm run setup                # create/upgrade the SQLite DB and seed default rows
npm run dev                  # open http://127.0.0.1:3000
```

Then follow the **Finish setup** checklist on the dashboard:

1. Add Google OAuth values to `.env` and restart.
2. Connect Gmail.
3. Replace the placeholders in all three templates (Settings → templates).
4. Optional: turn on alert import and start the worker.

## Daily use (production mode)

```bash
npm run build                # after every code update
npm run setup                # apply new migrations (safe to repeat)
npm run start                # web
npm run worker               # in a second terminal, only if alert import is on
```

Health check (exits non-zero if the web app or database is down):

```bash
npm run health
# or: curl -fsS http://127.0.0.1:3000/api/health
```

The response also reports `worker.isProcessRunning`. The worker writes a heartbeat every 30 seconds, and the dashboard flags it if the heartbeat stops.

## Run 24/7 with systemd (Linux)

1. Build once: `npm run build`.
2. Edit both files in `systemd/`: replace `/home/YOUR_USER/local-job-assistant` with your path, and `/usr/bin/npm` with the output of `which npm`.
3. Install them as user services:

```bash
mkdir -p ~/.config/systemd/user
cp systemd/local-job-assistant-web.service systemd/local-job-assistant-worker.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now local-job-assistant-web.service
systemctl --user enable --now local-job-assistant-worker.service   # only if alert import is on
loginctl enable-linger "$USER"   # keep services running after you log out / across reboots
```

Day-to-day commands:

```bash
systemctl --user status  local-job-assistant-web local-job-assistant-worker
systemctl --user restart local-job-assistant-web          # after `git pull && npm ci && npm run build`
systemctl --user stop    local-job-assistant-worker
journalctl --user -u local-job-assistant-web -f           # live logs
journalctl --user -u local-job-assistant-worker -f
```

Both services restart on failure. The web service runs `npm run setup` before every start, so migrations are applied automatically. The worker handles `SIGTERM` gracefully.

**The PC must stay on and online** for background polling. Sleep or hibernate pauses it. Polling resumes on wake, and nothing already imported is imported twice.

Without systemd (macOS/Windows), keep `npm run start` and `npm run worker` running in two terminals, or use a supervisor such as `pm2`:

```bash
npx pm2 start "npm run start" --name job-web
npx pm2 start "npm run worker" --name job-worker
```

## Backups and restore

- **Download a backup:** Settings → **Download database backup**. This is a consistent SQLite snapshot (`VACUUM INTO`), safe to take while the app runs. A copy is also kept in `backups/` (newest 10).
- **Export history:** History → **Export CSV** (respects filters), or Settings → **Export history as CSV**.
- **Restore:** stop both processes, move `data/app.db` aside, copy a backup to `data/app.db`, run `npm run setup`, then start again.
- Backups contain your application history. Store them privately.

## Updating

```bash
git pull
npm ci
npm run setup
npm run build
systemctl --user restart local-job-assistant-web local-job-assistant-worker   # if using systemd
```

## Quality checks

```bash
npm run check    # lint + typecheck + unit/integration tests (Gmail is mocked; no email is sent)
npm run build    # production build
```
