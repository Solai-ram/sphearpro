import { PrismaClient } from '@prisma/client';

/**
 * Initial therapy types created for every clinic.
 * Names are the clinic-facing labels shown in therapy masters.
 */
export const INITIAL_THERAPY_TYPES: Array<{ name: string; description: string }> = [
  { name: 'Speech Therapy', description: 'Assessment and therapy for speech, language, fluency and articulation' },
  { name: 'Occupational Therapy', description: 'Daily living, sensory integration and fine motor skills' },
  { name: 'Speech and OT', description: 'Combined speech therapy and occupational therapy programme' },
  { name: 'School, Speech, OT', description: 'School readiness combined with speech and occupational therapy' },
  { name: 'Behavioral Therapy', description: 'Behaviour modification and social skills support' },
  { name: 'Counselling', description: 'Individual, child and family counselling' },
];

/**
 * Idempotently creates the initial therapy types for every clinic.
 * Existing types (matched by clinic + name) are reactivated, never duplicated.
 */
export async function seedInitialTherapyTypes(prisma: PrismaClient, clinicId?: string) {
  const clinics = clinicId
    ? [{ id: clinicId }]
    : await prisma.clinic.findMany({ select: { id: true } });

  let created = 0;
  let revived = 0;
  for (const clinic of clinics) {
    for (const type of INITIAL_THERAPY_TYPES) {
      const existing = await prisma.therapyType.findUnique({
        where: { clinicId_name: { clinicId: clinic.id, name: type.name } },
      });
      if (existing) {
        if (!existing.isActive) {
          await prisma.therapyType.update({ where: { id: existing.id }, data: { isActive: true } });
          revived += 1;
        }
        continue;
      }
      await prisma.therapyType.create({
        data: { clinicId: clinic.id, name: type.name, description: type.description, isActive: true },
      });
      created += 1;
    }
  }
  console.log(`   - Initial therapy types: ${INITIAL_THERAPY_TYPES.length} per clinic, ${created} new, ${revived} reactivated`);
}
