import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Admin, AdminRole } from '../admins/admin.entity.js';
import { AuthAdmin, IS_PUBLIC, ROLES } from './auth.decorators.js';

/**
 * Runs on every route. Routes are admin-only unless marked @Public().
 * Checks the Bearer token, that the admin still exists and is active, and the role.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectRepository(Admin) private readonly admins: Repository<Admin>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const [type, token] = String(req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token) throw new UnauthorizedException('Sign in first: Authorization: Bearer <token>');

    let payload: { sub: number };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Token is invalid or expired');
    }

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
