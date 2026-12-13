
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
        course: true,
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
                status: 'published',
                course: { enrollments: { some: { student: { userId }, status: 'Active' as const } } },
              }
            : {};
      const assignments = await this.prisma.assignment.findMany({
        where,
        include: { course: true },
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
        include: { course: true },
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
        course: true,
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
  }>(assignment: T) {
    return {
      ...assignment,
      id: assignment.assignmentId,
      maxPoints: Number(assignment.maxPoints ?? 100),
    };
  }
}
