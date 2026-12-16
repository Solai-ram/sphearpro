import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import {
  formatDocumentNumber,
  loadPatientNumberConfig,
  nextDocumentNumber,
} from '../../common/numbering/document-number';

@Injectable()
export class PatientsService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private auditService: AuditService,
  ) {}

  async findById(id: string, clinicId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id, clinicId, deletedAt: null },
      include: {
        appointments: { take: 5, orderBy: { appointmentAt: 'desc' } },
        opCases: { take: 5, orderBy: { createdAt: 'desc' } },
        therapyCases: { take: 5, orderBy: { createdAt: 'desc' } },
        invoices: { take: 5, orderBy: { issueDate: 'desc' } },
        documents: { take: 5, orderBy: { uploadedAt: 'desc' } },
        timelineEvents: { take: 10, orderBy: { occurredAt: 'desc' } },
      },
    });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  async findByPatientNumber(patientNumber: string, clinicId: string) {
    const raw = patientNumber.trim();
    const cfg = await loadPatientNumberConfig(this.prisma, clinicId);
    const candidates = new Set<string>([raw]);
    if (/^\d+$/.test(raw)) {
      candidates.add(formatDocumentNumber(cfg, parseInt(raw, 10)));
    }
    const patient = await this.prisma.patient.findFirst({
      where: {
        clinicId,
        deletedAt: null,
        OR: [...candidates].map((value) => ({
          patientNumber: { equals: value, mode: 'insensitive' },
        })),
      },
      include: {
        appointments: { take: 50, orderBy: { appointmentAt: 'desc' } },
        opCases: {
          take: 100,
          orderBy: { createdAt: 'desc' },
          include: { provider: { select: { id: true, name: true, staffType: true } } },
        },
        therapyCases: { take: 50, orderBy: { createdAt: 'desc' } },
        invoices: { take: 50, orderBy: { issueDate: 'desc' } },
        documents: { take: 50, orderBy: { uploadedAt: 'desc' } },
        timelineEvents: { take: 100, orderBy: { occurredAt: 'desc' } },
      },
    });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  async findAll(params: {
    page?: number;
    limit?: number;
    search?: string;
    gender?: string;
    clinicId: string;
  }) {
    const { page = 1, limit = 20, search, gender, clinicId } = params;
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const skip = (safePage - 1) * safeLimit;

    const where: Prisma.PatientWhereInput = {
      clinicId,
      deletedAt: null,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { patientNumber: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (gender) {
      where.gender = gender as any;
    }

    const [data, total] = await Promise.all([
      this.prisma.patient.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              appointments: true,
              opCases: true,
              therapyCases: true,
              invoices: true,
              documents: true,
            },
          },
        },
      }),
      this.prisma.patient.count({ where }),
    ]);

    return {
      data,
      meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
    };
  }

  async create(data: {
    name: string;
    dateOfBirth?: Date | string;
    gender?: string;
    phone?: string;
    alternatePhone?: string;
    email?: string;
    address?: Record<string, any>;
    emergencyContact?: Record<string, any>;
    createdBy?: string;
    clinicId: string;
  }) {
    if (!data.name || !data.name.trim()) throw new BadRequestException('Patient name is required');
    if (data.name.trim().length > 100) throw new BadRequestException('Patient name must be 100 characters or less');
    if (data.phone && data.phone.trim() && !/^\+?[0-9][0-9\s-]{6,14}$/.test(data.phone.trim())) {
      throw new BadRequestException('Enter a valid phone number (7–15 digits)');
    }
    if (data.email) {
      const existing = await this.prisma.patient.findFirst({
        where: { clinicId: data.clinicId, email: data.email, deletedAt: null },
      });
      if (existing) throw new ConflictException('Email already registered');
    }

    if (data.phone && data.phone.trim()) {
      const samePhoneAndName = await this.prisma.patient.findFirst({
        where: {
          clinicId: data.clinicId,
          phone: data.phone.trim(),
          name: { equals: data.name.trim(), mode: 'insensitive' },
          deletedAt: null,
        },
      });
      if (samePhoneAndName) {
        throw new ConflictException(
          `Patient ${samePhoneAndName.name} (${samePhoneAndName.patientNumber}) is already registered with this name and phone. Open that patient record instead.`,
        );
      }
    }

    const generatePatientNumber = async (): Promise<string> => {
      return nextDocumentNumber(
        this.prisma,
        data.clinicId,
        'patient',
        async (stem) => {
          try {
            const escapedStem = stem.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
            const rows = await (this.prisma as any).$queryRawUnsafe(
              `SELECT "patientNumber" FROM "patients" WHERE "clinicId" = $1 AND "patientNumber" ~ $2 ORDER BY length("patientNumber") DESC, "patientNumber" DESC LIMIT 1`,
              data.clinicId,
              `^${escapedStem}[0-9]+$`,
            );
            if (Array.isArray(rows) && rows.length > 0 && rows[0]?.patientNumber) {
              return rows[0].patientNumber;
            }
          } catch {
            // Fallback if raw query is not supported in environment
          }
          const last = await this.prisma.patient.findFirst({
            where: { clinicId: data.clinicId, patientNumber: { startsWith: stem } },
            orderBy: { patientNumber: 'desc' },
            select: { patientNumber: true },
          });
          return last?.patientNumber;
        },
        async (candidate) => {
          const exists = await this.prisma.patient.findFirst({
            where: { clinicId: data.clinicId, patientNumber: candidate },
            select: { id: true },
          });
          return !!exists;
        },
      );
    };

    let patient: any = null;
    const maxAttempts = 5;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const patientNumber = await generatePatientNumber();
      try {
        patient = await this.prisma.patient.create({
          data: {
            clinicId: data.clinicId,
            patientNumber,
            name: data.name,
            dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
            gender: data.gender as any,
            phone: data.phone,
            alternatePhone: data.alternatePhone,
            email: data.email,
            address: data.address,
            emergencyContact: data.emergencyContact,
            createdBy: data.createdBy,
          },
        });
        break;
      } catch (err: any) {
        const isCollision =
          err?.code === 'P2002' &&
          (Array.isArray(err?.meta?.target)
            ? err.meta.target.includes('patientNumber')
            : String(err?.message || '').includes('patientNumber'));

        if (isCollision && attempt < maxAttempts) {
          continue;
        }
        throw err;
      }
    }

    if (!patient) {
      throw new ConflictException('Failed to generate a unique patient number. Please try again.');
    }

    await this.auditService.log({
      actorId: data.createdBy,
      action: 'PATIENT_CREATED',
      entityType: 'Patient',
      entityId: patient.id,
      result: 'SUCCESS',
      metadata: { patientNumber: patient.patientNumber, name: patient.name, clinicId: data.clinicId },
    });

    await this.addTimelineEvent({
      patientId: patient.id,
      eventType: 'OTHER',
      referenceId: patient.id,
      title: 'Patient Registered',
      description: `Patient ${patient.name} was registered with number ${patient.patientNumber}.`,
      occurredAt: patient.createdAt,
      metadata: { patientNumber: patient.patientNumber },
    });

    return patient;
  }

  async update(id: string, data: {
    name?: string;
    dateOfBirth?: Date | string;
    gender?: string;
    phone?: string;
    alternatePhone?: string;
    email?: string;
    address?: Record<string, any>;
    emergencyContact?: Record<string, any>;
    updatedBy?: string;
  }, clinicId: string) {
    const patient = await this.prisma.patient.findFirst({ where: { id, clinicId } });
    if (!patient || patient.deletedAt) throw new NotFoundException('Patient not found');

    if (data.email && data.email !== patient.email) {
      const existing = await this.prisma.patient.findFirst({
        where: { clinicId, email: data.email, deletedAt: null, NOT: { id } },
      });
      if (existing) throw new ConflictException('Email already registered');
    }

    const changedFields: Record<string, { old: any; new: any }> = {};
    const fieldMap = {
      name: 'name',
      dateOfBirth: 'dateOfBirth',
      gender: 'gender',
      phone: 'phone',
      alternatePhone: 'alternatePhone',
      email: 'email',
      address: 'address',
      emergencyContact: 'emergencyContact',
    };

    for (const [key, field] of Object.entries(fieldMap)) {
      const newValue = (data as any)[key];
      const oldValue = (patient as any)[field];
      if (newValue !== undefined && newValue !== oldValue) {
        changedFields[key] = { old: oldValue, new: newValue };
      }
    }

    const updated = await this.prisma.patient.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.dateOfBirth !== undefined
          ? { dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null }
          : {}),
        ...(data.gender !== undefined ? { gender: data.gender as any } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.alternatePhone !== undefined ? { alternatePhone: data.alternatePhone } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        ...(data.emergencyContact !== undefined ? { emergencyContact: data.emergencyContact } : {}),
      },
    });

    if (Object.keys(changedFields).length) {
      await this.auditService.log({
        actorId: data.updatedBy,
        action: 'PATIENT_UPDATED',
        entityType: 'Patient',
        entityId: id,
        result: 'SUCCESS',
        metadata: { changedFields, clinicId },
      });
    }

    return updated;
  }

  async search(
    query: string,
    limit = 50,
    options?: {
      opRegistered?: boolean;
      clinicId: string;
      visitDate?: string;
      name?: string;
      regNo?: string;
      phone?: string;
      gender?: string;
      dateFrom?: string;
      dateTo?: string;
      matchMode?: 'startsWith' | 'contains';
      doctorId?: string;
      address?: string;
      relationName?: string;
      visitType?: 'OP' | 'THERAPY' | 'ALL';
    },
  ) {
    const where: any = {
      clinicId: options?.clinicId,
      deletedAt: null,
      ...(options?.opRegistered ? { opCases: { some: {} } } : {}),
    };

    const andConditions: any[] = [];
    const isStarts = options?.matchMode === 'startsWith';

    // 1. Name
    const nameVal = (options?.name || '').trim();
    if (nameVal) {
      andConditions.push({
        name: isStarts
          ? { startsWith: nameVal, mode: 'insensitive' }
          : { contains: nameVal, mode: 'insensitive' },
      });
    }

    // 2. Reg No (patientNumber)
    const regNoVal = (options?.regNo || '').trim();
    if (regNoVal) {
      andConditions.push({
        patientNumber: isStarts
          ? { startsWith: regNoVal, mode: 'insensitive' }
          : { contains: regNoVal, mode: 'insensitive' },
      });
    }

    // 3. Phone / Mobile
    const phoneVal = (options?.phone || '').trim();
    if (phoneVal) {
      andConditions.push({
        OR: [
          { phone: { contains: phoneVal } },
          { alternatePhone: { contains: phoneVal } },
        ],
      });
    }

    // 4. Quick query `q`
    const q = (query || '').trim();
    if (q) {
      andConditions.push({
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { patientNumber: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
          { email: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    // 5. Gender
    if (options?.gender && options.gender !== 'ALL') {
      andConditions.push({ gender: options.gender as any });
    }

    // 6. Date Range (dateFrom & dateTo or visitDate)
    const parseSearchDate = (raw?: string, isEnd = false): Date | undefined => {
      if (!raw) return undefined;
      const s = raw.trim();
      if (!s) return undefined;

      // Handle DD-MM-YYYY or DD/MM/YYYY
      if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(s)) {
        const [d, m, y] = s.split(/[-/]/).map(Number);
        return isEnd
          ? new Date(y, m - 1, d, 23, 59, 59, 999)
          : new Date(y, m - 1, d, 0, 0, 0, 0);
      }

      // Handle YYYY-MM-DD or YYYY/MM/DD
      if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(s)) {
        const [y, m, d] = s.split(/[-/]/).map(Number);
        return isEnd
          ? new Date(y, m - 1, d, 23, 59, 59, 999)
          : new Date(y, m - 1, d, 0, 0, 0, 0);
      }

      const parsed = new Date(s);
      if (!Number.isNaN(parsed.getTime())) {
        if (isEnd) {
          parsed.setHours(23, 59, 59, 999);
        } else {
          parsed.setHours(0, 0, 0, 0);
        }
        return parsed;
      }
      return undefined;
    };

    const dFrom = options?.dateFrom || options?.visitDate;
    const dTo = options?.dateTo || options?.visitDate;
    if (dFrom || dTo) {
      const start = parseSearchDate(dFrom, false);
      const end = parseSearchDate(dTo, true);

      if (start || end) {
        const dateRange: any = {};
        if (start) dateRange.gte = start;
        if (end) dateRange.lte = end;

        andConditions.push({
          OR: [
            { createdAt: dateRange },
            { opCases: { some: { createdAt: dateRange } } },
            { appointments: { some: { appointmentAt: dateRange } } },
          ],
        });
      }
    }

    // 7. Doctor
    if (options?.doctorId && options.doctorId !== 'ALL') {
      andConditions.push({
        OR: [
          { opCases: { some: { providerId: options.doctorId } } },
          { appointments: { some: { providerId: options.doctorId } } },
          { therapyCases: { some: { therapistId: options.doctorId } } },
        ],
      });
    }

    // 8. Visit Type (OP, THERAPY, ALL)
    if (options?.visitType === 'OP') {
      andConditions.push({ opCases: { some: {} } });
    } else if (options?.visitType === 'THERAPY') {
      andConditions.push({ therapyCases: { some: {} } });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    return this.prisma.patient.findMany({
      where,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        patientNumber: true,
        name: true,
        phone: true,
        alternatePhone: true,
        email: true,
        gender: true,
        dateOfBirth: true,
        address: true,
        emergencyContact: true,
        createdAt: true,
        opCases: {
          orderBy: { createdAt: 'desc' },
          take: 3,
          select: {
            id: true,
            createdAt: true,
            chiefComplaint: true,
            status: true,
            provider: { select: { id: true, name: true, department: true, specialization: true } },
          },
        },
        appointments: {
          orderBy: { appointmentAt: 'desc' },
          take: 3,
          select: {
            id: true,
            appointmentAt: true,
            provider: { select: { id: true, name: true, department: true, specialization: true } },
          },
        },
        invoices: {
          orderBy: { issueDate: 'desc' },
          take: 5,
          select: { id: true, invoiceNumber: true, issueDate: true, grandTotal: true, status: true },
        },
      },
    });
  }

  async getTimeline(id: string, params: {
    page?: number;
    limit?: number;
    eventType?: string;
    startDate?: Date;
    endDate?: Date;
    clinicId: string;
  }) {
    await this.findById(id, params.clinicId);
    const { page = 1, limit = 50, eventType, startDate, endDate } = params;
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const skip = (safePage - 1) * safeLimit;

    const where: Prisma.PatientTimelineEventWhereInput = {
      patientId: id,
    };

    if (eventType) {
      where.eventType = eventType as any;
    }
    if (startDate || endDate) {
      where.occurredAt = {};
      if (startDate) where.occurredAt.gte = startDate;
      if (endDate) where.occurredAt.lte = endDate;
    }

    const [data, total] = await Promise.all([
      this.prisma.patientTimelineEvent.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: { occurredAt: 'desc' },
      }),
      this.prisma.patientTimelineEvent.count({ where }),
    ]);

    return {
      data,
      meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
    };
  }

  async addTimelineEvent(data: {
    patientId: string;
    eventType: string;
    referenceId: string;
    title: string;
    description?: string;
    occurredAt?: Date;
    metadata?: Record<string, any>;
  }) {
    return this.prisma.patientTimelineEvent.create({
      data: {
        patientId: data.patientId,
        eventType: data.eventType as any,
        referenceId: data.referenceId,
        title: data.title,
        description: data.description,
        occurredAt: data.occurredAt || new Date(),
        metadata: data.metadata,
      },
    });
  }

  // Document-related methods
  async getDocuments(patientId: string, params: {
    page?: number;
    limit?: number;
    category?: string;
    clinicId: string;
  }) {
    await this.findById(patientId, params.clinicId);
    const { page = 1, limit = 20, category, clinicId } = params;
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(Math.max(1, limit), 100);
    const skip = (safePage - 1) * safeLimit;

    const where: any = {
      patientId,
      clinicId,
      isDeleted: false,
    };

    if (category) {
      where.category = category;
    }

    const [data, total] = await Promise.all([
      this.prisma.patientDocument.findMany({
        where,
        skip,
        take: safeLimit,
        orderBy: { uploadedAt: 'desc' },
        include: {
          uploadedBy: { select: { id: true, name: true } },
        },
      }),
      this.prisma.patientDocument.count({ where }),
    ]);

    return {
      data,
      meta: { page: safePage, limit: safeLimit, total, totalPages: Math.ceil(total / safeLimit) },
    };
  }

  async getDocumentCategories() {
    return [
      { value: 'AUDIOGRAM', label: 'Audiogram' },
      { value: 'LAB_REPORT', label: 'Lab Report' },
      { value: 'PRESCRIPTION', label: 'Prescription' },
      { value: 'REFERRAL', label: 'Referral' },
      { value: 'THERAPY_ASSESSMENT', label: 'Therapy Assessment' },
      { value: 'SCANNED', label: 'Scanned' },
      { value: 'OTHER', label: 'Other' },
    ];
  }

  async getStats(id: string, clinicId: string) {
    await this.findById(id, clinicId);
    const [
      appointmentsCount,
      opCasesCount,
      therapyCasesCount,
      invoicesCount,
      totalPaid,
      documentsCount,
      upcomingAppointments,
    ] = await Promise.all([
      this.prisma.appointment.count({ where: { patientId: id, clinicId } }),
      this.prisma.opCase.count({ where: { patientId: id, clinicId } }),
      this.prisma.therapyCase.count({ where: { patientId: id, clinicId } }),
      this.prisma.invoice.count({ where: { patientId: id, clinicId } }),
      this.prisma.payment.aggregate({
        where: { clinicId, invoice: { patientId: id }, status: 'SUCCESS' },
        _sum: { amount: true },
      }),
      this.prisma.patientDocument.count({ where: { patientId: id, clinicId, isDeleted: false } }),
      this.prisma.appointment.findMany({
        where: {
          patientId: id,
          clinicId,
          status: { in: ['BOOKED', 'CHECKED_IN'] },
          appointmentAt: { gte: new Date() },
        },
        orderBy: { appointmentAt: 'asc' },
        take: 5,
      }),
    ]);

    return {
      appointments: appointmentsCount,
      opCases: opCasesCount,
      therapyCases: therapyCasesCount,
      invoices: invoicesCount,
      totalPaid: totalPaid._sum.amount || 0,
      documents: documentsCount,
      upcomingAppointments,
    };
  }

  async delete(id: string, deletedBy: string, clinicId: string) {
    const patient = await this.prisma.patient.findFirst({ where: { id, clinicId } });
    if (!patient || patient.deletedAt) throw new NotFoundException('Patient not found');

    const deleted = await this.prisma.patient.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedBy,
      },
    });

    await this.auditService.log({
      actorId: deletedBy,
      actorType: 'user',
      patientId: id,
      action: 'PATIENT_DELETED',
      entityType: 'Patient',
      entityId: id,
      result: 'SUCCESS',
      metadata: { patientNumber: patient.patientNumber, name: patient.name, clinicId },
    });

    await this.addTimelineEvent({
      patientId: id,
      eventType: 'OTHER',
      referenceId: id,
      title: 'Patient Deleted',
      description: `Patient ${patient.name} (${patient.patientNumber}) was deleted.`,
      occurredAt: new Date(),
      metadata: { patientNumber: patient.patientNumber, deletedBy },
    });

    return { message: 'Patient deleted successfully', patient: deleted };
  }
}