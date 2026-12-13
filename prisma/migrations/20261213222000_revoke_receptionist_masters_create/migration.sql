-- Masters (therapy packages & SOAP templates creation/editing) are ADMIN-only.
-- Receptionists keep therapy.package.view and therapy.package.assign for registration.
DELETE FROM "role_permissions" rp
USING "roles" r, "permissions" p
WHERE rp."roleId" = r."id"
  AND rp."permissionId" = p."id"
  AND r."name" = 'RECEPTIONIST'
  AND p."name" = 'therapy.package.create';

