import { Global, Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller.js';
import { TelegramService } from './telegram.service.js';

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [TelegramService],
  exports: [TelegramService],
})
export class NotificationsModule {}
