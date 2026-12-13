import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { GoalMetricType, GoalStatus, SoapDiscipline } from '@prisma/client';
import { Authenticated } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { requireClinicId } from '../../common/tenant/clinic-context';
import { SoapTemplateService } from './soap-template.service';
import { SoapGoalsService } from './soap-goals.service';
import { SoapTemplateSchemaConfig } from './soap-template-defaults';

@ApiTags('Therapy')
@ApiBearerAuth()
@Controller('therapy')
export class SoapMastersController {
  constructor(
    private soapTemplateService: SoapTemplateService,
    private soapGoalsService: SoapGoalsService,
  ) {}

  // ---------------------------------------------------------------------------
  // SOAP Template Masters
  // ---------------------------------------------------------------------------

  @Get('soap-templates')
  @Authenticated('therapy.session.view')
  @ApiOperation({ summary: 'List SOAP template masters for the clinic' })
  @ApiQuery({ name: 'therapyTypeId', required: false, type: String })
  @ApiQuery({ name: 'discipline', required: false, enum: SoapDiscipline })
  @ApiQuery({ name: 'includeInactive', required: false, type: Boolean })
  async listTemplates(
    @CurrentUser() user: { clinicId?: string },
    @Query('therapyTypeId') therapyTypeId?: string,
    @Query('discipline') discipline?: SoapDiscipline,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.soapTemplateService.listTemplates(requireClinicId(user), {
      therapyTypeId,
      discipline,
      includeInactive: includeInactive === 'true',
    });
  }

  @Get('soap-templates/resolve')
  @Authenticated('therapy.session.view')
  @ApiOperation({ summary: 'Resolve default SOAP template by therapyTypeId or discipline' })
  @ApiQuery({ name: 'therapyTypeId', required: false, type: String })
  @ApiQuery({ name: 'discipline', required: false, enum: SoapDiscipline })
  async resolveDefaultTemplate(
    @CurrentUser() user: { clinicId?: string },
    @Query('therapyTypeId') therapyTypeId?: string,
    @Query('discipline') discipline?: SoapDiscipline,
  ) {
    return this.soapTemplateService.resolveDefaultTemplate(requireClinicId(user), {
      therapyTypeId,
      discipline,
    });
  }

  @Get('soap-templates/:id')
  @Authenticated('therapy.session.view')
  @ApiOperation({ summary: 'Get SOAP template master by ID' })
  async getTemplate(
    @Param('id') id: string,
    @CurrentUser() user: { clinicId?: string },
  ) {
    return this.soapTemplateService.getTemplate(id, requireClinicId(user));
  }

  @Post('soap-templates')
  @Authenticated('therapy.package.create')
  @ApiOperation({ summary: 'Create a SOAP template master' })
  async createTemplate(
    @Body()
    body: {
      name: string;
      discipline?: SoapDiscipline;
      therapyTypeId?: string | null;
      description?: string;
      isDefault?: boolean;
      schemaConfig?: SoapTemplateSchemaConfig;
    },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapTemplateService.createTemplate(requireClinicId(user), body, user.sub);
  }

  @Patch('soap-templates/:id')
  @Authenticated('therapy.package.create')
  @ApiOperation({ summary: 'Update a SOAP template master' })
  async updateTemplate(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      discipline?: SoapDiscipline;
      therapyTypeId?: string | null;
      description?: string;
      isDefault?: boolean;
      isActive?: boolean;
      schemaConfig?: SoapTemplateSchemaConfig;
    },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapTemplateService.updateTemplate(id, requireClinicId(user), body, user.sub);
  }

  @Post('soap-templates/:id/set-default')
  @Authenticated('therapy.package.create')
  @ApiOperation({ summary: 'Set a SOAP template master as default for its therapy type/discipline' })
  async setDefaultTemplate(
    @Param('id') id: string,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapTemplateService.setDefaultTemplate(id, requireClinicId(user), user.sub);
  }

  @Post('soap-templates/:id/duplicate')
  @Authenticated('therapy.package.create')
  @ApiOperation({ summary: 'Duplicate a SOAP template master' })
  async duplicateTemplate(
    @Param('id') id: string,
    @Body() body: { name?: string },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapTemplateService.duplicateTemplate(
      id,
      requireClinicId(user),
      body?.name,
      user.sub,
    );
  }

  @Delete('soap-templates/:id')
  @Authenticated('therapy.package.create')
  @ApiOperation({ summary: 'Deactivate a non-default SOAP template master' })
  async deactivateTemplate(
    @Param('id') id: string,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapTemplateService.deactivateTemplate(id, requireClinicId(user), user.sub);
  }

  // ---------------------------------------------------------------------------
  // Case Goals Hierarchy (LTG -> STG)
  // ---------------------------------------------------------------------------

  @Get('cases/:caseId/goals')
  @Authenticated('therapy.case.view')
  @ApiOperation({ summary: 'List Long-Term Goals and Short-Term Goals for a therapy case' })
  async listCaseGoals(
    @Param('caseId') caseId: string,
    @CurrentUser() user: { clinicId?: string },
  ) {
    return this.soapGoalsService.listCaseGoals(caseId, requireClinicId(user));
  }

  @Post('cases/:caseId/goals/ltg')
  @Authenticated('therapy.progress.record')
  @ApiOperation({ summary: 'Create a Long-Term Goal (LTG) for a therapy case' })
  async createLongTermGoal(
    @Param('caseId') caseId: string,
    @Body()
    body: {
      discipline?: SoapDiscipline;
      domain: string;
      goalText: string;
      status?: GoalStatus;
      startDate?: string;
      targetDate?: string;
    },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapGoalsService.createLongTermGoal(
      caseId,
      requireClinicId(user),
      body,
      user.sub,
    );
  }

  @Patch('goals/ltg/:id')
  @Authenticated('therapy.progress.record')
  @ApiOperation({ summary: 'Update a Long-Term Goal (LTG)' })
  async updateLongTermGoal(
    @Param('id') id: string,
    @Body()
    body: {
      discipline?: SoapDiscipline;
      domain?: string;
      goalText?: string;
      status?: GoalStatus;
      startDate?: string | null;
      targetDate?: string | null;
    },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapGoalsService.updateLongTermGoal(id, requireClinicId(user), body, user.sub);
  }

  @Delete('goals/ltg/:id')
  @Authenticated('therapy.progress.record')
  @ApiOperation({ summary: 'Delete a Long-Term Goal (LTG)' })
  async deleteLongTermGoal(
    @Param('id') id: string,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapGoalsService.deleteLongTermGoal(id, requireClinicId(user), user.sub);
  }

  @Post('goals/ltg/:ltgId/stg')
  @Authenticated('therapy.progress.record')
  @ApiOperation({ summary: 'Create a Short-Term Goal (STG) under an LTG' })
  async createShortTermGoal(
    @Param('ltgId') ltgId: string,
    @Body()
    body: {
      discipline?: SoapDiscipline;
      domain?: string;
      goalText: string;
      metricType?: GoalMetricType;
      baselineValue?: number | null;
      baselineText?: string;
      targetValue?: number | null;
      targetConsecutiveSessions?: number | null;
      targetCriterion?: string;
      status?: GoalStatus;
      startDate?: string;
      targetDate?: string;
    },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapGoalsService.createShortTermGoal(
      ltgId,
      requireClinicId(user),
      body,
      user.sub,
    );
  }

  @Patch('goals/stg/:id')
  @Authenticated('therapy.progress.record')
  @ApiOperation({ summary: 'Update a Short-Term Goal (STG)' })
  async updateShortTermGoal(
    @Param('id') id: string,
    @Body()
    body: {
      discipline?: SoapDiscipline;
      domain?: string;
      goalText?: string;
      metricType?: GoalMetricType;
      baselineValue?: number | null;
      baselineText?: string | null;
      targetValue?: number | null;
      targetConsecutiveSessions?: number | null;
      targetCriterion?: string | null;
      status?: GoalStatus;
      startDate?: string | null;
      targetDate?: string | null;
    },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapGoalsService.updateShortTermGoal(id, requireClinicId(user), body, user.sub);
  }

  @Delete('goals/stg/:id')
  @Authenticated('therapy.progress.record')
  @ApiOperation({ summary: 'Delete a Short-Term Goal (STG)' })
  async deleteShortTermGoal(
    @Param('id') id: string,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapGoalsService.deleteShortTermGoal(id, requireClinicId(user), user.sub);
  }
}

