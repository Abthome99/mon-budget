import { ApiProperty } from '@nestjs/swagger';
import { TransactionStatus, TransactionType } from '@prisma/client';
import { IsEnum, IsISO8601, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

const MONEY_REGEX = /^(?!0+(\.0{1,2})?$)\d+([.]\d{1,2})?$/; // montant strictement positif

export class CreateTransactionDto {
  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType) type: TransactionType;

  @Matches(MONEY_REGEX, { message: 'amount doit être un montant positif décimal (ex. 85.50).' })
  amount: string;

  @ApiProperty({ description: 'UUID du compte concerné' })
  @IsUUID() accountId: string;

  @ApiProperty({ required: false, description: 'Obligatoire pour revenu/dépense si catégorie choisie; obligatoire pour TRANSFER (destination).' })
  @IsOptional() @IsUUID() destinationAccountId?: string;

  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsUUID() envelopeId?: string; // enveloppe Kakeibo (§A) — facultative, cumulable avec catégorie

  @ApiProperty({ example: '2026-12-02' })
  @IsISO8601() transactionDate: string;

  @IsOptional() @IsISO8601() valueDate?: string;

  @IsOptional() @IsString() @MaxLength(255) description?: string;

  @IsOptional() @IsUUID() externalReference?: string; // ref bancaire si saisie manuelle
}

export class UpdateTransactionDto {
  @IsOptional() @Matches(MONEY_REGEX) amount?: string;
  @IsOptional() @IsUUID() accountId?: string;
  @IsOptional() @IsUUID() destinationAccountId?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsUUID() envelopeId?: string; // enveloppe Kakeibo (§A) — facultative, cumulable avec catégorie
  @IsOptional() @IsISO8601() transactionDate?: string;
  @IsOptional() @IsISO8601() valueDate?: string;
  @IsOptional() @IsString() @MaxLength(255) description?: string;
  @IsOptional() @IsEnum(TransactionStatus) status?: TransactionStatus;
}

export class QueryTransactionsDto {
  @IsOptional() @IsISO8601() startDate?: string;
  @IsOptional() @IsISO8601() endDate?: string;
  @IsOptional() @IsUUID() accountId?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsUUID() envelopeId?: string; // enveloppe Kakeibo (§A) — facultative, cumulable avec catégorie
  @IsOptional() @IsEnum(TransactionType) type?: TransactionType;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsString() page = '1';
  @IsOptional() @IsString() limit = '50';
}
