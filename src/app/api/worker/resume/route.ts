import { NextResponse } from "next/server";
import { rejectUntrustedMutation } from "@/lib/http/route-helpers";
import { setGmailIngestionPaused } from "@/lib/ingestion/ingestion-state";

/** POST /api/worker/resume: resume Gmail alert polling without changing other settings. */
export async function POST(request: Request) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  const state = await setGmailIngestionPaused(false);
  return NextResponse.json({ isPaused: state.isPaused, isEnabled: state.isEnabled });
}
