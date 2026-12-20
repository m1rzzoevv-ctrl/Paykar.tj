import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Admin, AdminRole } from '../admins/admin.entity.js';
import { Customer } from '../customers/customer.entity.js';
import { AuthAdmin, AuthCustomer, CUSTOMER, IS_PUBLIC, ROLES } from './auth.decorators.js';

/** What a token carries. Customer tokens have typ 'customer'; admin tokens have none. */
export interface TokenPayload {
  sub: number;
  role?: AdminRole;
  typ?: 'customer';
}

/**
 * Runs on every route. Routes are admin-only unless marked @Public() or @CustomerOnly().
 * Checks the Bearer token, that its owner still exists (and, for admins, is active), and the role.
 * A customer token never opens an admin route, and an admin token never opens a customer route.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectRepository(Admin) private readonly admins: Repository<Admin>,
    @InjectRepository(Customer) private readonly customers: Repository<Customer>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    const forCustomer = !!this.reflector.getAllAndOverride<boolean>(CUSTOMER, targets);

    const req = ctx.switchToHttp().getRequest();
    const [type, token] = String(req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException('Sign in first: Authorization: Bearer <token>');

    let payload: TokenPayload;
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Token is invalid or expired');
    }

    if (forCustomer) {
      if (payload.typ !== 'customer') throw new UnauthorizedException('Needs a customer token: POST /account/login');
      const customer = await this.customers.findOneBy({ id: payload.sub });
      if (!customer) throw new UnauthorizedException('Customer not found');
      req.customer = { id: customer.id, phone: customer.phone } satisfies AuthCustomer;
      return true;
    }
    if (payload.typ === 'customer') throw new ForbiddenException('Admins only: a customer token cannot open this route');

    const admin = await this.admins.findOneBy({ id: payload.sub });
    if (!admin || !admin.isActive) throw new UnauthorizedException('Admin not found or blocked');
    req.admin = { id: admin.id, username: admin.username, role: admin.role } satisfies AuthAdmin;

    const roles = this.reflector.getAllAndOverride<AdminRole[] | undefined>(ROLES, targets) ?? [];
    if (roles.length && admin.role !== AdminRole.SUPER_ADMIN && !roles.includes(admin.role)) {
      throw new ForbiddenException(`Needs role: ${roles.join(' or ')}`);
    }
    return true;
  }
}
