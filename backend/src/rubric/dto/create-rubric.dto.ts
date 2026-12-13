
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateRubricDto {
  @ApiProperty({
    description: 'ID of the Course Outcome associated with this rubric.',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  courseOutcomeId: number;

  @ApiProperty({
    description: 'Name of the rubric criterion.',
    example: 'Understanding of Concepts',
    maxLength: 150,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  criterionName: string;

  @ApiPropertyOptional({
    description: 'Additional description of the rubric criterion.',
    example: 'Demonstrates a clear understanding of the assigned topic.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Maximum points that can be awarded for this criterion.',
    example: 20,
    minimum: 0.01,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  maxPoints: number;

  @ApiProperty({
    description: 'Weight percentage assigned to this rubric criterion.',
    example: 25,
    minimum: 0.01,
    maximum: 100,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(100)
  weightPercentage: number;
}
