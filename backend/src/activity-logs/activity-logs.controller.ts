import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  dateValue,
  requiredString,
} from '../common/resource-api.helpers.js';
import type { ResourceBody } from '../common/resource-api.helpers.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class ActivityLogsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('transactions')
  @Roles('Admin')
  findTransactions() {
    return this.prisma.activityTransaction.findMany({ orderBy: { time: 'desc' } });
  }

  @Post('transactions')
  createTransaction(@Body() body: ResourceBody) {
    return this.prisma.activityTransaction.create({
      data: {
        id: String(body.id ?? randomUUID()),
        time: dateValue(body.time, 'time'),
        type: requiredString(body.type, 'type'),
        actor: requiredString(body.actor, 'actor'),
        actorRole: String(body.actorRole ?? ''),
        actorEmail: String(body.actorEmail ?? ''),
        userId: body.userId == null ? undefined : String(body.userId),
        description: String(body.description ?? ''),
        activityCount: Number(body.activityCount ?? 1),
        status: String(body.status ?? 'Success'),
        course: body.course == null ? undefined : String(body.course),
        route: body.route == null ? undefined : String(body.route),
        location: body.location == null ? undefined : String(body.location),
        device: body.device == null ? undefined : String(body.device),
        ip: body.ip == null ? undefined : String(body.ip),
        timeline: (body.timeline ?? []) as never,
      },
    });
  }

  @Get('activity_logs')
  @Roles('Admin')
  findActivityLogs() {
    return this.prisma.activityLog.findMany({ orderBy: { timestamp: 'desc' } });
  }

  @Post('activity_logs')
  createActivityLog(@Body() body: ResourceBody) {
    return this.prisma.activityLog.create({
      data: {
        id: String(body.id ?? randomUUID()),
        user_id: body.user_id == null ? undefined : String(body.user_id),
        username: String(body.username ?? 'Unknown user'),
        user_role: String(body.user_role ?? 'System'),
        activity_type: String(body.activity_type ?? 'USER_ACTION'),
        module: String(body.module ?? 'Workspace'),
        action: String(body.action ?? 'VIEW'),
        description: String(body.description ?? ''),
        reference_id: body.reference_id == null ? undefined : String(body.reference_id),
        timestamp: dateValue(body.timestamp, 'timestamp'),
        archived: Boolean(body.archived),
        archived_at: body.archived_at ? dateValue(body.archived_at, 'archived_at') : null,
      },
    });
  }

  @Patch('activity_logs/:id')
  @Roles('Admin')
  updateActivityLog(@Param('id') id: string, @Body() body: ResourceBody) {
    return this.prisma.activityLog.update({
      where: { id },
      data: {
        archived: typeof body.archived === 'boolean' ? body.archived : undefined,
        archived_at:
          body.archived_at === null
            ? null
            : body.archived_at
              ? dateValue(body.archived_at, 'archived_at')
              : undefined,
      },
    });
  }

  @Delete('activity_logs/:id')
  @Roles('Admin')
  removeActivityLog(@Param('id') id: string) {
    return this.prisma.activityLog.delete({ where: { id } });
  }
}
