
import {
  Controller,
  Get,
  HttpCode,
  Post,
  Body,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';

import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';

function extractClientIp(req?: Request): string | null {
  if (!req) return null;
  const forwarded = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : req.ip || req.socket?.remoteAddress || null;
  const cleaned = typeof raw === 'string' ? raw.trim() : '';
  return cleaned || null;
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // Public: View available departments
  @Get('departments')
  @ApiOperation({
    summary: 'Get available departments',
    description: 'Retrieves all departments available for student registration.',
  })
  @ApiResponse({
    status: 200,
    description: 'Departments retrieved successfully.',
  })
  findAvailableDepartments() {
    return this.authService.findAvailableDepartments();
  }

  // Public: Student registration
  @Post('register')
  @ApiOperation({
    summary: 'Register a new student',
    description: 'Creates a new student account and student profile.',
  })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({
    status: 201,
    description: 'Student registered successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid registration information.',
  })
  @ApiResponse({
    status: 409,
    description: 'Email is already registered.',
  })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // Public: User login
  @Post('login')
  @ApiOperation({
    summary: 'Login to the system',
    description: 'Authenticates a user and returns a JWT access token.',
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 200,
    description: 'Login successful. Returns an access token.',
  })
  @ApiResponse({
    status: 401,
    description:
      'Unauthorized for Admin/Instructor credentials, or Incorrect email or password for Student credentials.',
  })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  // Public: Request a password reset token (Students & Instructors only)
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Request a password reset token',
    description:
      'Issues a 15-minute single-use password reset token for active student and instructor accounts.',
  })
  @ApiBody({ type: ForgotPasswordDto })
  @ApiResponse({
    status: 200,
    description: 'Password reset token issued.',
  })
  @ApiResponse({
    status: 403,
    description: 'Admin or inactive accounts cannot use self-service password reset.',
  })
  @ApiResponse({
    status: 404,
    description: 'No account found for the given email.',
  })
  forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req?: Request) {
    return this.authService.forgotPassword(dto, extractClientIp(req));
  }

  // Public: Complete password reset using signed token
  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Reset password using a signed reset token',
    description:
      'Verifies a single-use password reset token and updates the account password.',
  })
  @ApiBody({ type: ResetPasswordDto })
  @ApiResponse({
    status: 200,
    description: 'Password updated successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid/expired token or invalid password input.',
  })
  resetPassword(@Body() dto: ResetPasswordDto, @Req() req?: Request) {
    return this.authService.resetPassword(dto, extractClientIp(req));
  }

}
