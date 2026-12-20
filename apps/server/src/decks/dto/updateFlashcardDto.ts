import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import type { UpdateFlashcardPayload } from '@quiz-app/shared-types';

export class UpdateFlashcardDto implements UpdateFlashcardPayload {
  @IsString()
  @IsOptional()
  frontText?: string;

  @IsString()
  @IsOptional()
  backText?: string;

  @IsString()
  @IsOptional()
  hint?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  distractors?: string[];

  @IsInt({ message: 'Limit czasu musi byc liczba calkowita' })
  @Min(5, { message: 'Minimalny czas na pytanie to 5 sekund' })
  @Max(120, { message: 'Maksymalny czas na pytanie to 120 sekund' })
  @IsOptional()
  timeLimitSeconds?: number | null;
}
