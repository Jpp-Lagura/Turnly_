
import {
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateStudentDto {
  @ApiPropertyOptional({
    example: 'Juan Dela Cruz',
    description: 'Updated name of the student. Must contain at least 2 characters.',
    minLength: 2,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;
}
