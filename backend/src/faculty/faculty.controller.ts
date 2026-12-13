
import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
  Req,
} from '@nestjs/common';

import type { Request } from 'express';

import { FacultyService } from './faculty.service.js';
import { UpdateFacultyDto } from './dto/update-faculty.dto.js';
import { ChangeFacultyPasswordDto } from './dto/change-faculty-password.dto.js';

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

interface AuthenticatedRequest extends Request {
  user: {
    userId: number;
    email: string;
    role: string;
  };
}

@ApiTags('Faculty Management')
@ApiBearerAuth('JWT-auth')
@Controller('faculty')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Faculty')
export class FacultyController {
  constructor(private readonly facultyService: FacultyService) {}

  // Faculty: View own profile
  @Get('profile/me')
  @ApiOperation({
    summary: 'View own faculty profile',
    description: 'Allows a Faculty member to retrieve their own profile using their authenticated account.',
  })
  @ApiResponse({
    status: 200,
    description: 'Faculty profile retrieved successfully.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required.',
  })
  findMyProfile(@Req() req: AuthenticatedRequest) {
    return this.facultyService.findMyProfile(req.user.userId);
  }

  // Faculty: Update own name
  @Patch('profile/me')
  @ApiOperation({
    summary: 'Update own faculty profile',
    description: 'Allows a Faculty member to update their own profile information.',
  })
  @ApiBody({
    type: UpdateFacultyDto,
  })
  @ApiResponse({
    status: 200,
    description: 'Faculty profile updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid profile information.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required.',
  })
  updateMyProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateFacultyDto,
  ) {
    return this.facultyService.updateMyProfile(
      req.user.userId,
      dto,
    );
  }

  // Faculty: Change own password
  @Patch('change-password')
  @ApiOperation({
    summary: 'Change own faculty password',
    description: 'Allows a Faculty member to change their password by providing their current password and confirming the new password.',
  })
  @ApiBody({
    type: ChangeFacultyPasswordDto,
  })
  @ApiResponse({
    status: 200,
    description: 'Faculty password changed successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid password information or new password confirmation does not match.',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. A valid JWT token is required, or the current password is incorrect.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Faculty access is required.',
  })
  changePassword(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ChangeFacultyPasswordDto,
  ) {
    return this.facultyService.changePassword(
      req.user.userId,
      dto.currentPassword,
      dto.newPassword,
      dto.confirmPassword,
    );
  }
}
