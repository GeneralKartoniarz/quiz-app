import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import type { CreateFlashcardPayload } from '@quiz-app/shared-types';

export class CreateFlashcardDto implements CreateFlashcardPayload {
  @IsString()
  @IsNotEmpty()
  frontText: string;

  @IsString()
  @IsNotEmpty()
  backText: string;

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
  timeLimitSeconds?: number;
}
