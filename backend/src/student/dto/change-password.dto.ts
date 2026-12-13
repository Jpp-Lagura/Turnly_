
import {
  IsNotEmpty,
  IsString,
  MinLength,
} from 'class-validator';

import { ApiProperty } from '@nestjs/swagger';

export class ChangePasswordDto {
  @ApiProperty({
    example: 'Juan12345',
    description: 'Current password of the student.',
  })
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @ApiProperty({
    example: 'NewJuan12345',
    description: 'New password. Must contain at least 8 characters.',
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  newPassword: string;

  @ApiProperty({
    example: 'NewJuan12345',
    description: 'Must match the new password.',
  })
  @IsString()
  @IsNotEmpty()
  confirmPassword: string;
}
