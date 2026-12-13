
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  Min,
  MaxLength,
  MinLength,
} from 'class-validator';

import { ApiProperty } from '@nestjs/swagger';

export class CreateFacultyDto {
  @ApiProperty({
    example: 'maria.santos@university.edu',
    description: 'Email address for the new faculty account.',
    maxLength: 255,
  })
  @IsEmail()
  @MaxLength(255)
  email: string;

  @ApiProperty({
    example: 'Maria12345',
    description: 'Initial password for the faculty account. Must contain 8–100 characters.',
    minLength: 8,
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(100)
  password: string;

  @ApiProperty({
    example: 'Maria Santos',
    description: 'Full name of the faculty member.',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    example: 1,
    description: 'ID of the department assigned to the faculty member.',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  departmentId: number;
}
