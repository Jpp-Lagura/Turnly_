import { Module } from '@nestjs/common';

import { StudentController } from './student.controller.js';
import { AdminStudentController } from './admin-student.controller.js';
import { StudentService } from './student.service.js';

@Module({
  controllers: [
    StudentController,
    AdminStudentController,
  ],
  providers: [StudentService],
})
export class StudentModule {}