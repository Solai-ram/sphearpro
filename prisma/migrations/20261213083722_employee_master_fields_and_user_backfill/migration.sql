-- AlterTable
ALTER TABLE "staff_profiles" ADD COLUMN     "employeeCode" TEXT,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "qualification" TEXT,
ADD COLUMN     "registrationNumber" TEXT;

-- AddForeignKey
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill StaffProfile rows for existing clinic users created before Employee Master
INSERT INTO "staff_profiles" (
  "id",
  "clinicId",
  "userId",
  "name",
  "staffType",
  "phone",
  "email",
  "isProvider",
  "isActive",
  "createdAt",
  "updatedAt"
)
SELECT
  'stf_' || substr(md5(u."id" || u."clinicId"), 1, 21),
  u."clinicId",
  u."id",
  u."name",
  COALESCE(u."staffType", 'OTHER'::"StaffType"),
  u."mobile",
  u."email",
  COALESCE(u."staffType" IN ('DOCTOR', 'THERAPIST'), false),
  u."status" <> 'INACTIVE',
  u."createdAt",
  NOW()
FROM "users" u
LEFT JOIN "staff_profiles" sp ON sp."userId" = u."id"
WHERE sp."id" IS NULL
  AND u."isSystemSupport" = false
  AND NOT EXISTS (
    SELECT 1
    FROM "user_roles" ur
    JOIN "roles" r ON r."id" = ur."roleId"
    WHERE ur."userId" = u."id" AND r."name" = 'SUPER_ADMIN'
  );
