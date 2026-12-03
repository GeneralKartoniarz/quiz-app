import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { ArenaController } from '../src/arena/arenaController';
import { ArenaService } from '../src/arena/arenaService';
import { PrismaService } from '../src/prisma/prisma.service';
import { JwtAuthGuard } from '../src/auth/guards/jwtAuthGuard';

describe('Arena REST API (Integration - Supertest)', () => {
  let app: INestApplication;

  const prismaMock = {
    deck: {
      findUnique: vi.fn().mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Testowa Talia',
        isPublic: true,
        authorId: 'test-user-id',
        flashcards: [
          { id: '1', frontText: 'Pytanie 1', backText: 'Odpowiedź 1' },
          { id: '2', frontText: 'Pytanie 2', backText: 'Odpowiedź 2' },
        ],
      }),
    },
    arenaSession: {
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'session-123',
          status: 'LOBBY',
          createdAt: new Date(),
          ...data,
        }),
      ),
      update: vi.fn().mockResolvedValue({}),
    },
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [ArenaController],
      providers: [
        ArenaService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: any) => {
          const req = context.switchToHttp().getRequest();
          req.user = { userId: 'test-user-id', email: 'test@quizinger.pl' };
          return true;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /arena -> powinien utworzyć pokój i zwrócić 6-cyfrowy PIN (201 Created)', async () => {
    const response = await request(app.getHttpServer())
      .post('/arena')
      .send({
        deckId: '11111111-1111-4111-8111-111111111111',
        timeLimitSeconds: 15,
      })
      .expect(201);

    expect(response.body.pinCode).toMatch(/^\d{6}$/);
    expect(response.body.questionCount).toBe(2);
  });

  it('POST /arena -> powinien odrzucić niepoprawne UUID talii z kodem 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/arena')
      .send({ deckId: 'niepoprawne-uuid' })
      .expect(400);
  });

  it('GET /arena/:pinCode -> powinien zwrócić 404 Not Found dla nieistniejącego pokoju', async () => {
    await request(app.getHttpServer())
      .get('/arena/000000')
      .expect(404);
  });

  it('GET /arena/:pinCode/leaderboard -> powinien zwrócić posortowany ranking graczy (200 OK)', async () => {
    prismaMock.arenaSession.findUnique.mockResolvedValueOnce({
      id: 'session-123',
      pinCode: '654321',
      status: 'FINISHED',
      scores: [
        { nickname: 'Mistrz', score: 1850, userId: null },
      ],
    });

    const response = await request(app.getHttpServer())
      .get('/arena/654321/leaderboard')
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body[0].nickname).toBe('Mistrz');
    expect(response.body[0].score).toBe(1850);
  });
});