import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';
import { computeServerAuditHash } from './auth-audit.util.js';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let auditLedger: Array<Record<string, any>>;
  let prisma: {
    user: {
      findFirst: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    auditLog: {
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
    };
    activityTransaction: {
      create: ReturnType<typeof vi.fn>;
    };
    activityLog: {
      create: ReturnType<typeof vi.fn>;
    };
  };
  let jwtService: {
    signAsync: ReturnType<typeof vi.fn>;
    verifyAsync: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    auditLedger = [];
    prisma = {
      user: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      auditLog: {
        findMany: vi.fn().mockImplementation(async () => [...auditLedger]),
        create: vi.fn().mockImplementation(async ({ data }) => {
          auditLedger.push(data);
          return data;
        }),
      },
      activityTransaction: {
        create: vi.fn().mockResolvedValue({}),
      },
      activityLog: {
        create: vi.fn().mockResolvedValue({}),
      },
    };
    jwtService = {
      signAsync: vi.fn().mockResolvedValue('signed-jwt-token'),
      verifyAsync: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('throws Unauthorized when admin password is wrong or admin handle has no account', async () => {
    const passwordHash = await bcrypt.hash('CorrectAdminPass123', 4);
    prisma.user.findFirst.mockResolvedValueOnce({
      userId: 1,
      email: 'admin@turnly.com',
      name: 'System Admin',
      passwordHash,
      role: 'Admin',
      status: 'Active',
      student: null,
      faculty: null,
    });

    await expect(
      service.login({ email: 'admin', password: 'WrongPassword!' }),
    ).rejects.toThrow(new UnauthorizedException('Unauthorized'));

    prisma.user.findUnique.mockResolvedValueOnce({
      userId: 1,
      email: 'admin@turnly.com',
      name: 'System Admin',
      passwordHash,
      role: 'Admin',
      status: 'Active',
      student: null,
      faculty: null,
    });

    await expect(
      service.login({ email: 'admin@turnly.com', password: 'WrongPassword!' }),
    ).rejects.toThrow(new UnauthorizedException('Unauthorized'));

    prisma.user.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.login({ email: 'ADMIN', password: 'AnyPassword' }),
    ).rejects.toThrow(new UnauthorizedException('Unauthorized'));
  });

  it('throws Unauthorized when instructor password is wrong', async () => {
    const passwordHash = await bcrypt.hash('CorrectFacultyPass123', 4);
    prisma.user.findUnique.mockResolvedValueOnce({
      userId: 2,
      email: 'ada@carsu.edu.ph',
      name: 'Prof. Ada Reyes',
      passwordHash,
      role: 'Faculty',
      status: 'Active',
      student: null,
      faculty: {
        facultyId: 1,
        name: 'Prof. Ada Reyes',
        department: { departmentName: 'Information Technology' },
      },
    });

    await expect(
      service.login({ email: 'ada@carsu.edu.ph', password: 'WrongPassword!' }),
    ).rejects.toThrow(new UnauthorizedException('Unauthorized'));
  });

  it('throws Incorrect email or password for wrong student password or unknown email', async () => {
    const passwordHash = await bcrypt.hash('CorrectStudentPass123', 4);
    prisma.user.findUnique.mockResolvedValueOnce({
      userId: 3,
      email: 'mia@carsu.edu.ph',
      name: 'Mia Santos',
      passwordHash,
      role: 'Student',
      status: 'Active',
      student: {
        studentId: 1,
        name: 'Mia Santos',
        studentNumber: '261-01234',
        department: { departmentName: 'Information Technology' },
      },
      faculty: null,
    });

    await expect(
      service.login({ email: 'mia@carsu.edu.ph', password: 'WrongPassword!' }),
    ).rejects.toThrow(
      new UnauthorizedException('Incorrect email or password'),
    );

    prisma.user.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.login({ email: 'unknown@carsu.edu.ph', password: 'AnyPassword' }),
    ).rejects.toThrow(
      new UnauthorizedException('Incorrect email or password'),
    );
  });

  it('authenticates valid credentials and maps Faculty role to instructor', async () => {
    const passwordHash = await bcrypt.hash('CorrectFacultyPass123', 4);
    prisma.user.findUnique.mockResolvedValueOnce({
      userId: 2,
      email: 'ada@carsu.edu.ph',
      name: 'Prof. Ada Reyes',
      passwordHash,
      role: 'Faculty',
      status: 'Active',
      student: null,
      faculty: {
        facultyId: 1,
        name: 'Prof. Ada Reyes',
        department: { departmentName: 'Information Technology' },
      },
    });

    const session = await service.login({
      email: 'ADA@carsu.edu.ph',
      password: 'CorrectFacultyPass123',
    });

    expect(session).toEqual({
      access_token: 'signed-jwt-token',
      user: {
        id: 2,
        name: 'Prof. Ada Reyes',
        email: 'ada@carsu.edu.ph',
        role: 'instructor',
        studentId: '',
        department: 'Information Technology',
        status: 'Active',
      },
    });
  });

  describe('forgotPassword and resetPassword', () => {
    it('issues a 15-minute reset token for active Student and Faculty accounts, and blocks Admin, inactive, or unknown accounts', async () => {
      const passwordHash = await bcrypt.hash('OldStudentPass123', 4);
      prisma.user.findUnique.mockResolvedValueOnce({
        userId: 3,
        email: 'mia@carsu.edu.ph',
        passwordHash,
        role: 'Student',
        status: 'Active',
      });

      const result = await service.forgotPassword(
        { email: '  MIA@carsu.edu.ph ' },
        '203.0.113.42',
      );

      expect(result).toEqual({
        message: 'Reset token generated. Choose a new password below.',
        email: 'mia@carsu.edu.ph',
        reset_token: 'signed-jwt-token',
        expires_in_minutes: 15,
        audit_recorded: true,
      });
      expect(jwtService.signAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          sub: 3,
          email: 'mia@carsu.edu.ph',
          purpose: 'password_reset',
          pwd: createHash('sha256').update(passwordHash).digest('hex').slice(0, 24),
        }),
        { expiresIn: '15m' },
      );

      // Protects Admin accounts from public self-service password reset
      prisma.user.findUnique.mockResolvedValueOnce({
        userId: 1,
        email: 'admin@turnly.com',
        passwordHash,
        role: 'Admin',
        status: 'Active',
      });
      await expect(
        service.forgotPassword({ email: 'admin@turnly.com' }),
      ).rejects.toThrow(ForbiddenException);

      // Blocks inactive accounts
      prisma.user.findUnique.mockResolvedValueOnce({
        userId: 4,
        email: 'inactive@carsu.edu.ph',
        passwordHash,
        role: 'Faculty',
        status: 'Inactive',
      });
      await expect(
        service.forgotPassword({ email: 'inactive@carsu.edu.ph' }),
      ).rejects.toThrow(ForbiddenException);

      // Unknown email -> NotFoundException
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.forgotPassword({ email: 'missing@carsu.edu.ph' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('resets password with a valid single-use token and rejects mismatched, reused, or already-used tokens', async () => {
      const oldHash = await bcrypt.hash('OldStudentPass123', 4);
      const fingerprint = createHash('sha256')
        .update(oldHash)
        .digest('hex')
        .slice(0, 24);

      // Mismatched confirmPassword
      await expect(
        service.resetPassword({
          token: 'reset-jwt',
          newPassword: 'NewStudentPass123',
          confirmPassword: 'DifferentConfirm123',
        }),
      ).rejects.toThrow(new BadRequestException('Passwords do not match.'));

      // Regular session JWT (wrong purpose) is rejected
      jwtService.verifyAsync.mockResolvedValueOnce({
        sub: 3,
        email: 'mia@carsu.edu.ph',
        role: 'Student',
      });
      await expect(
        service.resetPassword({
          token: 'session-jwt',
          newPassword: 'NewStudentPass123',
          confirmPassword: 'NewStudentPass123',
        }),
      ).rejects.toThrow(
        new BadRequestException('Invalid or expired password reset token.'),
      );

      // Rejects reusing the exact same current password
      jwtService.verifyAsync.mockResolvedValueOnce({
        sub: 3,
        email: 'mia@carsu.edu.ph',
        purpose: 'password_reset',
        pwd: fingerprint,
      });
      prisma.user.findUnique.mockResolvedValueOnce({
        userId: 3,
        email: 'mia@carsu.edu.ph',
        passwordHash: oldHash,
        role: 'Student',
        status: 'Active',
      });
      await expect(
        service.resetPassword({
          token: 'reset-jwt',
          newPassword: 'OldStudentPass123',
          confirmPassword: 'OldStudentPass123',
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'New password must be different from your current password.',
        ),
      );

      // Valid reset updates passwordHash in Prisma
      jwtService.verifyAsync.mockResolvedValueOnce({
        sub: 3,
        email: 'mia@carsu.edu.ph',
        purpose: 'password_reset',
        pwd: fingerprint,
      });
      prisma.user.findUnique.mockResolvedValueOnce({
        userId: 3,
        email: 'mia@carsu.edu.ph',
        passwordHash: oldHash,
        role: 'Student',
        status: 'Active',
      });
      prisma.user.update.mockResolvedValueOnce({ userId: 3 });

      const updated = await service.resetPassword(
        {
          token: 'reset-jwt',
          newPassword: 'NewStudentPass123',
          confirmPassword: 'NewStudentPass123',
        },
        '203.0.113.42',
      );

      expect(updated).toEqual({
        message: 'Your password has been reset successfully. You can now log in.',
        email: 'mia@carsu.edu.ph',
        audit_recorded: true,
      });
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
      const savedHash = prisma.user.update.mock.calls[0][0].data.passwordHash;
      expect(await bcrypt.compare('NewStudentPass123', savedHash)).toBe(true);

      // Verify Admin Audit Logs received PASSWORD_RESET_COMPLETED with actor identity & chained SHA-256 hash
      const completedAudit = auditLedger.find(
        (entry) => entry.action === 'PASSWORD_RESET_COMPLETED',
      );
      expect(completedAudit).toBeDefined();
      expect(completedAudit).toMatchObject({
        actor_id: '3',
        actor_username: 'mia@carsu.edu.ph',
        actor_role: 'Student',
        event_category: 'AUTHENTICATION',
        action: 'PASSWORD_RESET_COMPLETED',
        target_type: 'USER',
        target_id: 'mia@carsu.edu.ph',
        status: 'SUCCESS',
        ip_address: '203.0.113.42',
      });
      expect(completedAudit?.new_values).toMatchObject({
        accountEmail: 'mia@carsu.edu.ph',
        accountRole: 'Student',
        method: 'forgot-password',
      });
      expect(completedAudit?.new_values?.passwordChangedAt).toEqual(
        expect.any(String),
      );
      expect(
        computeServerAuditHash({
          ...completedAudit,
          old_values: null,
          timestamp: completedAudit?.timestamp.toISOString(),
        }),
      ).toBe(completedAudit?.integrity_hash);

      // Replaying the same token after passwordHash changed fails single-use check
      jwtService.verifyAsync.mockResolvedValueOnce({
        sub: 3,
        email: 'mia@carsu.edu.ph',
        purpose: 'password_reset',
        pwd: fingerprint,
      });
      prisma.user.findUnique.mockResolvedValueOnce({
        userId: 3,
        email: 'mia@carsu.edu.ph',
        passwordHash: savedHash,
        role: 'Student',
        status: 'Active',
      });
      await expect(
        service.resetPassword({
          token: 'reset-jwt',
          newPassword: 'AnotherPassword123',
          confirmPassword: 'AnotherPassword123',
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'This password reset token has already been used or expired.',
        ),
      );
    });
  });
});
