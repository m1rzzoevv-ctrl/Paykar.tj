import { Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AdminRole } from '../admins/admin.entity.js';
import { AdminOnly, type AuthAdmin, CurrentAdmin } from '../auth/auth.decorators.js';
import { TelegramLinkDto, TelegramStatusDto } from './telegram.dto.js';
import { TelegramService } from './telegram.service.js';

@ApiTags('Admin: telegram')
@AdminOnly(AdminRole.SUPER_ADMIN)
@Controller('admin/telegram')
export class TelegramController {
  constructor(private readonly service: TelegramService) {}

  @Get()
  @ApiOperation({ summary: 'Do new orders come to my Telegram?' })
  @ApiOkResponse({ type: TelegramStatusDto })
  status(@CurrentAdmin() me: AuthAdmin) {
    return this.service.status(me.id);
  }

  @Post('link')
  @ApiOperation({
    summary: 'Connect my Telegram',
    description: 'Returns a one-time link to the bot. Open it and press Start within 10 minutes, then ask for the status again.',
  })
  @ApiCreatedResponse({ type: TelegramLinkDto })
  @ApiBadGatewayResponse({ description: 'Telegram does not answer, or does not accept the token' })
  @ApiServiceUnavailableResponse({ description: 'The server has no TELEGRAM_BOT_TOKEN' })
  link(@CurrentAdmin() me: AuthAdmin) {
    return this.service.createLink(me.id);
  }

  @Post('test')
  @HttpCode(204)
  @ApiOperation({ summary: 'Send me a test message' })
  @ApiNoContentResponse()
  @ApiBadGatewayResponse({ description: 'Telegram does not answer' })
  @ApiConflictResponse({ description: 'Telegram is not connected, or the bot is blocked there' })
  test(@CurrentAdmin() me: AuthAdmin) {
    return this.service.sendTest(me.id);
  }

  @Delete()
  @HttpCode(204)
  @ApiOperation({ summary: 'Stop sending new orders to my Telegram' })
  @ApiNoContentResponse()
  disconnect(@CurrentAdmin() me: AuthAdmin) {
    return this.service.disconnect(me.id);
  }
}
