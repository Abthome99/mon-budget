import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { SavingsService } from './savings.service';

@ApiTags('Savings')
@UseGuards(SessionGuard)
@Controller('/savings-goals')
export class SavingsController {
  constructor(private readonly service: SavingsService) {}

  @Get() list(@Req() req: AuthenticatedRequest) { return this.service.list(req.userId!); }

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() dto: any) { return this.service.create(req.userId!, dto); }

  @Patch(':id')
  update(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.update(req.userId!, id, dto);
  }

  @Delete(':id') // archivage (RG-012 : pas de perte d'historique)
  archive(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.archive(req.userId!, id);
  }

  @Post(':id/contributions')
  contribute(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: any) {
    return this.service.addContribution(req.userId!, id, dto);
  }

  @Delete(':id/contributions/:cid') // suppression d'une contribution (CRUD complet)
  removeContribution(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Param('cid', ParseUUIDPipe) cid: string) {
    return this.service.removeContribution(req.userId!, id, cid);
  }

  @Get(':id/progress')
  progress(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.progress(req.userId!, id);
  }
}
