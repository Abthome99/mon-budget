// DTO enveloppes Kakeibo (spec §A) — validation stricte côté serveur.
import { IsBoolean, IsEnum, IsInt, IsISO8601, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const MONEY_REGEX = /^(?!0+(\.0{1,2})?$)\d+([.]\d{1,2})?$/; // montant décimal strictement positif

export class CreateEnvelopeDto {
  @IsString() @MaxLength(100) name: string;
  @IsOptional() @IsString() @MaxLength(32) icon?: string;   // nom d'icône lucide-react
  @IsOptional() @Matches(/^#[0-9a-fA-F]{6}$/, { message: 'color doit être un hexadécimal #RRGGBB.' }) color?: string;
  @IsEnum(['MONTHLY', 'WEEKLY', 'ANNUAL']) periodType: 'MONTHLY' | 'WEEKLY' | 'ANNUAL';
  @Matches(MONEY_REGEX, { message: 'amount doit être un montant positif décimal (ex. 400.00).' }) amount: string;
  @IsOptional() @IsBoolean() carryOver?: boolean;            // report du non-dépensé (défaut true)
  @IsOptional() @IsISO8601() targetDate?: string;           // date limite optionnelle
}

export class UpdateEnvelopeDto {
  @IsOptional() @IsString() @MaxLength(100) name?: string;
  @IsOptional() @IsString() @MaxLength(32) icon?: string;
  @IsOptional() @Matches(/^#[0-9a-fA-F]{6}$/) color?: string;
  @IsOptional() @IsEnum(['MONTHLY', 'WEEKLY', 'ANNUAL']) periodType?: 'MONTHLY' | 'WEEKLY' | 'ANNUAL';
  @IsOptional() @Matches(MONEY_REGEX) amount?: string;
  @IsOptional() @IsBoolean() carryOver?: boolean;
  @IsOptional() @IsISO8601() targetDate?: string;
}

export class TransferEnvelopeDto {
  @IsString() sourceId: string;
  @IsString() targetId: string;
  @Matches(MONEY_REGEX, { message: 'amount doit être un montant positif décimal.' }) amount: string;
  @IsISO8601() transferDate: string; // date civile ISO (aucun décalage TZ)
  @IsOptional() @IsString() @MaxLength(255) note?: string;
}
