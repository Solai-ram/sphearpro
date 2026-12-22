import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes, randomInt } from 'node:crypto';
import * as argon2 from 'argon2';
import { ConsentCaptureMethod, ConsentPurpose, ConsentStatus, LawfulBasis } from '@prisma/client';
import { OpenWaService } from '../communication/openwa.service';
import { AuditService } from '../audit/audit.service';
import { DEFAULT_DPDP_NOTICES } from './consent-templates';
import {
  PublishNoticeVersionDto,
  SendConsentOtpDto,
  SubmitPatientConsentDto,
  WithdrawConsentDto,
} from './dto/consent.dto';

function normalizeMobile(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length < 8) {
    throw new BadRequestException('Please enter a valid patient mobile number.');
  }
  return digits.length === 10 ? `91${digits}` : digits;
}

function maskMobile(mobile: string): string {
  if (!mobile || mobile.length < 4) return '****';
  return `${'*'.repeat(Math.max(4, mobile.length - 4))}${mobile.slice(-4)}`;
}

@Injectable()
export class ConsentService {
  constructor(
    @Inject('PRISMA_CLIENT') private prisma: any,
    private openWaService: OpenWaService,
    private auditService: AuditService,
  ) {}

  async ensureDefaultNotices(clinicId: string) {
    const existing = await this.prisma.consentNoticeVersion.findMany({
      where: { clinicId, isActive: true },
    });
    const haveLangs = new Set(existing.map((n: any) => n.language));

    if (haveLangs.has('en') && haveLangs.has('ta')) {
      return existing;
    }

    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { name: true, email: true, phone: true },
    });

    for (const tpl of DEFAULT_DPDP_NOTICES) {
      if (haveLangs.has(tpl.language)) continue;
      await this.prisma.consentNoticeVersion.upsert({
        where: {
          clinicId_version_language: {
            clinicId,
            version: tpl.version,
            language: tpl.language,
          },
        },
        update: { isActive: true },
        create: {
          clinicId,
          version: tpl.version,
          language: tpl.language,
          title: tpl.title,
          noticeBody: tpl.noticeBody,
          statementText: tpl.statementText,
          lawfulBasesSummary: tpl.lawfulBasesSummary,
          grievanceOfficerName: clinic?.name ? `${clinic.name} Data Protection Desk` : 'Data Protection Desk',
          grievanceOfficerEmail: clinic?.email || null,
          grievanceOfficerPhone: clinic?.phone || null,
          isActive: true,
        },
      });
    }

    return this.prisma.consentNoticeVersion.findMany({
      where: { clinicId, isActive: true },
      orderBy: [{ publishedAt: 'desc' }],
    });
  }

  async sendConsentOtp(
    clinicId: string,
    actorId: string | undefined,
    dto: SendConsentOtpDto,
    fallbackOrigin: string,
  ) {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { id: true, name: true },
    });
    if (!clinic) throw new NotFoundException('Clinic not found');

    await this.ensureDefaultNotices(clinicId);

    const mobile = normalizeMobile(dto.mobileNumber);
    const isMinor = Boolean(dto.isMinor || (typeof dto.ageYears === 'number' && dto.ageYears < 18));
    if (isMinor && (!dto.guardianName?.trim() || !dto.guardianRelation?.trim())) {
      throw new BadRequestException(
        'Parent or legal guardian name and relationship are required for patients under 18 years.',
      );
    }

    const otp = String(randomInt(100000, 999999));
    const otpHash = await argon2.hash(otp);
    const token = randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    const baseOrigin = (dto.originUrl || fallbackOrigin || 'https://sphearpro.tech').replace(/\/$/, '');
    const noticeUrl = `${baseOrigin}/privacy-notice/${clinicId}`;
    const consentUrl = `${baseOrigin}/consent/${token}`;

    const messageText = [
      `*${clinic.name}* — Patient Privacy & Consent (DPDP Act)`,
      '',
      `We collect your personal & medical details strictly for clinical care, therapy, appointments, and billing.`,
      `Full Privacy Notice (EN / தமிழ்): ${noticeUrl}`,
      `Review & Give Consent: ${consentUrl}`,
      '',
      `Your verification OTP is: *${otp}* (valid for 15 minutes).`,
      `Please read the Privacy Notice and check the consent box on screen before entering this OTP.`,
    ].join('\n');

    let deliveryStatus = 'SENT';
    let devOtpPreview: string | undefined;

    try {
      const waResult = await this.openWaService.sendTextForClinic(clinicId, {
        to: mobile,
        text: messageText,
        patientId: dto.patientId,
        referenceType: 'DPDP_CONSENT_OTP',
        type: 'GENERIC',
      });
      if (String(waResult?.providerMsgId || '').startsWith('wamid.mock.') && process.env.NODE_ENV !== 'production') {
        devOtpPreview = otp;
      }
    } catch (err: any) {
      if (process.env.NODE_ENV !== 'production') {
        deliveryStatus = 'MOCK_LOCAL';
        devOtpPreview = otp;
      } else {
        throw err;
      }
    }

    const session = await this.prisma.consentOtpSession.create({
      data: {
        clinicId,
        patientId: dto.patientId || null,
        patientName: dto.patientName?.trim() || null,
        mobileNumber: mobile,
        isMinor,
        guardianName: dto.guardianName?.trim() || null,
        guardianRelation: dto.guardianRelation?.trim() || null,
        guardianMobile: dto.guardianMobile ? normalizeMobile(dto.guardianMobile) : null,
        token,
        otpHash,
        channel: 'WHATSAPP',
        deliveryStatus,
        expiresAt,
        createdBy: actorId || null,
      },
    });

    await this.auditService.log({
      clinicId,
      actorId,
      patientId: dto.patientId,
      action: 'DPDP_CONSENT_OTP_SENT',
      entityType: 'consent_otp_session',
      entityId: session.id,
      result: 'SUCCESS',
      metadata: {
        mobileMasked: maskMobile(mobile),
        isMinor,
        channel: 'WHATSAPP',
        deliveryStatus,
      },
    });

    return {
      sessionId: session.id,
      token: session.token,
      consentUrl,
      noticeUrl,
      mobileMasked: maskMobile(mobile),
      expiresAt: session.expiresAt,
      deliveryStatus,
      ...(devOtpPreview ? { devOtpPreview } : {}),
    };
  }

  async getPublicPrivacyNotice(clinicId: string) {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { id: true, name: true, phone: true, email: true },
    });
    if (!clinic) throw new NotFoundException('Hospital / clinic not found');

    const notices = await this.ensureDefaultNotices(clinicId);
    return {
      clinic,
      notices,
    };
  }

  async getPublicSession(token: string) {
    const session = await this.prisma.consentOtpSession.findUnique({
      where: { token },
      include: {
        clinic: { select: { id: true, name: true, phone: true, email: true } },
      },
    });
    if (!session) throw new NotFoundException('Consent session not found or expired');

    const notices = await this.ensureDefaultNotices(session.clinicId);
    return {
      clinic: session.clinic,
      patientName: session.patientName,
      mobileMasked: maskMobile(session.mobileNumber),
      isMinor: session.isMinor,
      guardianName: session.guardianName,
      guardianRelation: session.guardianRelation,
      expiresAt: session.expiresAt,
      expired: session.expiresAt.getTime() < Date.now(),
      verified: Boolean(session.verifiedAt),
      notices,
    };
  }

  async submitPublicConsent(
    token: string,
    dto: SubmitPatientConsentDto,
    ipAddress?: string,
    userAgent?: string,
  ) {
    // Requirement 1 & 2: OTP verification alone must never be considered consent.
    if (dto.affirmativeChecked !== true) {
      throw new BadRequestException(
        'You must read the Privacy Notice and check the consent box before verifying the OTP.',
      );
    }

    const session = await this.prisma.consentOtpSession.findUnique({
      where: { token },
    });
    if (!session) {
      throw new NotFoundException('Consent session not found');
    }
    if (session.verifiedAt) {
      throw new BadRequestException('Consent has already been completed for this session.');
    }
    if (session.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('This OTP has expired. Please request a new OTP from the front office.');
    }
    if (session.attempts >= session.maxAttempts) {
      throw new BadRequestException('Maximum OTP attempts exceeded. Please request a new OTP.');
    }

    const guardianName = dto.guardianName?.trim() || session.guardianName;
    const guardianRelation = dto.guardianRelation?.trim() || session.guardianRelation;
    const guardianMobile = dto.guardianMobile?.trim() || session.guardianMobile;

    if (session.isMinor && (!guardianName || !guardianRelation)) {
      throw new BadRequestException(
        'Parent or legal guardian name and relationship are mandatory for patients under 18.',
      );
    }

    const otpValid = await argon2.verify(session.otpHash, dto.otp.trim());
    if (!otpValid) {
      await this.prisma.consentOtpSession.update({
        where: { id: session.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid OTP. Please check the code sent to your mobile.');
    }

    const now = new Date();
    const notices = await this.ensureDefaultNotices(session.clinicId);
    const activeNotice =
      notices.find((n: any) => n.language === dto.language) || notices[0];

    const captureMethod: ConsentCaptureMethod = session.isMinor
      ? ConsentCaptureMethod.GUARDIAN_SCREEN_WHATSAPP_OTP
      : dto.captureMethod || ConsentCaptureMethod.PATIENT_SCREEN_WHATSAPP_OTP;

    await this.prisma.consentOtpSession.update({
      where: { id: session.id },
      data: {
        verifiedAt: now,
        guardianName,
        guardianRelation,
        guardianMobile,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      },
    });

    if (session.patientId) {
      await this.createConsentRecordsForPatient({
        clinicId: session.clinicId,
        patientId: session.patientId,
        notice: activeNotice,
        sessionId: session.id,
        language: dto.language,
        marketingOptIn: Boolean(dto.marketingOptIn),
        otpVerifiedAt: now,
        captureMethod,
        guardianName,
        guardianRelation,
        guardianMobile,
        ipAddress,
        userAgent,
      });
    }

    await this.auditService.log({
      clinicId: session.clinicId,
      patientId: session.patientId || undefined,
      action: 'DPDP_CONSENT_ACCEPTED',
      entityType: 'consent_otp_session',
      entityId: session.id,
      result: 'SUCCESS',
      metadata: {
        language: dto.language,
        noticeVersion: activeNotice.version,
        marketingOptIn: Boolean(dto.marketingOptIn),
        isMinor: session.isMinor,
        captureMethod,
        ipAddress,
      },
    });

    return {
      verified: true,
      consentStatus: ConsentStatus.ACCEPTED,
      otpVerifiedAt: now,
      noticeVersion: activeNotice.version,
      language: dto.language,
      marketingOptIn: Boolean(dto.marketingOptIn),
    };
  }

  private async createConsentRecordsForPatient(params: {
    clinicId: string;
    patientId: string;
    notice: any;
    sessionId: string;
    language: string;
    marketingOptIn: boolean;
    otpVerifiedAt: Date;
    captureMethod: ConsentCaptureMethod;
    guardianName?: string | null;
    guardianRelation?: string | null;
    guardianMobile?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
  }) {
    const existing = await this.prisma.patientConsent.findFirst({
      where: {
        patientId: params.patientId,
        otpSessionId: params.sessionId,
      },
    });
    if (existing) return;

    await this.prisma.patientConsent.createMany({
      data: [
        {
          clinicId: params.clinicId,
          patientId: params.patientId,
          noticeVersionId: params.notice.id,
          otpSessionId: params.sessionId,
          purposeCode: ConsentPurpose.HEALTHCARE_PROCESSING,
          lawfulBasis: LawfulBasis.CONSENT,
          status: ConsentStatus.ACCEPTED,
          languageSelected: params.language,
          affirmativeChecked: true,
          consentStatementText: params.notice.statementText,
          otpVerifiedAt: params.otpVerifiedAt,
          captureMethod: params.captureMethod,
          guardianName: params.guardianName || null,
          guardianRelation: params.guardianRelation || null,
          guardianMobile: params.guardianMobile || null,
          ipAddress: params.ipAddress || null,
          userAgent: params.userAgent || null,
        },
        {
          clinicId: params.clinicId,
          patientId: params.patientId,
          noticeVersionId: params.notice.id,
          otpSessionId: params.sessionId,
          purposeCode: ConsentPurpose.MARKETING_PROMOTIONAL,
          lawfulBasis: LawfulBasis.CONSENT,
          status: params.marketingOptIn ? ConsentStatus.ACCEPTED : ConsentStatus.DECLINED,
          languageSelected: params.language,
          affirmativeChecked: params.marketingOptIn,
          consentStatementText:
            params.language === 'ta'
              ? 'விளம்பர மற்றும் சந்தைப்படுத்தல் தகவல்களைப் பெற விருப்ப ஒப்புதல்.'
              : 'Optional consent to receive marketing and promotional communications.',
          otpVerifiedAt: params.otpVerifiedAt,
          captureMethod: params.captureMethod,
          guardianName: params.guardianName || null,
          guardianRelation: params.guardianRelation || null,
          guardianMobile: params.guardianMobile || null,
          ipAddress: params.ipAddress || null,
          userAgent: params.userAgent || null,
        },
      ],
    });
  }

  async getSessionStatus(clinicId: string, token: string) {
    const session = await this.prisma.consentOtpSession.findFirst({
      where: { clinicId, token },
      select: {
        id: true,
        token: true,
        verifiedAt: true,
        expiresAt: true,
        isMinor: true,
        guardianName: true,
        guardianRelation: true,
        mobileNumber: true,
      },
    });
    if (!session) throw new NotFoundException('Consent session not found');
    return {
      ...session,
      mobileMasked: maskMobile(session.mobileNumber),
      verified: Boolean(session.verifiedAt),
      expired: session.expiresAt.getTime() < Date.now(),
    };
  }

  async linkVerifiedSessionToPatient(
    clinicId: string,
    patientId: string,
    token: string,
    actorId?: string,
    language: 'en' | 'ta' = 'en',
    marketingOptIn = false,
  ) {
    const session = await this.prisma.consentOtpSession.findFirst({
      where: { clinicId, token },
    });
    if (!session) throw new NotFoundException('Consent OTP session not found');
    if (!session.verifiedAt) {
      throw new BadRequestException(
        'Patient consent and OTP verification have not been completed yet.',
      );
    }

    await this.prisma.consentOtpSession.update({
      where: { id: session.id },
      data: { patientId, consumedAt: new Date() },
    });

    const notices = await this.ensureDefaultNotices(clinicId);
    const activeNotice = notices.find((n: any) => n.language === language) || notices[0];
    const captureMethod: ConsentCaptureMethod = session.isMinor
      ? ConsentCaptureMethod.GUARDIAN_SCREEN_WHATSAPP_OTP
      : ConsentCaptureMethod.PATIENT_SCREEN_WHATSAPP_OTP;

    await this.createConsentRecordsForPatient({
      clinicId,
      patientId,
      notice: activeNotice,
      sessionId: session.id,
      language,
      marketingOptIn,
      otpVerifiedAt: session.verifiedAt,
      captureMethod,
      guardianName: session.guardianName,
      guardianRelation: session.guardianRelation,
      guardianMobile: session.guardianMobile,
      ipAddress: session.ipAddress,
      userAgent: session.userAgent,
    });

    await this.auditService.log({
      clinicId,
      actorId,
      patientId,
      action: 'DPDP_CONSENT_LINKED_TO_PATIENT',
      entityType: 'patient',
      entityId: patientId,
      result: 'SUCCESS',
      metadata: { sessionId: session.id, noticeVersion: activeNotice.version },
    });
  }

  async getPatientConsents(clinicId: string, patientId: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id: patientId, clinicId },
      select: { id: true, name: true, patientNumber: true, phone: true, dateOfBirth: true },
    });
    if (!patient) throw new NotFoundException('Patient not found');

    const consents = await this.prisma.patientConsent.findMany({
      where: { clinicId, patientId },
      include: {
        noticeVersion: {
          select: {
            version: true,
            language: true,
            title: true,
            grievanceOfficerName: true,
            grievanceOfficerEmail: true,
            grievanceOfficerPhone: true,
          },
        },
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    return { patient, consents };
  }

  async withdrawPatientConsent(
    clinicId: string,
    patientId: string,
    actorId: string | undefined,
    dto: WithdrawConsentDto,
  ) {
    const latest = await this.prisma.patientConsent.findFirst({
      where: {
        clinicId,
        patientId,
        purposeCode: dto.purposeCode,
        status: ConsentStatus.ACCEPTED,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!latest) {
      throw new NotFoundException(`No active accepted consent found for ${dto.purposeCode}`);
    }

    const updated = await this.prisma.patientConsent.update({
      where: { id: latest.id },
      data: {
        status: ConsentStatus.WITHDRAWN,
        withdrawnAt: new Date(),
        withdrawalReason: dto.reason.trim(),
        withdrawnByUserId: actorId || null,
      },
    });

    await this.auditService.log({
      clinicId,
      actorId,
      patientId,
      action: 'DPDP_CONSENT_WITHDRAWN',
      entityType: 'patient_consent',
      entityId: updated.id,
      result: 'SUCCESS',
      metadata: { purposeCode: dto.purposeCode, reason: dto.reason.trim() },
    });

    return updated;
  }

  async getClinicNotices(clinicId: string) {
    return this.ensureDefaultNotices(clinicId);
  }

  async publishNoticeVersion(
    clinicId: string,
    actorId: string | undefined,
    dto: PublishNoticeVersionDto,
  ) {
    await this.prisma.consentNoticeVersion.updateMany({
      where: { clinicId, language: dto.language, isActive: true },
      data: { isActive: false },
    });

    const created = await this.prisma.consentNoticeVersion.upsert({
      where: {
        clinicId_version_language: {
          clinicId,
          version: dto.version.trim(),
          language: dto.language,
        },
      },
      update: {
        title: dto.title.trim(),
        noticeBody: dto.noticeBody.trim(),
        statementText: dto.statementText.trim(),
        lawfulBasesSummary: dto.lawfulBasesSummary?.trim() || null,
        grievanceOfficerName: dto.grievanceOfficerName?.trim() || null,
        grievanceOfficerEmail: dto.grievanceOfficerEmail?.trim() || null,
        grievanceOfficerPhone: dto.grievanceOfficerPhone?.trim() || null,
        isActive: true,
        publishedAt: new Date(),
      },
      create: {
        clinicId,
        version: dto.version.trim(),
        language: dto.language,
        title: dto.title.trim(),
        noticeBody: dto.noticeBody.trim(),
        statementText: dto.statementText.trim(),
        lawfulBasesSummary: dto.lawfulBasesSummary?.trim() || null,
        grievanceOfficerName: dto.grievanceOfficerName?.trim() || null,
        grievanceOfficerEmail: dto.grievanceOfficerEmail?.trim() || null,
        grievanceOfficerPhone: dto.grievanceOfficerPhone?.trim() || null,
        isActive: true,
        createdBy: actorId || null,
      },
    });

    await this.auditService.log({
      clinicId,
      actorId,
      action: 'DPDP_NOTICE_PUBLISHED',
      entityType: 'consent_notice_version',
      entityId: created.id,
      result: 'SUCCESS',
      metadata: { version: created.version, language: created.language },
    });

    return created;
  }
}
