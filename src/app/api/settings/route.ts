import { NextResponse } from "next/server";
import { parseJsonBody, rejectUntrustedMutation } from "@/lib/http/route-helpers";
import { readSettings, saveSettings, settingsInputSchema } from "@/lib/settings/settings-service";

/** GET /api/settings: send limits and Gmail intake configuration. */
export async function GET() {
  return NextResponse.json(await readSettings());
}

/** PUT /api/settings: save all settings atomically. */
export async function PUT(request: Request) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  const { data, errorResponse } = await parseJsonBody(
    request,
    settingsInputSchema,
    "Settings are invalid. Use a scoped Gmail query (label:, or from: plus subject:) and a poll interval from 5 to 60 minutes.",
  );
  if (errorResponse) return errorResponse;
  await saveSettings(data);
  return NextResponse.json({ saved: true });
}
