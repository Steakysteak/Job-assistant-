import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getWorkerStatus } from "@/lib/ingestion/worker-status";

/**
 * GET /api/health: liveness check for scripts and systemd (`curl -f`).
 * Returns 503 when the database is unreachable. Worker state is informational.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    return NextResponse.json({ status: "error", database: "unreachable" }, { status: 503 });
  }
  const worker = await getWorkerStatus();
  return NextResponse.json({
    status: "ok",
    database: "ok",
    worker: { isProcessRunning: worker.isProcessRunning, lastHeartbeatAt: worker.lastHeartbeatAt, isEnabled: worker.isEnabled, isPaused: worker.isPaused },
  });
}
