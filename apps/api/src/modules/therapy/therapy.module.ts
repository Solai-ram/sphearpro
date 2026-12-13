import { Module, forwardRef } from '@nestjs/common';
import { TherapyController } from './therapy.controller';
import { TherapyService } from './therapy.service';
import { SoapMastersController } from './soap-masters.controller';
import { SoapTemplateService } from './soap-template.service';
import { SoapGoalsService } from './soap-goals.service';
import { SoapNoteController } from './soap-note.controller';
import { SoapNoteService } from './soap-note.service';
import { SoapReportsController } from './soap-reports.controller';
import { SoapGroupReportsService } from './soap-group-reports.service';
import { AuditModule } from '../audit/audit.module';
import { BillingModule } from '../billing/billing.module';
import { AiModule } from '../ai/ai.module';
import { CommunicationModule } from '../communication/communication.module';

@Module({
  imports: [AuditModule, forwardRef(() => BillingModule), AiModule, CommunicationModule],
  controllers: [TherapyController, SoapMastersController, SoapNoteController, SoapReportsController],
  providers: [TherapyService, SoapTemplateService, SoapGoalsService, SoapNoteService, SoapGroupReportsService],
  exports: [TherapyService, SoapTemplateService, SoapGoalsService, SoapNoteService, SoapGroupReportsService],
})
export class TherapyModule {}
