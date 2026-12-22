import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { ConsentPurpose } from '@prisma/client';

export class SendConsentOtpDto {
  @IsString()
  @MinLength(8)
  mobileNumber!: string;

  @IsOptional()
  @IsString()
  patientId?: string;

  @IsOptional()
  @IsString()
  patientName?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(120)
  ageYears?: number;

  @IsOptional()
  @IsBoolean()
  isMinor?: boolean;

  @IsOptional()
  @IsString()
  guardianName?: string;

  @IsOptional()
  @IsString()
  guardianRelation?: string;

  @IsOptional()
  @IsString()
  guardianMobile?: string;

  @IsOptional()
  @IsString()
  originUrl?: string;
}

export class SubmitPatientConsentDto {
  @IsString()
  @MinLength(4)
  otp!: string;

  @IsIn(['en', 'ta'])
  language!: 'en' | 'ta';

  @IsBoolean()
  affirmativeChecked!: boolean;

  @IsOptional()
  @IsBoolean()
  marketingOptIn?: boolean;

  @IsOptional()
  @IsIn(['PATIENT_SCREEN_WHATSAPP_OTP', 'PATIENT_LINK_WHATSAPP_OTP', 'GUARDIAN_SCREEN_WHATSAPP_OTP'])
  captureMethod?: 'PATIENT_SCREEN_WHATSAPP_OTP' | 'PATIENT_LINK_WHATSAPP_OTP' | 'GUARDIAN_SCREEN_WHATSAPP_OTP';

  @IsOptional()
  @IsString()
  guardianName?: string;

  @IsOptional()
  @IsString()
  guardianRelation?: string;

  @IsOptional()
  @IsString()
  guardianMobile?: string;
}

export class WithdrawConsentDto {
  @IsIn([ConsentPurpose.HEALTHCARE_PROCESSING, ConsentPurpose.MARKETING_PROMOTIONAL])
  purposeCode!: ConsentPurpose;

  @IsString()
  @MinLength(3)
  reason!: string;
}

export class PublishNoticeVersionDto {
  @IsIn(['en', 'ta'])
  language!: 'en' | 'ta';

  @IsString()
  @MinLength(1)
  version!: string;

  @IsString()
  @MinLength(3)
  title!: string;

  @IsString()
  @MinLength(20)
  noticeBody!: string;

  @IsString()
  @MinLength(20)
  statementText!: string;

  @IsOptional()
  @IsString()
  lawfulBasesSummary?: string;

  @IsOptional()
  @IsString()
  grievanceOfficerName?: string;

  @IsOptional()
  @IsString()
  grievanceOfficerEmail?: string;

  @IsOptional()
  @IsString()
  grievanceOfficerPhone?: string;
}

