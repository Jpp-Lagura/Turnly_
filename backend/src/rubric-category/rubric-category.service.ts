
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateRubricCategoryDto } from './dto/create-rubric-category.dto.js';
import { UpdateRubricCategoryDto } from './dto/update-rubric-category.dto.js';

@Injectable()
export class RubricCategoryService {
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

  // Find assignment
  private async findAssignment(assignmentId: number) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { assignmentId },
      include: {
        course: true,
      },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }

    return assignment;
  }

  // Check Faculty ownership of assignment
  private async checkFacultyOwnership(
    userId: number,
    assignmentId: number,
  ) {
    const facultyId = await this.getFacultyId(userId);
    const assignment = await this.findAssignment(assignmentId);

    if (assignment.course.facultyId !== facultyId) {
      throw new ForbiddenException(
        'You are not allowed to manage rubric categories for this assignment.',
      );
    }

    return assignment;
  }

  // Check Student active enrollment
  private async checkStudentAccess(
    userId: number,
    assignmentId: number,
  ) {
    const studentId = await this.getStudentId(userId);
    const assignment = await this.findAssignment(assignmentId);

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        courseId: assignment.courseId,
        status: 'Active',
      },
    });

    if (!enrollment) {
      throw new ForbiddenException(
        'You must be actively enrolled in this course to view rubric categories.',
      );
    }

    return assignment;
  }

  // Find one category
  private async findCategory(id: number) {
    const category = await this.prisma.rubricCategory.findUnique({
      where: { categoryId: id },
      include: {
        assignment: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundException('Rubric Category not found.');
    }

    return category;
  }

  // FACULTY: Create a rubric category
  
async create(
  userId: number,
  assignmentId: number,
  dto: CreateRubricCategoryDto,
) {
  await this.checkFacultyOwnership(userId, assignmentId);

  const existing = await this.prisma.rubricCategory.findFirst({
    where: {
      assignmentId,
      categoryName: dto.categoryName,
    },
  });

  if (existing) {
    throw new ConflictException(
      'This category name already exists in this assignment.',
    );
  }

  return this.prisma.rubricCategory.create({
    data: {
      assignmentId,
      categoryName: dto.categoryName,
    },
  });
}


  // FACULTY: View categories of own assignment
  async findAllForFaculty(
    userId: number,
    assignmentId: number,
  ) {
    await this.checkFacultyOwnership(userId, assignmentId);

    const assignment = await this.prisma.assignment.findUnique({
      where: { assignmentId },
      select: {
        assignmentId: true,
        title: true,
        course: {
          select: {
            courseId: true,
            code: true,
            title: true,
          },
        },
        categories: {
          orderBy: { categoryId: 'asc' },
        },
      },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }

    const { categories, ...assignmentDetails } = assignment;

    return {
      assignment: assignmentDetails,
      categories,
    };
  }

  // STUDENT: View categories of actively enrolled course assignment
  async findAllForStudent(
    userId: number,
    assignmentId: number,
  ) {
    await this.checkStudentAccess(userId, assignmentId);

    const assignment = await this.prisma.assignment.findUnique({
      where: { assignmentId },
      select: {
        assignmentId: true,
        title: true,
        course: {
          select: {
            courseId: true,
            code: true,
            title: true,
          },
        },
        categories: {
          orderBy: { categoryId: 'asc' },
        },
      },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found.');
    }

    const { categories, ...assignmentDetails } = assignment;

    return {
      assignment: assignmentDetails,
      categories,
    };
  }

  
  // FACULTY: View one category
  async findOneForFaculty(
    userId: number,
    assignmentId: number,
    id: number,
  ) {
    const category = await this.findCategory(id);

    if (category.assignmentId !== assignmentId) {
      throw new NotFoundException(
        'Rubric Category not found in this assignment.',
      );
    }

    const facultyId = await this.getFacultyId(userId);

    if (category.assignment.course.facultyId !== facultyId) {
      throw new ForbiddenException(
        'You are not allowed to access this rubric category.',
      );
    }

    return category;
  }

  // STUDENT: View one category
  async findOneForStudent(
    userId: number,
    assignmentId: number,
    id: number,
  ) {
    const category = await this.findCategory(id);

    if (category.assignmentId !== assignmentId) {
      throw new NotFoundException(
        'Rubric Category not found in this assignment.',
      );
    }

    await this.checkStudentAccess(userId, assignmentId);

    return category;
  }

  // FACULTY: Update category
  async update(
    userId: number,
    assignmentId: number,
    id: number,
    dto: UpdateRubricCategoryDto,
  ) {
    const category = await this.findOneForFaculty(
      userId,
      assignmentId,
      id,
    );

    if (
      dto.categoryName &&
      dto.categoryName !== category.categoryName
    ) {
      const existing = await this.prisma.rubricCategory.findFirst({
        where: {
          assignmentId,
          categoryName: dto.categoryName,
        },
      });

      if (existing) {
        throw new ConflictException(
          'This category name already exists in this assignment.',
        );
      }
    }

    return this.prisma.rubricCategory.update({
      where: { categoryId: id },
      data: dto,
    });
  }

  // FACULTY: Delete category
  async remove(
    userId: number,
    assignmentId: number,
    id: number,
  ) {
    const category = await this.findOneForFaculty(
      userId,
      assignmentId,
      id,
    );

    const rubricCount = await this.prisma.rubric.count({
      where: { categoryId: id },
    });

    if (rubricCount > 0) {
      throw new BadRequestException(
        'Cannot delete this category because it already contains rubric criteria.',
      );
    }

    return this.prisma.rubricCategory.delete({
      where: { categoryId: id },
    });
  }
}