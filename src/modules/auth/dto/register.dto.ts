
import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  MaxLength,
  MinLength,
  Matches,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class RegisterDto {
  @ApiProperty({
    example: 'user@example.com',
    description: 'User email address',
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
    minLength: 8,
    maxLength: 72,
    format: 'password',
    writeOnly: true,
  })
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/\S/, {
    message: 'Password must not contain only whitespace',
  })
  password!: string;
}
