
export type ArenaState = 'LOBBY' | 'IN_PROGRESS' | 'FINISHED';

export interface ArenaSessionResponse {
  id: string;
  pinCode: string;
  status: ArenaState;
  hostId: string;
  deckId: string;
  deckTitle?: string;
  questionCount?: number;
  createdAt: string;
}

export interface CreateArenaPayload {
  deckId: string;
  timeLimitSeconds?: number;
}

export interface ArenaPlayer {
  socketId: string;
  nickname: string;
  userId?: string | null;
  score: number;
  isHost: boolean;
}

export interface ArenaLeaderboardEntry {
  nickname: string;
  score: number;
  userId?: string | null;
}

export interface QuizQuestion {
  id: string;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  timeLimitSeconds: number;
}

export interface PublicQuizQuestion {
  id: string;
  questionText: string;
  options: string[];
  timeLimitSeconds: number;
  questionIndex: number;
  totalQuestions: number;
}

export interface JoinArenaPayload {
  pinCode: string;
  nickname: string;
  userId?: string | null;
}

export interface SubmitAnswerPayload {
  pinCode: string;
  questionId: string;
  selectedOptionIndex: number;
}
export interface UpdateQuestionTimePayload {
  pinCode: string;
  questionId: string;
  timeLimitSeconds: number;
}
