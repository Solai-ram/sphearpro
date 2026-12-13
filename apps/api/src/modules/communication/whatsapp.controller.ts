import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Headers,
  Req,
} from '@nestjs/common';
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
  @IsIn(['TEXT', 'SAMPLE_BILL', 'SAMPLE_REPORT'])
  testType?: 'TEXT' | 'SAMPLE_BILL' | 'SAMPLE_REPORT';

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
      return this.openWaService.sendTextForClinic(clinicId, {
        to: body.to,
        type: 'INVOICE_NOTIFICATION',
        text:
          body.text?.trim() ||
          '*Sample Clinic Bill / Receipt*\nPatient: Test Patient (P00001)\nInvoice #: INV-TEST-001\nStatus: PAID\nTotal: ₹500.00\nPaid: ₹500.00\nBalance Due: ₹0.00\n\nThis is a test bill from SPHEAR Pro.',
      });
    }
    if (body.testType === 'SAMPLE_REPORT') {
      const samplePdf = Buffer.from(
        '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n',
        'utf8',
      );
      return this.openWaService.sendDocumentForClinic(clinicId, {
        to: body.to,
        buffer: samplePdf,
        mimeType: 'application/pdf',
        filename: 'sample-investigation-report.pdf',
        caption:
          body.text?.trim() ||
          'Sample Investigation Report (PDF) from SPHEAR Pro WhatsApp integration.',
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

