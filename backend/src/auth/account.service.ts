import { BadRequestException, ConflictException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Customer } from '../customers/customer.entity.js';
import { Order } from '../orders/order.entity.js';
import { OrdersService } from '../orders/orders.service.js';
import { PlaceMyOrderDto, RegisterDto, UpdateMeDto } from './account.dto.js';
import type { TokenPayload } from './auth.guard.js';
import { TOKEN_TTL } from './auth.service.js';
import { hashPassword, verifyPassword } from './password.js';

@Injectable()
export class AccountService {
  constructor(
    @InjectRepository(Customer) private readonly customers: Repository<Customer>,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    private readonly ordersService: OrdersService,
    private readonly jwt: JwtService,
  ) {}

  private findWithHash(where: Partial<Customer>) {
    return this.customers.createQueryBuilder('c').addSelect('c.passwordHash').where(where).getOne();
  }

  private async signIn(c: Customer) {
    const payload: TokenPayload = { sub: c.id, typ: 'customer' };
    const accessToken = await this.jwt.signAsync(payload);
    const { passwordHash: _, ...customer } = c;
    return { accessToken, expiresIn: TOKEN_TTL, customer };
  }

  async register({ password, ...dto }: RegisterDto) {
    // A phone already in the shop (with or without an account) cannot be taken over without its password.
    if (await this.customers.existsBy({ phone: dto.phone })) {
      throw new ConflictException('Phone already registered: sign in with POST /account/login');
    }
    const saved = await this.customers.save(this.customers.create({ ...dto, passwordHash: await hashPassword(password) }));
    return this.signIn(saved);
  }

  async login(phone: string, password: string) {
    const c = await this.findWithHash({ phone });
    // Same message either way, so nobody can guess which phones have accounts.
    if (!c?.passwordHash || !(await verifyPassword(password, c.passwordHash))) {
      throw new UnauthorizedException('Wrong phone or password');
    }
    return this.signIn(c);
  }

  async me(id: number) {
    const c = await this.customers.findOneBy({ id });
    if (!c) throw new NotFoundException('Customer not found');
    return c;
  }

  async updateMe(id: number, dto: UpdateMeDto) {
    const c = await this.me(id);
    return this.customers.save(this.customers.merge(c, dto));
  }

  async changePassword(id: number, current: string, next: string) {
    const c = await this.findWithHash({ id });
    if (!c?.passwordHash || !(await verifyPassword(current, c.passwordHash))) {
      throw new BadRequestException('Current password is wrong');
    }
    await this.customers.update(id, { passwordHash: await hashPassword(next) });
  }

  myOrders(id: number) {
    return this.orders.find({ where: { customerId: id }, relations: { items: true }, order: { id: 'DESC' } });
  }

  placeOrder(id: number, dto: PlaceMyOrderDto) {
    return this.ordersService.create({ ...dto, customerId: id });
  }
}
