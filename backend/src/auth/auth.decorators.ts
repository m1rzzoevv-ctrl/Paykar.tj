import { applyDecorators, createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AdminRole } from '../admins/admin.entity.js';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';

/** Anyone may call this route, no token needed. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/**
 * Only signed-in admins with one of these roles may call the route.
 * With no roles given, any signed-in admin may. SUPER_ADMIN always may.
 */
export const AdminOnly = (...roles: AdminRole[]) =>
  applyDecorators(
    SetMetadata(ROLES, roles),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'No token, or the token is invalid or expired' }),
    ApiForbiddenResponse({ description: 'Your role may not do this' }),
  );

export interface AuthAdmin {
  id: number;
  username: string;
  role: AdminRole;
}

/** The admin who sent the request (from the token). */
export const CurrentAdmin = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthAdmin => ctx.switchToHttp().getRequest().admin,
);
