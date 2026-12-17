import { NextResponse } from "next/server";
import { getDashboardOverview } from "@/lib/dashboard/dashboard-service";

/** GET /api/dashboard: setup checklist, counters, send budget, worker state and action queues. */
export async function GET() {
  return NextResponse.json(await getDashboardOverview());
}
