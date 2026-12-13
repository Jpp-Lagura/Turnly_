
import { Module } from '@nestjs/common';

import { FacultyController } from './faculty.controller.js';
import { AdminFacultyController } from './admin-faculty.controller.js';
import { FacultyService } from './faculty.service.js';

@Module({
  controllers: [
    FacultyController,
    AdminFacultyController,
  ],
  providers: [FacultyService],
  exports: [FacultyService],
})
export class FacultyModule {}
