-- Doctors and therapists can view the schedule and mark attendance/notes,
-- but only Admin / Reception can create, assign, or reschedule sessions.
DELETE FROM "role_permissions" rp
USING "roles" r, "permissions" p
WHERE rp."roleId" = r."id"
  AND rp."permissionId" = p."id"
  AND r."name" IN ('DOCTOR', 'THERAPIST')
  AND p."name" IN ('therapy.session.create', 'therapy.session.reschedule');

