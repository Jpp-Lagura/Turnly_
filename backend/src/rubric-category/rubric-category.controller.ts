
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

import { RubricCategoryService } from './rubric-category.service.js';

import { CreateRubricCategoryDto } from './dto/create-rubric-category.dto.js';
import { UpdateRubricCategoryDto } from './dto/update-rubric-category.dto.js';

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    email: string;
    role: string;
  };
}

@ApiTags('Rubric Categories')
@ApiBearerAuth('JWT-auth')
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class RubricCategoryController {
  constructor(
    private readonly rubricCategoryService: RubricCategoryService,
  ) {}

  // FACULTY: Create category
  @Post('assignments/:assignmentId/rubric-categories')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Create a rubric category',
    description:
      'Allows a Faculty member to create a rubric category for an assignment they own.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiBody({ type: CreateRubricCategoryDto })
  @ApiResponse({
    status: 201,
    description: 'Rubric category created successfully.',
  })
  @ApiResponse({ status: 400, description: 'Invalid assignment ID or request data.' })
  @ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' })
  @ApiResponse({ status: 403, description: 'You are not allowed to manage this assignment.' })
  @ApiResponse({ status: 404, description: 'Assignment or Faculty profile not found.' })
  @ApiResponse({ status: 409, description: 'Category name already exists in this assignment.' })
  create(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Body() dto: CreateRubricCategoryDto,
  ) {
    return this.rubricCategoryService.create(
      req.user.userId,
      assignmentId,
      dto,
    );
  }

  // FACULTY AND STUDENT: View all categories
  @Get('assignments/:assignmentId/rubric-categories')
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'View all rubric categories',
    description:
      'Faculty can view categories for their own assignment. Students can view categories if they are actively enrolled in the assignment course.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiResponse({ status: 200, description: 'Rubric categories retrieved successfully.' })
  @ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' })
  @ApiResponse({ status: 403, description: 'You do not have permission to view these categories.' })
  @ApiResponse({ status: 404, description: 'Assignment or user profile not found.' })
  findAll(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
  ) {
    if (req.user.role === 'Faculty') {
      return this.rubricCategoryService.findAllForFaculty(
        req.user.userId,
        assignmentId,
      );
    }

    return this.rubricCategoryService.findAllForStudent(
      req.user.userId,
      assignmentId,
    );
  }

  // FACULTY AND STUDENT: View one category
  @Get('assignments/:assignmentId/rubric-categories/:id')
  @Roles('Faculty', 'Student')
  @ApiOperation({
    summary: 'View one rubric category',
    description:
      'Allows Faculty and actively enrolled Students to view a specific rubric category belonging to the specified assignment.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'id',
    description: 'ID of the rubric category',
    example: 1,
  })
  @ApiResponse({ status: 200, description: 'Rubric category retrieved successfully.' })
  @ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' })
  @ApiResponse({ status: 403, description: 'You do not have permission to view this category.' })
  @ApiResponse({ status: 404, description: 'Rubric category or assignment not found.' })
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    if (req.user.role === 'Faculty') {
      return this.rubricCategoryService.findOneForFaculty(
        req.user.userId,
        assignmentId,
        id,
      );
    }

    return this.rubricCategoryService.findOneForStudent(
      req.user.userId,
      assignmentId,
      id,
    );
  }

  // FACULTY: Update category
  @Patch('assignments/:assignmentId/rubric-categories/:id')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Update a rubric category',
    description:
      'Allows a Faculty member to update the category name of a rubric category in their own assignment.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'id',
    description: 'ID of the rubric category',
    example: 1,
  })
  @ApiBody({ type: UpdateRubricCategoryDto })
  @ApiResponse({ status: 200, description: 'Rubric category updated successfully.' })
  @ApiResponse({ status: 400, description: 'Invalid request data.' })
  @ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' })
  @ApiResponse({ status: 403, description: 'You are not allowed to update this category.' })
  @ApiResponse({ status: 404, description: 'Rubric category or assignment not found.' })
  @ApiResponse({ status: 409, description: 'Category name already exists in this assignment.' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRubricCategoryDto,
  ) {
    return this.rubricCategoryService.update(
      req.user.userId,
      assignmentId,
      id,
      dto,
    );
  }

  // FACULTY: Delete category
  @Delete('assignments/:assignmentId/rubric-categories/:id')
  @Roles('Faculty')
  @ApiOperation({
    summary: 'Delete a rubric category',
    description:
      'Allows a Faculty member to delete a category from their own assignment. A category cannot be deleted if it already contains rubric criteria.',
  })
  @ApiParam({
    name: 'assignmentId',
    description: 'ID of the assignment',
    example: 1,
  })
  @ApiParam({
    name: 'id',
    description: 'ID of the rubric category',
    example: 1,
  })
  @ApiResponse({ status: 200, description: 'Rubric category deleted successfully.' })
  @ApiResponse({ status: 400, description: 'Category cannot be deleted because it contains rubric criteria.' })
  @ApiResponse({ status: 401, description: 'Unauthorized. JWT token is missing or invalid.' })
  @ApiResponse({ status: 403, description: 'You are not allowed to delete this category.' })
  @ApiResponse({ status: 404, description: 'Rubric category or assignment not found.' })
  remove(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId', ParseIntPipe) assignmentId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.rubricCategoryService.remove(
      req.user.userId,
      assignmentId,
      id,
    );
  }
}
