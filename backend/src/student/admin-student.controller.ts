
import {
  Controller,
  Get,
  Patch,
  Param,
  ParseIntPipe,
  Body,
  UseGuards,
} from '@nestjs/common';

import { StudentService } from './student.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UpdateStudentDepartmentDto } from './dto/update-student-department.dto.js';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';

@ApiTags('Student Management')
@ApiBearerAuth('JWT-auth')
@Controller('admin/students')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Admin')
export class AdminStudentController {
  constructor(private readonly studentService: StudentService) {}

  // Admin: View all students
  @Get()
  @ApiOperation({
    summary: 'View all students',
    description: 'Allows an Admin to retrieve the list of all registered students.',
  })
  @ApiResponse({
    status: 200,
    description: 'Students retrieved successfully.',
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
    return this.studentService.findAll();
  }

  // Admin: View one student
  @Get(':studentId')
  @ApiOperation({
    summary: 'View one student',
    description: 'Allows an Admin to retrieve a student using their student ID.',
  })
  @ApiParam({
    name: 'studentId',
    type: Number,
    example: 1,
    description: 'ID of the student.',
  })
  @ApiResponse({
    status: 200,
    description: 'Student retrieved successfully.',
  })
  @ApiResponse({
    status: 404,
    description: 'Student not found.',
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
    @Param('studentId', ParseIntPipe) studentId: number,
  ) {
    return this.studentService.findOne(studentId);
  }

  // Admin: Change a student's department
  @Patch(':studentId/department')
  @ApiOperation({
    summary: 'Change a student department',
    description: 'Allows an Admin to assign a student to another existing department.',
  })
  @ApiParam({
    name: 'studentId',
    type: Number,
    example: 1,
    description: 'ID of the student whose department will be changed.',
  })
  @ApiBody({
    type: UpdateStudentDepartmentDto,
  })
  @ApiResponse({
    status: 200,
    description: 'Student department updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid student ID or department ID.',
  })
  @ApiResponse({
    status: 404,
    description: 'Student or department not found.',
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
    @Param('studentId', ParseIntPipe) studentId: number,
    @Body() dto: UpdateStudentDepartmentDto,
  ) {
    return this.studentService.updateDepartment(
      studentId,
      dto.departmentId,
    );
  }
}
