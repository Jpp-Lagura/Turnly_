
import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ParseIntPipe,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';

import { existsSync, mkdirSync } from 'node:fs';
import { extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  resolveStoredUploadPath,
  resolveUploadsSubdir,
} from '../common/upload-paths.js';

import type { Request, Response } from 'express';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiConsumes,
  ApiBody,
  ApiProduces,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import { SubmissionService } from './submission.service.js';
import {
  buildSubmissionPreviewPayload,
  resolveSubmissionMimeType,
} from './document-preview.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  decimal,
  decimalOrUndefined,
  dateValue,
  requiredString,
  submissionStatus,
  toInteger,
} from '../common/resource-api.helpers.js';
import type { ResourceBody } from '../common/resource-api.helpers.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    email: string;
    role: string;
  };
}

const submissionStorage = diskStorage({
  destination: (req, file, callback) => {
    const uploadPath = resolveUploadsSubdir('submissions');

    mkdirSync(uploadPath, { recursive: true });

    callback(null, uploadPath);
  },

  filename: (req, file, callback) => {
    const extension = extname(file.originalname).toLowerCase();

    callback(null, `${randomUUID()}${extension}`);
  },
});

const submissionFileFilter = (
  req: Request,
  file: Express.Multer.File,
  callback: (error: Error | null, acceptFile: boolean) => void,
) => {
  const allowedExtensions = [
    '.pdf',
    '.doc',
    '.docx',
    '.ppt',
    '.pptx',
    '.png',
    '.jpg',
    '.jpeg',
    '.zip',
  ];

  const extension = extname(file.originalname).toLowerCase();

  if (!allowedExtensions.includes(extension)) {
    return callback(
      new BadRequestException(
        'Only PDF, DOC, DOCX, PPT, PPTX, PNG, JPG, JPEG, and ZIP files are allowed.',
      ),
      false,
    );
  }

  callback(null, true);
};

@ApiTags('Student Submissions')
@ApiBearerAuth('JWT-auth')
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubmissionController {
  constructor(
    private readonly submissionService: SubmissionService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('submissions')
  async findAllWorkspaceSubmissions(@Req() req: AuthenticatedRequest) {
    const isStudent = req.user.role === 'Student';
    const where = isStudent
      ? { student: { userId: req.user.userId } }
      : req.user.role === 'Faculty'
        ? { assignment: { course: { faculty: { userId: req.user.userId } } } }
        : {};
    const rows = await this.prisma.submission.findMany({
      where,
      include: {
        grading: {
          include: {
            rubricScores: {
              include: {
                rubric: { include: { courseOutcome: true, category: true } },
                performanceLevel: true,
              },
            },
          },
        },
        frontendFeedback: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
    return rows.map((row) => {
      const isGraded = row.status === 'Graded';
      const visibleScores =
        isStudent && !isGraded ? [] : (row.grading?.rubricScores ?? []);
      const gradingFeedback = row.grading?.feedback ?? null;
      const frontendFeedback = row.frontendFeedback?.[0]?.comment ?? null;
      // Students only see feedback once the submission has been graded.
      const feedback = isStudent
        ? isGraded
          ? (gradingFeedback ?? frontendFeedback)
          : null
        : (gradingFeedback ?? frontendFeedback ?? row.draftFeedback ?? null);
      return {
        id: row.submissionId,
        assignmentId: row.assignmentId,
        studentId: row.studentId,
        fileName: row.fileName,
        filePath: row.filePath,
        fileSize: row.fileSize,
        pages: row.pages,
        note: row.note,
        submittedAt: row.submittedAt,
        status: row.status.toLowerCase(),
        score:
          isStudent && !isGraded
            ? null
            : row.grading?.score != null
              ? Number(row.grading.score)
              : null,
        remarks: isStudent && !isGraded ? null : (row.grading?.remarks ?? null),
        feedback,
        gradedAt:
          isStudent && !isGraded ? null : (row.grading?.gradedAt ?? null),
        gradedByFacultyId:
          isStudent && !isGraded ? null : (row.grading?.facultyId ?? null),
        gradingRubricScores: visibleScores.map((rs) => ({
          rubricId: rs.rubricId,
          criterionId: String(rs.rubricId),
          criterion: rs.rubric.criterionName,
          category: rs.rubric.category?.categoryName ?? '',
          courseOutcome: rs.rubric.courseOutcome?.coCode ?? '',
          score: Number(rs.pointsAwarded),
          maxScore: Number(rs.rubric.maxPoints),
          weightPercentage: Number(rs.rubric.weightPercentage),
          levelName: rs.performanceLevel.levelName,
        })),
        draftScore: isStudent
          ? null
          : row.draftScore != null
            ? Number(row.draftScore)
            : null,
        draftRubricScores: isStudent ? null : row.draftRubricScores,
        draftFeedback: isStudent ? null : row.draftFeedback,
      };
    });
  }

  @Post('submissions')
  @Roles('Student', 'Faculty', 'Admin')
  async createSubmissionMetadata(
    @Body() body: ResourceBody,
    @Req() req: AuthenticatedRequest,
  ) {
    const isStudent = req.user.role === 'Student';
    const studentId = toInteger(body.studentId, 'studentId');
    const assignmentId = toInteger(body.assignmentId, 'assignmentId');

    if (isStudent) {
      const student = await this.prisma.student.findUnique({
        where: { userId: req.user.userId },
      });
      if (!student || studentId !== student.studentId) {
        throw new NotFoundException('Student profile not found.');
      }
    }

    const assignment = await this.prisma.assignment.findUnique({
      where: { assignmentId },
      include: { course: true },
    });
    if (!assignment || (isStudent && assignment.status !== 'published')) {
      throw new NotFoundException('Assignment not found.');
    }

    let faculty: { facultyId: number } | null = null;
    if (req.user.role === 'Faculty') {
      faculty = await this.prisma.faculty.findUnique({
        where: { userId: req.user.userId },
      });
      if (!faculty || assignment.course.facultyId !== faculty.facultyId) {
        throw new NotFoundException('Assignment not found.');
      }
    }

    const enrollment = await this.prisma.enrollment.findFirst({
      where: { studentId, courseId: assignment.courseId, status: 'Active' },
    });
    if (!enrollment) throw new NotFoundException('Assignment not found.');

    if (isStudent) {
      const submittedAt = new Date();
      const nextStatus = submittedAt > assignment.dueDate ? 'Late' : 'Submitted';
      const submission = await this.prisma.submission.upsert({
        where: { assignmentId_studentId: { assignmentId, studentId } },
        create: {
          assignmentId,
          studentId,
          fileName: requiredString(body.fileName, 'fileName'),
          filePath: null,
          fileSize: body.fileSize == null ? null : String(body.fileSize),
          pages: body.pages == null ? null : toInteger(body.pages, 'pages'),
          note: body.note == null ? null : String(body.note),
          submittedAt,
          status: nextStatus,
        },
        update: {
          fileName: requiredString(body.fileName, 'fileName'),
          fileSize: body.fileSize == null ? null : String(body.fileSize),
          pages: body.pages == null ? null : toInteger(body.pages, 'pages'),
          note: body.note == null ? null : String(body.note),
          submittedAt,
          status: nextStatus,
          draftScore: null,
          draftRubricScores: Prisma.DbNull,
          draftFeedback: null,
        },
      });
      return {
        id: submission.submissionId,
        assignmentId: submission.assignmentId,
        studentId: submission.studentId,
        fileName: submission.fileName,
        filePath: submission.filePath,
        fileSize: submission.fileSize,
        pages: submission.pages,
        note: submission.note,
        submittedAt: submission.submittedAt,
        status: submission.status.toLowerCase(),
        score: null,
        draftScore: null,
        draftRubricScores: null,
        draftFeedback: null,
      };
    }

    const targetStatus = submissionStatus(
      body.status,
      body.score !== undefined && body.score !== null ? 'Graded' : 'Draft',
    );
    const fileName =
      typeof body.fileName === 'string' && body.fileName.trim()
        ? body.fileName.trim()
        : 'Recorded in gradebook';
    const draftRubricScores =
      body.draftRubricScores === null
        ? Prisma.DbNull
        : body.draftRubricScores === undefined
          ? undefined
          : (body.draftRubricScores as Prisma.InputJsonValue);
    const draftFeedback =
      body.draftFeedback === null
        ? null
        : typeof body.draftFeedback === 'string'
          ? body.draftFeedback
          : undefined;

    const submission = await this.prisma.submission.upsert({
      where: { assignmentId_studentId: { assignmentId, studentId } },
      create: {
        assignmentId,
        studentId,
        fileName,
        filePath: null,
        fileSize: body.fileSize == null ? null : String(body.fileSize),
        pages: body.pages == null ? null : toInteger(body.pages, 'pages'),
        note: body.note == null ? null : String(body.note),
        submittedAt: body.submittedAt
          ? dateValue(body.submittedAt, 'submittedAt')
          : null,
        status: targetStatus,
        draftScore: decimalOrUndefined(body.draftScore),
        draftRubricScores,
        draftFeedback,
      },
      update: {
        status: targetStatus,
        draftScore: decimalOrUndefined(body.draftScore),
        draftRubricScores,
        draftFeedback,
      },
    });

    let grading = null;
    if (body.score !== undefined && body.score !== null) {
      const gradingFacultyId =
        faculty?.facultyId ?? assignment.course.facultyId;
      const remarksValue =
        body.remarks === null
          ? null
          : typeof body.remarks === 'string'
            ? body.remarks
            : undefined;
      const feedbackValue =
        body.feedback === null
          ? null
          : typeof body.feedback === 'string'
            ? body.feedback
            : undefined;
      grading = await this.prisma.grading.upsert({
        where: { submissionId: submission.submissionId },
        create: {
          submissionId: submission.submissionId,
          facultyId: gradingFacultyId,
          score: decimal(body.score, 'score'),
          remarks: remarksValue ?? undefined,
          feedback: feedbackValue ?? undefined,
        },
        update: {
          score: decimal(body.score, 'score'),
          gradedAt: new Date(),
          ...(remarksValue !== undefined ? { remarks: remarksValue } : {}),
          ...(feedbackValue !== undefined ? { feedback: feedbackValue } : {}),
        },
      });
    }

    return {
      id: submission.submissionId,
      assignmentId: submission.assignmentId,
      studentId: submission.studentId,
      fileName: submission.fileName,
      filePath: submission.filePath,
      fileSize: submission.fileSize,
      pages: submission.pages,
      note: submission.note,
      submittedAt: submission.submittedAt,
      status: submission.status.toLowerCase(),
      score: grading?.score != null ? Number(grading.score) : null,
      remarks: grading?.remarks ?? null,
      feedback: grading?.feedback ?? null,
      gradedAt: grading?.gradedAt ?? null,
      draftScore:
        submission.draftScore != null ? Number(submission.draftScore) : null,
      draftRubricScores: submission.draftRubricScores,
      draftFeedback: submission.draftFeedback,
    };
  }

  @Patch('submissions/:id')
  async updateWorkspaceSubmission(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ResourceBody,
    @Req() req: AuthenticatedRequest,
  ) {
    const existing = await this.prisma.submission.findUnique({
      where: { submissionId: id },
      include: { assignment: { include: { course: true } }, grading: true },
    });
    if (!existing) throw new NotFoundException('Submission not found.');
    if (req.user.role === 'Student') {
      const student = await this.prisma.student.findUnique({
        where: { userId: req.user.userId },
      });
      if (!student || existing.studentId !== student.studentId) {
        throw new NotFoundException('Submission not found.');
      }
      if (existing.status === 'Graded') {
        throw new BadRequestException('This submission has already been graded.');
      }
    } else if (req.user.role === 'Faculty') {
      const faculty = await this.prisma.faculty.findUnique({
        where: { userId: req.user.userId },
      });
      if (!faculty || existing.assignment.course.facultyId !== faculty.facultyId) {
        throw new NotFoundException('Submission not found.');
      }
    }

    const isStudent = req.user.role === 'Student';
    const submittedAt = isStudent ? new Date() : undefined;
    const status = isStudent
      ? submittedAt !== undefined && submittedAt > existing.assignment.dueDate
        ? 'Late'
        : 'Submitted'
      : submissionStatus(body.status, existing.status);
    const draftRubricScores = isStudent
      ? Prisma.DbNull
      : body.draftRubricScores === null
        ? Prisma.DbNull
        : body.draftRubricScores === undefined
          ? undefined
          : (body.draftRubricScores as Prisma.InputJsonValue);
    const draftFeedback = isStudent
      ? null
      : body.draftFeedback === null
        ? null
        : typeof body.draftFeedback === 'string'
          ? body.draftFeedback
          : undefined;
    const submission = await this.prisma.submission.update({
      where: { submissionId: id },
      data: {
        status,
        submittedAt:
          submittedAt ??
          (body.submittedAt ? dateValue(body.submittedAt, 'submittedAt') : undefined),
        fileName: typeof body.fileName === 'string' ? body.fileName : undefined,
        fileSize:
          body.fileSize === null
            ? null
            : body.fileSize === undefined
              ? undefined
              : String(body.fileSize),
        draftScore: isStudent ? null : decimalOrUndefined(body.draftScore),
        draftRubricScores,
        draftFeedback,
        note:
          typeof body.note === 'string'
            ? body.note
            : body.note === null
              ? null
              : undefined,
      },
    });
    let grading = existing.grading;
    if (body.score === null && !isStudent) {
      await this.prisma.grading.deleteMany({ where: { submissionId: id } });
      grading = null;
    } else if (body.score !== undefined && !isStudent) {
      const faculty = await this.prisma.faculty.findUnique({
        where: { userId: req.user.userId },
      });
      const gradingFacultyId =
        faculty?.facultyId ??
        (req.user.role === 'Admin'
          ? existing.assignment.course.facultyId
          : null);
      if (!gradingFacultyId) {
        throw new NotFoundException('Faculty profile not found.');
      }
      const remarksValue =
        body.remarks === null
          ? null
          : typeof body.remarks === 'string'
            ? body.remarks
            : undefined;
      const feedbackValue =
        body.feedback === null
          ? null
          : typeof body.feedback === 'string'
            ? body.feedback
            : undefined;
      grading = await this.prisma.grading.upsert({
        where: { submissionId: id },
        create: {
          submissionId: id,
          facultyId: gradingFacultyId,
          score: decimal(body.score, 'score'),
          remarks: remarksValue ?? undefined,
          feedback: feedbackValue ?? undefined,
        },
        update: {
          score: decimal(body.score, 'score'),
          gradedAt: new Date(),
          ...(remarksValue !== undefined ? { remarks: remarksValue } : {}),
          ...(feedbackValue !== undefined ? { feedback: feedbackValue } : {}),
        },
      });
    }
    return {
      id: submission.submissionId,
      assignmentId: submission.assignmentId,
      studentId: submission.studentId,
      status: submission.status.toLowerCase(),
      score: grading?.score != null ? Number(grading.score) : null,
      remarks: grading?.remarks ?? null,
      feedback: grading?.feedback ?? null,
      gradedAt: grading?.gradedAt ?? null,
      draftScore: submission.draftScore != null ? Number(submission.draftScore) : null,
      draftRubricScores: submission.draftRubricScores,
      draftFeedback: submission.draftFeedback,
    };
  }

  // STUDENT: Submit or replace assignment file
  @Post('assignments/:assignmentId/submissions')
  @Roles('Student')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: submissionStorage,
      fileFilter: submissionFileFilter,
      limits: {
        fileSize: 20 * 1024 * 1024,
      },
    }),
  )
  @ApiOperation({
    summary: 'Submit or replace an assignment file',
    description:
      'Allows a Student to upload or replace their assignment submission. Accepted extensions: PDF, DOC, DOCX, PPT, PPTX, PNG, JPG, JPEG, and ZIP. Maximum file size: 20 MB.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Assignment file to upload (maximum 20 MB).',
        },
        note: {
          type: 'string',
          description: 'Optional student note for the instructor.',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Assignment submitted successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid file type, missing file, or invalid assignment ID.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only Students can submit assignments.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment not found.',
  })
  submit(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @UploadedFile() file: Express.Multer.File,
    @Body() body?: { note?: string },
  ) {
    return this.submissionService.submit(
      req.user.userId,
      assignmentId,
      file,
      body?.note,
    );
  }

  // STUDENT: View own submission
  @Get('assignments/:assignmentId/submissions/my')
  @Roles('Student')
  @ApiOperation({
    summary: 'View my assignment submission',
    description:
      'Allows a Student to view their own submission for a specific assignment.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Student submission retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only Students can access this endpoint.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment or student submission not found.',
  })
  findMySubmission(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
  ) {
    return this.submissionService.findMySubmission(
      req.user.userId,
      assignmentId,
    );
  }

  // FACULTY: View all submissions for an assignment
  @Get('assignments/:assignmentId/submissions')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'View all submissions for an assignment',
    description:
      'Allows Faculty to view all student submissions for an assignment they manage.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Assignment submissions retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only the Faculty managing the course can access submissions.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment not found.',
  })
  findAllForFaculty(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
  ) {
    return this.submissionService.findAllForFaculty(
      req.user.userId,
      assignmentId,
    );
  }

  // FACULTY OR STUDENT: View one submission
  @Get('assignments/:assignmentId/submissions/:id')
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'View one assignment submission',
    description:
      'Allows Faculty or a Student to view a specific submission, subject to service-level access checks.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'id',
    type: Number,
    description: 'ID of the submission',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Submission retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. User cannot access this submission.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment or submission not found.',
  })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.submissionService.findOne(
      req.user.userId,
      req.user.role,
      assignmentId,
      id,
    );
  }

  // FACULTY, STUDENT, OR ADMIN: Preview submission document inline (PDF/DOCX/DOC/Image)
  @Get('assignments/:assignmentId/submissions/:id/preview')
  @Roles('Faculty', 'Student', 'Admin')
  @ApiOperation({
    summary: 'Preview a submission file inline',
    description:
      'Returns inline preview metadata and sanitized HTML for Word (.docx, .doc) submissions or stream descriptors for PDF/image submissions.',
  })
  async preview(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const submission =
      await this.submissionService.getSubmissionForDownload(
        req.user.userId,
        req.user.role,
        assignmentId,
        id,
      );

    if (!submission.filePath) {
      throw new NotFoundException('Submission file not found.');
    }

    const resolvedPath = resolveStoredUploadPath(
      submission.filePath,
      'submissions',
    );
    if (!resolvedPath || !existsSync(resolvedPath)) {
      throw new NotFoundException('The physical submission file was not found.');
    }

    return buildSubmissionPreviewPayload(
      resolvedPath,
      submission.fileName,
      submission.fileSize,
      submission.pages,
    );
  }

  // FACULTY, STUDENT, OR ADMIN: Download or stream submission file
  @Get('assignments/:assignmentId/submissions/:id/download')
  @Roles('Faculty', 'Student', 'Admin')
  @ApiOperation({
    summary: 'Download a submission file',
    description:
      'Allows Faculty or the submitting Student to download or inline-stream an assignment submission file, subject to service-level access checks.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'id',
    type: Number,
    description: 'ID of the submission',
    example: 1,
  })
  @ApiProduces('application/octet-stream')
  @ApiResponse({
    status: 200,
    description: 'Submission file downloaded successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. User cannot download this submission.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment, submission, or file not found.',
  })
  async download(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('id', ParseIntPipe) id: number,
    @Res() res: Response,
    @Query('inline') inline?: string,
  ) {
    const submission =
      await this.submissionService.getSubmissionForDownload(
        req.user.userId,
        req.user.role,
        assignmentId,
        id,
      );

    if (!submission.filePath) {
      throw new NotFoundException('Submission file not found.');
    }

    const resolvedPath = resolveStoredUploadPath(
      submission.filePath,
      'submissions',
    );
    if (!resolvedPath || !existsSync(resolvedPath)) {
      throw new NotFoundException('The physical submission file was not found.');
    }

    if (inline === '1' || inline === 'true') {
      const mimeType = resolveSubmissionMimeType(submission.fileName);
      const asciiFallback = submission.fileName
        .replace(/[^\x20-\x7E]+/g, '_')
        .replace(/["\\]/g, '_');
      res.setHeader('Content-Type', mimeType);
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(submission.fileName)}`,
      );
      return res.sendFile(resolvedPath);
    }

    return res.download(
      resolvedPath,
      submission.fileName,
    );
  }
}
