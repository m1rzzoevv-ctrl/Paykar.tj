import { Body, Controller, Get, HttpCode, Patch, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Customer } from '../customers/customer.entity.js';
import { Order } from '../orders/order.entity.js';
import { CustomerAuthResponseDto, CustomerLoginDto, PlaceMyOrderDto, RegisterDto, UpdateMeDto } from './account.dto.js';
import { AccountService } from './account.service.js';
import { type AuthCustomer, CurrentCustomer, CustomerOnly, Public } from './auth.decorators.js';
import { ChangePasswordDto } from './auth.dto.js';
import { LoginThrottle } from './login-throttle.js';

@ApiTags('Customer account')
@Controller('account')
export class AccountController {
  constructor(
    private readonly account: AccountService,
    private readonly throttle: LoginThrottle,
  ) {}

  @Public()
  @Post('register')
  @ApiOperation({
    summary: 'Customer sign-up',
    description: 'Makes an account and signs in at once. Press **Authorize**, and paste `accessToken` under **customer**.',
  })
  @ApiCreatedResponse({ type: CustomerAuthResponseDto })
  @ApiBadRequestResponse({ description: 'Validation failed (password: at least 8 characters)' })
  @ApiConflictResponse({ description: 'Phone already registered' })
  register(@Body() dto: RegisterDto) {
    return this.account.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Customer sign-in', description: 'Phone and password. Returns a customer token.' })
  @ApiOkResponse({ type: CustomerAuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'Wrong phone or password' })
  @ApiTooManyRequestsResponse({ description: 'Too many failed tries, wait 15 minutes' })
  async login(@Body() dto: CustomerLoginDto) {
    const key = `customer:${dto.phone}`;
    this.throttle.check(key);
    try {
      const result = await this.account.login(dto.phone, dto.password);
      this.throttle.reset(key);
      return result;
    } catch (e) {
      this.throttle.fail(key);
      throw e;
    }
  }

  @Get('me')
  @CustomerOnly()
  @ApiOperation({ summary: 'My profile' })
  @ApiOkResponse({ type: Customer })
  me(@CurrentCustomer() c: AuthCustomer) {
    return this.account.me(c.id);
  }

  @Patch('me')
  @CustomerOnly()
  @ApiOperation({ summary: 'Change my name, phone, email or address' })
  @ApiOkResponse({ type: Customer })
  @ApiConflictResponse({ description: 'Phone already registered' })
  updateMe(@CurrentCustomer() c: AuthCustomer, @Body() dto: UpdateMeDto) {
    return this.account.updateMe(c.id, dto);
  }

  @Patch('password')
  @CustomerOnly()
  @HttpCode(204)
  @ApiOperation({ summary: 'Change my password' })
  @ApiNoContentResponse()
  @ApiBadRequestResponse({ description: 'Current password is wrong or the new one is too short' })
  changePassword(@CurrentCustomer() c: AuthCustomer, @Body() dto: ChangePasswordDto) {
    return this.account.changePassword(c.id, dto.currentPassword, dto.newPassword);
  }

  @Get('orders')
  @CustomerOnly()
  @ApiOperation({ summary: 'My orders, newest first' })
  @ApiOkResponse({ type: [Order] })
  myOrders(@CurrentCustomer() c: AuthCustomer) {
    return this.account.myOrders(c.id);
  }

  @Post('orders')
  @CustomerOnly()
  @ApiOperation({ summary: 'Place an order as me', description: 'Same as POST /orders, without customerId.' })
  @ApiCreatedResponse({ type: Order })
  @ApiBadRequestResponse({ description: 'Validation failed or unknown product' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  placeOrder(@CurrentCustomer() c: AuthCustomer, @Body() dto: PlaceMyOrderDto) {
    return this.account.placeOrder(c.id, dto);
  }
}
