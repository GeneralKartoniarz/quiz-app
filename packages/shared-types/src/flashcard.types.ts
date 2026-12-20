export interface FlashcardResponse {
  id: string;
  frontText: string;
  backText: string;
  hint: string | null;
  distractors: string[];
  timeLimitSeconds: number | null;
  deckId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateFlashcardPayload {
  frontText: string;
  backText: string;
  hint?: string;
  distractors?: string[];
  timeLimitSeconds?: number;
}

export interface UpdateFlashcardPayload {
  frontText?: string;
  backText?: string;
  hint?: string;
  distractors?: string[];
  timeLimitSeconds?: number | null;
}
