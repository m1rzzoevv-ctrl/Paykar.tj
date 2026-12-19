import { ApiProperty } from '@nestjs/swagger';

export class TelegramStatusDto {
  @ApiProperty({ example: true, description: 'The server has a bot token' })
  configured: boolean;

  @ApiProperty({ example: true, description: 'New orders are sent to my Telegram' })
  connected: boolean;

  @ApiProperty({ type: String, example: '@aziz', nullable: true, description: 'My connected Telegram account' })
  account: string | null;
}

export class TelegramLinkDto {
  @ApiProperty({
    example: 'https://t.me/paykartj_bot?start=3fKx0vQ2',
    description: 'Open it in Telegram and press Start. Works once.',
  })
  url: string;

  @ApiProperty({ example: '2026-12-16T10:10:00.000Z' })
  expiresAt: Date;
}
