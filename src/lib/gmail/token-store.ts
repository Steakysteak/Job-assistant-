import { chmod, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";

/** OAuth tokens as Google returns them. Never sent to the browser or logged. */
export type StoredToken = {
  access_token?: string;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  expiry_date?: number;
};

const DEFAULT_TOKEN_PATH = join("credentials", "gmail-token.json");
const OWNER_ONLY_FILE = 0o600;
const OWNER_ONLY_DIRECTORY = 0o700;

/** Absolute token file path, from `GMAIL_TOKEN_PATH` or `credentials/gmail-token.json`. */
export function getTokenPath(): string {
  const configured = process.env.GMAIL_TOKEN_PATH?.trim() || DEFAULT_TOKEN_PATH;
  return isAbsolute(configured) ? configured : join(process.cwd(), configured);
}

/** Reads the saved token, or null when Gmail was never connected or the file is unreadable. */
export async function readStoredToken(): Promise<StoredToken | null> {
  try {
    return JSON.parse(await readFile(getTokenPath(), "utf8")) as StoredToken;
  } catch {
    return null;
  }
}

/** Writes the token with owner-only permissions so other local users cannot read it. */
export async function saveStoredToken(token: StoredToken): Promise<void> {
  const tokenPath = getTokenPath();
  await mkdir(dirname(tokenPath), { recursive: true, mode: OWNER_ONLY_DIRECTORY });
  await writeFile(tokenPath, JSON.stringify(token, null, 2), { mode: OWNER_ONLY_FILE });
  await chmod(tokenPath, OWNER_ONLY_FILE);
}

/** Removes the local token file; missing files are ignored. */
export async function deleteStoredToken(): Promise<void> {
  await unlink(getTokenPath()).catch(() => undefined);
}

/** Space-separated scope string from Google, split into a list. */
export function grantedScopes(token: StoredToken | null): string[] {
  return token?.scope?.split(/\s+/).filter(Boolean) ?? [];
}
