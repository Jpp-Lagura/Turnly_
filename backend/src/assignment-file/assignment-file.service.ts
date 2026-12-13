
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

import { existsSync } from 'fs';
import { unlink } from 'fs/promises';
import path from 'path';

@Injectable()
export class AssignmentFileService {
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

  // Find an assignment and its course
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

  // Check if Faculty owns the assignment's course
  private async checkFacultyOwnership(
    userId: number,
    assignmentId: number,
  ) {
    const facultyId = await this.getFacultyId(userId);
    const assignment = await this.findAssignment(assignmentId);

    if (assignment.course.facultyId !== facultyId) {
      throw new ForbiddenException(
        'You are not allowed to manage files for this assignment.',
      );
    }

    return assignment;
  }

  // Check if Student is actively enrolled in the course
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
        'You must be actively enrolled in this course to access assignment files.',
      );
    }

    return assignment;
  }

  // Remove an uploaded file if the database operation fails
  private async cleanupUploadedFile(filePath: string) {
    if (existsSync(filePath)) {
      await unlink(filePath);
    }
  }

  // FACULTY: Upload a file to their own assignment
  async upload(
    userId: number,
    assignmentId: number,
    file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Please select a file to upload.');
    }

    try {
      await this.checkFacultyOwnership(userId, assignmentId);

      const savedFilePath = path
        .join('uploads', 'assignments', file.filename)
        .replace(/\\/g, '/');

      return await this.prisma.assignmentFile.create({
        data: {
          assignmentId,
          fileName: file.originalname,
          filePath: savedFilePath,
        },
      });
    } catch (error) {
      await this.cleanupUploadedFile(file.path);
      throw error;
    }
  }

  // FACULTY: View files of their own assignment
  async findAllForFaculty(userId: number, assignmentId: number) {
    await this.checkFacultyOwnership(userId, assignmentId);

    return this.prisma.assignmentFile.findMany({
      where: { assignmentId },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  // STUDENT: View files if actively enrolled
  async findAllForStudent(userId: number, assignmentId: number) {
    await this.checkStudentAccess(userId, assignmentId);

    return this.prisma.assignmentFile.findMany({
      where: { assignmentId },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  // Find one file and check Faculty ownership
  async downloadForFaculty(userId: number, id: number) {
    const facultyId = await this.getFacultyId(userId);

    const assignmentFile = await this.prisma.assignmentFile.findUnique({
      where: { assignmentFileId: id },
      include: {
        assignment: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!assignmentFile) {
      throw new NotFoundException('Assignment file not found.');
    }

    if (assignmentFile.assignment.course.facultyId !== facultyId) {
      throw new ForbiddenException(
        'You are not allowed to download this assignment file.',
      );
    }

    return this.getDownloadDetails(assignmentFile);
  }

  // Find one file and check Student enrollment
  async downloadForStudent(userId: number, id: number) {
    const studentId = await this.getStudentId(userId);

    const assignmentFile = await this.prisma.assignmentFile.findUnique({
      where: { assignmentFileId: id },
      include: {
        assignment: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!assignmentFile) {
      throw new NotFoundException('Assignment file not found.');
    }

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        courseId: assignmentFile.assignment.courseId,
        status: 'Active',
      },
    });

    if (!enrollment) {
      throw new ForbiddenException(
        'You must be actively enrolled in this course to download this file.',
      );
    }

    return this.getDownloadDetails(assignmentFile);
  }

  // Check whether the physical file exists
  private getDownloadDetails(assignmentFile: {
    fileName: string;
    filePath: string;
  }) {
    const absolutePath = path.resolve(
      process.cwd(),
      assignmentFile.filePath,
    );

    const uploadDirectory = path.resolve(
      process.cwd(),
      'uploads',
      'assignments',
    );

    if (
      !absolutePath.startsWith(uploadDirectory + path.sep) ||
      !existsSync(absolutePath)
    ) {
      throw new NotFoundException('The physical assignment file was not found.');
    }

    return {
      filePath: absolutePath,
      fileName: assignmentFile.fileName,
    };
  }

  // FACULTY: Delete a file from their own assignment
  async remove(userId: number, id: number) {
    const facultyId = await this.getFacultyId(userId);

    const assignmentFile = await this.prisma.assignmentFile.findUnique({
      where: { assignmentFileId: id },
      include: {
        assignment: {
          include: {
            course: true,
          },
        },
      },
    });

    if (!assignmentFile) {
      throw new NotFoundException('Assignment file not found.');
    }

    if (assignmentFile.assignment.course.facultyId !== facultyId) {
      throw new ForbiddenException(
        'You are not allowed to delete this assignment file.',
      );
    }

    const absolutePath = path.resolve(
      process.cwd(),
      assignmentFile.filePath,
    );

    const uploadDirectory = path.resolve(
      process.cwd(),
      'uploads',
      'assignments',
    );

    if (!absolutePath.startsWith(uploadDirectory + path.sep)) {
      throw new BadRequestException('Invalid assignment file path.');
    }

    if (existsSync(absolutePath)) {
      await unlink(absolutePath);
    }

    return this.prisma.assignmentFile.delete({
      where: { assignmentFileId: id },
    });
  }
}
