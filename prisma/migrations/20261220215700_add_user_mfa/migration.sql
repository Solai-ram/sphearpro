-- AlterTable
ALTER TABLE "users" ADD COLUMN     "mfaBackupHashes" JSONB,
ADD COLUMN     "mfaEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "mfaLastUsedStep" INTEGER,
ADD COLUMN     "mfaSecretEnc" TEXT,
ADD COLUMN     "mfaVerifiedAt" TIMESTAMP(3);

