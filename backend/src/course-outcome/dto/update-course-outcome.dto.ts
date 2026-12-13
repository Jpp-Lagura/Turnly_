
import {
  IsOptional,
  IsString,
  IsNotEmpty,
  MaxLength,
  IsNumber,
  Min,
  Max,
} from 'class-validator';

export class UpdateCourseOutcomeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  coCode?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  description?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  requiredAttainmentPercentage?: number;
}
