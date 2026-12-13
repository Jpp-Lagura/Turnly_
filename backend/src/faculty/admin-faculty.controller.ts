
import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';

import { FacultyService } from './faculty.service.js';
import { CreateFacultyDto } from './dto/create-faculty.dto.js';
import { UpdateFacultyDepartmentDto } from './dto/update-faculty-department.dto.js';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';

@ApiTags('Faculty Management')
@ApiBearerAuth('JWT-auth')
@Controller('admin/faculty')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Admin')
export class AdminFacultyController {
  constructor(private readonly facultyService: FacultyService) {}

  // Admin: Create Faculty account and profile
  @Post()
  @ApiOperation({
    summary: 'Create a faculty account',
    description: 'Allows an Admin to create a Faculty user account and its faculty profile.',
  })
  @ApiBody({
    type: CreateFacultyDto,
  })
  @ApiResponse({
    status: 201,
    description: 'Faculty account and profile created successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid faculty information or department ID.',
  })
  @ApiResponse({
    status: 409,
    description: 'Email address is already registered.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Admin access is required.',
  })
  create(@Body() dto: CreateFacultyDto) {
    return this.facultyService.create(dto);
  }

  // Admin: View all Faculty members
  @Get()
  @ApiOperation({
    summary: 'View all faculty members',
    description: 'Allows an Admin to retrieve all registered Faculty members.',
  })
  @ApiResponse({
    status: 200,
    description: 'Faculty members retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Admin access is required.',
  })
  findAll() {
    return this.facultyService.findAll();
  }

  // Admin: View one Faculty member
  @Get(':facultyId')
  @ApiOperation({
    summary: 'View one faculty member',
    description: 'Allows an Admin to retrieve a Faculty member using their faculty ID.',
  })
  @ApiParam({
    name: 'facultyId',
    type: Number,
    example: 1,
    description: 'ID of the faculty member.',
  })
  @ApiResponse({
    status: 200,
    description: 'Faculty member retrieved successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Faculty member not found.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Admin access is required.',
  })
  findOne(
    @Param('facultyId', ParseIntPipe) facultyId: number,
  ) {
    return this.facultyService.findOne(facultyId);
  }

  // Admin: Change Faculty department
  @Patch(':facultyId/department')
  @ApiOperation({
    summary: 'Change faculty department',
    description: 'Allows an Admin to assign a Faculty member to another existing department.',
  })
  @ApiParam({
    name: 'facultyId',
    type: Number,
    example: 1,
    description: 'ID of the faculty member whose department will be changed.',
  })
  @ApiBody({
    type: UpdateFacultyDepartmentDto,
  })
  @ApiResponse({
    status: 200,
    description: 'Faculty department updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid faculty ID or department ID.',
  })
  @ApiResponse({
    status: 404,
    description: 'Faculty member or department not found.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Admin access is required.',
  })
  updateDepartment(
    @Param('facultyId', ParseIntPipe) facultyId: number,
    @Body() dto: UpdateFacultyDepartmentDto,
  ) {
    return this.facultyService.updateDepartment(
      facultyId,
      dto.departmentId,
    );
  }
}
