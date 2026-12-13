
import {
  IsNumber,
  IsString,
  IsNotEmpty,
  MaxLength,
  Min,
  Max,
} from 'class-validator';

import { ApiProperty } from '@nestjs/swagger';

export class CreatePerformanceLevelDto {
  @ApiProperty({
    description: 'Name of the performance level.',
    example: 'Excellent',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  levelName: string;

  @ApiProperty({
    description: 'Minimum percentage for this performance level.',
    example: 90,
    minimum: 0,
    maximum: 100,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  minimumPercentage: number;

  @ApiProperty({
    description: 'Maximum percentage for this performance level.',
    example: 100,
    minimum: 0,
    maximum: 100,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  maximumPercentage: number;

  @ApiProperty({
    description: 'Description of the performance level.',
    example: 'The student demonstrates excellent performance.',
  })
  @IsString()
  @IsNotEmpty()
  description: string;
}
