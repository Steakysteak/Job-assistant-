import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { DEFAULT_GMAIL_ALERT_QUERY, DEFAULT_POLL_INTERVAL_MINUTES, GMAIL_ALERT_SOURCE } from "../src/lib/ingestion/ingestion-state";
import { DEFAULT_SEND_LIMITS, SETTING_KEYS } from "../src/lib/settings/app-settings";

/**
 * Idempotent seed: creates missing default rows and never overwrites the
 * user's edits. Safe to run on every start or upgrade.
 */
const prisma = new PrismaClient();

/** Placeholder text only. Sending stays disabled until the user replaces every marker. */
const PLACEHOLDER_BODY = "Hello,\n\n{{REPLACE_ME}}\n\nResume: [ADD RESUME LINK]\n\nRegards,\n[YOUR NAME]";

const DEFAULT_TEMPLATES = [
  { category: "FRONTEND", name: "Frontend application" },
  { category: "FULL_STACK", name: "Full Stack application" },
  { category: "BACKEND", name: "Backend application" },
  { category: "GENAI", name: "GenAI application" },
];

async function seedTemplates(): Promise<void> {
  for (const template of DEFAULT_TEMPLATES) {
    await prisma.emailTemplate.upsert({
      where: { category: template.category },
      update: {},
      create: { ...template, subject: "Application for {{REPLACE_ME}}", body: PLACEHOLDER_BODY, isConfigured: false },
    });
  }
}

async function seedIngestionState(): Promise<void> {
  await prisma.ingestionState.upsert({
    where: { source: GMAIL_ALERT_SOURCE },
    update: {},
    create: {
      source: GMAIL_ALERT_SOURCE,
      isEnabled: process.env.GMAIL_INGESTION_ENABLED === "true",
      query: DEFAULT_GMAIL_ALERT_QUERY,
      pollIntervalMinutes: DEFAULT_POLL_INTERVAL_MINUTES,
    },
  });
}

async function seedSendLimits(): Promise<void> {
  const defaults = { [SETTING_KEYS.dailySendCap]: DEFAULT_SEND_LIMITS.dailySendCap, [SETTING_KEYS.sendCooldownSeconds]: DEFAULT_SEND_LIMITS.sendCooldownSeconds };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.appSetting.upsert({ where: { key }, update: {}, create: { key, value: String(value) } });
  }
}

async function seedDatabase(): Promise<void> {
  await seedTemplates();
  await seedIngestionState();
  await seedSendLimits();
  console.info("Seed complete: default templates, intake state and send limits are present.");
}

seedDatabase()
  .catch((error: unknown) => {
    console.error("Database seeding failed.", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
