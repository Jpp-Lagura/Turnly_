import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findFirst: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
    };
  };
  let jwtService: {
    signAsync: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findFirst: vi.fn(),
        findUnique: vi.fn(),
      },
    };
    jwtService = {
      signAsync: vi.fn().mockResolvedValue('signed-jwt-token'),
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
});
