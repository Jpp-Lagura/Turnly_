import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service.js';

export interface ResourceRequest extends Request {
  user: { userId: number; email: string; role: string };
}

export type ResourceBody = Record<string, unknown>;

export function requiredString(value: unknown, field: string) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestException(`${field} is required.`);
  }
  return value.trim();
}

export function toInteger(value: unknown, field: string) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new BadRequestException(`${field} must be a positive integer.`);
  }
  return parsed;
}

export function decimal(value: unknown, field: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new BadRequestException(`${field} must be a number.`);
  }
  return parsed;
}

export function decimalOrUndefined(value: unknown) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return decimal(value, 'score');
}

export function dateValue(value: unknown, field: string) {
  const parsed = new Date(String(value ?? ''));
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`${field} must be a valid date.`);
  }
  return parsed;
}

export function submissionStatus(
  value: unknown,
  fallback: 'Draft' | 'Submitted' | 'Late' | 'Graded',
): 'Draft' | 'Submitted' | 'Late' | 'Graded' {
  if (value === undefined) return fallback;
  const normalized = String(value).replace(/[-_ ]/g, '').toLowerCase();
  const statuses: Record<string, 'Draft' | 'Submitted' | 'Late' | 'Graded'> = {
    draft: 'Draft',
    submitted: 'Submitted',
    needsreview: 'Submitted',
    late: 'Late',
    graded: 'Graded',
  };
  const status = statuses[normalized];
  if (!status) throw new BadRequestException('Invalid submission status.');
  return status;
}

export async function assertFacultySubmission(
  prisma: PrismaService,
  submissionId: number,
  req: ResourceRequest,
) {
  const submission = await prisma.submission.findUnique({
    where: { submissionId },
    include: { assignment: { include: { course: true } } },
  });
  if (!submission) throw new NotFoundException('Submission not found.');
  if (req.user.role === 'Admin') return;

  const faculty = await prisma.faculty.findUnique({
    where: { userId: req.user.userId },
  });
  if (!faculty || faculty.facultyId !== submission.assignment.course.facultyId) {
    throw new NotFoundException('Submission not found.');
  }
}

export async function assertSettingsOwner(
  prisma: PrismaService,
  id: string,
  req: ResourceRequest,
) {
  const settings = await prisma.userSettings.findUnique({ where: { id } });
  if (!settings || (req.user.role !== 'Admin' && settings.userId !== req.user.userId)) {
    throw new NotFoundException('Settings not found.');
  }
}
