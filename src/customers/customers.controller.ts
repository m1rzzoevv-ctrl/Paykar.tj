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
import { Order } from '../orders/order.entity.js';
import { Customer } from './customer.entity.js';
import { CustomersService } from './customers.service.js';
import { AdminOnly, Public } from '../auth/auth.decorators.js';
import { AdminRole } from '../admins/admin.entity.js';
import { CreateCustomerDto, CustomerListDto, CustomerQueryDto, UpdateCustomerDto } from './customers.dto.js';

@ApiTags('Customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly service: CustomersService) {}

  @Post()
  @ApiOperation({ summary: 'Register a customer' })
  @ApiCreatedResponse({ type: Customer })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'Phone already registered' })
  @Public()
  create(@Body() dto: CreateCustomerDto) {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List customers' })
  @ApiOkResponse({ type: CustomerListDto })
  @AdminOnly(AdminRole.ADMIN, AdminRole.MANAGER)
  findAll(@Query() q: CustomerQueryDto) {
    return this.service.findAll(q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a customer' })
  @ApiOkResponse({ type: Customer })
  @ApiNotFoundResponse()
  @AdminOnly(AdminRole.ADMIN, AdminRole.MANAGER)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Get(':id/orders')
  @ApiOperation({ summary: "List one customer's orders" })
  @ApiOkResponse({ type: [Order] })
  @ApiNotFoundResponse()
  @AdminOnly(AdminRole.ADMIN, AdminRole.MANAGER)
  findOrders(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOrders(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a customer' })
  @ApiOkResponse({ type: Customer })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Phone already registered' })
  @AdminOnly(AdminRole.ADMIN)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCustomerDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a customer (only when they have no orders)' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'Customer has orders' })
  @AdminOnly(AdminRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
