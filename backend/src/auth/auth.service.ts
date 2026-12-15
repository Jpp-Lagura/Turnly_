import {
  Injectable,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import {
  type AuthAuditRole,
  recordAuthAuditEvent,
} from './auth-audit.util.js';
import * as bcrypt from 'bcrypt';


@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

 

  async findAvailableDepartments() {
  return this.prisma.department.findMany({
    select: {
      departmentId: true,
      departmentName: true,
      description: true,
    },
    orderBy: {
      departmentName: 'asc',
    },
  });
}



async register(dto: RegisterDto) {
  const role = dto.role === 'instructor' ? 'Faculty' : 'Student';
  const email = dto.email.trim().toLowerCase();
  const existingUser = await this.prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new ConflictException('Email is already registered.');
  }

  if (role === 'Student' && !dto.studentId?.trim()) {
    throw new BadRequestException('Student ID is required.');
  }
  if (role === 'Faculty' && !dto.department?.trim() && !dto.departmentId) {
    throw new BadRequestException('Department is required for instructor registration.');
  }

  const passwordHash = await bcrypt.hash(dto.password, 10);
  const departmentName =
    role === 'Faculty' ? dto.department?.trim() || 'General' : 'General';

  const registered = await this.prisma.$transaction(async (tx) => {
    const department = dto.departmentId
      ? await tx.department.findUnique({
          where: { departmentId: dto.departmentId },
        })
      : await tx.department.upsert({
          where: { departmentName },
          update: {},
          create: { departmentName },
        });

    if (!department) {
      throw new NotFoundException('Selected department does not exist.');
    }

    const user = await tx.user.create({
      data: {
        email,
        name: dto.name.trim(),
        passwordHash,
        role,
      },
    });

    const profile =
      role === 'Student'
        ? await tx.student.create({
            data: {
              userId: user.userId,
              departmentId: department.departmentId,
              name: dto.name.trim(),
              studentNumber: dto.studentId?.trim(),
            },
          })
        : await tx.faculty.create({
            data: {
              userId: user.userId,
              departmentId: department.departmentId,
              name: dto.name.trim(),
            },
          });

    return {
      user,
      profile,
      department: department.departmentName,
    };
  });

  const frontendUser = {
    id: registered.user.userId,
    name: registered.profile.name,
    email: registered.user.email,
    role: role === 'Faculty' ? 'instructor' : 'student',
    studentId:
      role === 'Student' && 'studentNumber' in registered.profile
        ? registered.profile.studentNumber
        : '',
    department: registered.department,
    status: registered.user.status,
  };

  return {
    access_token: await this.jwtService.signAsync({
      sub: registered.user.userId,
      email: registered.user.email,
      role: registered.user.role,
    }),
    user: frontendUser,
  };
}


  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();
    const isAdminHandle = email === 'admin';
    const user = isAdminHandle
      ? await this.prisma.user.findFirst({
          where: { role: 'Admin' },
          include: {
            student: { include: { department: true } },
            faculty: { include: { department: true } },
          },
        })
      : await this.prisma.user.findUnique({
          where: { email },
          include: {
            student: { include: { department: true } },
            faculty: { include: { department: true } },
          },
        });

    if (!user) {
      throw new UnauthorizedException(
        isAdminHandle ? 'Unauthorized' : 'Incorrect email or password',
      );
    }

    const isPrivilegedRole = user.role === 'Admin' || user.role === 'Faculty';
    const invalidCredentialMessage = isPrivilegedRole
      ? 'Unauthorized'
      : 'Incorrect email or password';

    const passwordMatch = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!passwordMatch) {
      throw new UnauthorizedException(invalidCredentialMessage);
    }
    if (user.status !== 'Active') {
      throw new UnauthorizedException('This account is inactive.');
    }

    const payload = {
      sub: user.userId,
      email: user.email,
      role: user.role,
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
      user: {
        id: user.userId,
        name: user.name ?? user.student?.name ?? user.faculty?.name ?? user.email,
        email: user.email,
        role: user.role === 'Faculty' ? 'instructor' : user.role.toLowerCase(),
        studentId: user.student?.studentNumber ?? '',
        department:
          user.student?.department.departmentName ??
          user.faculty?.department.departmentName ??
          '',
        status: user.status,
      },
    };
  }

  private passwordFingerprint(passwordHash: string): string {
    return createHash('sha256').update(passwordHash).digest('hex').slice(0, 24);
  }

  private resolveAuditIdentity(user: {
    userId: number;
    email: string;
    name?: string | null;
    role: string;
    student?: { name?: string | null; studentNumber?: string | null } | null;
    faculty?: { name?: string | null } | null;
  }): {
    actorId: number;
    actorName: string;
    actorRole: AuthAuditRole;
    studentId: string | undefined;
  } {
    const actorName =
      user.name?.trim() ||
      user.student?.name?.trim() ||
      user.faculty?.name?.trim() ||
      user.email;
    const actorRole: AuthAuditRole =
      user.role === 'Faculty'
        ? 'Instructor'
        : user.role === 'Admin'
          ? 'Admin'
          : 'Student';
    const studentId = user.student?.studentNumber?.trim() || undefined;
    return {
      actorId: user.userId,
      actorName,
      actorRole,
      studentId,
    };
  }

  async forgotPassword(dto: ForgotPasswordDto, ipAddress?: string | null) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { student: true, faculty: true },
    });

    if (!user) {
      await recordAuthAuditEvent(this.prisma, {
        actorName: email || 'Unknown visitor',
        actorEmail: email,
        actorRole: 'Unauthenticated',
        action: 'PASSWORD_RESET_FAILED',
        targetId: email || 'unknown',
        status: 'FAILURE',
        ipAddress,
        newValues: {
          accountEmail: email,
          method: 'forgot-password',
          step: 'request',
          reason: 'No account was found for that email address.',
        },
        transactionType: 'Password reset failed',
        transactionDescription: `Failed password reset request for unknown email (${email})`,
      });
      throw new NotFoundException('No account was found for that email address.');
    }

    const identity = this.resolveAuditIdentity(user);

    if (user.role === 'Admin') {
      const reason =
        'Administrator passwords cannot be reset through self-service recovery.';
      await recordAuthAuditEvent(this.prisma, {
        actorId: identity.actorId,
        actorName: identity.actorName,
        actorEmail: user.email,
        actorRole: identity.actorRole,
        action: 'PASSWORD_RESET_FAILED',
        targetId: user.email,
        status: 'FAILURE',
        ipAddress,
        newValues: {
          accountEmail: user.email,
          accountName: identity.actorName,
          accountRole: identity.actorRole,
          method: 'forgot-password',
          step: 'request',
          reason,
        },
        transactionType: 'Password reset blocked',
        transactionDescription: `Blocked self-service password reset attempt on Admin account (${user.email})`,
      });
      throw new ForbiddenException(reason);
    }

    if (user.status !== 'Active') {
      const reason = 'This account is inactive.';
      await recordAuthAuditEvent(this.prisma, {
        actorId: identity.actorId,
        actorName: identity.actorName,
        actorEmail: user.email,
        actorRole: identity.actorRole,
        action: 'PASSWORD_RESET_FAILED',
        targetId: user.email,
        status: 'FAILURE',
        ipAddress,
        newValues: {
          accountEmail: user.email,
          accountName: identity.actorName,
          accountRole: identity.actorRole,
          method: 'forgot-password',
          step: 'request',
          reason,
        },
        transactionType: 'Password reset failed',
        transactionDescription: `Rejected password reset request for inactive account (${user.email})`,
      });
      throw new ForbiddenException(reason);
    }

    const resetToken = await this.jwtService.signAsync(
      {
        sub: user.userId,
        email: user.email,
        purpose: 'password_reset',
        pwd: this.passwordFingerprint(user.passwordHash),
      },
      { expiresIn: '15m' },
    );

    const auditRecorded = await recordAuthAuditEvent(this.prisma, {
      actorId: identity.actorId,
      actorName: identity.actorName,
      actorEmail: user.email,
      actorRole: identity.actorRole,
      action: 'PASSWORD_RESET_REQUESTED',
      targetId: user.email,
      status: 'SUCCESS',
      ipAddress,
      newValues: {
        accountEmail: user.email,
        accountName: identity.actorName,
        accountRole: identity.actorRole,
        ...(identity.studentId ? { studentId: identity.studentId } : {}),
        method: 'forgot-password',
        expiresInMinutes: 15,
      },
      transactionType: 'Password reset requested',
      transactionDescription: `${identity.actorName} (${user.email}) requested a password reset token`,
      activityAction: 'PASSWORD_RESET_REQUEST',
    });

    return {
      message: 'Reset token generated. Choose a new password below.',
      email: user.email,
      reset_token: resetToken,
      expires_in_minutes: 15,
      audit_recorded: auditRecorded,
    };
  }

  async resetPassword(dto: ResetPasswordDto, ipAddress?: string | null) {
    if (dto.newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters.');
    }
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match.');
    }

    let payload: {
      sub?: unknown;
      email?: unknown;
      purpose?: unknown;
      pwd?: unknown;
    };

    try {
      payload = await this.jwtService.verifyAsync(dto.token.trim());
    } catch {
      const reason = 'Invalid or expired password reset token.';
      await recordAuthAuditEvent(this.prisma, {
        actorName: 'Unknown visitor',
        actorRole: 'Unauthenticated',
        action: 'PASSWORD_RESET_FAILED',
        targetId: 'reset-token',
        status: 'FAILURE',
        ipAddress,
        newValues: { method: 'forgot-password', step: 'reset', reason },
      });
      throw new BadRequestException(reason);
    }

    if (
      payload?.purpose !== 'password_reset' ||
      typeof payload.sub !== 'number' ||
      typeof payload.pwd !== 'string'
    ) {
      const reason = 'Invalid or expired password reset token.';
      await recordAuthAuditEvent(this.prisma, {
        actorName:
          typeof payload?.email === 'string' ? payload.email : 'Unknown visitor',
        actorEmail: typeof payload?.email === 'string' ? payload.email : null,
        actorRole: 'Unauthenticated',
        action: 'PASSWORD_RESET_FAILED',
        targetId:
          typeof payload?.email === 'string' ? payload.email : 'reset-token',
        status: 'FAILURE',
        ipAddress,
        newValues: { method: 'forgot-password', step: 'reset', reason },
      });
      throw new BadRequestException(reason);
    }

    const user = await this.prisma.user.findUnique({
      where: { userId: payload.sub },
      include: { student: true, faculty: true },
    });

    if (!user) {
      throw new BadRequestException('Invalid or expired password reset token.');
    }

    const identity = this.resolveAuditIdentity(user);

    if (user.role === 'Admin') {
      const reason =
        'Administrator passwords cannot be reset through self-service recovery.';
      await recordAuthAuditEvent(this.prisma, {
        actorId: identity.actorId,
        actorName: identity.actorName,
        actorEmail: user.email,
        actorRole: identity.actorRole,
        action: 'PASSWORD_RESET_FAILED',
        targetId: user.email,
        status: 'FAILURE',
        ipAddress,
        newValues: {
          accountEmail: user.email,
          accountName: identity.actorName,
          accountRole: identity.actorRole,
          method: 'forgot-password',
          step: 'reset',
          reason,
        },
      });
      throw new ForbiddenException(reason);
    }

    if (user.status !== 'Active') {
      const reason = 'This account is inactive.';
      await recordAuthAuditEvent(this.prisma, {
        actorId: identity.actorId,
        actorName: identity.actorName,
        actorEmail: user.email,
        actorRole: identity.actorRole,
        action: 'PASSWORD_RESET_FAILED',
        targetId: user.email,
        status: 'FAILURE',
        ipAddress,
        newValues: {
          accountEmail: user.email,
          accountName: identity.actorName,
          accountRole: identity.actorRole,
          method: 'forgot-password',
          step: 'reset',
          reason,
        },
      });
      throw new ForbiddenException(reason);
    }

    if (this.passwordFingerprint(user.passwordHash) !== payload.pwd) {
      const reason =
        'This password reset token has already been used or expired.';
      await recordAuthAuditEvent(this.prisma, {
        actorId: identity.actorId,
        actorName: identity.actorName,
        actorEmail: user.email,
        actorRole: identity.actorRole,
        action: 'PASSWORD_RESET_FAILED',
        targetId: user.email,
        status: 'FAILURE',
        ipAddress,
        newValues: {
          accountEmail: user.email,
          accountName: identity.actorName,
          accountRole: identity.actorRole,
          method: 'forgot-password',
          step: 'reset',
          reason,
        },
      });
      throw new BadRequestException(reason);
    }

    if (await bcrypt.compare(dto.newPassword, user.passwordHash)) {
      throw new BadRequestException(
        'New password must be different from your current password.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { userId: user.userId },
      data: { passwordHash },
    });

    const changedAt = new Date().toISOString();
    const auditRecorded = await recordAuthAuditEvent(this.prisma, {
      actorId: identity.actorId,
      actorName: identity.actorName,
      actorEmail: user.email,
      actorRole: identity.actorRole,
      action: 'PASSWORD_RESET_COMPLETED',
      targetId: user.email,
      status: 'SUCCESS',
      ipAddress,
      newValues: {
        accountEmail: user.email,
        accountName: identity.actorName,
        accountRole: identity.actorRole,
        ...(identity.studentId ? { studentId: identity.studentId } : {}),
        method: 'forgot-password',
        passwordChangedAt: changedAt,
      },
      transactionType: 'Password reset',
      transactionDescription: `${identity.actorName} (${user.email}) reset their account password`,
      activityAction: 'PASSWORD_RESET',
    });

    return {
      message: 'Your password has been reset successfully. You can now log in.',
      email: user.email,
      audit_recorded: auditRecorded,
    };
  }

}