
import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common';

import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import { RolesGuard } from './auth/roles.guard.js';
import { Roles } from './auth/decorators/roles.decorator.js';

@ApiTags('App')
@Controller()
export class AppController {

  @Get('health')
  health() {
    return { ok: true, status: 'ok', service: 'turnly' };
  }

  // PUBLIC: Test API availability
  @Get('test')
  @ApiOperation({
    summary: 'Test API connection',
    description:
      'Public endpoint to check whether the Assignment and Grading Management System API is responding.',
  })
  @ApiResponse({
    status: 200,
    description: 'API is running successfully.',
    schema: {
      example: {
        message: 'Welcome to the Assignment Grading System API!',
      },
    },
  })
  getHello() {
    return {
      message: 'Welcome to the Assignment Grading System API!',
    };
  }

  // ADMIN ONLY
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Admin')
  @Get('admin')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Admin-only access test',
    description:
      'Protected endpoint accessible only to authenticated Admin users.',
  })
  @ApiResponse({
    status: 200,
    description: 'Admin access granted.',
    schema: {
      example: {
        message: 'Welcome Admin!',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only Admin users can access this endpoint.',
  })
  adminOnly() {
    return {
      message: 'Welcome Admin!',
    };
  }

  // FACULTY ONLY
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('faculty-only')
  @Roles('Faculty')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Faculty-only access test',
    description:
      'Protected endpoint accessible only to authenticated Faculty users.',
  })
  @ApiResponse({
    status: 200,
    description: 'Faculty access granted.',
    schema: {
      example: {
        message: 'Welcome Faculty!',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only Faculty users can access this endpoint.',
  })
  facultyOnly() {
    return {
      message: 'Welcome Faculty!',
    };
  }

  // STUDENT ONLY
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Student')
  @Get('student')
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Student-only access test',
    description:
      'Protected endpoint accessible only to authenticated Student users.',
  })
  @ApiResponse({
    status: 200,
    description: 'Student access granted.',
    schema: {
      example: {
        message: 'Welcome Student!',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized. JWT token is missing or invalid.',
  })
  @ApiResponse({
    status: 403,
    description: 'Forbidden. Only Student users can access this endpoint.',
  })
  studentOnly() {
    return {
      message: 'Welcome Student!',
    };
  }
}
