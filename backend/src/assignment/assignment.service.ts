
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateAssignmentDto } from './dto/create-assignment.dto.js';
import { UpdateAssignmentDto } from './dto/update-assignment.dto.js';

@Injectable()
export class AssignmentService {
  constructor(private prisma: PrismaService) {}

  // Faculty: Create assignment for their own course
  async create(userId: number, dto: CreateAssignmentDto) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    const course = await this.prisma.course.findUnique({
      where: { courseId: dto.courseId },
    });

    if (!course) {
      throw new NotFoundException('Course not found.');
    }

    if (course.facultyId !== faculty.facultyId) {
      throw new ForbiddenException(
        'You can only create assignments for your own courses.',
      );
    }

    const assignment = await this.prisma.assignment.create({
      data: {
        courseId: dto.courseId,
        title: dto.title,
        description: dto.description,
        dueDate: new Date(dto.dueDate),
        courseWeightPercentage: dto.courseWeightPercentage ?? 100,
        maxPoints: dto.maxPoints,
        status: dto.status ?? 'published',
        rubric: dto.rubric as never,
        instructions: dto.instructions as never,
        attachments: dto.attachments as never,
      },
      include: {
        course: {
          include: {
            performanceLevels: { orderBy: { minimumPercentage: 'desc' } },
          },
        },
        categories: {
          orderBy: { categoryId: 'asc' },
          include: {
            rubrics: {
              orderBy: { rubricId: 'asc' },
              include: { courseOutcome: true },
            },
          },
        },
      },
    });
    return this.present(assignment);
  }

  // View all assignments
  
    async findAll(userId: number, role: string) {
      const where =
        role === 'Faculty'
          ? { course: { faculty: { userId } } }
          : role === 'Student'
            ? {
                OR: [
                  {
                    status: 'published',
                    course: {
                      enrollments: {
                        some: { student: { userId }, status: 'Active' as const },
                      },
                    },
                  },
                  // Keep work the student already submitted visible even if the
                  // assignment was later unpublished or archived, so graded
                  // records never disappear from the student's grades page.
                  { submissions: { some: { student: { userId } } } },
                ],
              }
            : {};
      const assignments = await this.prisma.assignment.findMany({
        where,
        include: {
          course: {
            include: {
              performanceLevels: { orderBy: { minimumPercentage: 'desc' } },
            },
          },
          categories: {
            orderBy: { categoryId: 'asc' },
            include: {
              rubrics: {
                orderBy: { rubricId: 'asc' },
                include: { courseOutcome: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
      return assignments.map((assignment) => this.present(assignment));
    }


  // View one assignment
  
    async findOne(userId: number, role: string, assignmentId: number) {
      const where =
        role === 'Faculty'
          ? { assignmentId, course: { faculty: { userId } } }
          : role === 'Student'
            ? {
                assignmentId,
                status: 'published',
                course: { enrollments: { some: { student: { userId }, status: 'Active' as const } } },
              }
            : { assignmentId };
      const assignment = await this.prisma.assignment.findFirst({
        where,
        include: {
          course: {
            include: {
              performanceLevels: { orderBy: { minimumPercentage: 'desc' } },
            },
          },
          categories: {
            orderBy: { categoryId: 'asc' },
            include: {
              rubrics: {
                orderBy: { rubricId: 'asc' },
                include: { courseOutcome: true },
              },
            },
          },
        },
      });
      if (!assignment) throw new NotFoundException('Assignment not found.');
      return this.present(assignment);
    }


  // Faculty: Update assignment belonging to their own course
  async update(
    userId: number,
    assignmentId: number,
    dto: UpdateAssignmentDto,
  ) {

    if (Object.keys(dto).length === 0) {
  throw new BadRequestException('At least one field must be provided.');
}

    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    const assignment = await this.prisma.assignment.findUnique({
      where: { assignmentId },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }

    if (dto.courseId !== undefined) {
      throw new ForbiddenException(
        'Changing the course of an existing assignment is not allowed.',
      );
    }

    const course = await this.prisma.course.findUnique({
      where: { courseId: assignment.courseId },
    });

    if (!course || course.facultyId !== faculty.facultyId) {
      throw new ForbiddenException(
        'You can only update assignments for your own courses.',
      );
    }

    const updated = await this.prisma.assignment.update({
      where: { assignmentId },
      data: {
        title: dto.title,
        description: dto.description,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        courseWeightPercentage: dto.courseWeightPercentage,
        maxPoints: dto.maxPoints,
        status: dto.status,
        rubric: dto.rubric as never,
      },
      include: {
        course: {
          include: {
            performanceLevels: { orderBy: { minimumPercentage: 'desc' } },
          },
        },
        categories: {
          orderBy: { categoryId: 'asc' },
          include: {
            rubrics: {
              orderBy: { rubricId: 'asc' },
              include: { courseOutcome: true },
            },
          },
        },
      },
    });
    return this.present(updated);
  }

  // Faculty: Delete assignment belonging to their own course
  async remove(userId: number, assignmentId: number) {
    const faculty = await this.prisma.faculty.findUnique({
      where: { userId },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found.');
    }

    const assignment = await this.prisma.assignment.findUnique({
      where: { assignmentId },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }

    const course = await this.prisma.course.findUnique({
      where: { courseId: assignment.courseId },
    });

    if (!course || course.facultyId !== faculty.facultyId) {
      throw new ForbiddenException(
        'You can only delete assignments for your own courses.',
      );
    }

    return this.prisma.assignment.delete({
      where: { assignmentId },
    });
  }

  private present<T extends {
    assignmentId: number;
    maxPoints: unknown;
    courseWeightPercentage?: unknown;
    rubric?: unknown;
    course?: {
      performanceLevels?: Array<{
        performanceLevelId: number;
        levelName: string;
        minimumPercentage: unknown;
        maximumPercentage: unknown;
        description: string;
      }>;
    };
    categories?: Array<{
      categoryName: string;
      rubrics: Array<{
        rubricId: number;
        criterionName: string;
        description: string | null;
        maxPoints: unknown;
        weightPercentage: unknown;
        courseOutcome: { coCode: string };
      }>;
    }>;
  }>(assignment: T) {
    const jsonRubric = Array.isArray(assignment.rubric) ? assignment.rubric : [];
    const relationalRubric =
      !jsonRubric.length && Array.isArray(assignment.categories)
        ? assignment.categories.flatMap((cat) =>
            cat.rubrics.map((r) => ({
              id: String(r.rubricId),
              rubricId: r.rubricId,
              category: cat.categoryName,
              courseOutcome: r.courseOutcome.coCode,
              criterion: r.criterionName,
              description: r.description ?? '',
              maxScore: Number(r.maxPoints),
              weightPercentage: Number(r.weightPercentage),
            })),
          )
        : jsonRubric;

    const performanceLevels = Array.isArray(assignment.course?.performanceLevels)
      ? assignment.course.performanceLevels.map((lvl) => ({
          id: lvl.performanceLevelId,
          levelName: lvl.levelName,
          minimumPercentage: Number(lvl.minimumPercentage),
          maximumPercentage: Number(lvl.maximumPercentage),
          description: lvl.description,
        }))
      : [];

    const relationalTotal = relationalRubric.reduce(
      (sum: number, item: Record<string, unknown>) =>
        sum + (Number(item?.maxScore ?? item?.max ?? 0) || 0),
      0,
    );

    return {
      ...assignment,
      id: assignment.assignmentId,
      courseWeightPercentage: Number(assignment.courseWeightPercentage ?? 100),
      rubric: relationalRubric,
      performanceLevels,
      maxPoints:
        assignment.maxPoints != null
          ? Number(assignment.maxPoints)
          : relationalTotal || 100,
    };
  }
}
