-- CreateTable
CREATE TABLE "EmailTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "category" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isConfigured" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Opportunity" (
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

-- CreateTable
CREATE TABLE "EmailSend" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "opportunityId" TEXT NOT NULL,
    "recipientEmail" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "subjectSnapshot" TEXT NOT NULL,
    "bodySnapshot" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "gmailMessageId" TEXT,
    "errorCode" TEXT,
    "errorMessageSafe" TEXT,
    "sentAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EmailSend_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "EmailSend_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "EmailTemplate" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppSetting" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "IngestionState" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "source" TEXT NOT NULL,
    "lastSuccessfulPollAt" DATETIME,
    "lastAttemptAt" DATETIME,
    "nextPollAt" DATETIME,
    "lastErrorSafe" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "isPaused" BOOLEAN NOT NULL DEFAULT false,
    "pollIntervalMinutes" INTEGER NOT NULL DEFAULT 5,
    "query" TEXT NOT NULL DEFAULT 'label:Job-Leads/To-Process newer_than:30d',
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "EmailTemplate_category_key" ON "EmailTemplate"("category");

-- CreateIndex
CREATE UNIQUE INDEX "Opportunity_sourceMessageId_key" ON "Opportunity"("sourceMessageId");

-- CreateIndex
CREATE INDEX "Opportunity_status_createdAt_idx" ON "Opportunity"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Opportunity_recipientEmail_idx" ON "Opportunity"("recipientEmail");

-- CreateIndex
CREATE INDEX "Opportunity_category_idx" ON "Opportunity"("category");

-- CreateIndex
CREATE INDEX "Opportunity_contentHash_idx" ON "Opportunity"("contentHash");

-- CreateIndex
CREATE INDEX "EmailSend_status_createdAt_idx" ON "EmailSend"("status", "createdAt");

-- CreateIndex
CREATE INDEX "EmailSend_recipientEmail_idx" ON "EmailSend"("recipientEmail");

-- CreateIndex
CREATE UNIQUE INDEX "IngestionState_source_key" ON "IngestionState"("source");
