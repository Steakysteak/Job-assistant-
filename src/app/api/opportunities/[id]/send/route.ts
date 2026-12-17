import { NextResponse } from "next/server";
import { parseJsonBody, rejectUntrustedMutation, type IdRouteContext } from "@/lib/http/route-helpers";
import { sendApplication, sendRequestSchema } from "@/lib/sending/send-application";

/** POST /api/opportunities/:id/send: send after explicit confirmation in the UI. */
export async function POST(request: Request, context: IdRouteContext) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  const { data, errorResponse } = await parseJsonBody(request, sendRequestSchema, "Confirm the reviewed email before sending.");
  if (errorResponse) return errorResponse;
  const { id } = await context.params;
  const result = await sendApplication(id, data);
  return NextResponse.json(result.body, { status: result.httpStatus });
}
