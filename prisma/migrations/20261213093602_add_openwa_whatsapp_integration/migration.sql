-- AlterTable
ALTER TABLE "clinics" ADD COLUMN     "openwaPhone" TEXT,
ADD COLUMN     "openwaSessionId" TEXT,
ADD COLUMN     "openwaStatus" TEXT,
ADD COLUMN     "whatsappAutoSendBills" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "whatsappAutoSendReports" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "communication_messages" ADD COLUMN     "mediaFilename" TEXT;
