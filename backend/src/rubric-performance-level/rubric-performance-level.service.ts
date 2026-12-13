import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreatePerformanceLevelDto } from './dto/create-performance-level.dto.js';
import { UpdatePerformanceLevelDto } from './dto/update-performance-level.dto.js';

@Injectable()
export class RubricPerformanceLevelService {
  constructor(private prisma: PrismaService) {}

  // Check whether the user can access the course.
  private async checkCourseAccess(
    courseId: number,
    userId: number,
    role: string,
  ) {
    const course = await this.prisma.course.findUnique({
      where: { courseId },
    });

    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    // Faculty can access only their own courses.
    if (role === 'Faculty') {
      const faculty = await this.prisma.faculty.findUnique({
        where: { userId },
      });

      if (!faculty || faculty.facultyId !== course.facultyId) {
        throw new ForbiddenException(
          'You are not allowed to manage this course.',
        );
      }

      return course;
    }

    // Students can access only courses where they are actively enrolled.
    if (role === 'Student') {
      const student = await this.prisma.student.findUnique({
        where: { userId },
      });

      if (!student) {
        throw new ForbiddenException('Student profile not found.');
      }

      const enrollment = await this.prisma.enrollment.findFirst({
        where: {
          courseId,
          studentId: student.studentId,
          status: 'Active',
        },
      });

      if (!enrollment) {
        throw new ForbiddenException(
          'You are not actively enrolled in this course.',
        );
      }

      return course;
    }

    throw new ForbiddenException(
      'You are not allowed to access this resource.',
    );
  }

  // Validate percentage range and prevent overlapping ranges.
  private async validatePercentageRange(
    courseId: number,
    minimumPercentage: number,
    maximumPercentage: number,
    excludeId?: number,
  ) {
    if (
      !Number.isFinite(minimumPercentage) ||
      !Number.isFinite(maximumPercentage) ||
      minimumPercentage < 0 ||
      maximumPercentage > 100
    ) {
      throw new BadRequestException(
        'Percentages must be between 0 and 100.',
      );
    }

    if (minimumPercentage > maximumPercentage) {
      throw new BadRequestException(
        'Minimum percentage cannot be greater than maximum percentage.',
      );
    }

    const existingLevels =
      await this.prisma.rubricPerformanceLevel.findMany({
        where: {
          courseId,
          ...(excludeId
            ? {
                performanceLevelId: {
                  not: excludeId,
                },
              }
            : {}),
        },
      });

    const hasOverlap = existingLevels.some((level) => {
      const existingMinimum = Number(level.minimumPercentage);
      const existingMaximum = Number(level.maximumPercentage);

      return (
        minimumPercentage <= existingMaximum &&
        maximumPercentage >= existingMinimum
      );
    });

    if (hasOverlap) {
      throw new ConflictException(
        'This percentage range overlaps with an existing performance level.',
      );
    }
  }

  // Create the four default performance levels.
  async createDefaults(courseId: number, userId: number) {
    await this.checkCourseAccess(courseId, userId, 'Faculty');

    const existingCount =
      await this.prisma.rubricPerformanceLevel.count({
        where: { courseId },
      });

    if (existingCount > 0) {
      throw new ConflictException(
        'Performance levels already exist for this course.',
      );
    }

    const defaults = [
      {
        levelName: 'Needs Improvement',
        minimumPercentage: 0,
        maximumPercentage: 59.99,
        description: 'The student needs significant improvement.',
      },
      {
        levelName: 'Developing',
        minimumPercentage: 60,
        maximumPercentage: 69.99,
        description: 'The student demonstrates developing performance.',
      },
      {
        levelName: 'Proficient',
        minimumPercentage: 70,
        maximumPercentage: 89.99,
        description: 'The student demonstrates good understanding.',
      },
      {
        levelName: 'Excellent',
        minimumPercentage: 90,
        maximumPercentage: 100,
        description: 'The student demonstrates excellent performance.',
      },
    ];

    return this.prisma.rubricPerformanceLevel.createMany({
      data: defaults.map((level) => ({
        ...level,
        courseId,
      })),
    });
  }

  // Create one custom performance level.
  async create(
    courseId: number,
    dto: CreatePerformanceLevelDto,
    userId: number,
  ) {
    await this.checkCourseAccess(courseId, userId, 'Faculty');

    await this.validatePercentageRange(
      courseId,
      dto.minimumPercentage,
      dto.maximumPercentage,
    );

    const existing =
      await this.prisma.rubricPerformanceLevel.findFirst({
        where: {
          courseId,
          levelName: dto.levelName,
        },
      });

    if (existing) {
      throw new ConflictException(
        'A performance level with this name already exists in this course.',
      );
    }

    return this.prisma.rubricPerformanceLevel.create({
      data: {
        courseId,
        levelName: dto.levelName,
        minimumPercentage: dto.minimumPercentage,
        maximumPercentage: dto.maximumPercentage,
        description: dto.description,
      },
    });
  }

  // View all performance levels in a course.
  async findAll(courseId: number, userId: number, role: string) {
    await this.checkCourseAccess(courseId, userId, role);

    const levels =
      await this.prisma.rubricPerformanceLevel.findMany({
        where: { courseId },
        orderBy: {
          minimumPercentage: 'asc',
        },
      });

    return {
      courseId,
      performanceLevels: levels,
    };
  }

  // View one performance level.
  async findOne(
    courseId: number,
    levelId: number,
    userId: number,
    role: string,
  ) {
    await this.checkCourseAccess(courseId, userId, role);

    const level =
      await this.prisma.rubricPerformanceLevel.findFirst({
        where: {
          performanceLevelId: levelId,
          courseId,
        },
      });

    if (!level) {
      throw new NotFoundException('Performance level not found.');
    }

    return level;
  }

  // Update a performance level.
  async update(
    courseId: number,
    levelId: number,
    dto: UpdatePerformanceLevelDto,
    userId: number,
  ) {
    await this.checkCourseAccess(courseId, userId, 'Faculty');

    const existing =
      await this.prisma.rubricPerformanceLevel.findFirst({
        where: {
          performanceLevelId: levelId,
          courseId,
        },
      });

    if (!existing) {
      throw new NotFoundException('Performance level not found.');
    }

    const minimum =
      dto.minimumPercentage ??
      Number(existing.minimumPercentage);

    const maximum =
      dto.maximumPercentage ??
      Number(existing.maximumPercentage);

    await this.validatePercentageRange(
      courseId,
      minimum,
      maximum,
      levelId,
    );

    if (dto.levelName) {
      const duplicate =
        await this.prisma.rubricPerformanceLevel.findFirst({
          where: {
            courseId,
            levelName: dto.levelName,
            performanceLevelId: {
              not: levelId,
            },
          },
        });

      if (duplicate) {
        throw new ConflictException(
          'A performance level with this name already exists in this course.',
        );
      }
    }

    return this.prisma.rubricPerformanceLevel.update({
      where: {
        performanceLevelId: levelId,
      },
      data: {
        ...dto,
      },
    });
  }

  // Delete a performance level if it has not been used in grading.
  async remove(
    courseId: number,
    levelId: number,
    userId: number,
  ) {
    await this.checkCourseAccess(courseId, userId, 'Faculty');

    const level =
      await this.prisma.rubricPerformanceLevel.findFirst({
        where: {
          performanceLevelId: levelId,
          courseId,
        },
      });

    if (!level) {
      throw new NotFoundException('Performance level not found.');
    }

    const used = await this.prisma.rubricScore.count({
      where: {
        performanceLevelId: levelId,
      },
    });

    if (used > 0) {
      throw new BadRequestException(
        'This performance level cannot be deleted because it is already used in grading records.',
      );
    }

    return this.prisma.rubricPerformanceLevel.delete({
      where: {
        performanceLevelId: levelId,
      },
    });
  }
}
