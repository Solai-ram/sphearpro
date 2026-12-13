import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Authenticated } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { requireClinicId } from '../../common/tenant/clinic-context';
import { SoapGroupReportsService } from './soap-group-reports.service';

@ApiTags('Therapy')
@ApiBearerAuth()
@Controller('therapy')
export class SoapReportsController {
  constructor(private soapGroupReportsService: SoapGroupReportsService) {}

  // ---------------------------------------------------------------------------
  // Group Sessions
  // ---------------------------------------------------------------------------

  @Get('group-sessions')
  @Authenticated('therapy.session.view')
  @ApiOperation({ summary: 'List group therapy sessions' })
  async listGroupSessions(@CurrentUser() user: { clinicId?: string }) {
    return this.soapGroupReportsService.listGroupSessions(requireClinicId(user));
  }

  @Post('group-sessions')
  @Authenticated('therapy.session.create')
  @ApiOperation({ summary: 'Create a group therapy session with isolated per-child sessions' })
  async createGroupSession(
    @Body()
    body: {
      title: string;
      therapyTypeId?: string | null;
      doctorId?: string | null;
      scheduledAt: string;
      durationMinutes?: number;
      participantCaseIds: string[];
      sharedActivities?: string;
    },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapGroupReportsService.createGroupSession(
      requireClinicId(user),
      body,
      user.sub,
    );
  }

  @Get('group-sessions/:groupId')
  @Authenticated('therapy.session.view')
  @ApiOperation({ summary: 'Get group session with participant sessions and note statuses' })
  async getGroupSession(
    @Param('groupId') groupId: string,
    @CurrentUser() user: { clinicId?: string },
  ) {
    return this.soapGroupReportsService.getGroupSession(groupId, requireClinicId(user));
  }

  @Patch('group-sessions/:groupId/shared')
  @Authenticated('therapy.note.edit')
  @ApiOperation({ summary: 'Update shared group activities/peer interaction and optionally sync to drafts' })
  async updateGroupSharedContent(
    @Param('groupId') groupId: string,
    @Body()
    body: {
      sharedActivities?: string;
      sharedPeerInteraction?: string;
      applyToDraftNotes?: boolean;
    },
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.soapGroupReportsService.updateGroupSharedContent(
      groupId,
      requireClinicId(user),
      body,
      user.sub,
    );
  }

  // ---------------------------------------------------------------------------
  // Periodic Summary (Report 20), Caregiver Copy, & Structured JSON Export
  // ---------------------------------------------------------------------------

  @Get('cases/:caseId/periodic-summary')
  @Authenticated('therapy.case.view')
  @ApiOperation({ summary: 'Generate periodic progress or discharge summary from stored session data' })
  @ApiQuery({ name: 'fromDate', required: false, type: String })
  @ApiQuery({ name: 'toDate', required: false, type: String })
  @ApiQuery({ name: 'reportType', required: false, enum: ['PROGRESS_REVIEW', 'DISCHARGE_SUMMARY'] })
  async getPeriodicSummary(
    @Param('caseId') caseId: string,
    @CurrentUser() user: { clinicId?: string },
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('reportType') reportType?: 'PROGRESS_REVIEW' | 'DISCHARGE_SUMMARY',
  ) {
    return this.soapGroupReportsService.getPeriodicSummary(caseId, requireClinicId(user), {
      fromDate,
      toDate,
      reportType,
    });
  }

  @Get('cases/:caseId/soap-export')
  @Authenticated('therapy.case.view')
  @ApiOperation({ summary: 'Export structured SOAP notes and goal progress as JSON' })
  async exportCaseSoapJson(
    @Param('caseId') caseId: string,
    @CurrentUser() user: { clinicId?: string },
  ) {
    return this.soapGroupReportsService.exportCaseSoapJson(caseId, requireClinicId(user));
  }

  @Get('soap-notes/:noteId/caregiver-summary')
  @Authenticated('therapy.session.view')
  @ApiOperation({ summary: 'Get caregiver-safe SOAP summary (excludes internal-only fields)' })
  async getCaregiverSummary(
    @Param('noteId') noteId: string,
    @CurrentUser() user: { clinicId?: string },
  ) {
    return this.soapGroupReportsService.getCaregiverSummary(noteId, requireClinicId(user));
  }
}

