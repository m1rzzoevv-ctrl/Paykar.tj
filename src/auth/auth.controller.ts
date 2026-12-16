import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Admin } from '../admins/admin.entity.js';
import { AdminOnly, type AuthAdmin, CurrentAdmin, Public } from './auth.decorators.js';
import { ChangePasswordDto, LoginDto, LoginResponseDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { LoginThrottle } from './login-throttle.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly throttle: LoginThrottle,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Admin sign-in',
    description:
      'Returns a token. In Swagger press **Authorize** (top right) and paste the token to try admin routes.',
  })
  @ApiOkResponse({ type: LoginResponseDto })
  @ApiUnauthorizedResponse({ description: 'Wrong username or password' })
  @ApiTooManyRequestsResponse({ description: 'Too many failed tries, wait 15 minutes' })
  async login(@Body() dto: LoginDto) {
    const key = dto.username.trim().toLowerCase();
    this.throttle.check(key);
    try {
      const result = await this.auth.login(dto.username, dto.password);
      this.throttle.reset(key);
      return result;
    } catch (e) {
      this.throttle.fail(key);
      throw e;
    }
  }

  @Get('me')
  @AdminOnly()
  @ApiOperation({ summary: 'Who am I (the signed-in admin)' })
  @ApiOkResponse({ type: Admin })
  me(@CurrentAdmin() admin: AuthAdmin) {
    return this.auth.me(admin.id);
  }

  @Patch('password')
  @AdminOnly()
  @HttpCode(204)
  @ApiOperation({ summary: 'Change my password' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'Current password is wrong or the new one is too short' })
  changePassword(@CurrentAdmin() admin: AuthAdmin, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(admin.id, dto.currentPassword, dto.newPassword);
  }
}
