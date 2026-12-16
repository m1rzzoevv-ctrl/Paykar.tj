import { Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Order } from './order.entity.js';
import { OrdersService } from './orders.service.js';
import { AdminOnly, Public } from '../auth/auth.decorators.js';
import { AdminRole } from '../admins/admin.entity.js';
import { CreateOrderDto, OrderListDto, OrderQueryDto, UpdateOrderDto, UpdateOrderStatusDto } from './orders.dto.js';

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly service: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Place an order', description: 'Checks stock, takes items from stock and counts the total.' })
  @ApiCreatedResponse({ type: Order })
  @ApiBadRequestResponse({ description: 'Validation failed, unknown customer or product' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  @Public()
  create(@Body() dto: CreateOrderDto) {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List orders' })
  @ApiOkResponse({ type: OrderListDto })
  @AdminOnly(AdminRole.ADMIN, AdminRole.MANAGER)
  findAll(@Query() q: OrderQueryDto) {
    return this.service.findAll(q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an order with its items' })
  @ApiOkResponse({ type: Order })
  @ApiNotFoundResponse()
  @AdminOnly(AdminRole.ADMIN, AdminRole.MANAGER)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Change address or note (new orders only)' })
  @ApiOkResponse({ type: Order })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Order is no longer new' })
  @AdminOnly(AdminRole.ADMIN, AdminRole.MANAGER)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOrderDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Change order status',
    description: 'new → confirmed → delivering → delivered. Cancelling returns the items to stock.',
  })
  @ApiOkResponse({ type: Order })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'This status change is not allowed' })
  @AdminOnly(AdminRole.ADMIN, AdminRole.MANAGER)
  updateStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOrderStatusDto) {
    return this.service.updateStatus(id, dto.status);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an order (new or cancelled only)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Order is already being processed' })
  @AdminOnly(AdminRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
