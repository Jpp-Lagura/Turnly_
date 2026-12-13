
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module.js';

import { RubricController } from './rubric.controller.js';
import { RubricService } from './rubric.service.js';
import { SubmissionRubricScoresController } from './submission-rubric-scores.controller.js';

@Module({
  imports: [PrismaModule],
  controllers: [RubricController, SubmissionRubricScoresController],
  providers: [RubricService],
})
export class RubricModule {}
