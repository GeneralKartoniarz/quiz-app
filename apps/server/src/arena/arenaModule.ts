import { Module } from '@nestjs/common';
import { ArenaController } from './arenaController';
import { ArenaService } from './arenaService';
import { ArenaGateway } from './arenaGateway';

@Module({
  controllers: [ArenaController],
  providers: [ArenaService, ArenaGateway],
  exports: [ArenaService],
})
export class ArenaModule {}