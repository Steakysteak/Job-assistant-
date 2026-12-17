import { NextResponse } from "next/server";
import { rejectUntrustedMutation } from "@/lib/http/route-helpers";
import { disconnectGmail } from "@/lib/gmail/connection";

/** POST /api/gmail/disconnect: revoke at Google (best effort) and delete the local token. */
export async function POST(request: Request) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  await disconnectGmail();
  return NextResponse.json({ connected: false });
}
