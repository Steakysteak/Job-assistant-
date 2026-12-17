/** Outcome of a call to this app's API. `body` is kept on failures for extra fields like warnings. */
export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; body: Record<string, unknown> };

const NETWORK_ERROR = "Could not reach the local server. Is `npm run dev` or `npm run start` running?";

/**
 * Fetches JSON from this app's API and never throws: network and HTTP errors
 * come back as `{ ok: false, error }` with a user-readable message.
 */
export async function requestJson<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch {
    return { ok: false, status: 0, error: NETWORK_ERROR, body: {} };
  }
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (response.ok) return { ok: true, status: response.status, data: body as T };
  const error = typeof body.error === "string" ? body.error : typeof body.warning === "string" ? body.warning : `Request failed (${response.status}).`;
  return { ok: false, status: response.status, error, body };
}

/** JSON request with a body, for POST/PUT/PATCH/DELETE. */
export function sendJson<T>(url: string, method: "POST" | "PUT" | "PATCH" | "DELETE", payload?: unknown): Promise<ApiResult<T>> {
  return requestJson<T>(url, {
    method,
    headers: payload === undefined ? undefined : { "content-type": "application/json" },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
}
