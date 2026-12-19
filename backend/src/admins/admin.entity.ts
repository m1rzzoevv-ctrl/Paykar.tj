import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Column, Entity } from 'typeorm';
import { BaseEntity } from '../common/base.entity.js';

export enum AdminRole {
  /** Everything, including managing other admins. */
  SUPER_ADMIN = 'super_admin',
  /** Products, categories, customers and orders. */
  ADMIN = 'admin',
  /** Orders and stock only. */
  MANAGER = 'manager',
}

@Entity('admins')
export class Admin extends BaseEntity {
  @ApiProperty({ example: 'admin' })
  @Column({ length: 50, unique: true })
  username: string;

  /** scrypt hash, never sent to clients */
  @Column({ length: 200, select: false })
  passwordHash: string;

  @ApiProperty({ example: 'Админи асосӣ' })
  @Column({ length: 120 })
  fullName: string;

  @ApiProperty({ enum: AdminRole, example: AdminRole.ADMIN })
  @Column({ type: 'enum', enum: AdminRole, default: AdminRole.ADMIN })
  role: AdminRole;

  @ApiProperty({ example: true, description: 'Blocked admins cannot sign in' })
  @Column({ default: true })
  isActive: boolean;

  @ApiPropertyOptional({ example: '2026-12-16T10:00:00.000Z', nullable: true })
  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  /** Where new orders are sent (super admins only). Set by connecting the bot, never sent to clients. */
  @Column({ type: 'varchar', length: 32, nullable: true, select: false })
  telegramChatId: string | null;

  /** "@aziz" or the name in Telegram, shown to that admin only */
  @Column({ type: 'varchar', length: 120, nullable: true, select: false })
  telegramName: string | null;
}
