import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminRole } from '../admins/admin.entity.js';
import { AdminOnly } from '../auth/auth.decorators.js';
import { TelegramService } from './telegram.service.js';

@ApiTags('Admin: notifications')
@AdminOnly(AdminRole.ADMIN)
@Controller('admin/notifications/telegram')
export class NotificationsController {
  constructor(private readonly telegram: TelegramService) {}

  @Get()
  @ApiOperation({
    summary: 'Telegram set-up: is it on, and which chats wrote to the bot',
    description:
      'Write any message to the bot (or add it to a group) and call this: `chats` shows the ids to put in TELEGRAM_CHAT_IDS.',
  })
  @ApiOkResponse({
    schema: { example: { configured: true, chatIds: ['123456789'], chats: [{ id: 123456789, type: 'private', name: 'Ali' }] } },
  })
  async status() {
    let chats: unknown[] = [];
    let error: string | undefined;
    try {
      chats = await this.telegram.recentChats();
    } catch (e) {
      error = (e as Error).message;
    }
    return { configured: this.telegram.configured, chatIds: this.telegram.chatIds, chats, error };
  }

  @Post('test')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send a test message to the admin chats' })
  @ApiOkResponse({ schema: { example: { sent: 1, errors: [] } } })
  test() {
    return this.telegram.send('✅ Korzinka: огоҳиҳои фармоиш ба ин чат меоянд.');
  }
}
