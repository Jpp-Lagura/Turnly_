import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  assertFacultySubmission,
  requiredString,
  toInteger,
} from '../common/resource-api.helpers.js';
import type {
  ResourceBody,
  ResourceRequest,
} from '../common/resource-api.helpers.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class FeedbackController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('feedback')
  findAll(@Req() req: ResourceRequest) {
    const where =
      req.user.role === 'Student'
        ? { submission: { student: { userId: req.user.userId } } }
        : req.user.role === 'Faculty'
          ? {
              submission: {
                assignment: { course: { faculty: { userId: req.user.userId } } },
              },
            }
          : {};
    return this.prisma.rubricFeedback.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('feedback')
  async create(@Body() body: ResourceBody, @Req() req: ResourceRequest) {
    const submissionId = toInteger(body.submissionId, 'submissionId');
    await assertFacultySubmission(this.prisma, submissionId, req);
    let resolvedFacultyId =
      body.facultyId != null && String(body.facultyId).trim()
        ? String(body.facultyId).trim()
        : null;
    if (!resolvedFacultyId) {
      const faculty = await this.prisma.faculty.findUnique({
        where: { userId: req.user.userId },
      });
      resolvedFacultyId = String(faculty?.facultyId ?? req.user.userId);
    }
    return this.prisma.rubricFeedback.create({
      data: {
        id: String(body.id ?? randomUUID()),
        submissionId,
        facultyId: resolvedFacultyId,
        comment: requiredString(body.comment, 'comment'),
        source: typeof body.source === 'string' ? body.source : 'submissions',
        revise: body.revise == null ? undefined : (body.revise as never),
      },
    });
  }

  @Patch('feedback/:id')
  async update(
    @Param('id') id: string,
    @Body() body: ResourceBody,
    @Req() req: ResourceRequest,
  ) {
    const existing = await this.prisma.rubricFeedback.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Feedback not found.');
    await assertFacultySubmission(this.prisma, existing.submissionId, req);
    return this.prisma.rubricFeedback.update({
      where: { id },
      data: {
        comment: typeof body.comment === 'string' ? body.comment : undefined,
        facultyId:
          body.facultyId != null && String(body.facultyId).trim()
            ? String(body.facultyId).trim()
            : undefined,
        revise: body.revise == null ? undefined : (body.revise as never),
      },
    });
  }
}
