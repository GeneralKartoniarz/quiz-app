import { IsInt, IsNotEmpty, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { CreateArenaPayload } from '@quiz-app/shared-types';

export class CreateArenaDto implements CreateArenaPayload {
  @IsUUID('4', { message: 'Identyfikator talii musi byc poprawnym formatem UUID' })
  @IsNotEmpty({ message: 'Identyfikator talii jest wymagany' })
  deckId: string;

  @IsOptional()
  @IsInt({ message: 'Limit czasu musi byc liczba calkowita' })
  @Min(5, { message: 'Minimalny czas na pytanie to 5 sekund' })
  @Max(120, { message: 'Maksymalny czas na pytanie to 120 sekund' })
  timeLimitSeconds?: number;
}