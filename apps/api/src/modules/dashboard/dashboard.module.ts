import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { ReportsController } from './reports.controller';
import { DashboardService } from './dashboard.service';
import { ReportsService } from './reports.service';
import { DoctorDashboardService } from './doctor-dashboard.service';
import { TherapyDashboardService } from './therapy-dashboard.service';

@Module({
  controllers: [DashboardController, ReportsController],
  providers: [DashboardService, ReportsService, DoctorDashboardService, TherapyDashboardService],
})
export class DashboardModule {}
