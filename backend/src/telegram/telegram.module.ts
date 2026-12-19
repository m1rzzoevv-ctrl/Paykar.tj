import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Admin } from '../admins/admin.entity.js';
import { TelegramClient } from './telegram.client.js';
import { TelegramController } from './telegram.controller.js';
import { TelegramService } from './telegram.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Admin])],
  controllers: [TelegramController],
  providers: [TelegramClient, TelegramService],
  exports: [TelegramService],
})
export class TelegramModule {}
