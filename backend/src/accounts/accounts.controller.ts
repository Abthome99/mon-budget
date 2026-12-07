// Contrôleur comptes : CRUD, solde, archivage et transferts internes.
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { AccountsService } from './accounts.service';
import { TransfersService } from './transfers.service';
import { CreateAccountDto, CreateTransferDto, UpdateAccountDto } from './dto';

@ApiTags('Accounts')
@UseGuards(SessionGuard)
@Controller('/accounts')
export class AccountsController {
  constructor(
    private readonly service: AccountsService,
    private readonly transfers: TransfersService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Liste des comptes' })
  list(@Req() req: AuthenticatedRequest) { return this.service.list(req.userId!); }

  @Post()
  @ApiOperation({ summary: 'Créer un compte' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateAccountDto) {
    return this.service.create(req.userId!, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Détail d\u2019un compte' })
  get(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getOwned(req.userId!, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Modifier un compte' })
  update(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAccountDto) {
    return this.service.update(req.userId!, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Archiver un compte (préserve l\u2019historique)' })
  archive(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.archive(req.userId!, id);
  }

  @Post(':id/restore')
  @ApiOperation({ summary: 'Restaurer un compte archivé' })
  restore(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.restore(req.userId!, id);
  }

  @Get(':id/balance')
  @ApiOperation({ summary: 'Consulter le solde' })
  balance(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.balance(req.userId!, id);
  }

  // RG-004 : un transfert débite la source et crédite la destination, en une transaction atomique.
  @Post('/transfers')
  @ApiOperation({ summary: 'Effectuer un transfert entre comptes' })
  transfer(@Req() req: AuthenticatedRequest, @Body() dto: CreateTransferDto) {
    return this.transfers.transfer(req.userId!, dto);
  }
}
