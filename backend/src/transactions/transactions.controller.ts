// API transactions (6.3) : liste filtrée paginée, CRUD et export CSV exploitable (REC-10).
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto, QueryTransactionsDto, UpdateTransactionDto } from './dto';

@ApiTags('Transactions')
@UseGuards(SessionGuard)
@Controller('/transactions')
export class TransactionsController {
  constructor(private readonly service: TransactionsService) {}

  @Get()
  @ApiOperation({ summary: 'Liste des transactions avec filtres (startDate, endDate, accountId, categoryId, type, search, page, limit)' })
  list(@Req() req: AuthenticatedRequest, @Query() q: QueryTransactionsDto) {
    return this.service.list(req.userId!, q);
  }

  @Post()
  @ApiOperation({ summary: 'Ajouter une transaction (TR-01)' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateTransactionDto) {
    return this.service.create(req.userId!, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Modifier une transaction (TR-02)' })
  update(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTransactionDto) {
    return this.service.update(req.userId!, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Supprimer une transaction (TR-03) - RG-009 recalcul' })
  remove(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(req.userId!, id);
  }

  @Get('/export')
  @ApiOperation({ summary: 'Exporter les transactions au format CSV' })
  async exportCsv(@Req() req: AuthenticatedRequest, @Query() q: QueryTransactionsDto, @Res() res: Response) {
    const data = await this.service.list(req.userId!, { ...q, limit: '5000', page: '1' });
    const header = 'date;type;categorie;compte;montant;description;source;statut\n';
    const lines = data.items.map((t) => {
      const date = t.transactionDate.toISOString().slice(0, 10);
      const cat = t.category?.name ?? '';
      const acc = (t as any).account?.name ?? '';
      const amount = Number(t.amount).toFixed(2).replace('.', ',');
      const desc = (t.description ?? '').replace(/;/g, ' ').replace(/\n/g, ' ');
      return `${date};${t.type};${cat};${acc};${amount};${desc};${t.source};${t.status}`;
    });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
    res.send('\uFEFF' + header + lines.join('\n')); // BOM pour Excel français
  }
}
