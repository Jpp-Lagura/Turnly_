import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ResetPasswordDto {
  @ApiProperty({
    description: 'Short-lived signed password reset token.',
  })
  @IsString()
  @IsNotEmpty()
  token: string;

  @ApiProperty({
    example: 'NewSecurePass123',
    description: 'New password (at least 8 characters).',
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  newPassword: string;

  @ApiProperty({
    example: 'NewSecurePass123',
    description: 'Must match newPassword.',
  })
  @IsString()
  @IsNotEmpty()
  confirmPassword: string;
}
