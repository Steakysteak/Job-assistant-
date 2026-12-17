import { NextResponse } from "next/server";
import { getWorkerStatus } from "@/lib/ingestion/worker-status";

/** GET /api/worker/status: intake schedule, last error and whether the worker process is alive. */
export async function GET() {
  return NextResponse.json(await getWorkerStatus());
}
