import { Controller, Post, Body, Res, HttpCode, HttpStatus, Get, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response, Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { ClinicSignupDto } from './dto/clinic-signup.dto';
import { RefreshDto } from './dto/refresh.dto';
import { ChangePasswordDto, ForgotPasswordDto, ResetPasswordDto } from './dto/password.dto';
import { AdminLoginDto, AdminMfaCodeDto, AdminMfaConfirmSetupDto, AdminMfaVerifyDto } from './dto/admin-mfa.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { OptionalJwtAuthGuard } from './guards/optional-jwt-auth.guard';
import { THROTTLE_POLICY } from './auth-throttle.policy';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api',
    });
  }

  private clearRefreshCookie(res: Response) {
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api',
    });
  }

  @Post('clinic-signup')
  @Throttle({
    default: { limit: THROTTLE_POLICY.clinicSignup.limit, ttl: THROTTLE_POLICY.clinicSignup.ttlMs },
  })
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Public clinic registration (creates Clinic + ADMIN user)' })
  async clinicSignup(
    @Body() dto: ClinicSignupDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.registerClinic(dto, req.ip, req.get('user-agent'));
    this.setRefreshCookie(res, result.refreshToken);
    return {
      clinic: result.clinic,
      user: result.user,
      accessToken: result.accessToken,
    };
  }

  @Post('login')
  @Throttle({ default: { limit: THROTTLE_POLICY.login.limit, ttl: THROTTLE_POLICY.login.ttlMs } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login' })
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(loginDto, req.ip, req.get('user-agent'));
    this.setRefreshCookie(res, result.refreshToken);
    // Never return refreshToken in JSON (XSS mitigation)
    return { user: result.user, accessToken: result.accessToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'User logout (clears refresh cookie even without Bearer)' })
  async logout(
    @CurrentUser('id') userId: string | undefined,
    @CurrentUser('sub') sub: string | undefined,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.refreshToken as string | undefined;
    await this.authService.logout(userId || sub || null, refreshToken, req.ip, req.get('user-agent'));
    this.clearRefreshCookie(res);
    return { success: true };
  }

  @Post('refresh')
  @Throttle({ default: { limit: THROTTLE_POLICY.refresh.limit, ttl: THROTTLE_POLICY.refresh.ttlMs } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token' })
  async refresh(
    @Body() body: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.refreshToken || body?.refreshToken;
    if (!refreshToken) {
      return { accessToken: null };
    }

    const tokens = await this.authService.refreshTokens(refreshToken, req.ip, req.get('user-agent'));
    this.setRefreshCookie(res, tokens.refreshToken);
    return { accessToken: tokens.accessToken };
  }

  @Post('forgot-password')
  @Throttle({
    default: {
      limit: THROTTLE_POLICY.forgotPassword.limit,
      ttl: THROTTLE_POLICY.forgotPassword.ttlMs,
    },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset' })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.authService.forgotPassword(dto.email, req.ip, req.get('user-agent'));
  }

  @Post('reset-password')
  @Throttle({
    default: {
      limit: THROTTLE_POLICY.resetPassword.limit,
      ttl: THROTTLE_POLICY.resetPassword.ttlMs,
    },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password with token' })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return this.authService.resetPassword(dto.token, dto.newPassword, req.ip, req.get('user-agent'));
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Throttle({
    default: {
      limit: THROTTLE_POLICY.changePassword.limit,
      ttl: THROTTLE_POLICY.changePassword.ttlMs,
    },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change own password' })
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @CurrentUser() jwtUser: any,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = jwtUser?.sub || jwtUser?.id;
    const result = await this.authService.changePassword(
      userId,
      dto.currentPassword,
      dto.newPassword,
      req.ip,
      req.get('user-agent'),
    );
    // All sessions are revoked after a password change.
    this.clearRefreshCookie(res);
    return result;
  }

  @Post('exit-support')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Exit clinic support session and return to Super Admin platform console' })
  async exitSupport(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const returnToken = req.cookies?.platformReturnToken;
    if (!returnToken) {
      return { restored: false };
    }
    const tokens = await this.authService.restorePlatformSession(returnToken);
    this.setRefreshCookie(res, tokens.refreshToken);
    res.clearCookie('platformReturnToken', { path: '/api/auth' });
    return { restored: true, accessToken: tokens.accessToken };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  async me(@CurrentUser() jwtUser: any) {
    const userId = jwtUser?.sub || jwtUser?.id;
    return this.authService.getProfile(userId, jwtUser?.permissions || []);
  }

  @Post('admin/login')
  @Throttle({
    default: { limit: THROTTLE_POLICY.adminLogin.limit, ttl: THROTTLE_POLICY.adminLogin.ttlMs },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Developer / Super-Admin login (requires MFA step)' })
  async adminLogin(@Body() loginDto: AdminLoginDto, @Req() req: Request) {
    return this.authService.adminLogin(loginDto, req.ip, req.get('user-agent'));
  }

  @Post('admin/mfa/verify')
  @Throttle({
    default: {
      limit: THROTTLE_POLICY.adminMfaVerify.limit,
      ttl: THROTTLE_POLICY.adminMfaVerify.ttlMs,
    },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify Super-Admin TOTP or backup code and issue session' })
  async verifyAdminMfa(
    @Body() dto: AdminMfaVerifyDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.verifyAdminMfa(
      dto.mfaToken,
      dto.code,
      req.ip,
      req.get('user-agent'),
    );
    this.setRefreshCookie(res, result.refreshToken);
    return {
      user: result.user,
      accessToken: result.accessToken,
      remainingBackupCodes: result.remainingBackupCodes,
    };
  }

  @Post('admin/mfa/confirm-setup')
  @Throttle({
    default: {
      limit: THROTTLE_POLICY.adminMfaVerify.limit,
      ttl: THROTTLE_POLICY.adminMfaVerify.ttlMs,
    },
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm first-time or rotated Super-Admin MFA setup' })
  async confirmAdminMfaSetup(
    @Body() dto: AdminMfaConfirmSetupDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.confirmAdminMfaSetup(
      dto.setupToken,
      dto.code,
      req.ip,
      req.get('user-agent'),
    );
    this.setRefreshCookie(res, result.refreshToken);
    return {
      user: result.user,
      accessToken: result.accessToken,
      backupCodes: result.backupCodes,
    };
  }

  @Get('admin/mfa/status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get Super-Admin MFA status' })
  async adminMfaStatus(@CurrentUser() jwtUser: any) {
    return this.authService.getAdminMfaStatus(jwtUser?.sub || jwtUser?.id);
  }

  @Post('admin/mfa/setup')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Begin rotating Super-Admin TOTP secret' })
  async beginAdminMfaSetup(@CurrentUser() jwtUser: any) {
    return this.authService.beginAdminMfaRotation(jwtUser?.sub || jwtUser?.id);
  }

  @Post('admin/mfa/regenerate-backup-codes')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Regenerate Super-Admin MFA backup codes' })
  async regenerateAdminBackupCodes(@CurrentUser() jwtUser: any, @Body() dto: AdminMfaCodeDto) {
    return this.authService.regenerateAdminBackupCodes(jwtUser?.sub || jwtUser?.id, dto.code);
  }
}
