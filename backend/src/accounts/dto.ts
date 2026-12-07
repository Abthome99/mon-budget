import { ApiProperty } from '@nestjs/swagger';
import { AccountType } from '@prisma/client';
import { IsEnum, IsISO8601, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

// Montant décimal strictement positif : "1250.50" (NUMERIC(15,2), jamais FLOAT).
const MONEY_REGEX = /^(?!0+(\.0{1,2})?$)\d+([.]\d{1,2})?$/;

export class CreateAccountDto {
  @ApiProperty({ example: 'Compte courant' })
  @IsString() @MaxLength(100) name: string;

  @ApiProperty({ enum: AccountType })
  @IsEnum(AccountType) type: AccountType;

  @ApiProperty({ example: '1500.00', description: 'Solde initial (EUR, montants en NUMERIC)' })
  @Matches(MONEY_REGEX, { message: 'initialBalance doit être un montant positif décimal (ex. 1500.00).' })
  initialBalance: string;

  @ApiProperty({ example: '2026-01-15', required: false })
  @IsOptional() @IsISO8601() openedAt?: string;

  @ApiProperty({ required: false })
  @IsOptional() @IsString() description?: string;
}

export class UpdateAccountDto {
  @IsOptional() @IsString() @MaxLength(100) name?: string;
  @IsOptional() @IsEnum(AccountType) type?: AccountType;
  @IsOptional() @IsString() description?: string;

  // Permet de corriger le solde initial d'un compte saisi manuellement.
  // Le solde est toujours recalculé à la lecture (initial + opérations), donc sûr.
  @IsOptional() @Matches(/^\d+(\.\d{1,2})?$/, { message: 'initialBalance doit être un montant décimal valide.' })
  initialBalance?: string;

}

export class CreateTransferDto {
  @ApiProperty({ description: 'Compte source (débité)' })
  @IsString() sourceAccountId: string;

  @ApiProperty({ description: 'Compte destination (crédité)' })
  @IsString() destinationAccountId: string;

  @Matches(MONEY_REGEX, { message: 'amount doit être un montant positif décimal.' })
  amount: string;

  @ApiProperty({ example: '2026-12-01' })
  @IsISO8601() transactionDate: string;

  @IsOptional() @IsString() description?: string;
}
