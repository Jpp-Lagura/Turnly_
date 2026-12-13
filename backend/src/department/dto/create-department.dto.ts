
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Matches,
} from 'class-validator';

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateDepartmentDto {
  @ApiProperty({
    example: 'College of Computing and Information Sciences',
    description: 'Name of the department.',
    maxLength: 150,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  departmentName: string;

  @ApiPropertyOptional({
    example: 'CS',
    description: 'Optional unique department code.',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  @Matches(/^[A-Za-z0-9-]+$/, { message: 'Code may contain only letters, numbers, and hyphens.' })
  code?: string;

  @ApiPropertyOptional({
    example: 'Department responsible for computing and information technology programs.',
    description: 'Optional description of the department.',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
