-- CreateEnum
CREATE TYPE "CashDrawerStatus" AS ENUM ('OPEN', 'SUBMITTED', 'VERIFIED', 'VARIANCE_FLAGGED');

-- CreateTable
CREATE TABLE "cash_drawer_sessions" (
    "id" TEXT NOT NULL,
    "clinicId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "shiftDate" TEXT NOT NULL,
    "status" "CashDrawerStatus" NOT NULL DEFAULT 'OPEN',
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "openingFloat" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "openingNotes" TEXT,
    "closedAt" TIMESTAMP(3),
    "expectedCash" DECIMAL(10,2),
    "systemCashCollected" DECIMAL(10,2),
    "systemUpiCollected" DECIMAL(10,2),
    "systemCardCollected" DECIMAL(10,2),
    "systemOtherCollected" DECIMAL(10,2),
    "systemRefundTotal" DECIMAL(10,2),
    "systemCashRefund" DECIMAL(10,2),
    "paymentCount" INTEGER,
    "refundCount" INTEGER,
    "countedCash" DECIMAL(10,2),
    "denominationJson" JSONB,
    "variance" DECIMAL(10,2),
    "varianceReason" TEXT,
    "closingNotes" TEXT,
    "handedOverToName" TEXT,
    "submittedAt" TIMESTAMP(3),
    "verifiedById" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "verificationNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cash_drawer_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cash_drawer_sessions_clinicId_shiftDate_idx" ON "cash_drawer_sessions"("clinicId", "shiftDate");

-- CreateIndex
CREATE INDEX "cash_drawer_sessions_clinicId_userId_status_idx" ON "cash_drawer_sessions"("clinicId", "userId", "status");

-- CreateIndex
CREATE INDEX "cash_drawer_sessions_clinicId_status_idx" ON "cash_drawer_sessions"("clinicId", "status");

-- AddForeignKey
ALTER TABLE "cash_drawer_sessions" ADD CONSTRAINT "cash_drawer_sessions_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "clinics"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_drawer_sessions" ADD CONSTRAINT "cash_drawer_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_drawer_sessions" ADD CONSTRAINT "cash_drawer_sessions_verifiedById_fkey" FOREIGN KEY ("verifiedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

