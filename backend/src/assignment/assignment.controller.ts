
import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  Req,
} from '@nestjs/common';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';

import type { Request } from 'express';

import { AssignmentService } from './assignment.service.js';
import { CreateAssignmentDto } from './dto/create-assignment.dto.js';
import { UpdateAssignmentDto } from './dto/update-assignment.dto.js';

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

@ApiTags('Assignments')
@ApiBearerAuth('JWT-auth')
@Controller('assignments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AssignmentController {
  constructor(
    private readonly assignmentService: AssignmentService,
  ) {}

  // Faculty: Create assignment
  @Post()
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Create an assignment',
    description: 'Allows a Faculty member to create an assignment for a course they manage.',
  })
  @ApiBody({
    type: CreateAssignmentDto,
  })
  @ApiResponse({
    status: 201,
    description: 'Assignment created successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid assignment information.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required or the Faculty member does not manage the specified course.',
  })
  @ApiResponse({
    status: 404,
    description: 'Course not found.',
  })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateAssignmentDto,
  ) {
    return this.assignmentService.create(req.user.userId, dto);
  }

  // Faculty: View all assignments
  @Get()
  @Roles('Faculty', 'Student', 'Admin')
  @ApiOperation({
    summary: 'View all assignments',
    description: 'Retrieves assignments belonging to courses managed by the authenticated Faculty member.',
  })
  @ApiResponse({
    status: 200,
    description: 'Assignments retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required.',
  })
  findAll(@Req() req: AuthenticatedRequest) {
    return this.assignmentService.findAll(req.user.userId, req.user.role);
  }

  // Faculty: View one assignment
  @Get(':id')
  @Roles('Faculty', 'Student', 'Admin')
  @ApiOperation({
    summary: 'View one assignment',
    description: 'Retrieves a specific assignment belonging to a course managed by the authenticated Faculty member.',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'ID of the assignment.',
  })
  @ApiResponse({
    status: 200,
    description: 'Assignment retrieved successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment not found or does not belong to a course managed by this Faculty member.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required.',
  })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.assignmentService.findOne(req.user.userId, req.user.role, id);
  }

  // Faculty: Update assignment
  @Patch(':id')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Update an assignment',
    description: 'Allows a Faculty member to update an assignment they manage.',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'ID of the assignment to update.',
  })
  @ApiBody({
    type: UpdateAssignmentDto,
  })
  @ApiResponse({
    status: 200,
    description: 'Assignment updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid assignment information.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment not found.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required.',
  })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAssignmentDto,
  ) {
    return this.assignmentService.update(
      req.user.userId,
      id,
      dto,
    );
  }

  // Faculty: Delete assignment
  @Delete(':id')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Delete an assignment',
    description: 'Allows a Faculty member to delete an assignment they manage.',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'ID of the assignment to delete.',
  })
  @ApiResponse({
    status: 200,
    description: 'Assignment deleted successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Assignment not found.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required.',
  })
  remove(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.assignmentService.remove(req.user.userId, id);
  }
}
