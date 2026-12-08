// API des enveloppes Kakeibo (spec §A) — toutes les routes protégées par la session.
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { EnvelopesService } from './envelopes.service';
import { CreateEnvelopeDto, TransferEnvelopeDto, UpdateEnvelopeDto } from './dto';

@ApiTags('Enveloppes')
@UseGuards(SessionGuard)
@Controller('/envelopes')
export class EnvelopesController {
  constructor(private readonly service: EnvelopesService) {}

  @Get()
  @ApiQuery({ name: 'archived', required: false, description: "1 = liste uniquement les enveloppes archivées (pour restauration)", type: String })
  @ApiOperation({ summary: "Liste des enveloppes avec état calculé (dotation, report, consommé, disponible)" })
  list(@Req() req: AuthenticatedRequest, @Query('archived') archived?: string) {
    return this.service.list(req.userId!, archived === '1' || archived === 'true');
  }

  @Post()
  @ApiOperation({ summary: 'Créer une enveloppe (§A : nom, icône, couleur, période, montant, report)' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateEnvelopeDto) { return this.service.create(req.userId!, dto); }

  @Get(':id')
  @ApiOperation({ summary: 'Détail + historique des mouvements (transactions affectées et transferts)' })
  movements(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.service.movements(req.userId!, id); }

  @Patch(':id')
  @ApiOperation({ summary: 'Modifier une enveloppe' })
  update(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEnvelopeDto) {
    return this.service.update(req.userId!, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Archiver une enveloppe (historique conservé)' })
  archive(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.service.archive(req.userId!, id); }

  @Post(':id/restore')
  @ApiOperation({ summary: 'Restaurer une enveloppe archivée' })
  restore(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.service.restore(req.userId!, id); }

  @Post('/transfers')
  @ApiOperation({ summary: 'Transférer un montant entre deux enveloppes (débite la source, crédite la destination)' })
  transfer(@Req() req: AuthenticatedRequest, @Body() dto: TransferEnvelopeDto) { return this.service.transfer(req.userId!, dto); }
}
