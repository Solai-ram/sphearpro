import { IsString, MinLength } from 'class-validator';

export class AdminLoginDto {
  @IsString()
  @MinLength(1)
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

export class AdminMfaVerifyDto {
  @IsString()
  @MinLength(10)
  mfaToken!: string;

  @IsString()
  @MinLength(4)
  code!: string;
}

export class AdminMfaConfirmSetupDto {
  @IsString()
  @MinLength(10)
  setupToken!: string;

  @IsString()
  @MinLength(6)
  code!: string;
}

export class AdminMfaCodeDto {
  @IsString()
  @MinLength(6)
  code!: string;
}

