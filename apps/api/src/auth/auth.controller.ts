import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Req,
  Res,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request as ExpressRequest, Response } from 'express';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterCompanyDto } from './dto/register-company.dto.js';
import { RegisterDriverDto } from './dto/register-driver.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { AllowOnboarding } from './decorators/allow-onboarding.decorator.js';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from './types/authenticated-user.type.js';
import {
  ADMIN_WEB_REFRESH_COOKIE,
  adminWebCookieOptions,
  assertAdminWebRequest,
  readCookie,
} from './web-session.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Post('register/company')
  @ApiOperation({ summary: 'Travel company registration' })
  @ApiBody({ type: RegisterCompanyDto })
  @ApiResponse({ status: 201, description: 'Company registration successful' })
  @ApiResponse({ status: 400, description: 'Invalid input or email already registered' })
  registerCompany(@Body() dto: RegisterCompanyDto) {
    return this.authService.registerCompany(dto);
  }

  @Post('register/driver')
  @ApiOperation({ summary: 'Driver registration' })
  @ApiBody({ type: RegisterDriverDto })
  @ApiResponse({ status: 201, description: 'Driver registration successful' })
  @ApiResponse({ status: 400, description: 'Invalid input or email already registered' })
  registerDriver(@Body() dto: RegisterDriverDto) {
    return this.authService.registerDriver(dto);
  }

  @Post('login')
  @ApiOperation({ summary: 'User login' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials or account denied' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('web/login')
  @ApiOperation({ summary: 'Authenticate an active Super Admin browser session' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 201, description: 'Super Admin browser session created' })
  @ApiResponse({ status: 401, description: 'Invalid credentials or inactive account' })
  @ApiResponse({ status: 403, description: 'Untrusted browser origin or CSRF request' })
  async loginWeb(
    @Body() dto: LoginDto,
    @Req() request: ExpressRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertWebRequest(request);
    const result = await this.authService.loginWeb(dto);
    const { refreshToken, ...responseBody } = result;
    this.setWebRefreshCookie(response, refreshToken);
    return responseBody;
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Refresh access token' })
  @ApiBody({ type: RefreshTokenDto })
  @ApiResponse({ status: 200, description: 'Tokens refreshed successfully' })
  @ApiResponse({ status: 401, description: 'Invalid or expired refresh token' })
  refreshTokens(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto);
  }

  @Post('web/refresh')
  @ApiOperation({ summary: 'Rotate the Super Admin browser refresh cookie' })
  @ApiResponse({ status: 201, description: 'Browser access token refreshed' })
  @ApiResponse({ status: 401, description: 'Invalid, expired, or reused session' })
  @ApiResponse({ status: 403, description: 'Untrusted browser origin or CSRF request' })
  async refreshWeb(
    @Req() request: ExpressRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertWebRequest(request);
    const refreshToken = readCookie(request, ADMIN_WEB_REFRESH_COOKIE);
    if (!refreshToken) {
      throw new UnauthorizedException('Browser refresh session is required');
    }

    const result = await this.authService.refreshWebSession({ refreshToken });
    const { refreshToken: rotatedToken, ...responseBody } = result;
    this.setWebRefreshCookie(response, rotatedToken);
    return responseBody;
  }

  @Post('logout')
  @AllowOnboarding()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'User logout' })
  @ApiResponse({ status: 200, description: 'Logout successful' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  logout(@CurrentUser() user: AuthenticatedUser | undefined) {
    if (typeof user?.id !== 'string' || user.id.trim().length === 0) {
      throw new UnauthorizedException('Unauthenticated');
    }

    return this.authService.logout(user.id);
  }

  @Post('web/logout')
  @ApiOperation({ summary: 'Revoke the current Super Admin browser session' })
  @ApiResponse({ status: 201, description: 'Browser session logged out' })
  @ApiResponse({ status: 403, description: 'Untrusted browser origin or CSRF request' })
  async logoutWeb(
    @Req() request: ExpressRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    this.assertWebRequest(request);
    await this.authService.logoutWebSession(
      readCookie(request, ADMIN_WEB_REFRESH_COOKIE),
    );
    response.clearCookie(
      ADMIN_WEB_REFRESH_COOKIE,
      adminWebCookieOptions(
        this.configService.get<string>('nodeEnv') ?? 'development',
        this.apiPrefix(),
      ),
    );
    return { message: 'Logged out successfully' };
  }

  @Get('me')
  @AllowOnboarding()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiResponse({ status: 200, description: 'User profile retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  private assertWebRequest(request: ExpressRequest): void {
    const origins = this.configService.get<string[]>('corsOrigins') ?? [];
    if (origins.length === 0) {
      throw new ForbiddenException('Browser authentication is not configured');
    }
    assertAdminWebRequest(request, origins);
  }

  private getRefreshTokenTtlMs(): number {
    const expiresInDays =
      this.configService.get<number>('jwtRefreshExpiresInDays') ?? 7;

    return expiresInDays * 24 * 60 * 60 * 1000;
  }

  private setWebRefreshCookie(response: Response, refreshToken: string): void {
    response.cookie(ADMIN_WEB_REFRESH_COOKIE, refreshToken, {
      ...adminWebCookieOptions(
        this.configService.get<string>('nodeEnv') ?? 'development',
        this.apiPrefix(),
        new Date(Date.now() + this.getRefreshTokenTtlMs()),
      ),
    });
  }

  private apiPrefix(): string {
    return (this.configService.get<string>('apiPrefix') ?? 'api/v1')
      .replace(/^\/+|\/+$/g, '');
  }
}
