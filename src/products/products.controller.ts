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
import { Product } from './product.entity.js';
import { ProductsService } from './products.service.js';
import {
  CreateProductDto,
  ProductListDto,
  ProductQueryDto,
  StockChangeDto,
  UpdateProductDto,
} from './products.dto.js';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly service: ProductsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a product' })
  @ApiCreatedResponse({ type: Product })
  @ApiBadRequestResponse({ description: 'Validation failed or category does not exist' })
  @ApiConflictResponse({ description: 'SKU already exists' })
  create(@Body() dto: CreateProductDto) {
    return this.service.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List products with search, filters, sorting and pages' })
  @ApiOkResponse({ type: ProductListDto })
  findAll(@Query() q: ProductQueryDto) {
    return this.service.findAll(q);
  }

  @Get('sku/:sku')
  @ApiOperation({ summary: 'Get a product by SKU' })
  @ApiOkResponse({ type: Product })
  @ApiNotFoundResponse()
  findBySku(@Param('sku') sku: string) {
    return this.service.findBySku(sku);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a product by id' })
  @ApiOkResponse({ type: Product })
  @ApiNotFoundResponse()
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a product' })
  @ApiOkResponse({ type: Product })
  @ApiNotFoundResponse()
  @ApiBadRequestResponse()
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.service.update(id, dto);
  }

  @Patch(':id/stock')
  @ApiOperation({ summary: 'Add to or take from stock' })
  @ApiOkResponse({ type: Product })
  @ApiNotFoundResponse()
  @ApiBadRequestResponse({ description: 'Stock would go below 0' })
  changeStock(@Param('id', ParseIntPipe) id: number, @Body() dto: StockChangeDto) {
    return this.service.changeStock(id, dto.delta);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a product' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
