import type { CreateFlashcardPayload, FlashcardResponse } from './flashcard.types';

export type DeckMode = 'FLASHCARDS' | 'QUIZ';

export interface DeckDetailsResponse {
  id: string;
  title: string;
  description: string | null;
  isPublic: boolean;
  defaultMode: DeckMode;
  defaultTimeLimitSeconds: number;
  authorId: string;
  createdAt: string;
  updatedAt: string;
  flashcards: FlashcardResponse[];
}

export interface DeckListItemResponse {
  id: string;
  title: string;
  description: string | null;
  isPublic: boolean;
  defaultMode: DeckMode;
  defaultTimeLimitSeconds: number;
  authorId: string;
  createdAt: string;
  updatedAt: string;
  _count: {
    flashcards: number;
  };
  author?: {
    id: string;
    username: string;
  };
}

export interface CreateDeckPayload {
  title: string;
  description?: string;
  isPublic?: boolean;
  defaultMode?: DeckMode;
  defaultTimeLimitSeconds?: number;
  flashcards?: CreateFlashcardPayload[];
}

export interface UpdateDeckPayload {
  title?: string;
  description?: string;
  isPublic?: boolean;
  defaultMode?: DeckMode;
  defaultTimeLimitSeconds?: number;
}
