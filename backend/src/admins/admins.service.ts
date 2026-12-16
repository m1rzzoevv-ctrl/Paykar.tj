import { BadRequestException, Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { hashPassword } from '../auth/password.js';
import { PaginationQueryDto, toPage } from '../common/pagination.js';
import { Admin, AdminRole } from './admin.entity.js';
import { CreateAdminDto, UpdateAdminDto } from './admins.dto.js';

@Injectable()
export class AdminsService implements OnApplicationBootstrap {
  private readonly log = new Logger('Admins');

  constructor(@InjectRepository(Admin) private readonly repo: Repository<Admin>) {}

  /** Creates the first super admin when the table is empty. */
  async onApplicationBootstrap() {
    if ((await this.repo.count()) > 0) return;
    const username = (process.env.ADMIN_USERNAME || 'admin').trim().toLowerCase();
    let password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 8) {
      password = randomBytes(9).toString('base64url');
      this.log.warn(
        `ADMIN_PASSWORD not set. Created super admin "${username}" with password: ${password}  (change it after signing in)`,
      );
    } else {
      this.log.log(`Created super admin "${username}" from ADMIN_USERNAME / ADMIN_PASSWORD`);
    }
    await this.repo.save(
      this.repo.create({
        username,
        passwordHash: await hashPassword(password),
        fullName: 'Super admin',
        role: AdminRole.SUPER_ADMIN,
      }),
    );
  }

  async create(dto: CreateAdminDto) {
    const { password, ...rest } = dto;
    const saved = await this.repo.save(this.repo.create({ ...rest, passwordHash: await hashPassword(password) }));
    return this.findOne(saved.id);
  }

  async findAll(q: PaginationQueryDto) {
    const [rows, total] = await this.repo.findAndCount({
      order: { id: 'ASC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return toPage(rows, total, q);
  }

  async findOne(id: number) {
    const admin = await this.repo.findOneBy({ id });
    if (!admin) throw new NotFoundException(`Admin ${id} not found`);
    return admin;
  }

  async update(id: number, dto: UpdateAdminDto, actorId: number) {
    const admin = await this.findOne(id);
    if (id === actorId && (dto.isActive === false || (dto.role && dto.role !== admin.role))) {
      throw new BadRequestException('You cannot block yourself or change your own role');
    }
    const losesSuper =
      admin.role === AdminRole.SUPER_ADMIN &&
      ((dto.role && dto.role !== AdminRole.SUPER_ADMIN) || dto.isActive === false);
    if (losesSuper) await this.assertNotLastSuperAdmin();

    const { password, ...rest } = dto;
    Object.assign(admin, rest);
    if (password) Object.assign(admin, { passwordHash: await hashPassword(password) });
    await this.repo.save(admin);
    return this.findOne(id);
  }

  async remove(id: number, actorId: number) {
    if (id === actorId) throw new BadRequestException('You cannot delete yourself');
    const admin = await this.findOne(id);
    if (admin.role === AdminRole.SUPER_ADMIN) await this.assertNotLastSuperAdmin();
    await this.repo.remove(admin);
  }

  private async assertNotLastSuperAdmin() {
    const count = await this.repo.countBy({ role: AdminRole.SUPER_ADMIN, isActive: true });
    if (count <= 1) throw new BadRequestException('There must be at least one active super admin');
  }
}
