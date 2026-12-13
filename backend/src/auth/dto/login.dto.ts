
import {
  IsString,
  IsNotEmpty,
  Matches,
} from 'class-validator';

import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    example: 'juan@gmail.com',
    description: 'Registered user email address.',
  })
  @IsString()
  @Matches(/^(?:[^\s@]+@[^\s@]+\.[^\s@]+|admin)$/i)
  email: string;

  @ApiProperty({
    example: 'Juan12345',
    description: 'Registered user password.',
  })
  @IsNotEmpty()
  password: string;
}
