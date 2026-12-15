import { IsEmail, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ForgotPasswordDto {
  @ApiProperty({
    example: 'juan@gmail.com',
    description: 'Registered student or instructor email address.',
  })
  @IsString()
  @IsEmail()
  @MaxLength(255)
  email: string;
}
