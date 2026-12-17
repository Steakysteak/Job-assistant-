import { NextResponse } from "next/server";
import { z } from "zod";
import { parseJsonBody, rejectUntrustedMutation, jsonError } from "@/lib/http/route-helpers";
import { analyzeAndStoreOpportunity } from "@/lib/opportunities/create-opportunity";

const analyzeSchema = z.object({ rawText: z.string().trim().min(20).max(50000) });

/** POST /api/opportunities/analyze: parse, classify and store a pasted post. Never sends. */
export async function POST(request: Request) {
  const rejection = rejectUntrustedMutation(request);
  if (rejection) return rejection;
  const { data, errorResponse } = await parseJsonBody(request, analyzeSchema, "Paste at least 20 characters of post text.");
  if (errorResponse) return errorResponse;
  try {
    const result = await analyzeAndStoreOpportunity(data.rawText);
    return NextResponse.json({ opportunityId: result.opportunity.id, isDuplicate: result.isDuplicate }, { status: result.isDuplicate ? 200 : 201 });
  } catch {
    return jsonError("The post could not be saved to the local database.", 500);
  }
}
