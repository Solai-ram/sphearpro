-- Backfill provider staff profiles for existing users.
-- Doctors/therapists created before the users -> staff_profiles sync existed have no
-- staff_profiles row, so they never appear in provider dropdowns (therapy registration,
-- therapy sessions, appointments). Only newly created/edited users were synced by the
-- application, so existing clinic data stayed broken after deploy.
--
-- A user counts as a provider when users."staffType" is DOCTOR/THERAPIST, or when they
-- hold a DOCTOR/THERAPIST role but no staffType was set on the user record.

-- 1) Link unlinked profiles that already exist for the same person (matched by email).
UPDATE "staff_profiles" sp
SET "userId" = u."id",
    "isProvider" = true,
    "staffType" = CASE
        WHEN u."staffType" IN ('DOCTOR', 'THERAPIST') THEN u."staffType"
        WHEN EXISTS (
            SELECT 1 FROM "user_roles" ur JOIN "roles" r ON r."id" = ur."roleId"
            WHERE ur."userId" = u."id" AND r."name" = 'DOCTOR'
        ) THEN 'DOCTOR'::"StaffType"
        ELSE 'THERAPIST'::"StaffType"
    END,
    "updatedAt" = CURRENT_TIMESTAMP
FROM "users" u
WHERE sp."userId" IS NULL
  AND sp."clinicId" = u."clinicId"
  AND lower(sp."email") = lower(u."email")
  AND u."clinicId" IS NOT NULL
  AND u."status" <> 'INACTIVE'
  AND (
    u."staffType" IN ('DOCTOR', 'THERAPIST')
    OR EXISTS (
        SELECT 1 FROM "user_roles" ur JOIN "roles" r ON r."id" = ur."roleId"
        WHERE ur."userId" = u."id" AND r."name" IN ('DOCTOR', 'THERAPIST')
    )
  )
  AND NOT EXISTS (SELECT 1 FROM "staff_profiles" x WHERE x."userId" = u."id");

-- 2) Create the missing profile rows (deterministic id => safe to re-run).
INSERT INTO "staff_profiles" (
    "id", "clinicId", "userId", "name", "staffType", "email", "phone",
    "isProvider", "createdAt", "updatedAt"
)
SELECT
    'staffsync' || substr(md5(u."id"), 1, 14),
    u."clinicId",
    u."id",
    u."name",
    CASE
        WHEN u."staffType" IN ('DOCTOR', 'THERAPIST') THEN u."staffType"
        WHEN EXISTS (
            SELECT 1 FROM "user_roles" ur JOIN "roles" r ON r."id" = ur."roleId"
            WHERE ur."userId" = u."id" AND r."name" = 'DOCTOR'
        ) THEN 'DOCTOR'::"StaffType"
        ELSE 'THERAPIST'::"StaffType"
    END,
    u."email",
    u."mobile",
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "users" u
WHERE u."clinicId" IS NOT NULL
  AND u."status" <> 'INACTIVE'
  AND (
    u."staffType" IN ('DOCTOR', 'THERAPIST')
    OR EXISTS (
        SELECT 1 FROM "user_roles" ur JOIN "roles" r ON r."id" = ur."roleId"
        WHERE ur."userId" = u."id" AND r."name" IN ('DOCTOR', 'THERAPIST')
    )
  )
  AND NOT EXISTS (SELECT 1 FROM "staff_profiles" sp WHERE sp."userId" = u."id");
