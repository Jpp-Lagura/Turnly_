
import {
  IsInt,
  IsOptional,
  IsNumber,
  IsString,
  IsNotEmpty,
  MaxLength,
  Min,
  Max,
} from 'class-validator';

import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateRubricDto {
  @ApiPropertyOptional({
    description: 'Updated Course Outcome ID associated with this rubric.',
    example: 2,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  courseOutcomeId?: number;

  @ApiPropertyOptional({
    description: 'Updated name of the rubric criterion.',
    example: 'Problem-Solving Skills',
    maxLength: 150,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  criterionName?: string;

  @ApiPropertyOptional({
    description: 'Updated description of the rubric criterion.',
    example: 'Evaluates the ability to apply concepts to solve problems.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Updated maximum points for this criterion.',
    example: 30,
    minimum: 0.01,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  maxPoints?: number;

  @ApiPropertyOptional({
    description: 'Updated weight percentage for this criterion.',
    example: 30,
    minimum: 0.01,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100)
  weightPercentage?: number;
}
