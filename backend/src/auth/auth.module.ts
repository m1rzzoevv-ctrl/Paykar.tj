import { Logger, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { Admin } from '../admins/admin.entity.js';
import { Customer } from '../customers/customer.entity.js';
import { Order } from '../orders/order.entity.js';
import { OrdersModule } from '../orders/orders.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService, TOKEN_TTL } from './auth.service.js';
import { LoginThrottle } from './login-throttle.js';

function jwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) return secret;
  new Logger('Auth').warn(
    'JWT_SECRET is missing or shorter than 32 characters. Using a random one: admins must sign in again after every restart.',
  );
  return randomBytes(48).toString('hex');
}

@Module({
  imports: [
    TypeOrmModule.forFeature([Admin, Customer, Order]),
    OrdersModule,
    JwtModule.registerAsync({
      useFactory: () => ({ secret: jwtSecret(), signOptions: { expiresIn: TOKEN_TTL as never } }),
    }),
  ],
  controllers: [AuthController, AccountController],
  providers: [AuthService, AccountService, LoginThrottle, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
