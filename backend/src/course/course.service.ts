
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { randomBytes } from 'node:crypto';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCourseDto } from './dto/create-course.dto.js';
import { UpdateCourseDto } from './dto/update-course.dto.js';

@Injectable()
export class CourseService {
  constructor(private prisma: PrismaService) {}

  // Faculty: Create a course with an automatically generated code
  async create(userId: number, dto: CreateCourseDto) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    let code: string;
    let existingCourse;

    do {
      code = `CRS-${randomBytes(4).toString('hex').toUpperCase()}`;

      existingCourse = await this.prisma.course.findUnique({
        where: { code },
      });
    } while (existingCourse);

    try {
      return await this.prisma.course.create({
        data: {
          facultyId: faculty.facultyId,
          code,
          title: dto.title,
          description: dto.description,
        },
      });
    } catch (error) {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Generated course code already exists. Please try again.',
        );
      }

      throw error;
    }
  }

  // Faculty: View own courses
  async findAll(userId: number) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    return this.prisma.course.findMany({
      where: {
        facultyId: faculty.facultyId,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  // Faculty: View one of their own courses
  async findOne(userId: number, courseId: number) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    const course = await this.prisma.course.findFirst({
      where: {
        courseId,
        facultyId: faculty.facultyId,
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    return course;
  }

  // Faculty: View one course with all its assignments
  // Faculty: View one course with all its assignments and assignment files
async findOneWithAssignments(
  userId: number,
  courseId: number,
) {
  const faculty = await this.prisma.faculty.findUnique({
    where: { userId },
  });

  if (!faculty) {
    throw new NotFoundException('Faculty profile not found.');
  }

  const course = await this.prisma.course.findFirst({
    where: {
      courseId,
      facultyId: faculty.facultyId,
    },
    include: {
      assignments: {
        orderBy: {
          createdAt: 'desc',
        },
        include: {
          assignmentFiles: {
            select: {
              assignmentFileId: true,
              assignmentId: true,
              fileName: true,
              uploadedAt: true,
            },
            orderBy: {
              uploadedAt: 'desc',
            },
          },
        },
      },
    },
  });

  if (!course) {
    throw new NotFoundException('Course not found.');
  }

  return course;
}

  // Faculty: Update course title and description only
  async update(
    userId: number,
    courseId: number,
    dto: UpdateCourseDto,
  ) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'Please provide a course title or description to update.',
      );
    }

    // Verify that this course belongs to the logged-in Faculty
    await this.findOne(userId, courseId);

    return this.prisma.course.update({
      where: { courseId },
      data: {
        ...(dto.title !== undefined && {
          title: dto.title,
        }),
        ...(dto.description !== undefined && {
          description: dto.description,
        }),
      },
    });
  }

  // Faculty: Delete their own course
  async remove(userId: number, courseId: number) {
    const course = await this.findOne(userId, courseId);

    const relatedRecords = await this.prisma.course.findUnique({
      where: { courseId },
      include: {
        _count: {
          select: {
            enrollments: true,
            courseOutcomes: true,
            assignments: true,
          },
        },
      },
    });

    if (
      relatedRecords &&
      (
        relatedRecords._count.enrollments > 0 ||
        relatedRecords._count.courseOutcomes > 0 ||
        relatedRecords._count.assignments > 0
      )
    ) {
      throw new BadRequestException(
        'Cannot delete a course that has enrollments, course outcomes, or assignments.',
      );
    }

    return this.prisma.course.delete({
      where: { courseId: course.courseId },
    });
  }
}
