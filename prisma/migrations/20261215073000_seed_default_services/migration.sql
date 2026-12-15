-- Seed the 9 default clinic services into service_masters for all existing clinics.
INSERT INTO "service_masters" ("id", "clinicId", "code", "name", "category", "price", "discount", "description", "isActive", "createdAt", "updatedAt")
SELECT
  'svc_' || substr(md5(c."id" || ':' || v.code), 1, 20),
  c."id",
  v.code,
  v.name,
  v.category::"ServiceMasterCategory",
  v.price,
  0,
  v.description,
  true,
  NOW(),
  NOW()
FROM "clinics" c
CROSS JOIN (
  VALUES
    ('SVC-ENT', 'ENT CONSULTATION', 'CONSULTATION', 500.00, 'ENT specialist consultation'),
    ('SVC-SLP', 'SLP CONSULTATION', 'CONSULTATION', 500.00, 'Speech-Language Pathologist consultation'),
    ('SVC-OT', 'OT CONSULTATION', 'CONSULTATION', 500.00, 'Occupational Therapy consultation'),
    ('SVC-SPED', 'SPECIAL EDUCATION CONSULTATION', 'CONSULTATION', 500.00, 'Special Education consultation'),
    ('SVC-SCHOOL', 'SCHOOL CONSULTATION', 'CONSULTATION', 500.00, 'School readiness / academic consultation'),
    ('SVC-HEAR-TEST', 'HEARING TESTING', 'OTHER', 800.00, 'Audiological / hearing evaluation'),
    ('SVC-HA-TRIAL', 'HEARING AID TRIAL', 'OTHER', 500.00, 'Hearing aid trial & fitting'),
    ('SVC-AUDIO-ACC', 'AUDIO ACCESSORIES', 'OTHER', 300.00, 'Hearing & audio accessories'),
    ('SVC-OTHERS', 'OTHERS', 'OTHER', 0.00, 'Custom / other service (specify at billing)')
) AS v(code, name, category, price, description)
ON CONFLICT ("clinicId", "code") DO NOTHING;

