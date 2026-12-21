import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
} from '@nestjs/common';
import {
  ArenaLeaderboardEntry,
  ArenaPlayer,
  PublicQuizQuestion,
  QuizQuestion,
} from '@quiz-app/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { CreateArenaDto } from './dto/createArenaDto';

interface ActiveRoomState {
  sessionId: string;
  pinCode: string;
  hostId: string;
  deckTitle: string;
  status: 'LOBBY' | 'IN_PROGRESS' | 'FINISHED';
  players: Map<string, ArenaPlayer>;
  questions: QuizQuestion[];
  currentQuestionIndex: number;
  questionStartedAt: number | null;
  answeredSockets: Set<string>;
}

@Injectable()
export class ArenaService implements OnModuleDestroy {
  private readonly logger = new Logger(ArenaService.name);
  private readonly activeRooms = new Map<string, ActiveRoomState>();

  constructor(private readonly prisma: PrismaService) {}

  onModuleDestroy(): void {
    const activeCount = this.activeRooms.size; 
    if (activeCount > 0) {
      this.logger.warn(
        `Zamykanie serwera: czyszczenie ${activeCount} aktywnych pokoi Areny`,
      );
    }
    this.activeRooms.clear();
  }

  async createSession(hostId: string, createArenaDto: CreateArenaDto) {
    const deck = await this.prisma.deck.findUnique({
      where: { id: createArenaDto.deckId },
      include: { flashcards: true },
    });

    if (!deck) {
      throw new NotFoundException('Wybrana talia nie istnieje');
    }

    if (!deck.isPublic && deck.authorId !== hostId) {
      throw new ForbiddenException('Brak dostepu do prywatnej talii innego uzytkownika');
    }

    if (deck.flashcards.length < 2) {
      throw new BadRequestException('Talia musi zawierac co najmniej 2 fiszki, aby uruchomic Arene');
    }

    const pinCode = await this.generateUniquePinCode();
    const timeLimit = createArenaDto.timeLimitSeconds ?? deck.defaultTimeLimitSeconds ?? 30;
    const questions = this.convertFlashcardsToQuestions(deck.flashcards, timeLimit);

    const session = await this.prisma.arenaSession.create({
      data: {
        pinCode,
        hostId,
        deckId: deck.id,
        status: 'LOBBY',
      },
    });

    this.activeRooms.set(pinCode, {
      sessionId: session.id,
      pinCode,
      hostId,
      deckTitle: deck.title,
      status: 'LOBBY',
      players: new Map<string, ArenaPlayer>(),
      questions,
      currentQuestionIndex: -1,
      questionStartedAt: null,
      answeredSockets: new Set<string>(),
    });

    return {
      ...session,
      deckTitle: deck.title,
      questionCount: questions.length,
    };
  }

  async getSessionByPin(pinCode: string) {
    const session = await this.prisma.arenaSession.findUnique({
      where: { pinCode },
      include: {
        deck: {
          select: {
            title: true,
            _count: { select: { flashcards: true } },
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Pokoj o podanym kodzie PIN nie istnieje');
    }

    return {
      id: session.id,
      pinCode: session.pinCode,
      status: session.status,
      hostId: session.hostId,
      deckId: session.deckId,
      deckTitle: session.deck.title,
      questionCount: session.deck._count.flashcards,
      createdAt: session.createdAt,
    };
  }

  async getLeaderboard(pinCode: string): Promise<ArenaLeaderboardEntry[]> {
    const activeRoom = this.activeRooms.get(pinCode);
    if (activeRoom) {
      return Array.from(activeRoom.players.values())
        .filter((player) => !player.isHost)
        .map((player) => ({
          nickname: player.nickname,
          score: player.score,
          userId: player.userId ?? null,
        }))
        .sort((a, b) => b.score - a.score);
    }

    const session = await this.prisma.arenaSession.findUnique({
      where: { pinCode },
      include: {
        scores: {
          orderBy: { score: 'desc' },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Nie znaleziono sesji Areny');
    }

    return session.scores.map((entry) => ({
      nickname: entry.nickname,
      score: entry.score,
      userId: entry.userId,
    }));
  }

  async joinRoom(
    pinCode: string,
    socketId: string,
    nickname: string,
    userId?: string | null,
  ) {
    const room = this.activeRooms.get(pinCode);
    if (!room) {
      throw new NotFoundException('Pokoj o podanym kodzie PIN nie jest aktywny');
    }

    if (room.status !== 'LOBBY') {
      throw new BadRequestException('Gra w tym pokoju juz sie rozpoczela');
    }

    const cleanNickname = nickname.trim();
    if (!cleanNickname) {
      throw new BadRequestException('Pseudonim gracza nie moze byc pusty');
    }

    const isHost = Boolean(userId && userId === room.hostId);

    for (const existingPlayer of room.players.values()) {
      if (!isHost && existingPlayer.nickname.toLowerCase() === cleanNickname.toLowerCase()) {
        throw new BadRequestException('Wybrany pseudonim jest juz zajety w tym pokoju');
      }
    }

    const player: ArenaPlayer = {
      socketId,
      nickname: cleanNickname,
      userId: userId ?? null,
      score: 0,
      isHost,
    };

    room.players.set(socketId, player);

    return {
      room,
      player,
      playersList: this.getPlayersList(room),
    };
  }

  removePlayerBySocket(socketId: string) {
    for (const [pinCode, room] of this.activeRooms.entries()) {
      if (room.players.has(socketId)) {
        room.players.delete(socketId);
        return {
          pinCode,
          playersList: this.getPlayersList(room),
        };
      }
    }
    return null;
  }

  async startGame(pinCode: string, requesterSocketId: string): Promise<PublicQuizQuestion> {
    const room = this.getRoomOrThrow(pinCode);
    const requester = room.players.get(requesterSocketId);

    if (!requester || !requester.isHost) {
      throw new ForbiddenException('Tylko organizator (Host) moze rozpoczac gre');
    }

    if (room.status !== 'LOBBY') {
      throw new BadRequestException('Gra zostala juz uruchomiona');
    }

    room.status = 'IN_PROGRESS';
    room.currentQuestionIndex = 0;
    room.questionStartedAt = Date.now();
    room.answeredSockets.clear();

    await this.prisma.arenaSession.update({
      where: { id: room.sessionId },
      data: { status: 'IN_PROGRESS' },
    });

    return this.buildPublicQuestion(room);
  }

  submitAnswer(
    pinCode: string,
    socketId: string,
    questionId: string,
    selectedOptionIndex: number,
  ) {
    const room = this.getRoomOrThrow(pinCode);
    if (room.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Aktualnie nie trwa zadna runda pytan');
    }

    const player = room.players.get(socketId);
    if (!player || player.isHost) {
      throw new ForbiddenException('Tylko uczestnik gry moze przesylac odpowiedzi');
    }

    if (room.answeredSockets.has(socketId)) {
      throw new BadRequestException('Odpowiedz na to pytanie zostala juz zarejestrowana');
    }

    const currentQuestion = room.questions[room.currentQuestionIndex];
    if (!currentQuestion || currentQuestion.id !== questionId) {
      throw new BadRequestException('Nieprawidlowy identyfikator biezacego pytania');
    }

    room.answeredSockets.add(socketId);

    const isCorrect = selectedOptionIndex === currentQuestion.correctOptionIndex;
    let earnedPoints = 0;

    if (isCorrect) {
      const elapsedSeconds = room.questionStartedAt
        ? (Date.now() - room.questionStartedAt) / 1000
        : currentQuestion.timeLimitSeconds;
      const ratio = Math.max(0, 1 - elapsedSeconds / currentQuestion.timeLimitSeconds);
      earnedPoints = Math.round(500 + 500 * ratio);
      player.score += earnedPoints;
    }

    const activePlayersCount = Array.from(room.players.values()).filter((p) => !p.isHost).length;

    return {
      isCorrect,
      correctOptionIndex: currentQuestion.correctOptionIndex,
      earnedPoints,
      totalScore: player.score,
      answeredCount: room.answeredSockets.size,
      totalPlayers: activePlayersCount,
    };
  }

  async advanceQuestion(pinCode: string, requesterSocketId: string) {
    const room = this.getRoomOrThrow(pinCode);
    const requester = room.players.get(requesterSocketId);

    if (!requester || !requester.isHost) {
      throw new ForbiddenException('Tylko organizator (Host) moze zarzadzac przebiegiem pytan');
    }

    const nextIndex = room.currentQuestionIndex + 1;

    if (nextIndex < room.questions.length) {
      room.currentQuestionIndex = nextIndex;
      room.questionStartedAt = Date.now();
      room.answeredSockets.clear();

      return {
        finished: false as const,
        question: this.buildPublicQuestion(room),
      };
    }

    room.status = 'FINISHED';

    const leaderboard: ArenaLeaderboardEntry[] = Array.from(room.players.values())
      .filter((player) => !player.isHost)
      .map((player) => ({
        nickname: player.nickname,
        score: player.score,
        userId: player.userId ?? null,
      }))
      .sort((a, b) => b.score - a.score);

    await this.executeWithRetry(() =>
      this.prisma.$transaction([
        this.prisma.arenaSession.update({
          where: { id: room.sessionId },
          data: { status: 'FINISHED' },
        }),
        ...leaderboard.map((entry) =>
          this.prisma.arenaScore.create({
            data: {
              nickname: entry.nickname,
              score: entry.score,
              userId: entry.userId,
              sessionId: room.sessionId,
            },
          }),
        ),
      ]),
    );

    this.activeRooms.delete(pinCode);

    return {
      finished: true as const,
      leaderboard,
    };
  }

  updateQuestionTimeLimit(
    pinCode: string,
    requesterSocketId: string,
    questionId: string,
    timeLimitSeconds: number,
  ): { questionId: string; timeLimitSeconds: number } {
    const room = this.getRoomOrThrow(pinCode);
    const requester = room.players.get(requesterSocketId);

    if (!requester || !requester.isHost) {
      throw new ForbiddenException('Tylko organizator moze zmieniac czas pytan');
    }

    if (room.status !== 'LOBBY') {
      throw new BadRequestException('Czas mozna zmieniac tylko przed startem gry');
    }

    if (timeLimitSeconds < 5 || timeLimitSeconds > 120) {
      throw new BadRequestException('Czas musi miescic sie w przedziale 5-120 sekund');
    }

    const targetQuestion = room.questions.find((q) => q.id === questionId);
    if (!targetQuestion) {
      throw new NotFoundException('Nie znaleziono pytania w tej sesji Areny');
    }

    targetQuestion.timeLimitSeconds = timeLimitSeconds;

    return { questionId, timeLimitSeconds };
  }

  private async generateUniquePinCode(): Promise<string> {
    for (let attempt = 0; attempt < 15; attempt++) {
      const candidate = Math.floor(100000 + Math.random() * 900000).toString();
      const existing = await this.prisma.arenaSession.findUnique({
        where: { pinCode: candidate },
      });
      if (!existing) {
        return candidate;
      }
    }
    throw new BadRequestException('Nie udalo sie wygenerowac unikalnego kodu PIN');
  }

  private convertFlashcardsToQuestions(
    flashcards: Array<{
      id: string;
      frontText: string;
      backText: string;
      distractors?: string[];
      timeLimitSeconds?: number | null;
    }>,
    defaultTimeLimitSeconds: number,
  ): QuizQuestion[] {
    const allAnswers = flashcards.map((card) => card.backText);

    return flashcards.map((card) => {
      const customDistractors = (card.distractors ?? [])
        .map((item) => item.trim())
        .filter((item) => item.length > 0 && item !== card.backText);

      const distractors =
        customDistractors.length > 0
          ? customDistractors.slice(0, 3)
          : allAnswers
              .filter((answer) => answer !== card.backText)
              .sort(() => Math.random() - 0.5)
              .slice(0, 3);

      const rawOptions = [card.backText, ...distractors];
      const shuffledOptions = rawOptions.sort(() => Math.random() - 0.5);
      const correctOptionIndex = shuffledOptions.indexOf(card.backText);
      const questionTimeLimit = card.timeLimitSeconds ?? defaultTimeLimitSeconds;

      return {
        id: card.id,
        questionText: card.frontText,
        options: shuffledOptions,
        correctOptionIndex,
        timeLimitSeconds: questionTimeLimit,
      };
    });
  }

  private buildPublicQuestion(room: ActiveRoomState): PublicQuizQuestion {
    const question = room.questions[room.currentQuestionIndex];
    return {
      id: question.id,
      questionText: question.questionText,
      options: question.options,
      timeLimitSeconds: question.timeLimitSeconds,
      questionIndex: room.currentQuestionIndex,
      totalQuestions: room.questions.length,
    };
  }

  private getPlayersList(room: ActiveRoomState): ArenaPlayer[] {
    return Array.from(room.players.values()).filter((player) => !player.isHost);
  }

  private getRoomOrThrow(pinCode: string): ActiveRoomState {
    const room = this.activeRooms.get(pinCode);
    if (!room) {
      throw new NotFoundException('Pokoj Areny nie istnieje lub wygasl');
    }
    return room;
  }

  private async executeWithRetry<T>(
    operation: () => Promise<T>,
    maxRetries = 3,
    delayMs = 300,
  ): Promise<T> {
    let lastError: unknown; 

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error: unknown) {
        lastError = error;
        this.logger.warn(
          `Proba ${attempt}/${maxRetries} zakonczona bledem, ponawianie...`,
        );
        if (attempt < maxRetries) {
          await new Promise((resolve) =>
            setTimeout(resolve, delayMs * attempt),
          );
        }
      }
    }

    throw lastError;
  }
}
