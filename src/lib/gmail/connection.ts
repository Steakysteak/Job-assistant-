import { getGmailIngestionState } from "../ingestion/ingestion-state";
import { createOAuthClient, GMAIL_READ_SCOPE, GMAIL_SEND_SCOPE, isOAuthConfigured } from "./oauth";
import { deleteStoredToken, grantedScopes, readStoredToken } from "./token-store";

/** What the UI may know about the Gmail connection. Contains no secrets. */
export type GmailConnectionStatus = {
  isOAuthConfigured: boolean;
  connected: boolean;
  hasSendScope: boolean;
  hasReadScope: boolean;
  ingestionEnabled: boolean;
};

/** Reports connection state without ever exposing token contents. */
export async function getGmailConnectionStatus(): Promise<GmailConnectionStatus> {
  const [token, ingestion] = await Promise.all([readStoredToken(), getGmailIngestionState()]);
  const scopes = grantedScopes(token);
  return {
    isOAuthConfigured: isOAuthConfigured(),
    connected: Boolean(token?.refresh_token),
    hasSendScope: scopes.includes(GMAIL_SEND_SCOPE),
    hasReadScope: scopes.includes(GMAIL_READ_SCOPE),
    ingestionEnabled: ingestion.isEnabled,
  };
}

/** Send scope always; read-only scope only when the user enabled alert ingestion. */
export async function scopesToRequest(): Promise<string[]> {
  const ingestion = await getGmailIngestionState();
  return ingestion.isEnabled ? [GMAIL_SEND_SCOPE, GMAIL_READ_SCOPE] : [GMAIL_SEND_SCOPE];
}

/**
 * Revokes the grant at Google (revoking the refresh token ends the whole grant)
 * and deletes the local token file, even when Google cannot be reached.
 */
export async function disconnectGmail(): Promise<void> {
  const token = await readStoredToken();
  const tokenToRevoke = token?.refresh_token ?? token?.access_token;
  if (tokenToRevoke) {
    await createOAuthClient().revokeToken(tokenToRevoke).catch(() => undefined);
  }
  await deleteStoredToken();
}
