import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Headers,
  Query,
  Req,
} from '@nestjs/common';
import { buildTextPdf } from '../billing/pdf';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { Authenticated } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { requireClinicId } from '../../common/tenant/clinic-context';
import { OpenWaService } from './openwa.service';

class UpdateWhatsappAutomationDto {
  @IsOptional()
  @IsBoolean()
  whatsappAutoSendBills?: boolean;

  @IsOptional()
  @IsBoolean()
  whatsappAutoSendReports?: boolean;
}

class SendWhatsappTestDto {
  @IsString()
  to!: string;

  @IsOptional()
  @IsIn(['TEXT', 'SAMPLE_BILL'])
  testType?: 'TEXT' | 'SAMPLE_BILL';

  @IsOptional()
  @IsString()
  text?: string;
}

@ApiTags('WhatsApp')
@Controller('whatsapp')
export class WhatsappController {
  constructor(private openWaService: OpenWaService) {}

  @Post('connect')
  @ApiBearerAuth()
  @Authenticated('settings.edit')
  @ApiOperation({ summary: 'Initialize/start OpenWA session for clinic and register webhook' })
  connect(@CurrentUser() user: { sub?: string; clinicId?: string }) {
    return this.openWaService.connectClinic(requireClinicId(user), user.sub);
  }

  @Get('qr')
  @ApiBearerAuth()
  @Authenticated('settings.view')
  @ApiOperation({ summary: 'Get OpenWA QR code (data:image/png;base64,...) for in-app scanning' })
  getQr(@CurrentUser() user: { clinicId?: string }) {
    return this.openWaService.getQr(requireClinicId(user));
  }

  @Get('status')
  @ApiBearerAuth()
  @Authenticated('settings.view')
  @ApiOperation({ summary: 'Get clinic WhatsApp connection status & automation settings' })
  getStatus(@CurrentUser() user: { clinicId?: string }) {
    return this.openWaService.getStatus(requireClinicId(user));
  }

  @Get('monitor')
  @ApiBearerAuth()
  @Authenticated('billing.invoice.view')
  @ApiOperation({ summary: 'WhatsApp bill delivery monitor: summary counts and message list' })
  monitor(
    @CurrentUser() user: { clinicId?: string },
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.openWaService.listBillMessages(requireClinicId(user), {
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
      status,
      search,
      startDate,
      endDate,
    });
  }

  @Patch('automation')
  @ApiBearerAuth()
  @Authenticated('settings.edit')
  @ApiOperation({ summary: 'Toggle WhatsApp auto-send for bills and investigation reports' })
  updateAutomation(
    @Body() body: UpdateWhatsappAutomationDto,
    @CurrentUser() user: { sub?: string; clinicId?: string },
  ) {
    return this.openWaService.updateAutomationSettings(
      requireClinicId(user),
      body,
      user.sub,
    );
  }

  @Post('disconnect')
  @ApiBearerAuth()
  @Authenticated('settings.edit')
  @ApiOperation({ summary: 'Disconnect/unlink clinic WhatsApp session' })
  disconnect(@CurrentUser() user: { sub?: string; clinicId?: string }) {
    return this.openWaService.disconnect(requireClinicId(user), user.sub);
  }

  @Post('test')
  @ApiBearerAuth()
  @Authenticated('settings.edit')
  @ApiOperation({ summary: 'Send a test WhatsApp message or sample bill/report from the linked clinic session' })
  sendTest(
    @Body() body: SendWhatsappTestDto,
    @CurrentUser() user: { clinicId?: string },
  ) {
    const clinicId = requireClinicId(user);
    if (body.testType === 'SAMPLE_BILL') {
      const samplePdf = buildTextPdf('Sample Bill / Receipt', [
        'Patient: Test Patient (P00001)',
        'Invoice: INV-TEST-001',
        'Status: PAID',
        'Total: Rs. 500.00',
        'Paid: Rs. 500.00',
        'Balance Due: Rs. 0.00',
        '',
        'This is a test bill PDF from SPHEAR Pro WhatsApp integration.',
      ]);
      return this.openWaService.sendDocumentForClinic(clinicId, {
        to: body.to,
        buffer: samplePdf,
        mimeType: 'application/pdf',
        filename: 'sample-bill.pdf',
        caption: body.text?.trim() || 'Sample bill PDF from SPHEAR Pro WhatsApp integration.',
        type: 'INVOICE',
      });
    }
    return this.openWaService.sendTextForClinic(clinicId, {
      to: body.to,
      text: body.text?.trim() || 'Test message from SPHEAR Pro HIS-Lite WhatsApp integration.',
    });
  }

  @Post('webhook')
  @ApiOperation({ summary: 'OpenWA webhook receiver (HMAC-SHA256 verified)' })
  webhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('x-openwa-signature') signature: string | undefined,
    @Headers('x-openwa-event') event: string | undefined,
    @Body() body: any,
  ) {
    const raw = req.rawBody ?? Buffer.from(JSON.stringify(body ?? {}));
    return this.openWaService.handleWebhook(raw, signature, event, body);
  }
}

