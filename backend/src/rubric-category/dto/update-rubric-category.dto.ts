
import {
  IsOptional,
  IsString,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';

import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateRubricCategoryDto {
  @ApiPropertyOptional({
    description: 'Updated name of the rubric category.',
    example: 'Technical Accuracy',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  categoryName?: string;
}
