
import {
  Injectable,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';

import * as bcrypt from 'bcrypt';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateFacultyDto } from './dto/create-faculty.dto.js';
import { UpdateFacultyDto } from './dto/update-faculty.dto.js';

@Injectable()
export class FacultyService {
  constructor(private prisma: PrismaService) {}

  // Admin: Create Faculty account and profile
  async create(dto: CreateFacultyDto) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered.');
    }

    const department = await this.prisma.department.findUnique({
      where: { departmentId: dto.departmentId },
    });

    if (!department) {
      throw new NotFoundException('Department not found.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: dto.email,
          passwordHash,
          role: 'Faculty',
        },
      });

      return tx.faculty.create({
        data: {
          userId: user.userId,
          departmentId: dto.departmentId,
          name: dto.name,
        },
        select: {
          facultyId: true,
          userId: true,
          departmentId: true,
          name: true,
          department: true,
        },
      });
    });
  }

  // Faculty: View own profile
  async findMyProfile(userId: number) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
      include: {
        department: true,
      },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    return faculty;
  }

  // Faculty: Update own name only
  async updateMyProfile(userId: number, dto: UpdateFacultyDto) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    return this.prisma.faculty.update({
      where: { userId },
      data: {
        ...(dto.name !== undefined && {
          name: dto.name,
        }),
      },
      include: {
        department: true,
      },
    });
  }

  // Faculty: Change own password
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    const user = await this.prisma.user.findUnique({
      where: { userId },
    });

    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    if (newPassword !== confirmPassword) {
      throw new BadRequestException(
        'New password and confirmation do not match.',
      );
    }

    const passwordMatch = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );

    if (!passwordMatch) {
      throw new UnauthorizedException(
        'Current password is incorrect.',
      );
    }

    if (await bcrypt.compare(newPassword, user.passwordHash)) {
      throw new BadRequestException(
        'New password must be different from your current password.',
      );
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    await this.prisma.user.update({
      where: { userId },
      data: {
        passwordHash: newPasswordHash,
      },
    });

    return {
      message: 'Password changed successfully.',
    };
  }

  // Admin: View all Faculty members
  async findAll() {
    return this.prisma.faculty.findMany({
      include: {
        department: true,
      },
      orderBy: {
        facultyId: 'asc',
      },
    });
  }

  // Admin: View one Faculty member
  async findOne(facultyId: number) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { facultyId },
      include: {
        department: true,
      },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty not found.');
    }

    return faculty;
  }

  // Admin: Change a Faculty member's department
  async updateDepartment(
    facultyId: number,
    departmentId: number,
  ) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { facultyId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty not found.');
    }

    const department = await this.prisma.department.findUnique({
      where: { departmentId },
    });

    if (!department) {
      throw new NotFoundException('Department not found.');
    }

    return this.prisma.faculty.update({
      where: { facultyId },
      data: {
        departmentId,
      },
      include: {
        department: true,
      },
    });
  }
}
