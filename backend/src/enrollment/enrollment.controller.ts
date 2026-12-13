
import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';

import type { Request } from 'express';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
} from '@nestjs/swagger';

import { EnrollmentService } from './enrollment.service.js';
import { EnrollCourseDto } from './dto/enroll-course.dto.js';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    email: string;
    role: string;
  };
}

@ApiTags('Course Enrollment')
@ApiBearerAuth('JWT-auth')
@Controller('enrollments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class EnrollmentController {
  constructor(
    private readonly enrollmentService: EnrollmentService,
  ) {}

  // Student, Faculty, or Admin: Enroll a student in a course
  @Post()
  @Roles('Student', 'Faculty', 'Admin')
  @ApiOperation({
    summary: 'Enroll in or assign a student to a course',
    description:
      'Allows a student to enroll using a course code, or an instructor/admin to assign a student to a course.',
  })
  @ApiResponse({
    status: 201,
    description: 'Successfully enrolled in the course.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid course code or request data.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only students can enroll in courses.',
  })
  @ApiResponse({
    status: 404,
    description: 'Course or student not found.',
  })
  @ApiResponse({
    status: 409,
    description: 'Student is already enrolled in the course.',
  })
  enroll(
    @Req() req: AuthenticatedRequest,
    @Body() dto: EnrollCourseDto,
  ) {
    return this.enrollmentService.enroll(
      req.user.userId,
      dto,
      req.user.role,
    );
  }

  @Get()
  @Roles('Student', 'Faculty', 'Admin')
  findAll(@Req() req: AuthenticatedRequest) {
    return this.enrollmentService.findAll(req.user.userId, req.user.role);
  }

  // Student: View their enrolled courses
  @Get('my-courses')
  @Roles('Student')
  @ApiOperation({
    summary: 'View my enrolled courses',
    description: 'Returns the courses enrolled by the authenticated student.',
  })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved the student enrolled courses.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only students can access this endpoint.',
  })
  findMyCourses(@Req() req: AuthenticatedRequest) {
    return this.enrollmentService.findMyCourses(
      req.user.userId,
    );
  }

  // Student: View assignments, assignment files,
  // own submission files, and grades in an enrolled course
  @Get('course/:courseId/assignments')
  @Roles('Student')
  @ApiOperation({
    summary: 'View assignments and related files and grades',
    description:
      'Returns all assignments in an actively enrolled course, including Faculty-uploaded assignment files, the authenticated student own submission and submission file details, and grade information when available.',
  })
  @ApiParam({
    name: 'courseId',
    type: Number,
    description: 'ID of the enrolled course.',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description:
      'Successfully retrieved the course, assignments, assignment files, the student own submissions, and available grades.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only students can access this endpoint.',
  })
  @ApiResponse({
    status: 404,
    description: 'Student profile or active enrollment not found.',
  })
  findCourseAssignments(
    @Req() req: AuthenticatedRequest,
    @Param('courseId', ParseIntPipe) courseId: number,
  ) {
    return this.enrollmentService.findCourseAssignments(
      req.user.userId,
      courseId,
    );
  }

  // Faculty or Admin: View students enrolled in a course
  @Get('course/:courseId/students')
  @Roles('Faculty', 'Admin')
  @ApiOperation({
    summary: 'View students enrolled in a course',
    description: 'Allows faculty to view students enrolled in their own course.',
  })
  @ApiParam({
    name: 'courseId',
    type: Number,
    description: 'ID of the course.',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Successfully retrieved the enrolled students.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only faculty who own the course can access this endpoint.',
  })
  @ApiResponse({
    status: 404,
    description: 'Course not found.',
  })
  findCourseStudents(
    @Req() req: AuthenticatedRequest,
    @Param('courseId', ParseIntPipe) courseId: number,
  ) {
    return this.enrollmentService.findCourseStudents(
      req.user.userId,
      courseId,
      req.user.role,
    );
  }

  // Student: Drop an enrolled course
  @Delete('course/:courseId')
  @Roles('Student')
  @ApiOperation({
    summary: 'Drop an enrolled course',
    description: 'Allows a student to drop a course they are enrolled in.',
  })
  @ApiParam({
    name: 'courseId',
    type: Number,
    description: 'ID of the course to drop.',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Successfully dropped the course.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid course ID.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only students can drop courses.',
  })
  @ApiResponse({
    status: 404,
    description: 'Enrollment or course not found.',
  })
  dropCourse(
    @Req() req: AuthenticatedRequest,
    @Param('courseId', ParseIntPipe) courseId: number,
  ) {
    return this.enrollmentService.dropCourse(
      req.user.userId,
      courseId,
    );
  }

  @Delete(':id')
  @Roles('Student', 'Faculty', 'Admin')
  removeEnrollment(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) enrollmentId: number,
  ) {
    return this.enrollmentService.removeEnrollment(
      req.user.userId,
      req.user.role,
      enrollmentId,
    );
  }
}
