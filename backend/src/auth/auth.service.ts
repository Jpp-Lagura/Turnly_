import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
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

}