import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { CommunicationController } from './communication.controller';
import { CommunicationService } from './communication.service';
import { WhatsAppQueueWorker } from './whatsapp-queue.worker';
import { WhatsAppQueueService } from './whatsapp-queue.service';
import { WhatsAppAdapter } from './whatsapp.adapter';
import { OpenWaService } from './openwa.service';
import { WhatsappController } from './whatsapp.controller';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    BullModule.registerQueue(
      { name: 'whatsapp' },
      { name: 'email' },
      { name: 'notifications' },
    ),
    AuditModule,
  ],
  controllers: [CommunicationController, WhatsappController],
  providers: [
    CommunicationService,
    WhatsAppQueueWorker,
    WhatsAppQueueService,
    WhatsAppAdapter,
    OpenWaService,
  ],
  exports: [CommunicationService, WhatsAppQueueService, OpenWaService],
})
export class CommunicationModule {}