import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { toPage } from '../common/pagination.js';
import { Order } from '../orders/order.entity.js';
import { Customer } from './customer.entity.js';
import { CreateCustomerDto, CustomerQueryDto, UpdateCustomerDto } from './customers.dto.js';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer) private readonly repo: Repository<Customer>,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
  ) {}

  create(dto: CreateCustomerDto) {
    return this.repo.save(this.repo.create(dto));
  }

  async findAll(q: CustomerQueryDto) {
    const qb = this.repo.createQueryBuilder('c');
    if (q.search) {
      qb.where('(c.fullName ILIKE :s OR c.phone ILIKE :s OR c.email ILIKE :s)', { s: `%${q.search}%` });
    }
    const [rows, total] = await qb
      .orderBy('c.id', 'DESC')
      .skip((q.page - 1) * q.limit)
      .take(q.limit)
      .getManyAndCount();
    return toPage(rows, total, q);
  }

  async findOne(id: number) {
    const customer = await this.repo.findOneBy({ id });
    if (!customer) throw new NotFoundException(`Customer ${id} not found`);
    return customer;
  }

  async findOrders(id: number) {
    await this.findOne(id);
    return this.orders.find({
      where: { customerId: id },
      relations: { items: true },
      order: { id: 'DESC' },
    });
  }

  async update(id: number, dto: UpdateCustomerDto) {
    const customer = await this.findOne(id);
    return this.repo.save(this.repo.merge(customer, dto));
  }

  async remove(id: number) {
    const customer = await this.findOne(id);
    const count = await this.orders.countBy({ customerId: id });
    if (count > 0) {
      throw new ConflictException(`Customer has ${count} orders and cannot be deleted`);
    }
    await this.repo.remove(customer);
  }
}
