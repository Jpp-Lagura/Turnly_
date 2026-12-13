
import {
  IsNotEmpty,
  IsString,
  MinLength,
} from 'class-validator';

import { ApiProperty } from '@nestjs/swagger';

export class ChangeFacultyPasswordDto {
  @ApiProperty({
    example: 'Maria12345',
    description: 'Current password of the faculty member.',
  })
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @ApiProperty({
    example: 'NewMaria12345',
    description: 'New password. Must contain at least 8 characters.',
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  newPassword: string;

  @ApiProperty({
    example: 'NewMaria12345',
    description: 'Confirmation of the new password. Must match newPassword.',
  })
  @IsString()
  @IsNotEmpty()
  confirmPassword: string;
}
