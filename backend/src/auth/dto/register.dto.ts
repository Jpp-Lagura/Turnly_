
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
  IsIn,
} from 'class-validator';

import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({
    example: 'Juan Dela Cruz',
    description: 'Full name of the student.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({
    example: 'juan@gmail.com',
    description: 'Student email address. Must be a valid email.',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    example: 'Juan12345',
    description: 'Student password. Must contain at least 8 characters.',
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  password: string;

  @ApiProperty({
    example: 'student',
    description: 'Account role. Public registration supports student and instructor.',
    required: false,
    enum: ['student', 'instructor'],
  })
  @IsOptional()
  @IsIn(['student', 'instructor'])
  role?: 'student' | 'instructor';

  @ApiProperty({ example: '261-01234', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  studentId?: string;

  @ApiProperty({ example: 'Information Technology', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  department?: string;

  @ApiProperty({
    example: 1,
    description: 'Optional existing department ID.',
    required: false,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  departmentId?: number;
}
