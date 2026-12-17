-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Opportunity" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "sourceReference" TEXT,
    "sourceMessageId" TEXT,
    "sourceThreadId" TEXT,
    "rawText" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "recipientEmail" TEXT,
    "allExtractedEmails" TEXT NOT NULL DEFAULT '[]',
    "jobTitle" TEXT NOT NULL DEFAULT '',
    "company" TEXT NOT NULL DEFAULT '',
    "location" TEXT NOT NULL DEFAULT '',
    "workMode" TEXT NOT NULL DEFAULT '',
    "experience" TEXT NOT NULL DEFAULT '',
    "technologies" TEXT NOT NULL DEFAULT '[]',
    "category" TEXT NOT NULL DEFAULT 'NEEDS_REVIEW',
    "classificationConfidence" REAL NOT NULL DEFAULT 0,
    "classificationExplanation" TEXT NOT NULL DEFAULT '',
    "matchedSignals" TEXT NOT NULL DEFAULT '[]',
    "status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Opportunity" ("allExtractedEmails", "category", "classificationConfidence", "classificationExplanation", "company", "contentHash", "createdAt", "experience", "id", "jobTitle", "location", "matchedSignals", "rawText", "recipientEmail", "source", "sourceMessageId", "sourceReference", "sourceThreadId", "status", "technologies", "updatedAt") SELECT "allExtractedEmails", "category", "classificationConfidence", "classificationExplanation", "company", "contentHash", "createdAt", "experience", "id", "jobTitle", "location", "matchedSignals", "rawText", "recipientEmail", "source", "sourceMessageId", "sourceReference", "sourceThreadId", "status", "technologies", "updatedAt" FROM "Opportunity";
DROP TABLE "Opportunity";
ALTER TABLE "new_Opportunity" RENAME TO "Opportunity";
CREATE UNIQUE INDEX "Opportunity_sourceMessageId_key" ON "Opportunity"("sourceMessageId");
CREATE INDEX "Opportunity_status_createdAt_idx" ON "Opportunity"("status", "createdAt");
CREATE INDEX "Opportunity_recipientEmail_idx" ON "Opportunity"("recipientEmail");
CREATE INDEX "Opportunity_category_idx" ON "Opportunity"("category");
CREATE INDEX "Opportunity_contentHash_idx" ON "Opportunity"("contentHash");
CREATE INDEX "Opportunity_source_status_idx" ON "Opportunity"("source", "status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "EmailSend_opportunityId_status_idx" ON "EmailSend"("opportunityId", "status");
