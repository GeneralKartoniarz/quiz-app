import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ArenaService } from './arenaService';
import { CreateArenaDto } from './dto/createArenaDto';
import { JwtAuthGuard } from '../auth/guards/jwtAuthGuard';
import { CurrentUser } from '../auth/decorators/currentUserDecorator';


@Controller('arena')
export class ArenaController {
  constructor(private readonly arenaService: ArenaService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  createSession(
    @CurrentUser('id') hostId: string,
    @Body() createArenaDto: CreateArenaDto,
  ) {
    return this.arenaService.createSession(hostId, createArenaDto);
  }

  @Get(':pinCode')
  getSession(@Param('pinCode') pinCode: string) {
    return this.arenaService.getSessionByPin(pinCode);
  }

  @Get(':pinCode/leaderboard')
  getLeaderboard(@Param('pinCode') pinCode: string) {
    return this.arenaService.getLeaderboard(pinCode);
  }
}