import {
  BadRequestException,
  Body,
  Controller,
  ConflictException,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import * as bcrypt from 'bcrypt';
import { isEmail } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

interface ApiRequest extends Request {
  user: { userId: number; email: string; role: string };
}
type Data = Record<string, unknown>;

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class ResourceApiController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('users')
  @Roles('Admin', 'Faculty')
  async users(@Req() req: ApiRequest) {
    const where =
      req.user.role === 'Faculty'
        ? {
            OR: [
              { userId: req.user.userId },
              {
                student: {
                  enrollments: {
                    some: {
                      status: 'Active' as const,
                      course: { faculty: { userId: req.user.userId } },
                    },
                  },
                },
              },
            ],
          }
        : {};
    const users = await this.prisma.user.findMany({
      where,
      include: { student: { include: { department: true } }, faculty: { include: { department: true } } },
      orderBy: { userId: 'asc' },
    });
    return users.map((user) => ({
      id: user.userId,
      name: user.name ?? user.student?.name ?? user.faculty?.name ?? user.email,
      email: user.email,
      role: user.role === 'Faculty' ? 'instructor' : user.role.toLowerCase(),
      studentId: user.student?.studentNumber ?? '',
      department: user.student?.department.departmentName ?? user.faculty?.department.departmentName ?? '',
      status: user.status,
      createdAt: user.createdAt,
    }));
  }

  @Post('users')
  @Roles('Admin')
  async createUser(@Body() body: Data) {
    const email = this.emailValue(body.email);
    const name = this.nameValue(body.name);
    const password = this.requiredString(body.password, 'password');
    if (password.length < 8) throw new BadRequestException('Password must be at least 8 characters.');
    const role = this.roleValue(body.role);
    const status = this.statusValue(body.status ?? 'Active');
    const studentNumber =
      body.studentId == null || body.studentId === ''
        ? undefined
        : this.requiredString(body.studentId, 'studentId');
    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('Email is already registered.');
    }
    if (
      studentNumber &&
      (await this.prisma.student.findUnique({ where: { studentNumber } }))
    ) {
      throw new ConflictException('Student ID is already registered.');
    }
    const departmentName = String(body.department ?? 'General').trim() || 'General';
    const department = await this.prisma.department.upsert({
      where: { departmentName },
      update: {},
      create: { departmentName },
    });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          name,
          passwordHash,
          role,
          status,
        },
      });
      if (role === 'Student') {
        await tx.student.create({
          data: {
            userId: created.userId,
            name,
            departmentId: department.departmentId,
            studentNumber,
          },
        });
      } else if (role === 'Faculty') {
        await tx.faculty.create({
          data: { userId: created.userId, name, departmentId: department.departmentId },
        });
      }
      return created;
    });
    return {
      id: user.userId,
      name,
      email,
      role: role === 'Faculty' ? 'instructor' : role.toLowerCase(),
      studentId: body.studentId ?? '',
      department: role === 'Faculty' ? departmentName : '',
      status: user.status,
      createdAt: user.createdAt,
    };
  }

  @Patch('users/:id')
  async updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Data,
    @Req() req: ApiRequest,
  ) {
    if (req.user.role !== 'Admin' && req.user.userId !== id) {
      throw new ForbiddenException('You can only update your own account.');
    }
    if (body.role !== undefined && req.user.role !== 'Admin') {
      throw new ForbiddenException('Only administrators can change account roles.');
    }
    if (body.status !== undefined && req.user.role !== 'Admin') {
      throw new ForbiddenException('Only administrators can change account status.');
    }
    if (body.password !== undefined) {
      throw new BadRequestException('Use the password endpoint to change a password.');
    }
    const existing = await this.prisma.user.findUnique({
      where: { userId: id },
      include: { student: true, faculty: true },
    });
    if (!existing) throw new NotFoundException('User not found.');
    const name = body.name === undefined ? undefined : this.nameValue(body.name);
    const email =
      body.email === undefined
        ? undefined
        : this.emailValue(body.email);
    if (body.role !== undefined && id === req.user.userId && this.roleValue(body.role) !== existing.role) {
      throw new ForbiddenException('You cannot change your own account role.');
    }
    const role = body.role === undefined ? existing.role : this.roleValue(body.role);
    const status = body.status === undefined ? undefined : this.statusValue(body.status);
    const hasStudentNumber = Object.prototype.hasOwnProperty.call(body, 'studentId');
    const studentNumber =
      body.studentId == null || body.studentId === ''
        ? null
        : this.requiredString(body.studentId, 'studentId');
    if (email && email !== existing.email) {
      const emailOwner = await this.prisma.user.findUnique({ where: { email } });
      if (emailOwner) throw new ConflictException('Email is already registered.');
    }
    if (role === 'Student' && studentNumber) {
      const studentNumberOwner = await this.prisma.student.findUnique({
        where: { studentNumber },
      });
      if (
        studentNumberOwner &&
        studentNumberOwner.studentId !== existing.student?.studentId
      ) {
        throw new ConflictException('Student ID is already registered.');
      }
    }
    const departmentName =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim()
        : undefined;

    const user = await this.prisma.$transaction(async (tx) => {
      const needsStudentProfile = role === 'Student' && !existing.student;
      const needsFacultyProfile = role === 'Faculty' && !existing.faculty;
      const studentDepartment =
        role === 'Student' && (departmentName || needsStudentProfile)
          ? await tx.department.upsert({
              where: { departmentName: departmentName ?? 'General' },
              update: {},
              create: { departmentName: departmentName ?? 'General' },
            })
          : null;
      const facultyDepartment =
        role === 'Faculty' && (departmentName || needsFacultyProfile)
          ? await tx.department.upsert({
              where: { departmentName: departmentName ?? 'General' },
              update: {},
              create: { departmentName: departmentName ?? 'General' },
            })
          : null;

      const updated = await tx.user.update({
        where: { userId: id },
        data: {
          name,
          email,
          role,
          status,
        },
      });

      if (existing.student) {
        await tx.student.update({
          where: { studentId: existing.student.studentId },
          data: {
            name,
            studentNumber: role === 'Student' && hasStudentNumber ? studentNumber : undefined,
            departmentId: studentDepartment?.departmentId,
          },
        });
      } else if (needsStudentProfile) {
        const departmentId = studentDepartment?.departmentId;
        if (departmentId === undefined) {
          throw new BadRequestException('Student department could not be resolved.');
        }
        await tx.student.create({
          data: {
            userId: id,
            name: name ?? existing.name ?? existing.email,
            studentNumber: hasStudentNumber ? studentNumber : undefined,
            departmentId,
          },
        });
      }

      if (existing.faculty) {
        await tx.faculty.update({
          where: { facultyId: existing.faculty.facultyId },
          data: {
            name,
            departmentId: facultyDepartment?.departmentId,
          },
        });
      } else if (needsFacultyProfile) {
        const departmentId = facultyDepartment?.departmentId;
        if (departmentId === undefined) {
          throw new BadRequestException('Faculty department could not be resolved.');
        }
        await tx.faculty.create({
          data: {
            userId: id,
            name: name ?? existing.name ?? existing.email,
            departmentId,
          },
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { userId: updated.userId },
        include: {
          student: { include: { department: true } },
          faculty: { include: { department: true } },
        },
      });
    });

    return {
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
    };
  }

  @Delete('users/:id')
  @Roles('Admin')
  async deleteUser(@Param('id', ParseIntPipe) id: number, @Req() req: ApiRequest) {
    if (req.user.userId === id) throw new ForbiddenException('You cannot delete your own account.');
    const user = await this.prisma.user.findUnique({
      where: { userId: id },
      include: { student: true, faculty: true },
    });
    if (!user) throw new NotFoundException('User not found.');

    const [enrollments, submissions, courses, gradings] = await Promise.all([
      user.student
        ? this.prisma.enrollment.count({ where: { studentId: user.student.studentId } })
        : 0,
      user.student
        ? this.prisma.submission.count({ where: { studentId: user.student.studentId } })
        : 0,
      user.faculty
        ? this.prisma.course.count({ where: { facultyId: user.faculty.facultyId } })
        : 0,
      user.faculty
        ? this.prisma.grading.count({ where: { facultyId: user.faculty.facultyId } })
        : 0,
    ]);
    if (enrollments || submissions || courses || gradings) {
      throw new ConflictException(
        'This account has academic records and cannot be deleted. Deactivate it instead.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.userSettings.deleteMany({ where: { userId: id } });
      await tx.userSession.deleteMany({ where: { userId: id } });
      if (user.student) {
        await tx.student.delete({ where: { studentId: user.student.studentId } });
      }
      if (user.faculty) {
        await tx.faculty.delete({ where: { facultyId: user.faculty.facultyId } });
      }
      await tx.user.delete({ where: { userId: id } });
    });
    return { id };
  }

  @Patch('users/:id/password')
  async updatePassword(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Data,
    @Req() req: ApiRequest,
  ) {
    if (req.user.role !== 'Admin' && req.user.userId !== id) {
      throw new ForbiddenException('You can only change your own password.');
    }
    const user = await this.prisma.user.findUnique({ where: { userId: id } });
    if (!user) throw new NotFoundException('User not found.');
    if (req.user.role !== 'Admin') {
      const currentPassword = this.requiredString(body.currentPassword, 'currentPassword');
      if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
        throw new ForbiddenException('Current password is incorrect.');
      }
    }
    const newPassword = this.requiredString(body.newPassword, 'newPassword');
    if (newPassword.length < 8) throw new BadRequestException('Password must be at least 8 characters.');
    if (body.confirmPassword !== newPassword) {
      throw new BadRequestException('Password confirmation does not match.');
    }
    await this.prisma.user.update({
      where: { userId: id },
      data: { passwordHash: await bcrypt.hash(newPassword, 10) },
    });
    return { message: 'Password changed successfully.' };
  }

  @Get('courses')
  async courses(@Req() req: ApiRequest) {
    const where =
      req.user.role === 'Faculty'
        ? { faculty: { userId: req.user.userId } }
        : {};
    const courses = await this.prisma.course.findMany({
      where,
      include: {
        enrollments: true,
        courseOutcomes: { orderBy: { courseOutcomeId: 'asc' } },
      },
      orderBy: { courseId: 'asc' },
    });
    return courses.map((course) => ({
      ...course,
      id: course.courseId,
      name: course.title,
      outcomes: course.courseOutcomes.map((outcome) => outcome.description),
      enrollmentCode: course.enrollmentCode,
    }));
  }

  @Post('courses')
  async createCourse(@Body() body: Data, @Req() req: ApiRequest) {
    if (!['Admin', 'Faculty'].includes(req.user.role)) {
      throw new ForbiddenException('Only administrators and faculty can create courses.');
    }
    const title = this.requiredString(body.name ?? body.title, 'name');
    const code = this.requiredString(body.code, 'code');
    const facultyId =
      req.user.role === 'Faculty'
        ? (await this.prisma.faculty.findUnique({ where: { userId: req.user.userId } }))?.facultyId
        : this.toInteger(body.facultyId, 'facultyId');
    if (!facultyId) throw new NotFoundException('Faculty profile not found.');
    const faculty = await this.prisma.faculty.findUnique({ where: { facultyId } });
    if (!faculty) throw new NotFoundException('Faculty profile not found.');
    const credits =
      body.credits === undefined
        ? undefined
        : this.toIntegerInRange(body.credits, 'credits', 1, 12);
    const schedule = this.optionalSchedule(body.schedule);
    const course = await this.prisma.course.create({
      data: {
        facultyId,
        title,
        code,
        description: typeof body.description === 'string' ? body.description : undefined,
        semester: typeof body.semester === 'string' ? body.semester : undefined,
        section: typeof body.section === 'string' ? body.section : undefined,
        credits,
        schedule,
        enrollmentCode: typeof body.enrollmentCode === 'string' ? body.enrollmentCode : undefined,
        icon: typeof body.icon === 'string' ? body.icon : undefined,
        theme: typeof body.theme === 'string' ? body.theme : undefined,
      },
    });
    return { ...course, id: course.courseId, name: course.title };
  }

  @Patch('courses/:id')
  async updateCourse(@Param('id', ParseIntPipe) id: number, @Body() body: Data, @Req() req: ApiRequest) {
    const current = await this.prisma.course.findUnique({ where: { courseId: id } });
    if (!current) throw new NotFoundException('Course not found.');
    if (req.user.role === 'Faculty') {
      const faculty = await this.prisma.faculty.findUnique({ where: { userId: req.user.userId } });
      if (!faculty || faculty.facultyId !== current.facultyId) throw new ForbiddenException('You can only update your own courses.');
    } else if (req.user.role !== 'Admin') {
      throw new ForbiddenException('Only administrators and faculty can update courses.');
    }
    const facultyId =
      req.user.role === 'Admin' && body.facultyId != null
        ? this.toInteger(body.facultyId, 'facultyId')
        : undefined;
    if (facultyId !== undefined) {
      const faculty = await this.prisma.faculty.findUnique({ where: { facultyId } });
      if (!faculty) throw new NotFoundException('Faculty profile not found.');
    }
    const title =
      body.name === undefined && body.title === undefined
        ? undefined
        : this.requiredString(body.name ?? body.title, 'name');
    const course = await this.prisma.course.update({
      where: { courseId: id },
      data: {
        title,
        description:
          body.description === null
            ? null
            : typeof body.description === 'string'
              ? body.description
              : undefined,
        semester:
          body.semester === null
            ? null
            : typeof body.semester === 'string'
              ? body.semester
              : undefined,
        section:
          body.section === null
            ? null
            : typeof body.section === 'string'
              ? body.section
              : undefined,
        credits:
          body.credits === undefined
            ? undefined
            : this.toIntegerInRange(body.credits, 'credits', 1, 12),
        schedule:
          body.schedule === null || body.schedule === ''
            ? null
            : this.optionalSchedule(body.schedule),
        enrollmentCode: typeof body.enrollmentCode === 'string' ? body.enrollmentCode : undefined,
        archived: typeof body.archived === 'boolean' ? body.archived : undefined,
        icon: typeof body.icon === 'string' ? body.icon : undefined,
        theme: typeof body.theme === 'string' ? body.theme : undefined,
        progress:
          body.progress === undefined
            ? undefined
            : this.toIntegerInRange(body.progress, 'progress', 0, 100),
        facultyId,
      },
    });
    return { ...course, id: course.courseId, name: course.title };
  }

  @Delete('courses/:id')
  @Roles('Admin')
  async deleteCourse(@Param('id', ParseIntPipe) id: number) {
    const course = await this.prisma.course.findUnique({ where: { courseId: id } });
    if (!course) throw new NotFoundException('Course not found.');

    const [enrollments, assignments, outcomes, performanceLevels] = await Promise.all([
      this.prisma.enrollment.count({ where: { courseId: id } }),
      this.prisma.assignment.count({ where: { courseId: id } }),
      this.prisma.courseOutcome.count({ where: { courseId: id } }),
      this.prisma.rubricPerformanceLevel.count({ where: { courseId: id } }),
    ]);
    if (enrollments || assignments || outcomes || performanceLevels) {
      throw new ConflictException(
        'This course has related academic records and cannot be deleted. Archive it instead.',
      );
    }

    await this.prisma.course.delete({ where: { courseId: id } });
    return { id };
  }

  @Get('students')
  async students(@Req() req: ApiRequest) {
    if (!['Admin', 'Faculty', 'Student'].includes(req.user.role)) throw new ForbiddenException();
    const where =
      req.user.role === 'Student'
        ? { userId: req.user.userId }
        : req.user.role === 'Faculty'
          ? { enrollments: { some: { course: { faculty: { userId: req.user.userId } }, status: 'Active' as const } } }
          : {};
    const rows = await this.prisma.student.findMany({ where, orderBy: { studentId: 'asc' } });
    return rows.map((row) => ({ id: row.studentId, userId: row.userId, name: row.name, studentId: row.studentNumber }));
  }

  @Post('students')
  @Roles('Admin', 'Faculty')
  async createStudent(@Body() body: Data) {
    const userId =
      body.userId == null ? null : this.toInteger(body.userId, 'userId');
    if (userId != null) {
      const user = await this.prisma.user.findUnique({ where: { userId } });
      if (!user) throw new NotFoundException('User account not found.');
      if (user.role !== 'Student') {
        throw new BadRequestException('Student profiles must belong to student accounts.');
      }
      const existing = await this.prisma.student.findUnique({ where: { userId } });
      if (existing) {
        return { id: existing.studentId, userId: existing.userId, name: existing.name };
      }
    }
    const studentNumber =
      body.studentId == null || body.studentId === ''
        ? undefined
        : this.requiredString(body.studentId, 'studentId');
    if (
      studentNumber &&
      (await this.prisma.student.findUnique({ where: { studentNumber } }))
    ) {
      throw new ConflictException('Student ID is already registered.');
    }
    const departmentName = String(body.department ?? 'General').trim() || 'General';
    const department = await this.prisma.department.upsert({
      where: { departmentName },
      update: {},
      create: { departmentName },
    });
    const row = await this.prisma.student.create({
      data: {
        userId,
        name: this.requiredString(body.name, 'name'),
        departmentId: department.departmentId,
        studentNumber,
      },
    });
    return { id: row.studentId, userId: row.userId, name: row.name };
  }

  @Get('faculty')
  async faculty() {
    const rows = await this.prisma.faculty.findMany({
      include: { user: true, department: true },
      orderBy: { facultyId: 'asc' },
    });
    return rows.map((row) => ({
      id: row.facultyId,
      name: row.name,
      email: row.user.email,
      userId: row.userId,
      department: row.department.departmentName,
    }));
  }

  @Post('faculty')
  @Roles('Admin', 'Faculty')
  async createFaculty(@Body() body: Data, @Req() req: ApiRequest) {
    const email = body.email == null ? req.user.email : this.emailValue(body.email);
    const userId =
      body.userId == null
        ? (await this.prisma.user.findUnique({ where: { email } }))?.userId
        : this.toInteger(body.userId, 'userId');
    if (!userId) throw new NotFoundException('User account not found.');
    if (req.user.role !== 'Admin' && userId !== req.user.userId) {
      throw new ForbiddenException('You can only create your own faculty profile.');
    }
    const user = await this.prisma.user.findUnique({ where: { userId } });
    if (!user) throw new NotFoundException('User account not found.');
    if (user.role !== 'Faculty') {
      throw new BadRequestException('Faculty profiles must belong to instructor accounts.');
    }
    const existing = await this.prisma.faculty.findUnique({ where: { userId } });
    if (existing) {
      return {
        id: existing.facultyId,
        userId: existing.userId,
        name: existing.name,
        email,
      };
    }
    const departmentName = String(body.department ?? 'General').trim() || 'General';
    const department = await this.prisma.department.upsert({
      where: { departmentName },
      update: {},
      create: { departmentName },
    });
    const row = await this.prisma.faculty.create({
      data: {
        userId,
        name: this.requiredString(body.name, 'name'),
        departmentId: department.departmentId,
      },
    });
    return { id: row.facultyId, userId: row.userId, name: row.name, email };
  }

  @Patch('faculty/:id')
  @Roles('Admin')
  async updateFaculty(@Param('id', ParseIntPipe) id: number, @Body() body: Data) {
    const faculty = await this.prisma.faculty.findUnique({ where: { facultyId: id } });
    if (!faculty) throw new NotFoundException('Faculty profile not found.');
    const name = body.name === undefined ? undefined : this.nameValue(body.name);
    const email =
      body.email === undefined
        ? undefined
        : this.emailValue(body.email);
    const departmentName =
      body.department === undefined
        ? undefined
        : this.requiredString(body.department, 'department');

    return this.prisma.$transaction(async (tx) => {
      const department = departmentName
        ? await tx.department.upsert({
            where: { departmentName },
            update: {},
            create: { departmentName },
          })
        : null;
      const updated = await tx.faculty.update({
        where: { facultyId: id },
        data: {
          name,
          departmentId: department?.departmentId,
        },
      });
      if (email) {
        const existingEmail = await tx.user.findUnique({ where: { email } });
        if (existingEmail && existingEmail.userId !== updated.userId) {
          throw new ConflictException('Email is already registered.');
        }
      }
      const user = email
        ? await tx.user.update({
            where: { userId: updated.userId },
            data: { email },
          })
        : await tx.user.findUniqueOrThrow({ where: { userId: updated.userId } });
      return {
        id,
        userId: updated.userId,
        name: updated.name,
        email: user.email,
      };
    });
  }

  private requiredString(value: unknown, field: string) {
    if (typeof value !== 'string' || !value.trim()) {
      throw new BadRequestException(`${field} is required.`);
    }
    return value.trim();
  }

  private emailValue(value: unknown) {
    const email = this.requiredString(value, 'email').toLowerCase();
    if (email.length > 255 || !isEmail(email)) {
      throw new BadRequestException('email must be a valid email address of 255 characters or fewer.');
    }
    return email;
  }

  private nameValue(value: unknown) {
    const name = this.requiredString(value, 'name');
    if (name.length > 255) {
      throw new BadRequestException('name must be 255 characters or fewer.');
    }
    return name;
  }

  private toInteger(value: unknown, field: string) {
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      throw new BadRequestException(`${field} must be a positive integer.`);
    }
    return parsed;
  }

  private toIntegerInRange(value: unknown, field: string, min: number, max: number) {
    const parsed = Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
      throw new BadRequestException(`${field} must be an integer between ${min} and ${max}.`);
    }
    return parsed;
  }

  private optionalSchedule(value: unknown) {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value !== 'string' || value.length > 255) {
      throw new BadRequestException('schedule must be a string of 255 characters or fewer.');
    }
    return value.trim() || undefined;
  }

  private statusValue(value: unknown): 'Active' | 'Inactive' {
    if (value === 'Active' || value === 'Inactive') return value;
    throw new BadRequestException('status must be Active or Inactive.');
  }

  private roleValue(value: unknown): 'Student' | 'Faculty' | 'Admin' {
    const role = String(value ?? 'student').toLowerCase();
    if (role === 'student') return 'Student';
    if (role === 'instructor' || role === 'faculty') return 'Faculty';
    if (role === 'admin') return 'Admin';
    throw new BadRequestException('Invalid user role.');
  }
}
