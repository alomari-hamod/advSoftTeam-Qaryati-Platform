
import { ApiProperty } from '@nestjs/swagger';
import { UserResponseDto } from './user-response.dto';

export class AuthResponseDto {
  @ApiProperty({
    description: 'JWT access token',
    example: 'eyJhbGciOiJIUzI1NiJ9...',
  })
  accessToken!: string;

  @ApiProperty({
    example: 'Bearer',
  })
  tokenType!: 'Bearer';

  @ApiProperty({
    description: 'Token lifetime in seconds',
    example: 900,
  })
  expiresIn!: number;

  @ApiProperty({
    type: UserResponseDto,
  })
  user!: UserResponseDto;
}
