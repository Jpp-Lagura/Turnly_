import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  assertFacultySubmission,
  decimal,
  requiredString,
  toInteger,
} from '../common/resource-api.helpers.js';
import type {
  ResourceBody,
  ResourceRequest,
} from '../common/resource-api.helpers.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubmissionRubricScoresController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('rubricScores')
  async findAll(@Req() req: ResourceRequest) {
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
    const rows = await this.prisma.submissionRubricScore.findMany({ where });
    return rows.map((row) => ({
      ...row,
      score: Number(row.score),
      maxScore: Number(row.maxScore),
    }));
  }

  @Post('rubricScores')
  async create(@Body() body: ResourceBody, @Req() req: ResourceRequest) {
    const submissionId = toInteger(body.submissionId, 'submissionId');
    await assertFacultySubmission(this.prisma, submissionId, req);
    const created = await this.prisma.submissionRubricScore.create({
      data: {
        id: String(body.id ?? randomUUID()),
        submissionId,
        criterion: requiredString(body.criterion, 'criterion'),
        score: decimal(body.score, 'score'),
        maxScore: decimal(body.maxScore, 'maxScore'),
        criterionId: body.criterionId == null ? undefined : String(body.criterionId),
        courseOutcome: body.courseOutcome == null ? undefined : String(body.courseOutcome),
      },
    });
    return {
      ...created,
      score: Number(created.score),
      maxScore: Number(created.maxScore),
    };
  }

  @Delete('rubricScores/:id')
  @Roles('Admin', 'Faculty')
  async remove(@Param('id') id: string, @Req() req: ResourceRequest) {
    const existing = await this.prisma.submissionRubricScore.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Rubric score not found.');
    await assertFacultySubmission(this.prisma, existing.submissionId, req);
    return this.prisma.submissionRubricScore.delete({ where: { id } });
  }
}
