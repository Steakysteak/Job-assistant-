import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { jsonError, rejectUntrustedMutation } from "@/lib/http/route-helpers";
import { scopesToRequest } from "@/lib/gmail/connection";
import { buildAuthorizationUrl, isOAuthConfigured, OAUTH_STATE_COOKIE } from "@/lib/gmail/oauth";

const STATE_COOKIE_MAX_AGE_SECONDS = 600;

/**
 * POST /api/gmail/connect: starts OAuth. Returns Google's consent URL and sets
 * a random `state` cookie that the callback must echo back (CSRF protection).
 */
export async function POST(request: Request) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  if (!isOAuthConfigured()) return jsonError("Set the Google OAuth values in .env and restart the app before connecting Gmail.", 503);

  const state = randomBytes(32).toString("hex");
  const response = NextResponse.json({ authorizationUrl: buildAuthorizationUrl(await scopesToRequest(), state) });
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    path: "/api/gmail/callback",
    maxAge: STATE_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}
