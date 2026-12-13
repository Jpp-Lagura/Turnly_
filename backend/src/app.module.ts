import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { DepartmentModule } from './department/department.module.js';
import { StudentModule } from './student/student.module.js';
import { FacultyModule } from './faculty/faculty.module.js';
import { CourseController } from './course/course.controller.js';
import { CourseService } from './course/course.service.js';
import { CourseModule } from './course/course.module.js';

import { AssignmentController } from './assignment/assignment.controller.js';
import { AssignmentService } from './assignment/assignment.service.js';
import { AssignmentModule } from './assignment/assignment.module.js';
import { EnrollmentController } from './enrollment/enrollment.controller.js';
import { EnrollmentService } from './enrollment/enrollment.service.js';
import { EnrollmentModule } from './enrollment/enrollment.module.js';
import { CourseOutcomeModule } from './course-outcome/course-outcome.module.js';
import { AssignmentFileService } from './assignment-file/assignment-file.service.js';
import { AssignmentFileController } from './assignment-file/assignment-file.controller.js';
import { AssignmentFileModule } from './assignment-file/assignment-file.module.js';
import { RubricCategoryModule } from './rubric-category/rubric-category.module.js';
import { RubricModule } from './rubric/rubric.module.js';
import { RubricPerformanceLevelModule } from './rubric-performance-level/rubric-performance-level.module.js';
import { SubmissionModule } from './submission/submission.module.js';
import { GradingController } from './grading/grading.controller.js';
import { GradingService } from './grading/grading.service.js';
import { GradingModule } from './grading/grading.module.js';
import { ResourceApiController } from './resource-api/resource-api.controller.js';
import { FeedbackModule } from './feedback/feedback.module.js';
import { SettingsModule } from './settings/settings.module.js';
import { ActivityLogsModule } from './activity-logs/activity-logs.module.js';
import { AuditLogsModule } from './audit-logs/audit-logs.module.js';
import { AdminBootstrapService } from './bootstrap/admin-bootstrap.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    PrismaModule,
    AuthModule,
    DepartmentModule,
    StudentModule,
    FacultyModule,
    CourseModule,
    AssignmentModule,
    EnrollmentModule,
    CourseOutcomeModule,
    AssignmentFileModule,
    RubricCategoryModule,
    RubricModule,
    RubricPerformanceLevelModule,
    SubmissionModule,
    GradingModule,
    FeedbackModule,
    SettingsModule,
    ActivityLogsModule,
    AuditLogsModule,
  ],
  controllers: [AppController, CourseController, AssignmentController, EnrollmentController, AssignmentFileController, GradingController, ResourceApiController],
  providers: [AssignmentService, CourseService, EnrollmentService, AssignmentFileService, GradingService, AdminBootstrapService],
})
export class AppModule {}