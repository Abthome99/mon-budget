// DTO récurrents (16.1 Firefly III) — validation identique aux autres modules
// (montant strictement positif via MONEY_REGEX, dates ISO-8601).
import { ApiProperty } from "@nestjs/swagger";
import { RecurringFrequency, TransactionType } from "@prisma/client";
import { IsEnum, IsISO8601, IsOptional, IsString, IsUUID, Matches, MaxLength } from "class-validator";

const MONEY_REGEX = /^(?!0+(\.0{1,2})?$)\d+([.]\d{1,2})?$/;

export class CreateRecurringDto {
  @ApiProperty({ example: "Loyer" })
  @IsString() @MaxLength(150) name: string;

  @IsOptional() @IsString() @MaxLength(255) description?: string;

  @ApiProperty({ enum: TransactionType })
  @IsEnum(TransactionType) type: TransactionType;

  @Matches(MONEY_REGEX, { message: "amount doit être un montant positif décimal (ex. 850.00)." })
  amount: string;

  @IsUUID() accountId: string;
  @ApiProperty({ required: false, description: "Obligatoire pour TRANSFER." })
  @IsOptional() @IsUUID() destinationAccountId?: string;
  @IsOptional() @IsUUID() categoryId?: string;
  @IsOptional() @IsUUID() envelopeId?: string; // compatible Kakeibo (§A)

  @ApiProperty({ enum: RecurringFrequency })
  @IsEnum(RecurringFrequency) frequency: RecurringFrequency;

  @IsISO8601() startDate: string; // première échéance
  @IsOptional() @IsISO8601() endDate?: string | null; // null = jusqu'à désactivation
}

export class UpdateRecurringDto {
  @IsOptional() @IsString() @MaxLength(150) name?: string;
  @IsOptional() @IsString() description?: string | null;
  @IsOptional() @IsEnum(TransactionType) type?: TransactionType;
  @IsOptional() @Matches(MONEY_REGEX) amount?: string;
  @IsOptional() @IsUUID() accountId?: string;
  @IsOptional() @IsUUID() destinationAccountId?: string | null;
  @IsOptional() @IsUUID() categoryId?: string | null;
  @IsOptional() @IsUUID() envelopeId?: string | null;
  @IsOptional() @IsEnum(RecurringFrequency) frequency?: RecurringFrequency;
  @IsOptional() @IsISO8601() startDate?: string;
  @IsOptional() @IsISO8601() endDate?: string | null;
  @IsOptional() isActive?: boolean; // activation/désactivation manuelle (Firefly : pause)
}
