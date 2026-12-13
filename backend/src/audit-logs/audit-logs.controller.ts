import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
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
export class AuditLogsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('audit_logs')
  @Roles('Admin')
  findAll() {
    return this.prisma.auditLog.findMany({ orderBy: { timestamp: 'desc' } });
  }

  @Post('audit_logs')
  create(@Body() body: ResourceBody) {
    return this.prisma.auditLog.create({
      data: {
        id: String(body.id ?? randomUUID()),
        event_id: requiredString(body.event_id, 'event_id'),
        actor_id: body.actor_id == null ? undefined : String(body.actor_id),
        actor_username: String(body.actor_username ?? 'Unknown actor'),
        actor_role: String(body.actor_role ?? 'Unauthenticated'),
        event_category: String(body.event_category ?? 'ADMINISTRATIVE'),
        action: String(body.action ?? 'ADMIN_ACTION'),
        target_type: String(body.target_type ?? 'SYSTEM'),
        target_id: body.target_id == null ? undefined : String(body.target_id),
        old_values: body.old_values as never,
        new_values: body.new_values as never,
        status: String(body.status ?? 'SUCCESS'),
        ip_address: body.ip_address == null ? undefined : String(body.ip_address),
        correlation_id: body.correlation_id == null ? undefined : String(body.correlation_id),
        timestamp: dateValue(body.timestamp, 'timestamp'),
        previous_hash: body.previous_hash == null ? undefined : String(body.previous_hash),
        integrity_hash: body.integrity_hash == null ? undefined : String(body.integrity_hash),
      },
    });
  }

  @Delete('audit_logs/:id')
  @Roles('Admin')
  remove(@Param('id') id: string) {
    return this.prisma.auditLog.delete({ where: { id } });
  }
}
