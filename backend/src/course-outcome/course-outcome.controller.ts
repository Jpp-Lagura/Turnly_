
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

import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import { CourseOutcomeService } from './course-outcome.service.js';

import { CreateCourseOutcomeDto } from './dto/create-course-outcome.dto.js';
import { UpdateCourseOutcomeDto } from './dto/update-course-outcome.dto.js';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class CourseOutcomeController {
  constructor(
    private readonly courseOutcomeService: CourseOutcomeService,
  ) {}

  // FACULTY: Create Course Outcome
  @Post('course-outcomes')
  @Roles('Faculty')
  create(@Req() req: any, @Body() dto: CreateCourseOutcomeDto) {
    return this.courseOutcomeService.create(
      req.user.userId,
      dto,
    );
  }

  // FACULTY AND STUDENT: View all outcomes of a course
  @Get('courses/:courseId/course-outcomes')
  @Roles('Faculty', 'Student')
  findAll(
    @Req() req: any,
    @Param('courseId', ParseIntPipe) courseId: number,
  ) {
    if (req.user.role === 'Faculty') {
      return this.courseOutcomeService.findAllForFaculty(
        req.user.userId,
        courseId,
      );
    }

    return this.courseOutcomeService.findAllForStudent(
      req.user.userId,
      courseId,
    );
  }

  // FACULTY AND STUDENT: View one outcome
  @Get('course-outcomes/:id')
  @Roles('Faculty', 'Student')
  findOne(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    if (req.user.role === 'Faculty') {
      return this.courseOutcomeService.findOneForFaculty(
        req.user.userId,
        id,
      );
    }

    return this.courseOutcomeService.findOneForStudent(
      req.user.userId,
      id,
    );
  }

  // FACULTY: Update Course Outcome
  @Patch('course-outcomes/:id')
  @Roles('Faculty')
  update(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCourseOutcomeDto,
  ) {
    return this.courseOutcomeService.update(
      req.user.userId,
      id,
      dto,
    );
  }

  // FACULTY: Delete Course Outcome
  @Delete('course-outcomes/:id')
  @Roles('Faculty')
  remove(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.courseOutcomeService.remove(
      req.user.userId,
      id,
    );
  }
}
