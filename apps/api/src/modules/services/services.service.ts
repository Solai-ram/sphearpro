import { Injectable, Inject, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma, ServiceMasterCategory } from '@prisma/client';
import { AuditService } from '../audit/audit.service';

const CATEGORIES: ServiceMasterCategory[] = ['CONSULTATION', 'REVIEW', 'OTHER'];

const DEFAULT_SERVICES: Array<{
  code: string;
  name: string;
  category: ServiceMasterCategory;
  price: number;
  description: string;
}> = [
  { code: 'SVC-ENT', name: 'ENT CONSULTATION', category: 'CONSULTATION', price: 500, description: 'ENT specialist consultation' },
  { code: 'SVC-SLP', name: 'SLP CONSULTATION', category: 'CONSULTATION', price: 500, description: 'Speech-Language Pathologist consultation' },
  { code: 'SVC-OT', name: 'OT CONSULTATION', category: 'CONSULTATION', price: 500, description: 'Occupational Therapy consultation' },
  { code: 'SVC-SPED', name: 'SPECIAL EDUCATION CONSULTATION', category: 'CONSULTATION', price: 500, description: 'Special Education consultation' },
  { code: 'SVC-SCHOOL', name: 'SCHOOL CONSULTATION', category: 'CONSULTATION', price: 500, description: 'School readiness / academic consultation' },
  { code: 'SVC-HEAR-TEST', name: 'HEARING TESTING', category: 'OTHER', price: 800, description: 'Audiological / hearing evaluation' },
  { code: 'SVC-HA-TRIAL', name: 'HEARING AID TRIAL', category: 'OTHER', price: 500, description: 'Hearing aid trial & fitting' },
  { code: 'SVC-AUDIO-ACC', name: 'AUDIO ACCESSORIES', category: 'OTHER', price: 300, description: 'Hearing & audio accessories' },
  { code: 'SVC-OTHERS', name: 'OTHERS', category: 'OTHER', price: 0, description: 'Custom / other service (specify at billing)' },
];

function money(value: unknown) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function serialize(row: any) {
  if (!row) return row;
  return { ...row, price: money(row.price), discount: money(row.discount || 0) };
}

@Injectable()
export class ServicesService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private auditService: AuditService,
  ) {}

  categories() {
    return [...CATEGORIES];
  }

  async ensureDefaultsForClinic(clinicId: string) {
    const existingCount = await this.prisma.serviceMaster.count({ where: { clinicId } });
    if (existingCount > 0) return;
    await this.prisma.serviceMaster.createMany({
      data: DEFAULT_SERVICES.map((svc) => ({
        clinicId,
        code: svc.code,
        name: svc.name,
        category: svc.category,
        price: svc.price,
        discount: 0,
        description: svc.description,
        isActive: true,
      })),
      skipDuplicates: true,
    });
  }

  async findAll(params: {
    page?: number;
    limit?: number;
    search?: string;
    category?: ServiceMasterCategory;
    activeOnly?: boolean;
    clinicId: string;
  }) {
    await this.ensureDefaultsForClinic(params.clinicId);
    const page = params.page || 1;
    const limit = params.limit || 100;
    const skip = (page - 1) * limit;
    const where: Prisma.ServiceMasterWhereInput = { clinicId: params.clinicId };
    if (params.category) where.category = params.category;
    if (params.activeOnly) where.isActive = true;
    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { code: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.serviceMaster.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.serviceMaster.count({ where }),
    ]);

    return {
      data: data.map(serialize),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(id: string, clinicId: string) {
    const row = await this.prisma.serviceMaster.findFirst({ where: { id, clinicId } });
    if (!row) throw new NotFoundException('Service not found');
    return serialize(row);
  }

  private async nextUniqueCode(clinicId: string, name: string) {
    const base =
      name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 24) || 'SVC';
    let code = base;
    let n = 1;
    for (;;) {
      const existing = await this.prisma.serviceMaster.findUnique({
        where: { clinicId_code: { clinicId, code } },
      });
      if (!existing) return code;
      n += 1;
      code = `${base}-${n}`.slice(0, 32);
    }
  }

  async create(data: {
    code?: string;
    name: string;
    category?: ServiceMasterCategory;
    price: number;
    discount?: number;
    description?: string;
    isActive?: boolean;
    createdBy?: string;
    clinicId: string;
  }) {
    const name = data.name?.trim();
    if (!name) throw new BadRequestException('name is required');
    if (data.price == null || Number(data.price) < 0) {
      throw new BadRequestException('price must be 0 or greater');
    }
    const category = data.category || 'CONSULTATION';
    if (!CATEGORIES.includes(category)) {
      throw new BadRequestException('Invalid category');
    }

    let code = data.code?.trim().toUpperCase();
    if (!code) {
      code = await this.nextUniqueCode(data.clinicId, name);
    } else {
      const existing = await this.prisma.serviceMaster.findUnique({
        where: { clinicId_code: { clinicId: data.clinicId, code } },
      });
      if (existing) throw new ConflictException(`Service code ${code} already exists`);
    }

    const row = await this.prisma.serviceMaster.create({
      data: {
        clinicId: data.clinicId,
        code,
        name,
        category,
        price: money(data.price),
        discount: money(data.discount || 0),
        description: data.description?.trim() || null,
        isActive: data.isActive !== false,
        createdBy: data.createdBy,
      },
    });

    await this.auditService.log({
      clinicId: data.clinicId,
      actorId: data.createdBy,
      actorType: 'user',
      action: 'SERVICE_MASTER_CREATED',
      entityType: 'ServiceMaster',
      entityId: row.id,
      result: 'SUCCESS',
      metadata: { code, name, category, price: money(data.price), discount: money(data.discount || 0) },
    });

    return serialize(row);
  }

  async update(
    id: string,
    clinicId: string,
    data: {
      name?: string;
      category?: ServiceMasterCategory;
      price?: number;
      discount?: number;
      description?: string;
      isActive?: boolean;
      updatedBy?: string;
    },
  ) {
    await this.findById(id, clinicId);
    if (data.category && !CATEGORIES.includes(data.category)) {
      throw new BadRequestException('Invalid category');
    }
    const row = await this.prisma.serviceMaster.update({
      where: { id },
      data: {
        name: data.name?.trim(),
        category: data.category,
        price: data.price == null ? undefined : money(data.price),
        discount: data.discount == null ? undefined : money(data.discount),
        description: data.description === undefined ? undefined : data.description.trim() || null,
        isActive: data.isActive,
      },
    });

    await this.auditService.log({
      clinicId,
      actorId: data.updatedBy,
      actorType: 'user',
      action: 'SERVICE_MASTER_UPDATED',
      entityType: 'ServiceMaster',
      entityId: id,
      result: 'SUCCESS',
      metadata: { name: row.name },
    });

    return serialize(row);
  }

  async delete(id: string, clinicId: string) {
    await this.findById(id, clinicId);
    return this.prisma.serviceMaster.delete({ where: { id } }).catch(async () => {
      return this.prisma.serviceMaster.update({
        where: { id },
        data: { isActive: false },
      });
    });
  }
}
