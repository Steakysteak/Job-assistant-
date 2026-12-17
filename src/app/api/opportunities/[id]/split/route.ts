import { NextResponse } from "next/server";
import { jsonError, rejectUntrustedMutation, type IdRouteContext } from "@/lib/http/route-helpers";
import { OpportunityStateError } from "@/lib/opportunities/opportunity-service";
import { splitOpportunityByRecipient } from "@/lib/opportunities/split-by-recipient";

/** POST /api/opportunities/:id/split: one opportunity per extracted email, each reviewed separately. */
export async function POST(request: Request, context: IdRouteContext) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  const { id } = await context.params;
  try {
    return NextResponse.json({ opportunityIds: await splitOpportunityByRecipient(id) });
  } catch (error) {
    if (error instanceof OpportunityStateError) return jsonError(error.message, 409);
    throw error;
  }
}
