import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { SoapDiscipline } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import {
  SoapTemplateSchemaConfig,
  buildDefaultSoapSchemaConfig,
  inferDisciplineFromTherapyName,
} from './soap-template-defaults';

@Injectable()
export class SoapTemplateService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private auditService: AuditService,
  ) {}

  async listTemplates(
    clinicId: string,
    filters?: { therapyTypeId?: string; discipline?: SoapDiscipline; includeInactive?: boolean },
  ) {
    const where: Record<string, any> = { clinicId };
    if (!filters?.includeInactive) where.isActive = true;
    if (filters?.therapyTypeId) where.therapyTypeId = filters.therapyTypeId;
    if (filters?.discipline) where.discipline = filters.discipline;

    return this.prisma.soapTemplateMaster.findMany({
      where,
      include: { therapyType: { select: { id: true, name: true } } },
      orderBy: [{ isDefault: 'desc' }, { discipline: 'asc' }, { name: 'asc' }],
    });
  }

  async getTemplate(id: string, clinicId: string) {
    const template = await this.prisma.soapTemplateMaster.findFirst({
      where: { id, clinicId },
      include: { therapyType: { select: { id: true, name: true } } },
    });
    if (!template) throw new NotFoundException('SOAP template not found');
    return template;
  }

  async resolveDefaultTemplate(
    clinicId: string,
    opts?: { therapyTypeId?: string | null; discipline?: SoapDiscipline | null },
  ) {
    if (opts?.therapyTypeId) {
      const byType = await this.prisma.soapTemplateMaster.findFirst({
        where: { clinicId, therapyTypeId: opts.therapyTypeId, isActive: true, isDefault: true },
      });
      if (byType) return byType;

      const anyByType = await this.prisma.soapTemplateMaster.findFirst({
        where: { clinicId, therapyTypeId: opts.therapyTypeId, isActive: true },
        orderBy: { updatedAt: 'desc' },
      });
      if (anyByType) return anyByType;
    }

    if (opts?.discipline) {
      const byDiscipline = await this.prisma.soapTemplateMaster.findFirst({
        where: { clinicId, discipline: opts.discipline, isActive: true, isDefault: true },
      });
      if (byDiscipline) return byDiscipline;
    }

    return this.prisma.soapTemplateMaster.findFirst({
      where: { clinicId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
  }

  private async clearSiblingDefaults(
    tx: any,
    clinicId: string,
    therapyTypeId: string | null | undefined,
    discipline: SoapDiscipline,
    excludeId?: string,
  ) {
    const where: Record<string, any> = {
      clinicId,
      isDefault: true,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    };
    if (therapyTypeId) {
      where.therapyTypeId = therapyTypeId;
    } else {
      where.therapyTypeId = null;
      where.discipline = discipline;
    }
    await tx.soapTemplateMaster.updateMany({ where, data: { isDefault: false } });
  }

  async createTemplate(
    clinicId: string,
    data: {
      name: string;
      discipline?: SoapDiscipline;
      therapyTypeId?: string | null;
      description?: string;
      isDefault?: boolean;
      schemaConfig?: SoapTemplateSchemaConfig;
    },
    createdBy?: string,
  ) {
    const name = data.name?.trim();
    if (!name) throw new BadRequestException('Template name is required');

    let therapyTypeName: string | undefined;
    if (data.therapyTypeId) {
      const tt = await this.prisma.therapyType.findFirst({
        where: { id: data.therapyTypeId, clinicId },
        select: { id: true, name: true },
      });
      if (!tt) throw new BadRequestException('Therapy type not found in this clinic');
      therapyTypeName = tt.name;
    }

    const discipline: SoapDiscipline =
      data.discipline || (therapyTypeName ? inferDisciplineFromTherapyName(therapyTypeName) : 'CUSTOM');
    const schemaConfig = data.schemaConfig ?? buildDefaultSoapSchemaConfig(discipline);

    const created = await this.prisma.$transaction(async (tx: any) => {
      if (data.isDefault) {
        await this.clearSiblingDefaults(tx, clinicId, data.therapyTypeId, discipline);
      }
      return tx.soapTemplateMaster.create({
        data: {
          clinicId,
          therapyTypeId: data.therapyTypeId ?? null,
          name,
          discipline,
          description: data.description,
          isDefault: Boolean(data.isDefault),
          isActive: true,
          version: 1,
          schemaConfig,
        },
        include: { therapyType: { select: { id: true, name: true } } },
      });
    });

    await this.auditService.log({
      clinicId,
      actorId: createdBy,
      actorType: 'user',
      action: 'SOAP_TEMPLATE_CREATED',
      entityType: 'SoapTemplateMaster',
      entityId: created.id,
      result: 'SUCCESS',
      metadata: { name, discipline, isDefault: created.isDefault },
    });

    return created;
  }

  async updateTemplate(
    id: string,
    clinicId: string,
    data: {
      name?: string;
      discipline?: SoapDiscipline;
      therapyTypeId?: string | null;
      description?: string;
      isDefault?: boolean;
      isActive?: boolean;
      schemaConfig?: SoapTemplateSchemaConfig;
    },
    updatedBy?: string,
  ) {
    const existing = await this.getTemplate(id, clinicId);

    if (data.therapyTypeId) {
      const tt = await this.prisma.therapyType.findFirst({
        where: { id: data.therapyTypeId, clinicId },
        select: { id: true },
      });
      if (!tt) throw new BadRequestException('Therapy type not found in this clinic');
    }

    const nextDiscipline = data.discipline ?? existing.discipline;
    const nextTherapyTypeId =
      data.therapyTypeId !== undefined ? data.therapyTypeId : existing.therapyTypeId;

    const updated = await this.prisma.$transaction(async (tx: any) => {
      if (data.isDefault === true) {
        await this.clearSiblingDefaults(tx, clinicId, nextTherapyTypeId, nextDiscipline, id);
      }

      return tx.soapTemplateMaster.update({
        where: { id },
        data: {
          ...(data.name !== undefined ? { name: data.name.trim() } : {}),
          ...(data.discipline !== undefined ? { discipline: data.discipline } : {}),
          ...(data.therapyTypeId !== undefined ? { therapyTypeId: data.therapyTypeId } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.isDefault !== undefined ? { isDefault: data.isDefault } : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
          ...(data.schemaConfig !== undefined
            ? { schemaConfig: data.schemaConfig, version: existing.version + 1 }
            : {}),
        },
        include: { therapyType: { select: { id: true, name: true } } },
      });
    });

    await this.auditService.log({
      clinicId,
      actorId: updatedBy,
      actorType: 'user',
      action: 'SOAP_TEMPLATE_UPDATED',
      entityType: 'SoapTemplateMaster',
      entityId: id,
      result: 'SUCCESS',
      metadata: { version: updated.version, isDefault: updated.isDefault },
    });

    return updated;
  }

  async setDefaultTemplate(id: string, clinicId: string, updatedBy?: string) {
    return this.updateTemplate(id, clinicId, { isDefault: true, isActive: true }, updatedBy);
  }

  async duplicateTemplate(
    id: string,
    clinicId: string,
    name?: string,
    createdBy?: string,
  ) {
    const source = await this.getTemplate(id, clinicId);
    return this.createTemplate(
      clinicId,
      {
        name: name?.trim() || `${source.name} (Copy)`,
        discipline: source.discipline,
        therapyTypeId: source.therapyTypeId,
        description: source.description ?? undefined,
        isDefault: false,
        schemaConfig: source.schemaConfig as SoapTemplateSchemaConfig,
      },
      createdBy,
    );
  }

  async deactivateTemplate(id: string, clinicId: string, updatedBy?: string) {
    const existing = await this.getTemplate(id, clinicId);
    if (existing.isDefault) {
      throw new BadRequestException('Cannot deactivate the default template; set another default first');
    }
    return this.updateTemplate(id, clinicId, { isActive: false }, updatedBy);
  }

  /**
   * Automatically creates a default editable SOAP template whenever a new TherapyType is added.
   */
  async ensureDefaultForTherapyType(
    clinicId: string,
    therapyTypeId: string,
    therapyTypeName: string,
    createdBy?: string,
  ) {
    const existing = await this.prisma.soapTemplateMaster.findFirst({
      where: { clinicId, therapyTypeId, isActive: true },
    });
    if (existing) return existing;

    const discipline = inferDisciplineFromTherapyName(therapyTypeName);
    return this.createTemplate(
      clinicId,
      {
        name: `${therapyTypeName} (Default)`,
        discipline,
        therapyTypeId,
        description: `Auto-created default editable SOAP template for ${therapyTypeName}.`,
        isDefault: true,
        schemaConfig: buildDefaultSoapSchemaConfig(discipline),
      },
      createdBy,
    );
  }
}

