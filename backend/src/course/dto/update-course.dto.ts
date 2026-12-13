
import {
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateCourseDto {
  @ApiPropertyOptional({
    example: 'Advanced Database Management Systems',
    description: 'Updated course title. Must contain at least 2 characters.',
    minLength: 2,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  title?: string;

  @ApiPropertyOptional({
    example: 'Advanced concepts in database design, SQL, and database administration.',
    description: 'Updated course description. Must contain at least 2 characters.',
    minLength: 2,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  description?: string;
}
