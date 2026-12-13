import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuditLogsController } from './audit-logs.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [AuditLogsController],
})
export class AuditLogsModule {}
