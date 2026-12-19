import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, FindOptionsWhere, In, Repository } from 'typeorm';
import { toPage } from '../common/pagination.js';
import { Customer } from '../customers/customer.entity.js';
import { Product } from '../products/product.entity.js';
import { TelegramService } from '../telegram/telegram.service.js';
import { OrderItem } from './order-item.entity.js';
import { Order, OrderStatus } from './order.entity.js';
import { canMove, mergeItems, NEXT_STATUS } from './order-status.js';
import { CreateOrderDto, OrderQueryDto, UpdateOrderDto } from './orders.dto.js';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly repo: Repository<Order>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly telegram: TelegramService,
  ) {}

  /** Creates the order and takes the items from stock, all in one transaction. Then tells the super admins. */
  async create(dto: CreateOrderDto) {
    const id = await this.dataSource.transaction(async (em) => {
      const customer = await em.findOneBy(Customer, { id: dto.customerId });
      if (!customer) throw new BadRequestException(`Customer ${dto.customerId} does not exist`);

      const address = dto.deliveryAddress?.trim() || customer.address;
      if (!address) throw new BadRequestException('deliveryAddress is required (customer has no saved address)');

      const wanted = mergeItems(dto.items);
      const products = await em.find(Product, {
        where: { id: In([...wanted.keys()]) },
        lock: { mode: 'pessimistic_write' },
      });
      const byId = new Map(products.map((p) => [p.id, p]));

      const items: Partial<OrderItem>[] = [];
      let total = 0;
      for (const [productId, quantity] of wanted) {
        const p = byId.get(productId);
        if (!p || !p.isActive) throw new BadRequestException(`Product ${productId} is not available`);
        if (p.stock < quantity) {
          throw new ConflictException(`Not enough "${p.name}": ${p.stock} left, ${quantity} wanted`);
        }
        p.stock -= quantity;
        const lineTotal = p.price * quantity;
        total += lineTotal;
        items.push({ productId, productName: p.name, price: p.price, quantity, lineTotal });
      }
      await em.save(Product, products);

      const order = em.create(Order, {
        customerId: customer.id,
        deliveryAddress: address,
        note: dto.note ?? null,
        total,
        status: OrderStatus.NEW,
        items: items as OrderItem[],
      });
      return (await em.save(order)).id;
    });
    const order = await this.findOne(id);
    this.telegram.orderPlaced(order);
    return order;
  }

  async findAll(q: OrderQueryDto) {
    const where: FindOptionsWhere<Order> = {};
    if (q.status) where.status = q.status;
    if (q.customerId) where.customerId = q.customerId;
    const [rows, total] = await this.repo.findAndCount({
      where,
      relations: { items: true, customer: true },
      order: { id: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return toPage(rows, total, q);
  }

  async findOne(id: number) {
    const order = await this.repo.findOne({
      where: { id },
      relations: { items: true, customer: true },
      order: { items: { id: 'ASC' } },
    });
    if (!order) throw new NotFoundException(`Order ${id} not found`);
    return order;
  }

  async update(id: number, dto: UpdateOrderDto) {
    const order = await this.findOne(id);
    if (order.status !== OrderStatus.NEW) {
      throw new ConflictException('Only new orders can be changed');
    }
    if (dto.deliveryAddress !== undefined) order.deliveryAddress = dto.deliveryAddress;
    if (dto.note !== undefined) order.note = dto.note;
    await this.repo.save(order);
    return this.findOne(id);
  }

  async updateStatus(id: number, status: OrderStatus) {
    await this.dataSource.transaction(async (em) => {
      const order = await em.findOne(Order, {
        where: { id },
        relations: { items: true },
        lock: { mode: 'pessimistic_write', tables: ['orders'] },
      });
      if (!order) throw new NotFoundException(`Order ${id} not found`);
      if (order.status === status) return;
      if (!canMove(order.status, status)) {
        const allowed = NEXT_STATUS[order.status];
        throw new ConflictException(
          `Cannot move from "${order.status}" to "${status}". Allowed: ${allowed.join(', ') || 'none'}`,
        );
      }
      if (status === OrderStatus.CANCELLED) await this.returnStock(em, order.items);
      await em.update(Order, id, { status });
    });
    return this.findOne(id);
  }

  /** Deletes a new or cancelled order. A new order gives its items back to stock. */
  async remove(id: number) {
    await this.dataSource.transaction(async (em) => {
      const order = await em.findOne(Order, { where: { id }, relations: { items: true } });
      if (!order) throw new NotFoundException(`Order ${id} not found`);
      if (order.status !== OrderStatus.NEW && order.status !== OrderStatus.CANCELLED) {
        throw new ConflictException('Only new or cancelled orders can be deleted');
      }
      if (order.status === OrderStatus.NEW) await this.returnStock(em, order.items);
      await em.remove(order);
    });
  }

  private async returnStock(em: EntityManager, items: OrderItem[]) {
    for (const item of items) {
      if (item.productId) await em.increment(Product, { id: item.productId }, 'stock', item.quantity);
    }
  }
}
