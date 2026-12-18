import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { AdminRole } from '../admins/admin.entity.js';
import { CUSTOMER, IS_PUBLIC, ROLES } from './auth.decorators.js';
import { AuthGuard } from './auth.guard.js';

function setup(meta: Record<string, unknown>, admin: object | null, verify = vi.fn().mockResolvedValue({ sub: 1 })) {
  const reflector = { getAllAndOverride: (key: string) => meta[key] } as unknown as Reflector;
  const jwt = { verifyAsync: verify } as unknown as JwtService;
  const repo = { findOneBy: vi.fn().mockResolvedValue(admin) };
  const customers = { findOneBy: vi.fn().mockResolvedValue({ id: 7, phone: '+998901234567' }) };
  const guard = new AuthGuard(reflector, jwt, repo as never, customers as never);
  const req: Record<string, any> = { headers: {} };
  const ctx = {
    getHandler: () => null,
    getClass: () => null,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { guard, req, ctx };
}

const admin = (role: AdminRole, isActive = true) => ({ id: 1, username: 'a', role, isActive });

describe('AuthGuard', () => {
  it('lets public routes through without a token', async () => {
    const { guard, ctx } = setup({ [IS_PUBLIC]: true }, null);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('rejects a missing token', async () => {
    const { guard, ctx } = setup({}, admin(AdminRole.ADMIN));
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a bad token', async () => {
    const { guard, req, ctx } = setup({}, admin(AdminRole.ADMIN), vi.fn().mockRejectedValue(new Error('bad')));
    req.headers.authorization = 'Bearer nope';
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a blocked admin', async () => {
    const { guard, req, ctx } = setup({}, admin(AdminRole.ADMIN, false));
    req.headers.authorization = 'Bearer t';
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a role that is not allowed', async () => {
    const { guard, req, ctx } = setup({ [ROLES]: [AdminRole.ADMIN] }, admin(AdminRole.MANAGER));
    req.headers.authorization = 'Bearer t';
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('keeps customer tokens out of admin routes', async () => {
    const { guard, req, ctx } = setup({}, admin(AdminRole.SUPER_ADMIN), vi.fn().mockResolvedValue({ sub: 7, typ: 'customer' }));
    req.headers.authorization = 'Bearer t';
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('keeps admin tokens out of customer routes', async () => {
    const { guard, req, ctx } = setup({ [CUSTOMER]: true }, admin(AdminRole.SUPER_ADMIN));
    req.headers.authorization = 'Bearer t';
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('lets a customer token into customer routes and sets req.customer', async () => {
    const { guard, req, ctx } = setup({ [CUSTOMER]: true }, null, vi.fn().mockResolvedValue({ sub: 7, typ: 'customer' }));
    req.headers.authorization = 'Bearer t';
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.customer).toEqual({ id: 7, phone: '+998901234567' });
  });

  it('always lets a super admin in and sets req.admin', async () => {
    const { guard, req, ctx } = setup({ [ROLES]: [AdminRole.MANAGER] }, admin(AdminRole.SUPER_ADMIN));
    req.headers.authorization = 'Bearer t';
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.admin).toEqual({ id: 1, username: 'a', role: AdminRole.SUPER_ADMIN });
  });
});
