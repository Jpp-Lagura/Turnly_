

import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';

import * as bcrypt from 'bcrypt';

import { PrismaService } from '../prisma/prisma.service.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';

@Injectable()
export class StudentService {
  constructor(private prisma: PrismaService) {}

  // Student: View own profile
  async findMyProfile(userId: number) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      include: {
        department: true,
      },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found.');
    }

    return student;
  }

  // Student: Update own name only
  async updateMyProfile(userId: number, dto: UpdateStudentDto) {
    const student = await this.prisma.student.findUnique({
      where: { userId },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found.');
    }

    return this.prisma.student.update({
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


 // Student: Change own password
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { userId },
    });

    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    // Verify current password
    const passwordMatch = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );

    if (!passwordMatch) {
      throw new UnauthorizedException(
        'Current password is incorrect.',
      );
    }

    // Check new password confirmation
    if (newPassword !== confirmPassword) {
      throw new BadRequestException(
        'New password and confirmation do not match.',
      );
    }

    // Prevent reusing the current password
    if (passwordMatch && await bcrypt.compare(newPassword, user.passwordHash)) {
      throw new BadRequestException(
        'New password must be different from your current password.',
      );
    }

    // Hash the new password
    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    // Update User table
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





  // Admin: View all students
  async findAll() {
    return this.prisma.student.findMany({
      include: {
        department: true,
      },
      orderBy: {
        studentId: 'asc',
      },
    });
  }

  // Admin: View one student
  async findOne(studentId: number) {
    const student = await this.prisma.student.findUnique({
      where: { studentId },
      include: {
        department: true,
      },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found.');
    }

    return student;
  }

  // Admin: Change a student's department
  async updateDepartment(
    studentId: number,
    departmentId: number,
  ) {
    const student = await this.prisma.student.findUnique({
      where: { studentId },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found.');
    }

    const department = await this.prisma.department.findUnique({
      where: { departmentId },
    });

    if (!department) {
      throw new NotFoundException('Department not found.');
    }

    return this.prisma.student.update({
      where: { studentId },
      data: {
        departmentId,
      },
      include: {
        department: true,
      },
    });
  }
}
