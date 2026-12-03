import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ArenaService } from './arenaService';
import { PrismaService } from '../prisma/prisma.service';

describe('ArenaService', () => {
  let service: ArenaService;
  let prismaMock: {
    deck: { findUnique: ReturnType<typeof vi.fn> };
    arenaSession: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    arenaScore: {
      create: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };

  const sampleFlashcards = [
    { id: 'c1', frontText: 'Stolica Polski', backText: 'Warszawa' },
    { id: 'c2', frontText: 'Stolica Francji', backText: 'Paryż' },
    { id: 'c3', frontText: 'Stolica Niemiec', backText: 'Berlin' },
    { id: 'c4', frontText: 'Stolica Włoch', backText: 'Rzym' },
  ];

  beforeEach(() => {
    prismaMock = {
      deck: {
        findUnique: vi.fn(),
      },
      arenaSession: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(({ data }) =>
          Promise.resolve({
            id: 'session-1',
            status: 'LOBBY',
            createdAt: new Date(),
            ...data,
          }),
        ),
        update: vi.fn().mockResolvedValue({}),
      },
      arenaScore: {
        create: vi.fn().mockResolvedValue({}),
      },
      $transaction: vi.fn().mockResolvedValue([]),
    };

    service = new ArenaService(prismaMock as unknown as PrismaService);
  });

  describe('createSession', () => {
    it('powinien utworzyć pokój z 6-cyfrowym kodem PIN i wygenerować 4 pytania', async () => {
      prismaMock.deck.findUnique.mockResolvedValue({
        id: 'deck-1',
        title: 'Geografia',
        isPublic: true,
        authorId: 'host-user',
        flashcards: sampleFlashcards,
      });

      const result = await service.createSession('host-user', {
        deckId: 'deck-1',
        timeLimitSeconds: 15,
      });

      expect(result.pinCode).toMatch(/^\d{6}$/);
      expect(result.questionCount).toBe(4);
      expect(result.deckTitle).toBe('Geografia');
      expect(prismaMock.arenaSession.create).toHaveBeenCalledTimes(1);
    });

    it('powinien rzucić NotFoundException, gdy talia nie istnieje', async () => {
      prismaMock.deck.findUnique.mockResolvedValue(null);

      await expect(
        service.createSession('host-user', { deckId: 'non-existent' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('powinien rzucić ForbiddenException przy próbie użycia cudzej prywatnej talii', async () => {
      prismaMock.deck.findUnique.mockResolvedValue({
        id: 'deck-private',
        title: 'Prywatna',
        isPublic: false,
        authorId: 'inny-user',
        flashcards: sampleFlashcards,
      });

      await expect(
        service.createSession('host-user', { deckId: 'deck-private' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('powinien rzucić BadRequestException, gdy talia ma mniej niż 2 fiszki', async () => {
      prismaMock.deck.findUnique.mockResolvedValue({
        id: 'deck-small',
        title: 'Za mała talia',
        isPublic: true,
        authorId: 'host-user',
        flashcards: [{ id: 'c1', frontText: 'Pytanie 1', backText: 'Odpowiedź 1' }],
      });

      await expect(
        service.createSession('host-user', { deckId: 'deck-small' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('rozgrywka w pokoju (joinRoom, startGame, submitAnswer, advanceQuestion)', () => {
    let pinCode: string;

    beforeEach(async () => {
      prismaMock.deck.findUnique.mockResolvedValue({
        id: 'deck-1',
        title: 'Geografia',
        isPublic: true,
        authorId: 'host-user',
        flashcards: sampleFlashcards,
      });

      const created = await service.createSession('host-user', {
        deckId: 'deck-1',
        timeLimitSeconds: 20,
      });
      pinCode = created.pinCode;

      await service.joinRoom(pinCode, 'socket-host', 'Organizator', 'host-user');
    });

    it('powinien pozwolić graczowi dołączyć do lobby i odrzucić duplikat pseudonimu', async () => {
      const joined = await service.joinRoom(pinCode, 'socket-p1', 'Janek', 'user-2');
      expect(joined.playersList).toHaveLength(1);
      expect(joined.playersList[0].nickname).toBe('Janek');

      await expect(
        service.joinRoom(pinCode, 'socket-p2', 'janek'),
      ).rejects.toThrow(BadRequestException);
    });

    it('powinien zablokować start gry osobie niebędącej hostem (ForbiddenException)', async () => {
      await service.joinRoom(pinCode, 'socket-p1', 'Janek');

      await expect(
        service.startGame(pinCode, 'socket-p1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('powinien przyznać między 500 a 1000 punktów za poprawną odpowiedź i 0 za błędną', async () => {
      await service.joinRoom(pinCode, 'socket-p1', 'Janek');
      await service.joinRoom(pinCode, 'socket-p2', 'Ania');

      const questionPayload = await service.startGame(pinCode, 'socket-host');
      const currentCard = sampleFlashcards.find((c) => c.frontText === questionPayload.questionText)!;
      const correctIndex = questionPayload.options.indexOf(currentCard.backText);
      const wrongIndex = (correctIndex + 1) % questionPayload.options.length;

      const goodResult = service.submitAnswer(pinCode, 'socket-p1', questionPayload.id, correctIndex);
      expect(goodResult.isCorrect).toBe(true);
      expect(goodResult.earnedPoints).toBeGreaterThanOrEqual(500);
      expect(goodResult.earnedPoints).toBeLessThanOrEqual(1000);

      const badResult = service.submitAnswer(pinCode, 'socket-p2', questionPayload.id, wrongIndex);
      expect(badResult.isCorrect).toBe(false);
      expect(badResult.earnedPoints).toBe(0);
    });
  });
});