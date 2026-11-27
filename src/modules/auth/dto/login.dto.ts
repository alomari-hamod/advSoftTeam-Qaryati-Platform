
import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class LoginDto {
  @ApiProperty({
    example: 'user@example.com',
    description: 'Registered email address',
    maxLength: 250,
  })
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value.trim().toLowerCase()
      : value,
  )
  @IsEmail()
  @MaxLength(250)
  email!: string;

  @ApiProperty({
    example: 'StrongPassword123!',
    description: 'Account password',
    format: 'password',
    writeOnly: true,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(72)
  password!: string;
}
