
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';

import { DepartmentService } from './department.service.js';
import { CreateDepartmentDto } from './dto/create-department.dto.js';
import { UpdateDepartmentDto } from './dto/update-department.dto.js';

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

@ApiTags('Department Management')
@ApiBearerAuth('JWT-auth')
@Controller('departments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Admin')
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

  // Admin: Create department
  @Post()
  @ApiOperation({
    summary: 'Create a department',
    description: 'Admin can create a new department.',
  })
  @ApiBody({ type: CreateDepartmentDto })
  @ApiResponse({
    status: 201,
    description: 'Department created successfully.',
  })
  @ApiResponse({
    status: 409,
    description: 'Department already exists.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. Valid JWT token required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Only Admin can create departments.',
  })
  create(@Body() dto: CreateDepartmentDto) {
    return this.departmentService.create(dto);
  }

  // Admin: View all departments
  @Get()
  @ApiOperation({
    summary: 'View all departments',
    description: 'Admin can retrieve the list of all departments.',
  })
  @ApiResponse({
    status: 200,
    description: 'Departments retrieved successfully.',
  })
  findAll() {
    return this.departmentService.findAll();
  }

  // Admin: View one department
  @Get(':id')
  @ApiOperation({
    summary: 'View one department',
    description: 'Admin can retrieve a department using its ID.',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'Department ID.',
  })
  @ApiResponse({
    status: 200,
    description: 'Department retrieved successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Department not found.',
  })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.departmentService.findOne(id);
  }

  // Admin: Update department
  @Patch(':id')
  @ApiOperation({
    summary: 'Update a department',
    description: 'Admin can update department information.',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'Department ID to update.',
  })
  @ApiBody({ type: UpdateDepartmentDto })
  @ApiResponse({
    status: 200,
    description: 'Department updated successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Department not found.',
  })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateDepartmentDto,
  ) {
    return this.departmentService.update(id, dto);
  }

  // Admin: Delete department
  @Delete(':id')
  @ApiOperation({
    summary: 'Delete a department',
    description: 'Admin can delete a department.',
  })
  @ApiParam({
    name: 'id',
    type: Number,
    example: 1,
    description: 'Department ID to delete.',
  })
  @ApiResponse({
    status: 200,
    description: 'Department deleted successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Department not found.',
  })
  @ApiResponse({
    status: 409,
    description: 'Department cannot be deleted because it is being used.',
  })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.departmentService.remove(id);
  }
}
