
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import { CreateRubricDto } from './dto/create-rubric.dto.js';
import { UpdateRubricDto } from './dto/update-rubric.dto.js';

@Injectable()
export class RubricService {
  constructor(private readonly prisma: PrismaService) {}

  // Get Faculty profile ID using the logged-in User ID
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

  // Get Student profile ID using the logged-in User ID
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

  // Find a category and its assignment/course
  private async findCategory(categoryId: number) {
    const category = await this.prisma.rubricCategory.findUnique({
      where: { categoryId },
      include: {
        assignment: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundException('Rubric category not found.');
    }

    return category;
  }

  // Verify that the category belongs to the URL assignment
  private async checkAssignmentCategory(
    assignmentId: number,
    categoryId: number,
  ) {
    const category = await this.findCategory(categoryId);

    if (category.assignmentId !== assignmentId) {
      throw new NotFoundException(
        'Rubric category does not belong to this assignment.',
      );
    }

    return category;
  }

  // Verify Faculty owns the assignment's course
  private async checkFacultyOwnership(
    userId: number,
    assignmentId: number,
    categoryId: number,
  ) {
    const category = await this.checkAssignmentCategory(
      assignmentId,
      categoryId,
    );

    const facultyId = await this.getFacultyId(userId);

    if (category.assignment.course.facultyId !== facultyId) {
      throw new ForbiddenException(
        'You are not allowed to manage rubrics for this assignment.',
      );
    }

    return category;
  }

  // Verify Student is actively enrolled in the assignment's course
  private async checkStudentAccess(
    userId: number,
    assignmentId: number,
    categoryId: number,
  ) {
    const category = await this.checkAssignmentCategory(
      assignmentId,
      categoryId,
    );

    const studentId = await this.getStudentId(userId);

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        courseId: category.assignment.courseId,
        status: 'Active',
      },
    });

    if (!enrollment) {
      throw new ForbiddenException(
        'You are not enrolled in this course.',
      );
    }

    return category;
  }

  // Find a rubric and its category/assignment/course
  private async findRubric(id: number) {
    const rubric = await this.prisma.rubric.findUnique({
      where: { rubricId: id },
      include: {
        category: {
          include: {
            assignment: {
              include: {
                course: true,
              },
            },
          },
        },
        courseOutcome: true,
      },
    });

    if (!rubric) {
      throw new NotFoundException('Rubric not found.');
    }

    return rubric;
  }

  // Verify the rubric belongs to the supplied category and assignment
  private async checkRubricPath(
    assignmentId: number,
    categoryId: number,
    id: number,
  ) {
    const rubric = await this.findRubric(id);

    if (
      rubric.categoryId !== categoryId ||
      rubric.category.assignmentId !== assignmentId
    ) {
      throw new NotFoundException(
        'Rubric does not belong to this assignment and category.',
      );
    }

    return rubric;
  }

  // Verify Course Outcome belongs to the assignment's course
  private async checkCourseOutcome(
    courseOutcomeId: number,
    courseId: number,
  ) {
    const outcome = await this.prisma.courseOutcome.findUnique({
      where: { courseOutcomeId },
    });

    if (!outcome) {
      throw new NotFoundException('Course outcome not found.');
    }

    if (outcome.courseId !== courseId) {
      throw new BadRequestException(
        'Course outcome must belong to the same course as the assignment.',
      );
    }

    return outcome;
  }

  // CREATE RUBRIC
  async create(
    userId: number,
    assignmentId: number,
    categoryId: number,
    dto: CreateRubricDto,
  ) {
    const category = await this.checkFacultyOwnership(
      userId,
      assignmentId,
      categoryId,
    );

    await this.checkCourseOutcome(
      dto.courseOutcomeId,
      category.assignment.courseId,
    );

    return this.prisma.rubric.create({
      data: {
        categoryId,
        courseOutcomeId: dto.courseOutcomeId,
        criterionName: dto.criterionName,
        description: dto.description,
        maxPoints: dto.maxPoints,
        weightPercentage: dto.weightPercentage,
      },
      include: {
        courseOutcome: true,
      },
    });
  }

  // GET ALL RUBRICS - FACULTY
  async findAllForFaculty(
    userId: number,
    assignmentId: number,
    categoryId: number,
  ) {
    const category = await this.checkFacultyOwnership(
      userId,
      assignmentId,
      categoryId,
    );

    const rubrics = await this.prisma.rubric.findMany({
      where: { categoryId },
      include: {
        courseOutcome: true,
      },
      orderBy: { rubricId: 'asc' },
    });

    return {
      assignment: {
        assignmentId: category.assignment.assignmentId,
        title: category.assignment.title,
      },
      category: {
        categoryId: category.categoryId,
        categoryName: category.categoryName,
      },
      course: {
        courseId: category.assignment.course.courseId,
        code: category.assignment.course.code,
        title: category.assignment.course.title,
      },
      rubrics,
    };
  }

  // GET ALL RUBRICS - STUDENT
  async findAllForStudent(
    userId: number,
    assignmentId: number,
    categoryId: number,
  ) {
    const category = await this.checkStudentAccess(
      userId,
      assignmentId,
      categoryId,
    );

    const rubrics = await this.prisma.rubric.findMany({
      where: { categoryId },
      include: {
        courseOutcome: true,
      },
      orderBy: { rubricId: 'asc' },
    });

    return {
      assignment: {
        assignmentId: category.assignment.assignmentId,
        title: category.assignment.title,
      },
      category: {
        categoryId: category.categoryId,
        categoryName: category.categoryName,
      },
      rubrics,
    };
  }

  // GET ONE RUBRIC - FACULTY
  async findOneForFaculty(
    userId: number,
    assignmentId: number,
    categoryId: number,
    id: number,
  ) {
    await this.checkFacultyOwnership(
      userId,
      assignmentId,
      categoryId,
    );

    return this.checkRubricPath(assignmentId, categoryId, id);
  }

  // GET ONE RUBRIC - STUDENT
  async findOneForStudent(
    userId: number,
    assignmentId: number,
    categoryId: number,
    id: number,
  ) {
    await this.checkStudentAccess(
      userId,
      assignmentId,
      categoryId,
    );

    return this.checkRubricPath(assignmentId, categoryId, id);
  }

  // UPDATE RUBRIC
  async update(
    userId: number,
    assignmentId: number,
    categoryId: number,
    id: number,
    dto: UpdateRubricDto,
  ) {
    const category = await this.checkFacultyOwnership(
      userId,
      assignmentId,
      categoryId,
    );

    await this.checkRubricPath(assignmentId, categoryId, id);

    if (dto.courseOutcomeId !== undefined) {
      await this.checkCourseOutcome(
        dto.courseOutcomeId,
        category.assignment.courseId,
      );
    }

    return this.prisma.rubric.update({
      where: { rubricId: id },
      data: {
        ...(dto.courseOutcomeId !== undefined && {
          courseOutcomeId: dto.courseOutcomeId,
        }),
        ...(dto.criterionName !== undefined && {
          criterionName: dto.criterionName,
        }),
        ...(dto.description !== undefined && {
          description: dto.description,
        }),
        ...(dto.maxPoints !== undefined && {
          maxPoints: dto.maxPoints,
        }),
        ...(dto.weightPercentage !== undefined && {
          weightPercentage: dto.weightPercentage,
        }),
      },
      include: {
        courseOutcome: true,
      },
    });
  }

  // DELETE RUBRIC
  async remove(
    userId: number,
    assignmentId: number,
    categoryId: number,
    id: number,
  ) {
    await this.checkFacultyOwnership(
      userId,
      assignmentId,
      categoryId,
    );

    await this.checkRubricPath(assignmentId, categoryId, id);

    // Check if the rubric is already used in grading records
    const rubricScoreCount = await this.prisma.rubricScore.count({
      where: { rubricId: id },
    });

    if (rubricScoreCount > 0) {
      throw new BadRequestException(
        'Cannot delete this rubric because it is already used in grading records.',
      );
    }

    await this.prisma.rubric.delete({
      where: { rubricId: id },
    });

    return {
      message: 'Rubric deleted successfully.',
    };
  }
}
