import { NextResponse } from "next/server";
import { jsonError, parseJsonBody, rejectUntrustedMutation, type IdRouteContext } from "@/lib/http/route-helpers";
import { OpportunityStateError } from "@/lib/opportunities/opportunity-service";
import { resolveSendSchema, resolveUncertainSend } from "@/lib/sending/resolve-uncertain-send";

/** POST /api/sends/:id/resolve: record what the user found in Gmail Sent for an uncertain attempt. */
export async function POST(request: Request, context: IdRouteContext) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  const { data, errorResponse } = await parseJsonBody(request, resolveSendSchema, "Choose whether the email was sent.");
  if (errorResponse) return errorResponse;
  const { id } = await context.params;
  try {
    await resolveUncertainSend(id, data.outcome);
    return NextResponse.json({ resolved: true });
  } catch (error) {
    if (error instanceof OpportunityStateError) return jsonError(error.message, 409);
    throw error;
  }
}
