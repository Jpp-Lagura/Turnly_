import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ActivityLogsController } from './activity-logs.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [ActivityLogsController],
})
export class ActivityLogsModule {}
