
import {
  Controller,
  Post,
  Patch,
  Get,
  Param,
  ParseIntPipe,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Request } from 'express';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';

import { GradingService } from './grading.service.js';
import { CreateGradingDto } from './dto/create-grading.dto.js';
import { UpdateGradingDto } from './dto/update-grading.dto.js';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

@ApiTags('Grading')
@ApiBearerAuth('JWT-auth')
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class GradingController {
  constructor(
    private readonly gradingService: GradingService,
  ) {}

  // Faculty: Grade a student's submission
  @Post(
    'assignments/:assignmentId/submissions/:submissionId/grade',
  )
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Grade a student submission',
    description:
      'Allows Faculty to create a grade for a student\'s submission.'
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'submissionId',
    type: Number,
    description: 'ID of the student submission',
    example: 1,
  })
  @ApiBody({ type: CreateGradingDto })
  @ApiResponse({
    status: 201,
    description: 'Submission graded successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request or submission cannot be graded.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only Faculty can grade submissions.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment or submission not found.',
  })
  create(
    @Req() req: Request & { user: { userId: number } },
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('submissionId', ParseIntPipe) submissionId: number,
    @Body() dto: CreateGradingDto,
  ) {
    return this.gradingService.create(
      req.user.userId,
      assignmentId,
      submissionId,
      dto,
    );
  }

  // Faculty: Update an existing grade
  @Patch(
    'assignments/:assignmentId/submissions/:submissionId/grade',
  )
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Update a submission grade',
    description:
      'Allows Faculty to update an existing grade for a student submission.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'submissionId',
    type: Number,
    description: 'ID of the student submission',
    example: 1,
  })
  @ApiBody({ type: UpdateGradingDto })
  @ApiResponse({
    status: 200,
    description: 'Grade updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid request or grade cannot be updated.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only Faculty can update grades.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment or submission grade not found.',
  })
  update(
    @Req() req: Request & { user: { userId: number } },
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('submissionId', ParseIntPipe) submissionId: number,
    @Body() dto: UpdateGradingDto,
  ) {
    return this.gradingService.update(
      req.user.userId,
      assignmentId,
      submissionId,
      dto,
    );
  }

  // Faculty and Student: View a specific submission grade
  @Get(
    'assignments/:assignmentId/submissions/:submissionId/grade',
  )
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'View a submission grade',
    description:
      'Allows Faculty and the Student to view the grade for a specific submission, subject to service-level access checks.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'submissionId',
    type: Number,
    description: 'ID of the student submission',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Submission grade retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. User cannot access this grade.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment, submission, or grade not found.',
  })
  findGrade(
    @Req() req: Request & { user: { userId: number } },
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('submissionId', ParseIntPipe) submissionId: number,
  ) {
    return this.gradingService.findGrade(
      req.user.userId,
      assignmentId,
      submissionId,
    );
  }

  // Faculty: View all grades for an assignment
  @Get('assignments/:assignmentId/grades')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'View all grades for an assignment',
    description:
      'Allows Faculty to retrieve the grades of students for a specific assignment.',
  })
  @ApiParam({
    name: 'assignmentId',
    type: Number,
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Assignment grades retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only the Faculty who manages the course can access its grades.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment not found.',
  })
  findAssignmentGrades(
    @Req() req: Request & { user: { userId: number } },
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
  ) {
    return this.gradingService.findAssignmentGrades(
      req.user.userId,
      assignmentId,
    );
  }

  // Student: View their own grades
  @Get('grades/my')
  @Roles('Student')
  @ApiOperation({
    summary: 'View my grades',
    description:
      'Allows a Student to retrieve their own grades.'
  })
  @ApiResponse({
    status: 200,
    description: 'Student grades retrieved successfully.'
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.'
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only Students can access this endpoint.'
  })
  findMyGrades(
    @Req() req: Request & { user: { userId: number } },
  ) {
    return this.gradingService.findMyGrades(req.user.userId);
  }
}
