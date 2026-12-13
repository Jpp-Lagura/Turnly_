
import {
  IsInt,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsDateString,
  IsNumber,
  Min,
  Max,
  MaxLength,
  IsIn,
} from 'class-validator';

import {
  ApiPropertyOptional,
} from '@nestjs/swagger';

export class UpdateAssignmentDto {
  @ApiPropertyOptional({
    example: 2,
    description: 'Course ID field. Optional; your service may restrict changing the original course.',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  courseId?: number;

  @ApiPropertyOptional({
    example: 'Updated Database Design Activity',
    description: 'Updated assignment title. Maximum 255 characters.',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({
    example: 'Create an updated ERD and explain its relationships.',
    description: 'Updated assignment description.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: '2026-12-25T23:59:00+08:00',
    description: 'Updated assignment deadline in ISO 8601 date-time format.',
    format: 'date-time',
  })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({
    example: 40,
    description: 'Updated assignment weight percentage.',
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  courseWeightPercentage?: number;

  @ApiPropertyOptional({ example: 100, minimum: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxPoints?: number;

  @ApiPropertyOptional({ enum: ['draft', 'published'] })
  @IsOptional()
  @IsIn(['draft', 'published'])
  status?: 'draft' | 'published';

  @ApiPropertyOptional()
  @IsOptional()
  rubric?: object;
}
