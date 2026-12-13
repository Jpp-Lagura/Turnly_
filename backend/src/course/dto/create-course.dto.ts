
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  MaxLength,
} from 'class-validator';

import {
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';

export class CreateCourseDto {
  @ApiProperty({
    example: 'Database Management Systems',
    description: 'Title of the course.',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({
    example: 'Introduction to database concepts and SQL.',
    description: 'Optional description of the course.',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
