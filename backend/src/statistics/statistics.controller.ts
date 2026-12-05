import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { StatisticsService } from './statistics.service';

@ApiTags('Statistics')
@UseGuards(SessionGuard)
@Controller('/statistics')
export class StatisticsController {
  constructor(private readonly service: StatisticsService) {}

  @Get('/overview') overview(@Req() req: AuthenticatedRequest, @Query() q: any) { return this.service.overview(req.userId!, q); }
  @Get('/income') income(@Req() req: AuthenticatedRequest, @Query() q: any) { return this.service.byCategory(req.userId!, q, 'INCOME'); }
  @Get('/expenses') expenses(@Req() req: AuthenticatedRequest, @Query() q: any) { return this.service.byCategory(req.userId!, q, 'EXPENSE'); }
  @Get('/categories') categories(@Req() req: AuthenticatedRequest, @Query('type') type = 'EXPENSE', @Query() q: any) {
    return this.service.byCategory(req.userId!, q, type === 'INCOME' ? 'INCOME' : 'EXPENSE');
  }
  @Get('/evolution') evolution(@Req() req: AuthenticatedRequest, @Query('months') months = '12') {
    return this.service.evolution(req.userId!, Math.min(24, Math.max(1, Number(months))));
  }
}
