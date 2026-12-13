
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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

import { RubricPerformanceLevelService } from './rubric-performance-level.service.js';

import { CreatePerformanceLevelDto } from './dto/create-performance-level.dto.js';
import { UpdatePerformanceLevelDto } from './dto/update-performance-level.dto.js';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

@ApiTags('Rubric Performance Levels')
@ApiBearerAuth('JWT-auth')
@Controller('courses/:courseId/performance-levels')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RubricPerformanceLevelController {
  constructor(
    private readonly rubricPerformanceLevelService: RubricPerformanceLevelService,
  ) {}

  // Faculty: Create default performance levels for their own course.
  @Post('defaults')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Create default performance levels',
    description:
      'Creates four default performance levels for the Faculty member’s own course. This is allowed only when no performance levels exist yet.',
  })
  @ApiParam({
    name: 'courseId',
    type: Number,
    description: 'ID of the course',
    example: 1,
  })
  @ApiResponse({
    status: 201,
    description: 'Default performance levels created successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty can manage only their own courses.',
  })
  @ApiResponse({
    status: 404,
    description: 'Course not found.',
  })
  @ApiResponse({
    status: 409,
    description: 'Performance levels already exist for this course.',
  })
  createDefaults(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Req() req: Request & { user: { userId: number } },
  ) {
    return this.rubricPerformanceLevelService.createDefaults(
      courseId,
      req.user.userId,
    );
  }

  // Faculty: Create a custom performance level.
  @Post()
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Create a custom performance level',
    description:
      'Allows Faculty to create a custom performance level for their own course. The percentage range must be between 0 and 100 and must not overlap with an existing level.',
  })
  @ApiParam({
    name: 'courseId',
    type: Number,
    description: 'ID of the course',
    example: 1,
  })
  @ApiBody({
    type: CreatePerformanceLevelDto,
  })
  @ApiResponse({
    status: 201,
    description: 'Performance level created successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid percentage range.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty can manage only their own courses.',
  })
  @ApiResponse({
    status: 404,
    description: 'Course not found.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Percentage range overlaps with an existing level or the level name already exists.',
  })
  create(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Body() dto: CreatePerformanceLevelDto,
    @Req() req: Request & { user: { userId: number } },
  ) {
    return this.rubricPerformanceLevelService.create(
      courseId,
      dto,
      req.user.userId,
    );
  }

  // Faculty and actively enrolled Students: View all levels.
  @Get()
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'View all course performance levels',
    description:
      'Allows the Faculty managing the course and Students actively enrolled in the course to view its performance levels.',
  })
  @ApiParam({
    name: 'courseId',
    type: Number,
    description: 'ID of the course',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Performance levels retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden. Faculty must own the course, and Students must be actively enrolled.',
  })
  @ApiResponse({
    status: 404,
    description: 'Course not found.',
  })
  findAll(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Req()
    req: Request & {
      user: {
        userId: number;
        role: string;
      };
    },
  ) {
    return this.rubricPerformanceLevelService.findAll(
      courseId,
      req.user.userId,
      req.user.role,
    );
  }

  // Faculty and actively enrolled Students: View one level.
  @Get(':levelId')
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'View one performance level',
    description:
      'Allows the Faculty managing the course and Students actively enrolled in the course to view one specific performance level.',
  })
  @ApiParam({
    name: 'courseId',
    type: Number,
    description: 'ID of the course',
    example: 1,
  })
  @ApiParam({
    name: 'levelId',
    type: Number,
    description: 'ID of the performance level',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Performance level retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Forbidden. Faculty must own the course, and Students must be actively enrolled.',
  })
  @ApiResponse({
    status: 404,
    description: 'Course or performance level not found.',
  })
  findOne(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Param('levelId', ParseIntPipe) levelId: number,
    @Req()
    req: Request & {
      user: {
        userId: number;
        role: string;
      };
    },
  ) {
    return this.rubricPerformanceLevelService.findOne(
      courseId,
      levelId,
      req.user.userId,
      req.user.role,
    );
  }

  // Faculty: Update a level in their own course.
  @Patch(':levelId')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Update a performance level',
    description:
      'Allows Faculty to update a performance level in their own course. Percentage ranges must remain valid and cannot overlap with other levels.',
  })
  @ApiParam({
    name: 'courseId',
    type: Number,
    description: 'ID of the course',
    example: 1,
  })
  @ApiParam({
    name: 'levelId',
    type: Number,
    description: 'ID of the performance level',
    example: 1,
  })
  @ApiBody({
    type: UpdatePerformanceLevelDto,
  })
  @ApiResponse({
    status: 200,
    description: 'Performance level updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid percentage range.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty can manage only their own courses.',
  })
  @ApiResponse({
    status: 404,
    description: 'Course or performance level not found.',
  })
  @ApiResponse({
    status: 409,
    description:
      'Percentage range overlaps with another level or the level name already exists.',
  })
  update(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Param('levelId', ParseIntPipe) levelId: number,
    @Body() dto: UpdatePerformanceLevelDto,
    @Req() req: Request & { user: { userId: number } },
  ) {
    return this.rubricPerformanceLevelService.update(
      courseId,
      levelId,
      dto,
      req.user.userId,
    );
  }

  // Faculty: Delete a level in their own course.
  @Delete(':levelId')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Delete a performance level',
    description:
      'Allows Faculty to delete a performance level from their own course, provided that the level has not been used in grading records.',
  })
  @ApiParam({
    name: 'courseId',
    type: Number,
    description: 'ID of the course',
    example: 1,
  })
  @ApiParam({
    name: 'levelId',
    type: Number,
    description: 'ID of the performance level',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Performance level deleted successfully.',
  })
  @ApiResponse({
    status: 400,
    description:
      'Performance level cannot be deleted because it is already used in grading records.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty can manage only their own courses.',
  })
  @ApiResponse({
    status: 404,
    description: 'Course or performance level not found.',
  })
  remove(
    @Param('courseId', ParseIntPipe) courseId: number,
    @Param('levelId', ParseIntPipe) levelId: number,
    @Req() req: Request & { user: { userId: number } },
  ) {
    return this.rubricPerformanceLevelService.remove(
      courseId,
      levelId,
      req.user.userId,
    );
  }
}
