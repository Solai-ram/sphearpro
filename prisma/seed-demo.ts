import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const CLINIC_ID = 'cldefault00000000000000001';

function atLocalTime(dayOffset: number, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d;
}

async function main() {
  const clinic = await prisma.clinic.findUnique({ where: { id: CLINIC_ID } });
  if (!clinic) {
    throw new Error(`Clinic ${CLINIC_ID} not found`);
  }

  // 1. Add 3 more providers (doctors)
  const extraDoctors = [
    {
      employeeCode: 'EMP-DOC-103',
      name: 'Dr. Meera Krishnan',
      staffType: 'DOCTOR' as const,
      specialization: 'Occupational Therapy',
      qualification: 'MOT (Paediatrics)',
      registrationNumber: 'AIOTA-55412',
      department: 'Occupational Therapy',
      phone: '9840011223',
      email: 'meera.ot@sphear.local',
    },
    {
      employeeCode: 'EMP-DOC-104',
      name: 'Dr. Arjun Nair',
      staffType: 'DOCTOR' as const,
      specialization: 'Neuro Physiotherapy',
      qualification: 'MPT (Neuro)',
      registrationNumber: 'IAP-88210',
      department: 'Physiotherapy',
      phone: '9840022334',
      email: 'arjun.pt@sphear.local',
    },
    {
      employeeCode: 'EMP-DOC-105',
      name: 'Dr. Sneha Kulkarni',
      staffType: 'DOCTOR' as const,
      specialization: 'Behaviour Therapy',
      qualification: 'M.Sc Clinical Psychology',
      registrationNumber: 'RCI-77301',
      department: 'Behavioural Sciences',
      phone: '9840033445',
      email: 'sneha.bt@sphear.local',
    },
  ];

  for (const doc of extraDoctors) {
    const existing = await prisma.staffProfile.findFirst({
      where: { clinicId: CLINIC_ID, employeeCode: doc.employeeCode },
    });
    if (!existing) {
      await prisma.staffProfile.create({
        data: {
          clinicId: CLINIC_ID,
          ...doc,
          isProvider: true,
          isActive: true,
        },
      });
    }
  }

  const allProviders = await prisma.staffProfile.findMany({
    where: { clinicId: CLINIC_ID, isProvider: true, isActive: true },
    orderBy: { name: 'asc' },
  });

  // Ensure every provider has 7-day 09:00-18:00 schedule so slots are available
  for (const prov of allProviders) {
    for (let dayOfWeek = 0; dayOfWeek <= 6; dayOfWeek++) {
      const hasSched = await prisma.providerSchedule.findFirst({
        where: { staffId: prov.id, dayOfWeek },
      });
      if (!hasSched) {
        await prisma.providerSchedule.create({
          data: {
            staffId: prov.id,
            dayOfWeek,
            startTime: '09:00',
            endTime: '18:00',
            isAvailable: true,
          },
        });
      }
    }
  }

  // 2. Demo patients
  const demoPatients = [
    { patientNumber: 'P000101', name: 'Aarav Sundaram', phone: '9884010101', gender: 'MALE' as const, ageYears: 5, complaint: 'Delayed expressive speech & articulation' },
    { patientNumber: 'P000102', name: 'DiyaVenkatesh', phone: '9884010102', gender: 'FEMALE' as const, ageYears: 4, complaint: 'Sensory processing & fine motor delay' },
    { patientNumber: 'P000103', name: 'Rohan Karthik', phone: '9884010103', gender: 'MALE' as const, ageYears: 7, complaint: 'Fluency / stuttering during conversation' },
    { patientNumber: 'P000104', name: 'Ananya Subramanian', phone: '9884010104', gender: 'FEMALE' as const, ageYears: 6, complaint: 'Post-cochlear implant auditory verbal therapy' },
    { patientNumber: 'P000105', name: 'Kabir Malhotra', phone: '9884010105', gender: 'MALE' as const, ageYears: 8, complaint: 'Attention regulation & behavioural support' },
    { patientNumber: 'P000106', name: 'Ishita Ramesh', phone: '9884010106', gender: 'FEMALE' as const, ageYears: 3, complaint: 'Early intervention speech & OT' },
    { patientNumber: 'P000107', name: 'Vivaan Prakash', phone: '9884010107', gender: 'MALE' as const, ageYears: 9, complaint: 'Balance & gross motor physiotherapy' },
    { patientNumber: 'P000108', name: 'Meenakshi Iyer', phone: '9884010108', gender: 'FEMALE' as const, ageYears: 54, complaint: 'Post-stroke aphasia rehabilitation' },
    { patientNumber: 'P000109', name: 'Siddharth Balaji', phone: '9884010109', gender: 'MALE' as const, ageYears: 6, complaint: 'Phonological disorder & oral-motor' },
    { patientNumber: 'P000110', name: 'Niharika Joshi', phone: '9884010110', gender: 'FEMALE' as const, ageYears: 10, complaint: 'Social communication & pragmatics' },
  ];

  const createdPatients: Array<{ id: string; name: string; patientNumber: string; complaint: string }> = [];
  for (const pt of demoPatients) {
    const existing = await prisma.patient.findFirst({
      where: { clinicId: CLINIC_ID, patientNumber: pt.patientNumber },
    });
    const dob = new Date();
    dob.setFullYear(dob.getFullYear() - pt.ageYears);
    const patient = existing ?? await prisma.patient.create({
      data: {
        clinicId: CLINIC_ID,
        patientNumber: pt.patientNumber,
        name: pt.name,
        phone: pt.phone,
        gender: pt.gender,
        dateOfBirth: dob,
      },
    });
    createdPatients.push({ id: patient.id, name: patient.name, patientNumber: patient.patientNumber, complaint: pt.complaint });
  }

  const packages = await prisma.therapyPackage.findMany({
    where: { clinicId: CLINIC_ID, isActive: true },
    orderBy: { price: 'asc' },
  });

  if (allProviders.length === 0 || packages.length === 0) {
    throw new Error('Missing providers or therapy packages');
  }

  const adminUser = await prisma.user.findFirst({
    where: { clinicId: CLINIC_ID, staffType: 'ADMIN' },
    select: { id: true },
  });

  // 3. Create Therapy Cases + Packages + Invoices (Full / Partial / Due) + Sessions + Goals
  let invCounter = (await prisma.invoice.count({ where: { clinicId: CLINIC_ID } })) + 100;

  for (let i = 0; i < 8; i++) {
    const pt = createdPatients[i];
    const primaryDoc = allProviders[i % allProviders.length];
    const secondaryDoc = allProviders[(i + 1) % allProviders.length];
    const pkg = packages[i % packages.length];
    const caseTitle = `Demo Rehab — ${pt.complaint.split('&')[0].trim()}`;

    const existingCase = await prisma.therapyCase.findFirst({
      where: { clinicId: CLINIC_ID, patientId: pt.id, title: caseTitle },
    });
    if (existingCase) continue;

    const opCase = await prisma.opCase.create({
      data: {
        clinicId: CLINIC_ID,
        patientId: pt.id,
        providerId: primaryDoc.id,
        chiefComplaint: pt.complaint,
        status: 'CLOSED',
      },
    });

    const therapyCase = await prisma.therapyCase.create({
      data: {
        clinicId: CLINIC_ID,
        patientId: pt.id,
        therapistId: primaryDoc.id,
        title: caseTitle,
        assessment: pt.complaint,
        status: 'ACTIVE',
        goals: { daySlots: ['Every Monday', 'Every Wednesday'], timeSlot: '09:30 AM' },
      },
    });

    const patientPkg = await prisma.patientPackage.create({
      data: {
        clinicId: CLINIC_ID,
        patientId: pt.id,
        therapyCaseId: therapyCase.id,
        packageId: pkg.id,
        totalSessions: pkg.totalSessions,
        usedSessions: 2,
        purchasedAt: atLocalTime(-7, '10:00'),
      },
    });

    // Invoice: mix of PAID, PARTIALLY_PAID (advance), and PENDING
    const price = Number(pkg.price);
    const paidMode = i % 3; // 0 = PAID, 1 = PARTIAL ADVANCE, 2 = PENDING
    const paidAmount = paidMode === 0 ? price : paidMode === 1 ? Math.round(price * 0.35) : 0;
    const status = paidMode === 0 ? 'PAID' : paidMode === 1 ? 'PARTIALLY_PAID' : 'PENDING';
    invCounter += 1;

    const inv = await prisma.invoice.create({
      data: {
        clinicId: CLINIC_ID,
        patientId: pt.id,
        invoiceNumber: `INV-DEMO-${String(invCounter).padStart(4, '0')}`,
        status,
        subtotal: price,
        grandTotal: price,
        notes: `Demo therapy package: ${pkg.name}`,
        items: {
          create: {
            billableType: 'THERAPY_PACKAGE',
            referenceId: patientPkg.id,
            description: pkg.name,
            quantity: 1,
            unitPrice: price,
            lineTotal: price,
          },
        },
      },
    });

    if (paidAmount > 0) {
      await prisma.payment.create({
        data: {
          clinicId: CLINIC_ID,
          invoiceId: inv.id,
          patientId: pt.id,
          amount: paidAmount,
          method: i % 2 === 0 ? 'UPI' : 'CASH',
          status: 'SUCCESS',
          reference: paidMode === 1 ? 'Advance at therapy registration' : 'Full payment',
        },
      });
    }

    // Long-term + short-term goals
    const ltg = await prisma.therapyLongTermGoal.create({
      data: {
        clinicId: CLINIC_ID,
        therapyCaseId: therapyCase.id,
        patientId: pt.id,
        discipline: 'SPEECH_LANGUAGE',
        domain: 'Expressive Language',
        goalText: `Improve functional communication for ${pt.name}`,
        status: 'ACTIVE',
      },
    });
    await prisma.therapyShortTermGoal.create({
      data: {
        clinicId: CLINIC_ID,
        parentLtgId: ltg.id,
        therapyCaseId: therapyCase.id,
        patientId: pt.id,
        discipline: 'SPEECH_LANGUAGE',
        domain: 'Expressive Language',
        goalText: 'Consistent 2-3 word spontaneous utterances with minimal cues (80% target)',
        metricType: 'TRIALS_CORRECT',
      },
    });

    // 2 completed sessions in the past week (with attendance + SOAP notes)
    for (let past = 1; past <= 2; past++) {
      const sched = atLocalTime(-past * 3, '10:00');
      const s = await prisma.therapySession.create({
        data: {
          clinicId: CLINIC_ID,
          therapyCaseId: therapyCase.id,
          therapistId: primaryDoc.id,
          doctorId: primaryDoc.id,
          patientPackageId: patientPkg.id,
          scheduledAt: sched,
          status: 'COMPLETED',
        },
      });
      await prisma.therapyAttendance.create({
        data: {
          sessionId: s.id,
          status: 'PRESENT',
          markedAt: sched,
          markedBy: adminUser?.id,
        },
      });
      await prisma.therapyNote.create({
        data: {
          clinicId: CLINIC_ID,
          sessionId: s.id,
          therapistId: primaryDoc.id,
          authoredById: primaryDoc.id,
          status: 'SIGNED_LOCKED',
          discipline: 'SPEECH_LANGUAGE',
          subjective: 'Child arrived alert and cooperative; parent reports improved response at home.',
          objective: 'Completed 20 structured trials with 75% accuracy using visual & verbal cues.',
          activities: 'Picture naming, turn-taking games, and auditory discrimination.',
          observations: 'Good eye contact and joint attention maintained for 30 minutes.',
          progress: 'Improving steadily toward short-term target.',
          nextPlan: 'Increase complexity to 3-word phrases in next session.',
        },
      });
    }

    // Today & Tomorrow scheduled sessions across multiple doctors & slots
    const slotTimes = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '14:30'];
    const todaySlot = slotTimes[i % slotTimes.length];
    const tomorrowSlotA = slotTimes[i % slotTimes.length];
    const tomorrowSlotB = slotTimes[(i + 1) % slotTimes.length];

    // Today's session (last 2 unassigned so Day Schedule shows Unassigned tray too)
    await prisma.therapySession.create({
      data: {
        clinicId: CLINIC_ID,
        therapyCaseId: therapyCase.id,
        therapistId: primaryDoc.id,
        doctorId: i >= 6 ? null : primaryDoc.id,
        patientPackageId: patientPkg.id,
        scheduledAt: atLocalTime(0, todaySlot),
        status: 'SCHEDULED',
      },
    });

    // Tomorrow (Monday!) 2 back-to-back sessions with different doctors
    await prisma.therapySession.create({
      data: {
        clinicId: CLINIC_ID,
        therapyCaseId: therapyCase.id,
        therapistId: primaryDoc.id,
        doctorId: primaryDoc.id,
        patientPackageId: patientPkg.id,
        scheduledAt: atLocalTime(1, tomorrowSlotA),
        status: 'SCHEDULED',
      },
    });
    await prisma.therapySession.create({
      data: {
        clinicId: CLINIC_ID,
        therapyCaseId: therapyCase.id,
        therapistId: secondaryDoc.id,
        doctorId: secondaryDoc.id,
        patientPackageId: patientPkg.id,
        scheduledAt: atLocalTime(1, tomorrowSlotB),
        status: 'SCHEDULED',
      },
    });
  }

  const [staff, patients, cases, sessions, invoices] = await Promise.all([
    prisma.staffProfile.count({ where: { clinicId: CLINIC_ID } }),
    prisma.patient.count({ where: { clinicId: CLINIC_ID } }),
    prisma.therapyCase.count({ where: { clinicId: CLINIC_ID } }),
    prisma.therapySession.count({ where: { clinicId: CLINIC_ID } }),
    prisma.invoice.count({ where: { clinicId: CLINIC_ID } }),
  ]);
  console.log('Demo seed complete:', { staff, patients, cases, sessions, invoices });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
