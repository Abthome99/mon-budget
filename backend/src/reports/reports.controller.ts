// API rapports (6.8) : JSON + export PDF mensuel.
import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@UseGuards(SessionGuard)
@Controller('/reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('/monthly')
  @ApiOperation({ summary: 'Rapport mensuel (JSON)' })
  monthly(@Req() req: AuthenticatedRequest, @Query('year') year = String(new Date().getFullYear()), @Query('month') month = String(new Date().getMonth() + 1)) {
    return this.service.monthly(req.userId!, Number(year), Math.min(12, Math.max(1, Number(month))));
  }

  @Get('/annual')
  @ApiOperation({ summary: 'Rapport annuel (JSON)' })
  annual(@Req() req: AuthenticatedRequest, @Query('year') year = String(new Date().getFullYear())) {
    return this.service.annual(req.userId!, Number(year));
  }

  @Get('/monthly/pdf')
  @ApiOperation({ summary: 'Rapport mensuel au format PDF' })
  async monthlyPdf(@Req() req: AuthenticatedRequest, @Query('year') year = String(new Date().getFullYear()), @Query('month') month = String(new Date().getMonth() + 1), @Res() res: Response) {
    const report = await this.service.monthly(req.userId!, Number(year), Math.min(12, Math.max(1, Number(month))));
    const pdf = await this.service.generateMonthlyPdf(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="rapport-${report.period}.pdf"`);
    res.send(pdf);
  }
}
