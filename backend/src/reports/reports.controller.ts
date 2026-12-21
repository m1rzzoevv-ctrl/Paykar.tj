import { Controller, Get, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminOnly } from '../auth/auth.decorators.js';
import { SalesReportDto, SalesReportQueryDto } from './reports.dto.js';
import { ReportsService } from './reports.service.js';

@ApiTags('Admin: reports')
@AdminOnly()
@Controller('admin/reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('sales')
  @ApiOperation({
    summary: 'Every sale of a period',
    description:
      'Counts every order placed between from and to (shop days, both included): totals, each day, ' +
      'each product, each category, and the list of orders. Cancelled orders are listed, not counted.',
  })
  @ApiOkResponse({ type: SalesReportDto })
  @ApiBadRequestResponse({ description: 'Not a day, from after to, or more than 366 days' })
  sales(@Query() q: SalesReportQueryDto) {
    return this.service.sales(q.from, q.to);
  }
}
