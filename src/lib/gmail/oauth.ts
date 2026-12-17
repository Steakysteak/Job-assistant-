import { google, type Auth } from "googleapis";
import { grantedScopes, readStoredToken, saveStoredToken, type StoredToken } from "./token-store";

/** Minimum scope for sending applications. */
export const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
/** Requested only when alert ingestion is enabled. */
export const GMAIL_READ_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

/** Name of the short-lived cookie holding the OAuth `state` value. */
export const OAUTH_STATE_COOKIE = "gmail_oauth_state";

type OAuthClient = InstanceType<typeof google.auth.OAuth2>;

/** Raised when Gmail is not connected or the grant is missing a needed scope. Its message is safe to show. */
export class GmailConnectionError extends Error {}

/** True when all three Google OAuth environment variables are set. */
export function isOAuthConfigured(): boolean {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;
  return Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_REDIRECT_URI);
}

/** Creates an OAuth client from environment variables. */
export function createOAuthClient(): OAuthClient {
  if (!isOAuthConfigured()) {
    throw new GmailConnectionError("Google OAuth environment variables are not configured. See docs/GMAIL_SETUP.md.");
  }
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI } = process.env;
  return new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);
}

/** Google consent URL. `prompt: consent` makes Google always return a refresh token. */
export function buildAuthorizationUrl(scopes: string[], state: string): string {
  return createOAuthClient().generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: true,
    scope: scopes,
    state,
  });
}

/** Exchanges the callback code for tokens and stores them. Returns false when no refresh token came back. */
export async function exchangeCodeAndStoreToken(code: string): Promise<boolean> {
  const { tokens } = await createOAuthClient().getToken(code);
  if (!tokens.refresh_token) return false;
  await saveStoredToken({
    access_token: tokens.access_token ?? undefined,
    refresh_token: tokens.refresh_token,
    scope: tokens.scope ?? undefined,
    token_type: tokens.token_type ?? undefined,
    expiry_date: tokens.expiry_date ?? undefined,
  });
  return true;
}

/**
 * Returns an OAuth client authorised with the stored token, after checking that
 * the grant includes `requiredScope`. Refreshed tokens are written back to disk.
 */
export async function getAuthorizedClient(requiredScope: string): Promise<OAuthClient> {
  const token = await readStoredToken();
  if (!token?.refresh_token) throw new GmailConnectionError("Gmail is not connected. Connect it from Settings.");
  if (!grantedScopes(token).includes(requiredScope)) {
    throw new GmailConnectionError(missingScopeMessage(requiredScope));
  }
  const client = createOAuthClient();
  client.setCredentials(token);
  client.on("tokens", (updatedTokens) => void persistRefreshedToken(token, updatedTokens));
  return client;
}

function missingScopeMessage(requiredScope: string): string {
  return requiredScope === GMAIL_READ_SCOPE
    ? "Reconnect Gmail with read-only access to enable alert ingestion."
    : "Reconnect Gmail and approve send permission.";
}

/** Merges refreshed fields over the previous token so the refresh token is never lost. */
async function persistRefreshedToken(previous: StoredToken, updated: Auth.Credentials) {
  await saveStoredToken({
    access_token: updated.access_token ?? previous.access_token,
    refresh_token: updated.refresh_token ?? previous.refresh_token,
    scope: updated.scope ?? previous.scope,
    token_type: updated.token_type ?? previous.token_type,
    expiry_date: updated.expiry_date ?? previous.expiry_date,
  }).catch(() => console.error("Could not save the refreshed Gmail token."));
}
