
import {
  Controller,
  Get,
  Patch,
  Body,
  Req,
  UseGuards,
} from '@nestjs/common';

import type { Request } from 'express';

import { UpdateStudentDto } from './dto/update-student.dto.js';
import { StudentService } from './student.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';

@ApiTags('Student Management')
@ApiBearerAuth('JWT-auth')
@Controller('students')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Student')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  // Student: View own profile
  @Get('profile')
  @ApiOperation({
    summary: 'View my student profile',
    description: 'Allows the authenticated Student to view their own profile.',
  })
  @ApiResponse({
    status: 200,
    description: 'Student profile retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. Valid JWT token required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Only Students can access this endpoint.',
  })
  getMyProfile(
    @Req() req: Request & { user: { userId: number } },
  ) {
    return this.studentService.findMyProfile(req.user.userId);
  }

  // Student: Update own profile
  @Patch('profile')
  @ApiOperation({
    summary: 'Update my student profile',
    description: 'Allows the authenticated Student to update their own profile information, such as their name.',
  })
  @ApiBody({ type: UpdateStudentDto })
  @ApiResponse({
    status: 200,
    description: 'Student profile updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid profile information.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. Valid JWT token required.',
  })
  updateMyProfile(
    @Req() req: Request & { user: { userId: number } },
    @Body() dto: UpdateStudentDto,
  ) {
    return this.studentService.updateMyProfile(req.user.userId, dto);
  }

  // Student: Change own password
  @Patch('change-password')
  @ApiOperation({
    summary: 'Change my password',
    description: 'Allows the authenticated Student to change their password after providing their current password.',
  })
  @ApiBody({ type: ChangePasswordDto })
  @ApiResponse({
    status: 200,
    description: 'Password changed successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid password information or password confirmation mismatch.',
  })
  @ApiResponse({
    status: 401,
    description: 'Current password is incorrect or user is unauthorized.',
  })
  changePassword(
    @Req() req: Request & { user: { userId: number } },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.studentService.changePassword(
      req.user.userId,
      dto.currentPassword,
      dto.newPassword,
      dto.confirmPassword,
    );
  }
}
