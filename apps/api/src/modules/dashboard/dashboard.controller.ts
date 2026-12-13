import { Controller, Get, Patch, Body, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { DoctorDashboardService } from './doctor-dashboard.service';
import { TherapyDashboardService } from './therapy-dashboard.service';
import { Authenticated } from '../../common/decorators/auth.decorator';
import { requireClinicId } from '../../common/tenant/clinic-context';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(
    private dashboardService: DashboardService,
    private doctorDashboardService: DoctorDashboardService,
    private therapyDashboardService: TherapyDashboardService,
  ) {}

  @Get('stats')
  @Authenticated('dashboard.view')
  @ApiOperation({ summary: 'Clinic operational metrics' })
  stats(
    @CurrentUser() user: { clinicId?: string },
    @Query('period') period?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.dashboardService.getMetrics(requireClinicId(user), period, startDate, endDate);
  }

  @Get('metrics')
  @Authenticated('dashboard.view')
  metrics(
    @CurrentUser() user: { clinicId?: string },
    @Query('period') period?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.dashboardService.getMetrics(requireClinicId(user), period, startDate, endDate);
  }

  @Get('today')
  @Authenticated('dashboard.view')
  today(
    @CurrentUser() user: { clinicId?: string },
    @Query('period') period?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.dashboardService.getTodaySchedule(requireClinicId(user), period, startDate, endDate);
  }

  @Get('charts')
  @Authenticated('dashboard.view')
  @ApiOperation({ summary: 'Dashboard chart series and breakdowns' })
  charts(
    @CurrentUser() user: { clinicId?: string },
    @Query('period') period?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.dashboardService.getCharts(requireClinicId(user), period, startDate, endDate);
  }

  @Get('widgets')
  @Authenticated('dashboard.view')
  widgets() {
    return this.dashboardService.listWidgets();
  }

  @Get('layout')
  @Authenticated('dashboard.view')
  layout(@CurrentUser('sub') userId: string) {
    return this.dashboardService.getLayout(userId);
  }

  @Get('doctors')
  @Authenticated('dashboard.view')
  @ApiOperation({ summary: 'List selectable doctors/providers (all for Admin, self for Doctor)' })
  listDoctors(@CurrentUser() user: { sub?: string; clinicId?: string; roles?: string[] }) {
    return this.doctorDashboardService.listSelectableDoctors(
      requireClinicId(user),
      user.sub!,
      user.roles,
    );
  }

  @Get('doctor-performance')
  @Authenticated('dashboard.view')
  @ApiOperation({ summary: 'Doctor-scoped dashboard metrics, consultation counts, and Admin all-doctors comparison' })
  doctorPerformance(
    @CurrentUser() user: { sub?: string; clinicId?: string; roles?: string[] },
    @Query('doctorId') doctorId?: string,
    @Query('period') period?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.doctorDashboardService.getDoctorPerformance({
      clinicId: requireClinicId(user),
      userId: user.sub!,
      roles: user.roles,
      doctorId,
      period,
      startDate,
      endDate,
    });
  }

  @Get('therapy-patients')
  @Authenticated('therapy.case.view')
  @ApiOperation({ summary: 'Dedicated therapy patient dashboard with package utilization, attendance, and goal tracking' })
  therapyPatients(
    @CurrentUser() user: { sub?: string; clinicId?: string; roles?: string[] },
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('therapistId') therapistId?: string,
    @Query('attentionFilter') attentionFilter?: string,
  ) {
    return this.therapyDashboardService.getTherapyPatientDashboard({
      clinicId: requireClinicId(user),
      userId: user.sub!,
      roles: user.roles,
      search,
      status,
      therapistId,
      attentionFilter,
    });
  }

  @Get('notifications')
  @Authenticated()
  @ApiOperation({ summary: 'Role-aware in-app notifications (assigned patients, pending slots, SOAP, dues)' })
  notifications(@CurrentUser() user: { sub?: string; clinicId?: string; roles?: string[] }) {
    return this.dashboardService.getNotifications({
      clinicId: requireClinicId(user),
      userId: user.sub!,
      roles: user.roles,
    });
  }

  @Patch('layout')
  @Authenticated('dashboard.view')
  saveLayout(
    @CurrentUser('sub') userId: string,
    @Body() body: { widgets: Array<{ widgetId: string; positionX: number; positionY: number; width?: number; height?: number; isVisible?: boolean }> },
  ) {
    return this.dashboardService.saveLayout(userId, body.widgets || []);
  }
}
