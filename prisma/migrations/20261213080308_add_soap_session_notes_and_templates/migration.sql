-- CreateEnum
CREATE TYPE "SoapDiscipline" AS ENUM ('SPEECH_LANGUAGE', 'OCCUPATIONAL_THERAPY', 'PHYSIOTHERAPY', 'SPECIAL_EDUCATION', 'BEHAVIOUR_THERAPY', 'CUSTOM');

-- CreateEnum
CREATE TYPE "SoapNoteStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'SIGNED_LOCKED', 'ADDENDUM');

-- CreateEnum
CREATE TYPE "TherapySessionMode" AS ENUM ('INDIVIDUAL', 'GROUP', 'TELE', 'HOME_VISIT');

-- CreateEnum
CREATE TYPE "GoalMetricType" AS ENUM ('TRIALS_CORRECT', 'OPPORTUNITIES', 'SAMPLE_PERCENTAGE', 'DURATION', 'MEASUREMENT_WITH_UNIT', 'RATING_SCALE', 'COUNT', 'TASK_ANALYSIS', 'RATE');

-- CreateEnum
CREATE TYPE "GoalStatus" AS ENUM ('ACTIVE', 'ACHIEVED', 'ON_HOLD', 'DISCONTINUED');

-- CreateEnum
CREATE TYPE "SessionGoalStatus" AS ENUM ('ACHIEVED', 'PROGRESSING', 'PLATEAU', 'REGRESSED', 'NOT_ADDRESSED');

-- CreateEnum
CREATE TYPE "PromptLevel" AS ENUM ('INDEPENDENT', 'VERBAL', 'GESTURAL', 'MODEL', 'PHYSICAL');

-- CreateEnum
CREATE TYPE "SoapReporterType" AS ENUM ('PARENT', 'CAREGIVER', 'TEACHER', 'CLIENT');

-- CreateEnum
CREATE TYPE "HomePracticeStatus" AS ENUM ('YES', 'PARTIAL', 'NO');

-- CreateEnum
CREATE TYPE "GoalChangeAction" AS ENUM ('CONTINUE', 'UPGRADE', 'DOWNGRADE', 'MODIFY', 'DISCHARGE');

-- DropForeignKey
ALTER TABLE "op_cases" DROP CONSTRAINT "op_cases_providerId_fkey";

-- DropIndex
DROP INDEX "invoices_invoiceNumber_key";

-- DropIndex
DROP INDEX "lab_procedures_code_key";

-- DropIndex
DROP INDEX "message_templates_name_key";

-- DropIndex
DROP INDEX "patients_email_key";

-- DropIndex
DROP INDEX "patients_patientNumber_key";

-- DropIndex
DROP INDEX "product_categories_name_key";

-- DropIndex
DROP INDEX "products_sku_key";

-- AlterTable
ALTER TABLE "clinics" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subscription_invoices" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subscription_payments" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subscription_plans" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "subscriptions" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "therapy_notes" ADD COLUMN     "aiMismatchFlags" JSONB,
ADD COLUMN     "assessmentData" JSONB,
ADD COLUMN     "audioDocumentId" TEXT,
ADD COLUMN     "clinicId" TEXT,
ADD COLUMN     "confidenceFlags" JSONB,
ADD COLUMN     "discipline" "SoapDiscipline",
ADD COLUMN     "flaggedMissingFields" JSONB,
ADD COLUMN     "goalChangeAction" "GoalChangeAction",
ADD COLUMN     "homePracticeStatus" "HomePracticeStatus",
ADD COLUMN     "lockedAt" TIMESTAMP(3),
ADD COLUMN     "objectiveData" JSONB,
ADD COLUMN     "planData" JSONB,
ADD COLUMN     "rawTranscript" TEXT,
ADD COLUMN     "reportedBy" "SoapReporterType",
ADD COLUMN     "safetyFlags" JSONB,
ADD COLUMN     "sessionMode" "TherapySessionMode",
ADD COLUMN     "signedAt" TIMESTAMP(3),
ADD COLUMN     "signedById" TEXT,
ADD COLUMN     "status" "SoapNoteStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "subjectiveData" JSONB,
ADD COLUMN     "templateId" TEXT,
ADD COLUMN     "templateSnapshot" JSONB,
ADD COLUMN     "templateVersion" INTEGER,
ADD COLUMN     "transcriptSegments" JSONB;

-- AlterTable
ALTER TABLE "therapy_sessions" ADD COLUMN     "actualDurationMinutes" INTEGER,
ADD COLUMN     "durationMinutes" INTEGER,
ADD COLUMN     "groupSessionId" TEXT,
ADD COLUMN     "sessionMode" "TherapySessionMode" NOT NULL DEFAULT 'INDIVIDUAL';

-- CreateTable
CREATE TABLE "soap_template_masters" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "therapyTypeId" TEXT,
    "name" TEXT NOT NULL,
    "discipline" "SoapDiscipline" NOT NULL DEFAULT 'CUSTOM',
    "description" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "schemaConfig" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "soap_template_masters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapy_long_term_goals" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "therapyCaseId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "discipline" "SoapDiscipline" NOT NULL DEFAULT 'SPEECH_LANGUAGE',
    "domain" TEXT NOT NULL,
    "goalText" TEXT NOT NULL,
    "status" "GoalStatus" NOT NULL DEFAULT 'ACTIVE',
    "startDate" TIMESTAMP(3),
    "targetDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "therapy_long_term_goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapy_short_term_goals" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "parentLtgId" TEXT NOT NULL,
    "therapyCaseId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "discipline" "SoapDiscipline" NOT NULL DEFAULT 'SPEECH_LANGUAGE',
    "domain" TEXT NOT NULL,
    "goalText" TEXT NOT NULL,
    "metricType" "GoalMetricType" NOT NULL DEFAULT 'TRIALS_CORRECT',
    "baselineValue" DECIMAL(10,2),
    "baselineText" TEXT,
    "targetValue" DECIMAL(10,2),
    "targetConsecutiveSessions" INTEGER DEFAULT 3,
    "targetCriterion" TEXT,
    "status" "GoalStatus" NOT NULL DEFAULT 'ACTIVE',
    "startDate" TIMESTAMP(3),
    "targetDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "therapy_short_term_goals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapy_session_groups" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "therapyTypeId" TEXT,
    "doctorId" TEXT,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "durationMinutes" INTEGER,
    "sharedActivities" TEXT,
    "sharedPeerInteraction" TEXT,
    "status" "TherapySessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "therapy_session_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_goal_data" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "noteId" TEXT,
    "goalId" TEXT NOT NULL,
    "trialsTotal" INTEGER,
    "trialsCorrect" INTEGER,
    "accuracyPercent" DECIMAL(6,2),
    "promptLevel" "PromptLevel",
    "promptBreakdown" JSONB,
    "durationSeconds" INTEGER,
    "measuredValue" DECIMAL(10,2),
    "measuredUnit" TEXT,
    "instrument" TEXT,
    "ratingScaleData" JSONB,
    "countValue" INTEGER,
    "rateValue" DECIMAL(10,2),
    "rateUnit" TEXT,
    "taskAnalysisSteps" JSONB,
    "goalStatus" "SessionGoalStatus",
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_goal_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapy_note_edit_logs" (
    "id" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "editedById" TEXT NOT NULL,
    "editedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "field" TEXT NOT NULL,
    "oldValue" JSONB,
    "newValue" JSONB,

    CONSTRAINT "therapy_note_edit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "therapy_note_addendums" (
    "id" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "therapy_note_addendums_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "soap_template_masters_clinicId_isActive_idx" ON "soap_template_masters"("clinicId", "isActive");

-- CreateIndex
CREATE INDEX "soap_template_masters_clinicId_therapyTypeId_idx" ON "soap_template_masters"("clinicId", "therapyTypeId");

-- CreateIndex
CREATE INDEX "soap_template_masters_clinicId_discipline_isDefault_idx" ON "soap_template_masters"("clinicId", "discipline", "isDefault");

-- CreateIndex
CREATE INDEX "therapy_long_term_goals_clinicId_idx" ON "therapy_long_term_goals"("clinicId");

-- CreateIndex
CREATE INDEX "therapy_long_term_goals_therapyCaseId_status_idx" ON "therapy_long_term_goals"("therapyCaseId", "status");

-- CreateIndex
CREATE INDEX "therapy_long_term_goals_patientId_idx" ON "therapy_long_term_goals"("patientId");

-- CreateIndex
CREATE INDEX "therapy_short_term_goals_clinicId_idx" ON "therapy_short_term_goals"("clinicId");

-- CreateIndex
CREATE INDEX "therapy_short_term_goals_parentLtgId_idx" ON "therapy_short_term_goals"("parentLtgId");

-- CreateIndex
CREATE INDEX "therapy_short_term_goals_therapyCaseId_status_idx" ON "therapy_short_term_goals"("therapyCaseId", "status");

-- CreateIndex
CREATE INDEX "therapy_short_term_goals_patientId_idx" ON "therapy_short_term_goals"("patientId");

-- CreateIndex
CREATE INDEX "therapy_session_groups_clinicId_scheduledAt_idx" ON "therapy_session_groups"("clinicId", "scheduledAt");

-- CreateIndex
CREATE INDEX "therapy_session_groups_doctorId_idx" ON "therapy_session_groups"("doctorId");

-- CreateIndex
CREATE INDEX "session_goal_data_clinicId_idx" ON "session_goal_data"("clinicId");

-- CreateIndex
CREATE INDEX "session_goal_data_sessionId_idx" ON "session_goal_data"("sessionId");

-- CreateIndex
CREATE INDEX "session_goal_data_noteId_idx" ON "session_goal_data"("noteId");

-- CreateIndex
CREATE INDEX "session_goal_data_goalId_createdAt_idx" ON "session_goal_data"("goalId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "session_goal_data_sessionId_goalId_key" ON "session_goal_data"("sessionId", "goalId");

-- CreateIndex
CREATE INDEX "therapy_note_edit_logs_noteId_editedAt_idx" ON "therapy_note_edit_logs"("noteId", "editedAt");

-- CreateIndex
CREATE INDEX "therapy_note_edit_logs_editedById_idx" ON "therapy_note_edit_logs"("editedById");

-- CreateIndex
CREATE INDEX "therapy_note_addendums_noteId_createdAt_idx" ON "therapy_note_addendums"("noteId", "createdAt");

-- CreateIndex
CREATE INDEX "therapy_note_addendums_createdById_idx" ON "therapy_note_addendums"("createdById");

-- CreateIndex
CREATE INDEX "therapy_notes_clinicId_idx" ON "therapy_notes"("clinicId");

-- CreateIndex
CREATE INDEX "therapy_notes_status_idx" ON "therapy_notes"("status");

-- CreateIndex
CREATE INDEX "therapy_notes_templateId_idx" ON "therapy_notes"("templateId");

-- CreateIndex
CREATE INDEX "therapy_sessions_groupSessionId_idx" ON "therapy_sessions"("groupSessionId");

-- AddForeignKey
ALTER TABLE "op_cases" ADD CONSTRAINT "op_cases_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "staff_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_sessions" ADD CONSTRAINT "therapy_sessions_groupSessionId_fkey" FOREIGN KEY ("groupSessionId") REFERENCES "therapy_session_groups"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_notes" ADD CONSTRAINT "therapy_notes_signedById_fkey" FOREIGN KEY ("signedById") REFERENCES "staff_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_notes" ADD CONSTRAINT "therapy_notes_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "soap_template_masters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "soap_template_masters" ADD CONSTRAINT "soap_template_masters_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "soap_template_masters" ADD CONSTRAINT "soap_template_masters_therapyTypeId_fkey" FOREIGN KEY ("therapyTypeId") REFERENCES "therapy_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_long_term_goals" ADD CONSTRAINT "therapy_long_term_goals_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_long_term_goals" ADD CONSTRAINT "therapy_long_term_goals_therapyCaseId_fkey" FOREIGN KEY ("therapyCaseId") REFERENCES "therapy_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_long_term_goals" ADD CONSTRAINT "therapy_long_term_goals_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_short_term_goals" ADD CONSTRAINT "therapy_short_term_goals_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_short_term_goals" ADD CONSTRAINT "therapy_short_term_goals_parentLtgId_fkey" FOREIGN KEY ("parentLtgId") REFERENCES "therapy_long_term_goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_short_term_goals" ADD CONSTRAINT "therapy_short_term_goals_therapyCaseId_fkey" FOREIGN KEY ("therapyCaseId") REFERENCES "therapy_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_short_term_goals" ADD CONSTRAINT "therapy_short_term_goals_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_session_groups" ADD CONSTRAINT "therapy_session_groups_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_session_groups" ADD CONSTRAINT "therapy_session_groups_therapyTypeId_fkey" FOREIGN KEY ("therapyTypeId") REFERENCES "therapy_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_session_groups" ADD CONSTRAINT "therapy_session_groups_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "staff_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_goal_data" ADD CONSTRAINT "session_goal_data_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_goal_data" ADD CONSTRAINT "session_goal_data_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "therapy_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_goal_data" ADD CONSTRAINT "session_goal_data_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "therapy_notes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_goal_data" ADD CONSTRAINT "session_goal_data_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES "therapy_short_term_goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_note_edit_logs" ADD CONSTRAINT "therapy_note_edit_logs_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "therapy_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_note_edit_logs" ADD CONSTRAINT "therapy_note_edit_logs_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_note_addendums" ADD CONSTRAINT "therapy_note_addendums_noteId_fkey" FOREIGN KEY ("noteId") REFERENCES "therapy_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "therapy_note_addendums" ADD CONSTRAINT "therapy_note_addendums_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
