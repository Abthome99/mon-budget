import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { BudgetsService } from './budgets.service';

@ApiTags('Budgets')
@UseGuards(SessionGuard)
@Controller('/budgets')
export class BudgetsController {
  constructor(private readonly service: BudgetsService) {}

  @Get() list(@Req() req: AuthenticatedRequest) { return this.service.list(req.userId!); }
  @Post() create(@Req() req: AuthenticatedRequest, @Body() body: any) { return this.service.create(req.userId!, body); }
  @Patch(':id') update(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: any) { return this.service.update(req.userId!, id, body); }
  @Delete(':id') remove(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.service.remove(req.userId!, id); }
  @Get('/overview') overview(@Req() req: AuthenticatedRequest) { return this.service.overview(req.userId!); }
}
