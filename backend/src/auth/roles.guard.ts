
import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from './decorators/roles.decorator.js';

function normalizeRole(role?: string): string {
  const lower = String(role ?? '').trim().toLowerCase();
  if (lower === 'admin') return 'Admin';
  if (lower === 'faculty' || lower === 'instructor') return 'Faculty';
  if (lower === 'student') return 'Student';
  return String(role ?? '');
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const normalizedUserRole = normalizeRole(user?.role);
    const normalizedRequired = requiredRoles.map((r) => normalizeRole(r));

    if (!user || !normalizedRequired.includes(normalizedUserRole)) {
      throw new ForbiddenException(
        'You do not have permission to access this resource',
      );
    }

    return true;
  }
}
