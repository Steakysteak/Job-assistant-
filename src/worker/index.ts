import "dotenv/config";
import { setTimeout as sleep } from "node:timers/promises";
import { prisma } from "@/lib/db";
import { WORKER_TICK_MS } from "@/lib/ingestion/poll-schedule";
import { recordWorkerHeartbeat } from "@/lib/settings/app-settings";
import { gmailAlertSource } from "./sources/gmail-alert-source";
import type { IngestionSource } from "./sources/ingestion-source";

/**
 * Background worker entry point (`npm run worker`). Every tick it records a
 * heartbeat and lets each ingestion source poll if due. It never sends email.
 */

/** Registered intake adapters. Add future approved sources here. */
const INGESTION_SOURCES: IngestionSource[] = [gmailAlertSource];

const shutdown = new AbortController();

/** One heartbeat plus one due-check per source. A failing source never stops the loop. */
async function runTick(): Promise<void> {
  const now = new Date();
  await recordWorkerHeartbeat(now).catch(() => console.error("[worker] could not record heartbeat"));
  for (const source of INGESTION_SOURCES) {
    await source.pollIfDue(now).catch(() => console.error(`[worker] ${source.name} tick failed; retrying next tick`));
  }
}

/** Loops until SIGINT/SIGTERM, then disconnects from the database. */
async function runWorker(): Promise<void> {
  console.info(`[worker] started; checking every ${WORKER_TICK_MS / 1000}s`);
  while (!shutdown.signal.aborted) {
    await runTick();
    await sleep(WORKER_TICK_MS, undefined, { signal: shutdown.signal }).catch(() => undefined);
  }
  await prisma.$disconnect();
  console.info("[worker] stopped");
}

function requestShutdown(signal: NodeJS.Signals): void {
  console.info(`[worker] received ${signal}; finishing current tick`);
  shutdown.abort();
}

process.on("SIGINT", requestShutdown);
process.on("SIGTERM", requestShutdown);

runWorker().catch(async () => {
  console.error("[worker] stopped after an unexpected internal error");
  await prisma.$disconnect();
  process.exitCode = 1;
});
