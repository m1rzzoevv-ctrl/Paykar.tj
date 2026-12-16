import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../auth/auth.decorators.js';
import { DashboardDto, DashboardQueryDto } from './dashboard.dto.js';
import { DashboardService } from './dashboard.service.js';

@ApiTags('Admin: dashboard')
@AdminOnly()
@Controller('admin/dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get()
  @ApiOperation({
    summary: 'Shop numbers for the admin home page',
    description: 'Totals, revenue, orders by status, daily sales, top products, low stock, latest orders.',
  })
  @ApiOkResponse({ type: DashboardDto })
  get(@Query() q: DashboardQueryDto) {
    return this.service.get(q.days, q.lowStock);
  }
}
