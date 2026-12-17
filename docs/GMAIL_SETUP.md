# Gmail setup (Google OAuth)

You need this only to **send** applications, or to **import job-alert emails**. Analyzing and reviewing posts works without it.

It takes about 10 minutes. You will create a free Google Cloud project, turn on the Gmail API, create an OAuth client, and paste two values into `.env`.

> The OAuth exchange runs on the local Next.js server. Tokens never reach browser code and are stored in `credentials/gmail-token.json` with owner-only permissions.

---

## 1. Create a Google Cloud project

1. Open <https://console.cloud.google.com/> and sign in with the Gmail account you will send from.
2. Use the project picker at the top → **New project**. Name it, for example, `local-job-assistant`. Create it and select it.

## 2. Enable the Gmail API

1. Menu → **APIs & Services → Library**.
2. Search **Gmail API** → open it → **Enable**.

## 3. Configure the consent screen (Google Auth Platform)

Menu → **Google Auth Platform**. On older projects this is **APIs & Services → OAuth consent screen**. If asked, click **Get started**.

1. **Branding**: App name `Local Job Assistant`. Set the user support email and the developer contact email to your own address. Save.
2. **Audience**:
   - User type **External** for a personal `@gmail.com` account. A Google Workspace account can use **Internal**, which skips the test-user list.
   - Leave publishing status as **Testing**.
   - Under **Test users** → **Add users** → add the Gmail address you will connect. Only listed test users can sign in while the app is in Testing.
3. **Data Access** → **Add or remove scopes** → paste the following into *Manually add scopes*:
   - `https://www.googleapis.com/auth/gmail.send` (required: send only)
   - `https://www.googleapis.com/auth/gmail.readonly` (only if you will use alert import)

   Click **Update**, then **Save**. Do not add any broader Gmail scope.

## 4. Create the OAuth client

1. **Google Auth Platform → Clients → Create client**.
2. Application type: **Web application**. Name: `local-job-assistant`.
3. **Authorized redirect URIs** → **Add URI** → enter exactly:

   ```text
   http://127.0.0.1:3000/api/gmail/callback
   ```

   Google allows plain `http` for loopback addresses. You do not need any authorized JavaScript origins.
4. Click **Create**. Copy the **Client ID** and **Client secret** (you can also download the JSON). Keep the secret private.

## 5. Fill in `.env`

```bash
cp .env.example .env      # if you have not done this yet
chmod 600 .env            # only you can read it
```

Edit `.env`:

```env
GOOGLE_CLIENT_ID="1234567890-abc...apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="GOCSPX-..."
GOOGLE_REDIRECT_URI="http://127.0.0.1:3000/api/gmail/callback"
APP_BASE_URL="http://127.0.0.1:3000"
```

| Variable | What to put | Where it comes from |
| --- | --- | --- |
| `GOOGLE_CLIENT_ID` | The client ID, ending in `.apps.googleusercontent.com` | Step 4 |
| `GOOGLE_CLIENT_SECRET` | The client secret, starting with `GOCSPX-` | Step 4 |
| `GOOGLE_REDIRECT_URI` | Exactly the URI you added in step 4 | Step 4 |
| `APP_BASE_URL` | The address you open the app at, using the **same host** as the redirect URI | Your choice |
| `GMAIL_TOKEN_PATH` | Optional. Where the token file is stored | Default `credentials/gmail-token.json` |

If you change the port or host, change the redirect URI in Google Cloud **and** in `.env`, so that both match character for character.

Restart the app after editing `.env`.

## 6. Connect Gmail in the app

1. Open **<http://127.0.0.1:3000/settings>**. Use `127.0.0.1`, not `localhost`: the OAuth state cookie is tied to the host.
2. The **Gmail connection** card should show *OAuth credentials: Configured*. Click **Connect Gmail**.
3. Sign in as the test user. Google shows *"Google hasn't verified this app"*: click **Continue**. This is expected for your own Testing-mode app.
4. Approve the permissions. You are returned to Settings with *Gmail is connected*.

The dashboard's setup checklist now shows Gmail as done.

### Turning on alert import later

1. Settings → tick **Import job-alert emails from Gmail** and **Save settings**.
2. Click **Reconnect Gmail** so Google adds the read-only permission. Settings then shows *Read-only permission: Granted*.
3. Start the worker (`npm run worker`, or the systemd service).
4. In Gmail, create the label `Job-Leads/To-Process`. Then either add a Gmail filter (for example, from `jobalerts-noreply@linkedin.com` → apply label) or move or forward alerts into it yourself.

The worker only lists and reads messages that match your query. It never marks them read, archives them, relabels them or deletes them.

## Tokens: refresh, expiry and revocation

- **Refresh:** Google's client refreshes the access token automatically. Refreshed tokens are written back to the token file.
- **7-day expiry in Testing:** for an External app left in **Testing**, Google expires refresh tokens after about 7 days. When that happens the dashboard asks you to reconnect, and sends fail with *"Reconnect from Settings"*. Click **Reconnect Gmail** to fix it. To avoid weekly reconnects for personal use, you can click **Publish app** on the Audience page. Google then shows an "unverified app" warning at sign-in but stops the 7-day expiry. Google's verification requirements for sensitive and restricted scopes still apply to apps used by other people, and this guide cannot promise approval.
- **Disconnect:** Settings → **Disconnect** revokes the grant at Google and deletes the local token file. The file is deleted even if Google cannot be reached.
- **Manual revocation:** <https://myaccount.google.com/permissions> → *Local Job Assistant* → **Remove access**.

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `redirect_uri_mismatch` | The URI in Google Cloud and `GOOGLE_REDIRECT_URI` differ (host, port, path or trailing slash). Make them identical. |
| `access_denied` / "app not available" | Your account is not in **Test users**, or you cancelled consent. |
| Settings shows *OAuth session expired* | You opened the app on `localhost` but the redirect goes to `127.0.0.1`, or the 10-minute window passed. Open `http://127.0.0.1:3000` and retry. |
| *Google did not return a refresh token* | Remove the app at myaccount.google.com/permissions, then connect again. |
| Worker error *Reconnect Gmail with read-only access* | Alert import is on but the token lacks the read-only scope. Click **Reconnect Gmail**. |
| Worker error *Gmail rejected the search query* | Fix the query in Settings. The label must exist and be spelled exactly. |

References: [Gmail API scopes](https://developers.google.com/gmail/api/auth/scopes) · [OAuth 2.0 for web server apps](https://developers.google.com/identity/protocols/oauth2/web-server) · [OAuth policies](https://developers.google.com/identity/protocols/oauth2/policies)
