
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateCourseOutcomeDto } from './dto/create-course-outcome.dto.js';
import { UpdateCourseOutcomeDto } from './dto/update-course-outcome.dto.js';

@Injectable()
export class CourseOutcomeService {
  constructor(private prisma: PrismaService) {}

  // Get Faculty ID using authenticated User ID
  private async getFacultyId(userId: number): Promise<number> {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
      select: { facultyId: true },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    return faculty.facultyId;
  }

  // Get Student ID using authenticated User ID
  private async getStudentId(userId: number): Promise<number> {
    const student = await this.prisma.student.findUnique({
      where: { userId },
      select: { studentId: true },
    });

    if (!student) {
      throw new NotFoundException('Student profile not found.');
    }

    return student.studentId;
  }

  // Check Faculty ownership of course
  private async checkFacultyCourseOwnership(
    facultyId: number,
    courseId: number,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { courseId },
    });

    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    if (course.facultyId !== facultyId) {
      throw new ForbiddenException(
        'You are not allowed to manage this course.',
      );
    }

    return course;
  }

  // Check Student active enrollment
  private async checkStudentEnrollment(
    studentId: number,
    courseId: number,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { courseId },
    });

    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        courseId,
        status: 'Active',
      },
    });

    if (!enrollment) {
      throw new ForbiddenException(
        'You must be actively enrolled in this course to view its Course Outcomes.',
      );
    }

    return enrollment;
  }

  // Find one outcome with Course and Faculty information
  private async findOutcome(id: number) {
    const outcome = await this.prisma.courseOutcome.findUnique({
      where: { courseOutcomeId: id },
      include: {
        course: {
          include: {
            faculty: {
              select: {
                facultyId: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!outcome) {
      throw new NotFoundException('Course Outcome not found.');
    }

    return outcome;
  }

  // FACULTY: Create Course Outcome
  async create(userId: number, dto: CreateCourseOutcomeDto) {
    const facultyId = await this.getFacultyId(userId);

    await this.checkFacultyCourseOwnership(
      facultyId,
      dto.courseId,
    );

    const existing = await this.prisma.courseOutcome.findUnique({
      where: {
        courseId_coCode: {
          courseId: dto.courseId,
          coCode: dto.coCode,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        'This Course Outcome code already exists in this course.',
      );
    }

    return this.prisma.courseOutcome.create({
      data: {
        courseId: dto.courseId,
        coCode: dto.coCode,
        description: dto.description,
        requiredAttainmentPercentage:
          dto.requiredAttainmentPercentage,
      },
    });
  }

 // FACULTY: View all outcomes of own course
async findAllForFaculty(userId: number, courseId: number) {
  const facultyId = await this.getFacultyId(userId);

  await this.checkFacultyCourseOwnership(facultyId, courseId);

  const course = await this.prisma.course.findUnique({
    where: { courseId },
    include: {
      faculty: {
        select: {
          facultyId: true,
          name: true,
        },
      },
      courseOutcomes: {
        orderBy: { coCode: 'asc' },
      },
    },
  });

  if (!course) {
    throw new NotFoundException('Course not found.');
  }

  const { courseOutcomes, ...courseDetails } = course;

  return {
    course: courseDetails,
    courseOutcomes,
  };
}

  // STUDENT: View outcomes of actively enrolled course
async findAllForStudent(userId: number, courseId: number) {
  const studentId = await this.getStudentId(userId);

  await this.checkStudentEnrollment(studentId, courseId);

  const course = await this.prisma.course.findUnique({
    where: { courseId },
    include: {
      faculty: {
        select: {
          facultyId: true,
          name: true,
        },
      },
      courseOutcomes: {
        orderBy: { coCode: 'asc' },
      },
    },
  });

  if (!course) {
    throw new NotFoundException('Course not found.');
  }

  const { courseOutcomes, ...courseDetails } = course;

  return {
    course: courseDetails,
    courseOutcomes,
  };
}

  // FACULTY: View one outcome
  async findOneForFaculty(userId: number, id: number) {
    const facultyId = await this.getFacultyId(userId);
    const outcome = await this.findOutcome(id);

    if (outcome.course.facultyId !== facultyId) {
      throw new ForbiddenException(
        'You are not allowed to access this Course Outcome.',
      );
    }

    return outcome;
  }

  // STUDENT: View one outcome
  async findOneForStudent(userId: number, id: number) {
    const studentId = await this.getStudentId(userId);
    const outcome = await this.findOutcome(id);

    await this.checkStudentEnrollment(
      studentId,
      outcome.courseId,
    );

    return outcome;
  }

  // FACULTY: Update Course Outcome
  async update(
    userId: number,
    id: number,
    dto: UpdateCourseOutcomeDto,
  ) {
    const outcome = await this.findOneForFaculty(userId, id);

    if (dto.coCode && dto.coCode !== outcome.coCode) {
      const existing = await this.prisma.courseOutcome.findUnique({
        where: {
          courseId_coCode: {
            courseId: outcome.courseId,
            coCode: dto.coCode,
          },
        },
      });

      if (existing) {
        throw new ConflictException(
          'This Course Outcome code already exists in this course.',
        );
      }
    }

    return this.prisma.courseOutcome.update({
      where: { courseOutcomeId: id },
      data: dto,
      include: {
        course: {
          include: {
            faculty: {
              select: {
                facultyId: true,
                name: true,
              },
            },
          },
        },
      },
    });
  }

  // FACULTY: Delete Course Outcome
  async remove(userId: number, id: number) {
    await this.findOneForFaculty(userId, id);

    const rubricCount = await this.prisma.rubric.count({
      where: { courseOutcomeId: id },
    });

    if (rubricCount > 0) {
      throw new BadRequestException(
        'Cannot delete this Course Outcome because it is being used by rubrics.',
      );
    }

    return this.prisma.courseOutcome.delete({
      where: { courseOutcomeId: id },
    });
  }
}
