
import { Module } from '@nestjs/common';

import { CourseOutcomeController } from './course-outcome.controller.js';
import { CourseOutcomeService } from './course-outcome.service.js';

@Module({
  controllers: [CourseOutcomeController],
  providers: [CourseOutcomeService],
})
export class CourseOutcomeModule {}
