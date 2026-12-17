import { NextResponse } from "next/server";
import { listRecentOpportunities } from "@/lib/opportunities/opportunity-summary";

/** GET /api/opportunities: newest opportunities for lists (filters live in /api/history). */
export async function GET() {
  return NextResponse.json(await listRecentOpportunities());
}
