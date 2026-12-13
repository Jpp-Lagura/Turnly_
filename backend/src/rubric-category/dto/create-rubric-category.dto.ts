
import {
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

import { ApiProperty } from '@nestjs/swagger';

export class CreateRubricCategoryDto {
  @ApiProperty({
    description: 'Name of the rubric category.',
    example: 'Content and Understanding',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  categoryName: string;
}
