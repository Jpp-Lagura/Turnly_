
import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
  ArrayMinSize,
} from 'class-validator';

import { Type } from 'class-transformer';

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RubricScoreInputDto {
  @ApiProperty({
    description: 'ID of the rubric criterion being graded.',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  rubricId: number;

  @ApiProperty({
    description: 'Points awarded for this rubric criterion.',
    example: 18,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  pointsAwarded: number;
}

export class CreateGradingDto {
  @ApiProperty({
    description: 'List of rubric scores for the student submission.',
    type: [RubricScoreInputDto],
    example: [
      {
        rubricId: 1,
        pointsAwarded: 18,
      },
      {
        rubricId: 2,
        pointsAwarded: 15,
      },
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RubricScoreInputDto)
  scores: RubricScoreInputDto[];

  @ApiPropertyOptional({
    description: 'Additional remarks about the grading.',
    example: 'Good understanding of the topic.',
  })
  @IsOptional()
  @IsString()
  remarks?: string;

  @ApiPropertyOptional({
    description: 'Feedback provided to the student.',
    example: 'Improve your explanation of the database relationships.',
  })
  @IsOptional()
  @IsString()
  feedback?: string;
}
