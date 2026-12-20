import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { DeckMode } from '@prisma/client';
import type { CreateDeckPayload } from '@quiz-app/shared-types';
import { CreateFlashcardDto } from './createFlashcardDto';

export class CreateDeckDto implements CreateDeckPayload {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;

  @IsEnum(DeckMode, { message: 'Tryb talii musi byc FLASHCARDS lub QUIZ' })
  @IsOptional()
  defaultMode?: DeckMode;

  @IsInt({ message: 'Domyslny czas musi byc liczba calkowita' })
  @Min(5, { message: 'Minimalny czas na pytanie to 5 sekund' })
  @Max(120, { message: 'Maksymalny czas na pytanie to 120 sekund' })
  @IsOptional()
  defaultTimeLimitSeconds?: number;

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateFlashcardDto)
  flashcards?: CreateFlashcardDto[];
}