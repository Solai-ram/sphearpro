import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { CashDrawerController } from './cash-drawer.controller';
import { CashDrawerService } from './cash-drawer.service';
import { AuditModule } from '../audit/audit.module';
import { CommunicationModule } from '../communication/communication.module';

@Module({
  imports: [AuditModule, CommunicationModule],
  controllers: [BillingController, CashDrawerController],
  providers: [BillingService, CashDrawerService],
  exports: [BillingService, CashDrawerService],
})
export class BillingModule {}
