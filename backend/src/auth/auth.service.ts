import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Admin } from '../admins/admin.entity.js';
import { hashPassword, verifyPassword } from './password.js';

export const TOKEN_TTL = process.env.JWT_EXPIRES_IN || '7d';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Admin) private readonly admins: Repository<Admin>,
    private readonly jwt: JwtService,
  ) {}

  private findWithHash(where: Partial<Admin>) {
    return this.admins
      .createQueryBuilder('a')
      .addSelect('a.passwordHash')
      .where(where)
      .getOne();
  }

  async login(username: string, password: string) {
    const admin = await this.findWithHash({ username: username.trim().toLowerCase() });
    // Same message either way, so nobody can guess which usernames exist.
    if (!admin || !admin.isActive || !(await verifyPassword(password, admin.passwordHash))) {
      throw new UnauthorizedException('Wrong username or password');
    }
    await this.admins.update(admin.id, { lastLoginAt: new Date() });
    const accessToken = await this.jwt.signAsync({ sub: admin.id, role: admin.role });
    const { passwordHash: _, ...safe } = admin;
    return { accessToken, expiresIn: TOKEN_TTL, admin: { ...safe, lastLoginAt: new Date() } };
  }

  async me(id: number) {
    const admin = await this.admins.findOneBy({ id });
    if (!admin) throw new UnauthorizedException();
    return admin;
  }

  async changePassword(id: number, current: string, next: string) {
    const admin = await this.findWithHash({ id });
    if (!admin || !(await verifyPassword(current, admin.passwordHash))) {
      throw new BadRequestException('Current password is wrong');
    }
    await this.admins.update(id, { passwordHash: await hashPassword(next) });
  }
}
