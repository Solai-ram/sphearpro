-- CreateEnum
CREATE TYPE "ConsentPurpose" AS ENUM ('HEALTHCARE_PROCESSING', 'MARKETING_PROMOTIONAL');

-- CreateEnum
CREATE TYPE "ConsentStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ConsentCaptureMethod" AS ENUM ('PATIENT_SCREEN_WHATSAPP_OTP', 'PATIENT_LINK_WHATSAPP_OTP', 'GUARDIAN_SCREEN_WHATSAPP_OTP');

-- CreateEnum
CREATE TYPE "LawfulBasis" AS ENUM ('CONSENT', 'LEGITIMATE_USE_MEDICAL', 'LEGAL_OBLIGATION');

-- CreateTable
CREATE TABLE "consent_notice_versions" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "noticeBody" TEXT NOT NULL,
    "statementText" TEXT NOT NULL,
    "lawfulBasesSummary" TEXT,
    "grievanceOfficerName" TEXT,
    "grievanceOfficerEmail" TEXT,
    "grievanceOfficerPhone" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "consent_notice_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_otp_sessions" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "patientId" TEXT,
    "patientName" TEXT,
    "mobileNumber" TEXT NOT NULL,
    "isMinor" BOOLEAN NOT NULL DEFAULT false,
    "guardianName" TEXT,
    "guardianRelation" TEXT,
    "guardianMobile" TEXT,
    "token" TEXT NOT NULL,
    "otpHash" TEXT NOT NULL,
    "channel" TEXT NOT NULL DEFAULT 'WHATSAPP',
    "deliveryStatus" TEXT NOT NULL DEFAULT 'SENT',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "consumedAt" TIMESTAMP(3),
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_otp_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_consents" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "noticeVersionId" TEXT NOT NULL,
    "otpSessionId" TEXT,
    "purposeCode" "ConsentPurpose" NOT NULL,
    "lawfulBasis" "LawfulBasis" NOT NULL DEFAULT 'CONSENT',
    "status" "ConsentStatus" NOT NULL DEFAULT 'PENDING',
    "languageSelected" TEXT NOT NULL DEFAULT 'en',
    "affirmativeChecked" BOOLEAN NOT NULL DEFAULT false,
    "consentStatementText" TEXT NOT NULL,
    "otpVerifiedAt" TIMESTAMP(3),
    "captureMethod" "ConsentCaptureMethod" NOT NULL DEFAULT 'PATIENT_SCREEN_WHATSAPP_OTP',
    "guardianName" TEXT,
    "guardianRelation" TEXT,
    "guardianMobile" TEXT,
    "withdrawnAt" TIMESTAMP(3),
    "withdrawalReason" TEXT,
    "withdrawnByUserId" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patient_consents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "consent_notice_versions_clinicId_language_isActive_idx" ON "consent_notice_versions"("clinicId", "language", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "consent_notice_versions_clinicId_version_language_key" ON "consent_notice_versions"("clinicId", "version", "language");

-- CreateIndex
CREATE UNIQUE INDEX "consent_otp_sessions_token_key" ON "consent_otp_sessions"("token");

-- CreateIndex
CREATE INDEX "consent_otp_sessions_clinicId_mobileNumber_idx" ON "consent_otp_sessions"("clinicId", "mobileNumber");

-- CreateIndex
CREATE INDEX "consent_otp_sessions_patientId_idx" ON "consent_otp_sessions"("patientId");

-- CreateIndex
CREATE INDEX "patient_consents_clinicId_patientId_purposeCode_idx" ON "patient_consents"("clinicId", "patientId", "purposeCode");

-- CreateIndex
CREATE INDEX "patient_consents_patientId_createdAt_idx" ON "patient_consents"("patientId", "createdAt");

-- AddForeignKey
ALTER TABLE "consent_notice_versions" ADD CONSTRAINT "consent_notice_versions_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_otp_sessions" ADD CONSTRAINT "consent_otp_sessions_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_otp_sessions" ADD CONSTRAINT "consent_otp_sessions_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_consents" ADD CONSTRAINT "patient_consents_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_consents" ADD CONSTRAINT "patient_consents_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_consents" ADD CONSTRAINT "patient_consents_noticeVersionId_fkey" FOREIGN KEY ("noticeVersionId") REFERENCES "consent_notice_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_consents" ADD CONSTRAINT "patient_consents_otpSessionId_fkey" FOREIGN KEY ("otpSessionId") REFERENCES "consent_otp_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

