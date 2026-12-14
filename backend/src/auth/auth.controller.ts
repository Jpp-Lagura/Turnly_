
import {
  Controller,
  Get,
  Post,
  Body,
} from '@nestjs/common';

import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';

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

}
