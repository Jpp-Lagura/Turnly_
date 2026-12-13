import { Module } from '@nestjs/common';

import { RubricPerformanceLevelController } from './rubric-performance-level.controller.js';
import { RubricPerformanceLevelService } from './rubric-performance-level.service.js';

import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [PrismaModule],
  controllers: [RubricPerformanceLevelController],
  providers: [RubricPerformanceLevelService],
  exports: [RubricPerformanceLevelService],
})
export class RubricPerformanceLevelModule {}