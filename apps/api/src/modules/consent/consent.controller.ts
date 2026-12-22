import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { Authenticated } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { requireClinicId } from '../../common/tenant/clinic-context';
import { ConsentService } from './consent.service';
import {
  PublishNoticeVersionDto,
  SendConsentOtpDto,
  SubmitPatientConsentDto,
  WithdrawConsentDto,
} from './dto/consent.dto';

@ApiTags('DPDP Consent')
@Controller('consent')
export class ConsentController {
  constructor(private consentService: ConsentService) {}

  // ---------------------------------------------------------------------------
  // PUBLIC PATIENT-FACING ENDPOINTS (no staff JWT required)
  // ---------------------------------------------------------------------------

  @Get('public/notice/:clinicId')
  @ApiOperation({ summary: 'Public DPDP Privacy Notice (EN & TA) for a clinic' })
  getPublicNotice(@Param('clinicId') clinicId: string) {
    return this.consentService.getPublicPrivacyNotice(clinicId);
  }

  @Get('public/session/:token')
  @ApiOperation({ summary: 'Public consent session & active EN/TA notices for patient-facing screen' })
  getPublicSession(@Param('token') token: string) {
    return this.consentService.getPublicSession(token);
  }

  @Post('public/session/:token/submit')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit patient affirmative consent + OTP verification' })
  submitPublicConsent(
    @Param('token') token: string,
    @Body() dto: SubmitPatientConsentDto,
    @Req() req: Request,
  ) {
    return this.consentService.submitPublicConsent(
      token,
      dto,
      req.ip,
      req.get('user-agent'),
    );
  }

  // ---------------------------------------------------------------------------
  // FRONT-OFFICE & CLINIC STAFF ENDPOINTS
  // ---------------------------------------------------------------------------

  @Post('otp/send')
  @ApiBearerAuth()
  @Authenticated('patients.create')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send DPDP Consent WhatsApp OTP + Notice link to patient mobile' })
  sendConsentOtp(
    @CurrentUser() user: { id?: string; sub?: string; clinicId?: string },
    @Body() dto: SendConsentOtpDto,
    @Req() req: Request,
  ) {
    const clinicId = requireClinicId(user);
    const origin =
      req.get('origin') ||
      `${req.protocol}://${req.get('host')}`;
    return this.consentService.sendConsentOtp(
      clinicId,
      user.id || user.sub,
      dto,
      origin,
    );
  }

  @Get('otp/status/:token')
  @ApiBearerAuth()
  @Authenticated('patients.view')
  @ApiOperation({ summary: 'Poll whether patient completed affirmative consent & OTP' })
  getSessionStatus(
    @CurrentUser() user: { clinicId?: string },
    @Param('token') token: string,
  ) {
    return this.consentService.getSessionStatus(requireClinicId(user), token);
  }

  @Get('patients/:patientId')
  @ApiBearerAuth()
  @Authenticated('patients.view')
  @ApiOperation({ summary: 'Get patient DPDP consent records & audit details' })
  getPatientConsents(
    @CurrentUser() user: { clinicId?: string },
    @Param('patientId') patientId: string,
  ) {
    return this.consentService.getPatientConsents(requireClinicId(user), patientId);
  }

  @Post('patients/:patientId/withdraw')
  @ApiBearerAuth()
  @Authenticated('patients.edit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Withdraw patient DPDP consent for a specific purpose' })
  withdrawPatientConsent(
    @CurrentUser() user: { id?: string; sub?: string; clinicId?: string },
    @Param('patientId') patientId: string,
    @Body() dto: WithdrawConsentDto,
  ) {
    return this.consentService.withdrawPatientConsent(
      requireClinicId(user),
      patientId,
      user.id || user.sub,
      dto,
    );
  }

  @Get('notices')
  @ApiBearerAuth()
  @Authenticated('patients.view')
  @ApiOperation({ summary: 'List active clinic DPDP Privacy Notice versions' })
  getClinicNotices(@CurrentUser() user: { clinicId?: string }) {
    return this.consentService.getClinicNotices(requireClinicId(user));
  }

  @Post('notices')
  @ApiBearerAuth()
  @Authenticated('settings.manage')
  @ApiOperation({ summary: 'Publish a new clinic DPDP Privacy Notice version (EN / TA)' })
  publishNoticeVersion(
    @CurrentUser() user: { id?: string; sub?: string; clinicId?: string },
    @Body() dto: PublishNoticeVersionDto,
  ) {
    return this.consentService.publishNoticeVersion(
      requireClinicId(user),
      user.id || user.sub,
      dto,
    );
  }
}
