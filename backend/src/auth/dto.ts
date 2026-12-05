// DTO et validation côté serveur (class-validator) - 4.1 / 3.1
import { IsEmail, IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'Jean' })
  @IsString() @Length(1, 100) firstName: string;

  @ApiProperty({ example: 'Dupont' })
  @IsString() @Length(1, 100) lastName: string;

  @ApiProperty({ example: 'jean.dupont@example.fr' })
  @IsEmail() email: string;

  @ApiProperty({ minLength: 8 })
  @IsString() password: string;
}

export class LoginDto {
  @IsEmail() email: string;
  @IsString() password: string;
}

export class ForgotPasswordDto {
  @IsEmail() email: string;
}

export class ResetPasswordDto {
  @IsString() token: string;
  @IsString() password: string;
}

export class UpdateProfileDto {
  @IsString() firstName?: string;
  @IsString() lastName?: string;
  @IsString() timezone?: string;
  @IsString() locale?: string;
}
