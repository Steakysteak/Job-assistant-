import { NextResponse, type NextRequest } from "next/server";
import { exchangeCodeAndStoreToken, OAUTH_STATE_COOKIE } from "@/lib/gmail/oauth";
import { readRequestHost } from "@/lib/security/local-request";

/** Settings page query values that explain the OAuth result to the user. */
type CallbackOutcome = "connected" | "state-error" | "reconnect" | "failed" | "denied";

/** GET /api/gmail/callback: Google redirects here; validate state, store tokens, return to Settings. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  if (params.get("error")) return redirectToSettings(request, "denied");

  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  const code = params.get("code");
  if (!code || !expectedState || params.get("state") !== expectedState) return redirectToSettings(request, "state-error");

  try {
    const isStored = await exchangeCodeAndStoreToken(code);
    return redirectToSettings(request, isStored ? "connected" : "reconnect");
  } catch {
    return redirectToSettings(request, "failed");
  }
}

/** Redirects within this app and always clears the one-time state cookie. */
function redirectToSettings(request: NextRequest, outcome: CallbackOutcome) {
  const baseUrl = process.env.APP_BASE_URL || `http://${readRequestHost(request)}`;
  const response = NextResponse.redirect(new URL(`/settings?gmail=${outcome}#gmail`, baseUrl));
  response.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/api/gmail/callback", maxAge: 0 });
  return response;
}
