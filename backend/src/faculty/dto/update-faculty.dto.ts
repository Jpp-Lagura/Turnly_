
import {
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateFacultyDto {
  @ApiPropertyOptional({
    example: 'Maria Santos',
    description: 'Updated name of the faculty member. Must contain at least 2 characters.',
    minLength: 2,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;
}
