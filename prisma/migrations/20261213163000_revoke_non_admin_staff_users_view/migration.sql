-- Revoke overly broad users.view and staff.view permissions from non-admin default roles.
-- Non-admin clinical workflows use GET /staff/providers (minimal directory) and GET /staff/me / GET /users/me.
DELETE FROM "role_permissions" rp
USING "roles" r, "permissions" p
WHERE rp."roleId" = r."id"
  AND rp."permissionId" = p."id"
  AND r."name" IN ('DOCTOR', 'THERAPIST', 'RECEPTIONIST', 'BILLING', 'INVENTORY')
  AND p."name" IN ('users.view', 'staff.view');

