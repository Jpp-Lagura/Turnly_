
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';

import type { Request } from 'express';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import { RubricService } from './rubric.service.js';
import { CreateRubricDto } from './dto/create-rubric.dto.js';
import { UpdateRubricDto } from './dto/update-rubric.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    email: string;
    role: string;
  };
}

@ApiTags('Rubrics')
@ApiBearerAuth('JWT-auth')
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class RubricController {
  constructor(private readonly rubricService: RubricService) {}

  // FACULTY: Create a rubric
  @Post(
    'assignments/:assignmentId/rubric-categories/:categoryId/rubrics',
  )
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Create a rubric criterion',
    description:
      'Allows Faculty to create a rubric criterion under a category of their own assignment. The selected Course Outcome must belong to the same course as the assignment.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'categoryId',
    description: 'ID of the rubric category',
    example: 1,
  })
  @ApiBody({ type: CreateRubricDto })
  @ApiResponse({
    status: 201,
    description: 'Rubric criterion created successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'The selected Course Outcome does not belong to the assignment course.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'You are not allowed to manage rubrics for this assignment.',
  })
  @ApiResponse({
    status: 404,
    description: 'Rubric category, Course Outcome, or Faculty profile not found.',
  })
  create(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('categoryId', ParseIntPipe) categoryId: number,
    @Body() dto: CreateRubricDto,
  ) {
    return this.rubricService.create(
      req.user.userId,
      assignmentId,
      categoryId,
      dto,
    );
  }

  // FACULTY AND STUDENT: View all rubrics in a category
  @Get(
    'assignments/:assignmentId/rubric-categories/:categoryId/rubrics',
  )
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'View all rubrics in a category',
    description:
      'Faculty can view rubrics for their own assignment. Students can view rubrics if they are actively enrolled in the assignment course.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'categoryId',
    description: 'ID of the rubric category',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Rubrics retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'You are not allowed to view these rubrics.',
  })
  @ApiResponse({
    status: 404,
    description: 'Rubric category or user profile not found.',
  })
  findAll(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('categoryId', ParseIntPipe) categoryId: number,
  ) {
    if (req.user.role === 'Faculty') {
      return this.rubricService.findAllForFaculty(
        req.user.userId,
        assignmentId,
        categoryId,
      );
    }

    return this.rubricService.findAllForStudent(
      req.user.userId,
      assignmentId,
      categoryId,
    );
  }

  // FACULTY AND STUDENT: View one rubric
  @Get(
    'assignments/:assignmentId/rubric-categories/:categoryId/rubrics/:id',
  )
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'View one rubric criterion',
    description:
      'Allows Faculty and actively enrolled Students to view a specific rubric criterion belonging to the specified assignment and category.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'categoryId',
    description: 'ID of the rubric category',
    example: 1,
  })
  @ApiParam({
    name: 'id',
    description: 'ID of the rubric criterion',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Rubric retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'You are not allowed to view this rubric.',
  })
  @ApiResponse({
    status: 404,
    description: 'Rubric, category, or assignment relationship not found.',
  })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('categoryId', ParseIntPipe) categoryId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    if (req.user.role === 'Faculty') {
      return this.rubricService.findOneForFaculty(
        req.user.userId,
        assignmentId,
        categoryId,
        id,
      );
    }

    return this.rubricService.findOneForStudent(
      req.user.userId,
      assignmentId,
      categoryId,
      id,
    );
  }

  // FACULTY: Update a rubric
  @Patch(
    'assignments/:assignmentId/rubric-categories/:categoryId/rubrics/:id',
  )
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Update a rubric criterion',
    description:
      'Allows Faculty to update a rubric criterion belonging to a category in their own assignment. The Course Outcome, if changed, must belong to the same course.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'categoryId',
    description: 'ID of the rubric category',
    example: 1,
  })
  @ApiParam({
    name: 'id',
    description: 'ID of the rubric criterion',
    example: 1,
  })
  @ApiBody({ type: UpdateRubricDto })
  @ApiResponse({
    status: 200,
    description: 'Rubric updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'The selected Course Outcome does not belong to the assignment course.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'You are not allowed to update this rubric.',
  })
  @ApiResponse({
    status: 404,
    description: 'Rubric, category, or Course Outcome not found.',
  })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('categoryId', ParseIntPipe) categoryId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRubricDto,
  ) {
    return this.rubricService.update(
      req.user.userId,
      assignmentId,
      categoryId,
      id,
      dto,
    );
  }

  // FACULTY: Delete a rubric
  @Delete(
    'assignments/:assignmentId/rubric-categories/:categoryId/rubrics/:id',
  )
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Delete a rubric criterion',
    description:
      'Allows Faculty to delete a rubric criterion from their own assignment. A rubric cannot be deleted if it is already used in grading records.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'categoryId',
    description: 'ID of the rubric category',
    example: 1,
  })
  @ApiParam({
    name: 'id',
    description: 'ID of the rubric criterion',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Rubric deleted successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Rubric cannot be deleted because it is already used in grading records.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'You are not allowed to delete this rubric.',
  })
  @ApiResponse({
    status: 404,
    description: 'Rubric or category not found.',
  })
  remove(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('categoryId', ParseIntPipe) categoryId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.rubricService.remove(
      req.user.userId,
      assignmentId,
      categoryId,
      id,
    );
  }
}
