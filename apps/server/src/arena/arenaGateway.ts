import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import type {JoinArenaPayload, SubmitAnswerPayload, UpdateQuestionTimePayload, } from '@quiz-app/shared-types';

import { ArenaService } from './arenaService';

@WebSocketGateway({
  namespace: '/arena',
  cors: {
    origin: ['http://localhost:5173', 'http://localhost:8081'],
    credentials: true,
  },
})
export class ArenaGateway implements OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private readonly arenaService: ArenaService) {}

  handleDisconnect(client: Socket) {
    const result = this.arenaService.removePlayerBySocket(client.id);
    if (result) {
      this.server.to(result.pinCode).emit('lobbyUpdated', {
        players: result.playersList,
      });
    }
  }


  @SubscribeMessage('joinArena')
  async handleJoinArena(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinArenaPayload,
  ) {
    try {
      const { room, player, playersList } = await this.arenaService.joinRoom(
        payload.pinCode,
        client.id,
        payload.nickname,
        payload.userId,
      );

      await client.join(payload.pinCode);

      this.server.to(payload.pinCode).emit('lobbyUpdated', {
        players: playersList,
      });

      return {
        status: 'ok',
        player,
        deckTitle: room.deckTitle,
        players: playersList,
      };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Blad dolaczania do Areny';
      client.emit('arenaError', { message });
      return { status: 'error', message };
    }
  }


  @SubscribeMessage('startArena')
  async handleStartArena(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { pinCode: string },
  ) {
    try {
      const firstQuestion = await this.arenaService.startGame(payload.pinCode, client.id);

      this.server.to(payload.pinCode).emit('questionStarted', firstQuestion);
      return { status: 'ok' };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Nie udalo sie uruchomic Areny';
      client.emit('arenaError', { message });
      return { status: 'error', message };
    }
  }

  @SubscribeMessage('submitAnswer')
  handleSubmitAnswer(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SubmitAnswerPayload,
  ) {
    try {
      const result = this.arenaService.submitAnswer(
        payload.pinCode,
        client.id,
        payload.questionId,
        payload.selectedOptionIndex,
      );

      client.emit('answerResult', {
        isCorrect: result.isCorrect,
        correctOptionIndex: result.correctOptionIndex,
        earnedPoints: result.earnedPoints,
        totalScore: result.totalScore,
      });

      this.server.to(payload.pinCode).emit('roundProgress', {
        answeredCount: result.answeredCount,
        totalPlayers: result.totalPlayers,
      });

      return { status: 'ok' };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Blad przesylania odpowiedzi';
      client.emit('arenaError', { message });
      return { status: 'error', message };
    }
  }

  @SubscribeMessage('nextQuestion')
  async handleNextQuestion(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { pinCode: string },
  ) {
    try {
      const outcome = await this.arenaService.advanceQuestion(payload.pinCode, client.id);

      if (outcome.finished) {
        this.server.to(payload.pinCode).emit('arenaFinished', {
          leaderboard: outcome.leaderboard,
        });
      } else {
        this.server.to(payload.pinCode).emit('questionStarted', outcome.question);
      }

      return { status: 'ok' };
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Blad zmiany pytania';
      client.emit('arenaError', { message });
      return { status: 'error', message };
    }
  }

  @SubscribeMessage('updateQuestionTime')
  handleUpdateQuestionTime(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: UpdateQuestionTimePayload,
  ) {
    try {
      const updated = this.arenaService.updateQuestionTimeLimit(
        payload.pinCode,
        client.id,
        payload.questionId,
        payload.timeLimitSeconds,
      );

      this.server.to(payload.pinCode).emit('questionTimeUpdated', updated);
      return { status: 'ok', ...updated };
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Blad aktualizacji czasu pytania'; 
      client.emit('arenaError', { message });
      return { status: 'error', message };
    }
  }
  
}
