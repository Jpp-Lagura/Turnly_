
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import path from 'node:path';
import { unlink } from 'node:fs/promises';
import { resolveStoredUploadPath } from '../common/upload-paths.js';

@Injectable()
export class SubmissionService {
  constructor(private readonly prisma: PrismaService) {}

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

  private async checkStudentEnrollment(
    studentId: number,
    courseId: number,
  ) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        courseId,
        status: 'Active',
      },
    });

    if (!enrollment) {
      throw new ForbiddenException(
        'You are not actively enrolled in this course.',
      );
    }
  }

  private async checkFacultyOwnership(
    userId: number,
    assignmentId: number,
  ) {
    const assignment = await this.findAssignment(assignmentId);
    const facultyId = await this.getFacultyId(userId);

    if (assignment.course.facultyId !== facultyId) {
      throw new ForbiddenException(
        'You are not allowed to manage submissions for this assignment.',
      );
    }

    return assignment;
  }

  // STUDENT: Upload a new submission or replace an existing one
  async submit(
    userId: number,
    assignmentId: number,
    file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Please upload a submission file.');
    }

    const assignment = await this.findAssignment(assignmentId);
    const studentId = await this.getStudentId(userId);

    await this.checkStudentEnrollment(
      studentId,
      assignment.courseId,
    );

    const existingSubmission = await this.prisma.submission.findFirst({
      where: {
        assignmentId,
        studentId,
      },
    });

    // A graded submission cannot be replaced
    if (existingSubmission?.status === 'Graded') {
      try {
        await unlink(file.path);
      } catch {
        // Ignore cleanup errors
      }

      throw new BadRequestException(
        'This submission has already been graded. You cannot replace it.',
      );
    }

    const submittedAt = new Date();

    const status =
      submittedAt > assignment.dueDate ? 'Late' : 'Submitted';

    const relativeStoredPath = path.posix.join(
      'uploads',
      'submissions',
      file.filename,
    );

    let submission;

    if (existingSubmission) {
      submission = await this.prisma.submission.update({
        where: {
          submissionId: existingSubmission.submissionId,
        },
        data: {
          fileName: file.originalname,
          filePath: relativeStoredPath,
          submittedAt,
          status,
        },
      });

      // Remove the previous uploaded file after successful replacement
      if (existingSubmission.filePath) {
        const previousPath =
          resolveStoredUploadPath(existingSubmission.filePath, 'submissions') ??
          existingSubmission.filePath;
        try {
          await unlink(previousPath);
        } catch {
          // Ignore cleanup errors
        }
      }
    } else {
      submission = await this.prisma.submission.create({
        data: {
          assignmentId,
          studentId,
          fileName: file.originalname,
          filePath: relativeStoredPath,
          submittedAt,
          status,
        },
      });
    }

    return {
      message: existingSubmission
        ? 'Submission replaced successfully.'
        : 'Assignment submitted successfully.',
      submission: {
        submissionId: submission.submissionId,
        assignmentId: submission.assignmentId,
        studentId: submission.studentId,
        fileName: submission.fileName,
        submittedAt: submission.submittedAt,
        status: submission.status,
      },
    };
  }

  // STUDENT: View their own submission
  async findMySubmission(
    userId: number,
    assignmentId: number,
  ) {
    await this.findAssignment(assignmentId);

    const studentId = await this.getStudentId(userId);

    const submission = await this.prisma.submission.findFirst({
      where: {
        assignmentId,
        studentId,
      },
      select: {
        submissionId: true,
        assignmentId: true,
        studentId: true,
        fileName: true,
        submittedAt: true,
        status: true,
      },
    });

    if (!submission) {
      throw new NotFoundException(
        'You have not submitted this assignment yet.',
      );
    }

    return submission;
  }

  // FACULTY: View all submissions for their assignment
  async findAllForFaculty(
    userId: number,
    assignmentId: number,
  ) {
    const assignment = await this.checkFacultyOwnership(
      userId,
      assignmentId,
    );

    const submissions = await this.prisma.submission.findMany({
      where: { assignmentId },
      select: {
        submissionId: true,
        assignmentId: true,
        studentId: true,
        fileName: true,
        submittedAt: true,
        status: true,
        student: {
          select: {
            studentId: true,
            name: true,
          },
        },
      },
      orderBy: {
        submittedAt: 'desc',
      },
    });

    return {
      assignment: {
        assignmentId: assignment.assignmentId,
        title: assignment.title,
        dueDate: assignment.dueDate,
      },
      totalSubmissions: submissions.length,
      submissions,
    };
  }

  // FACULTY OR STUDENT: View one submission
  async findOne(
    userId: number,
    role: string,
    assignmentId: number,
    submissionId: number,
  ) {
    await this.findAssignment(assignmentId);

    const submission = await this.prisma.submission.findFirst({
      where: {
        submissionId,
        assignmentId,
      },
      select: {
        submissionId: true,
        assignmentId: true,
        studentId: true,
        fileName: true,
        submittedAt: true,
        status: true,
        student: {
          select: {
            studentId: true,
            name: true,
          },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found.');
    }

    if (role === 'Faculty') {
      await this.checkFacultyOwnership(userId, assignmentId);
    } else {
      const studentId = await this.getStudentId(userId);

      if (submission.studentId !== studentId) {
        throw new ForbiddenException(
          'You are not allowed to view another student submission.',
        );
      }
    }

    return submission;
  }

  // FACULTY OR STUDENT: Download a submission file
  async getSubmissionForDownload(
    userId: number,
    role: string,
    assignmentId: number,
    submissionId: number,
  ) {
    await this.findAssignment(assignmentId);

    const submission = await this.prisma.submission.findFirst({
      where: {
        submissionId,
        assignmentId,
      },
    });

    if (!submission) {
      throw new NotFoundException('Submission not found.');
    }

    if (role === 'Faculty') {
      await this.checkFacultyOwnership(userId, assignmentId);
    } else {
      const studentId = await this.getStudentId(userId);

      if (submission.studentId !== studentId) {
        throw new ForbiddenException(
          'You are not allowed to download another student submission.',
        );
      }
    }

    return submission;
  }
}
