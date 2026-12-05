// API d'import bancaire (6.6) - multipart pour l'upload, JSON pour la suite.
import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { ImportsService } from './imports.service';

@ApiTags('Imports')
@UseGuards(SessionGuard)
@Controller('/imports')
export class ImportsController {
  constructor(private readonly service: ImportsService) {}

  @Post('/upload')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Envoyer un relevé CSV/XLSX et obtenir la prévisualisation' })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  upload(@Req() req: AuthenticatedRequest, @Body('accountId') accountId: string, @UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Aucun fichier fourni.');
    if (!accountId) throw new BadRequestException('accountId manquant : choisissez le compte cible.');
    return this.service.upload(req.userId!, accountId, file.originalname ?? 'import.csv', file.buffer);
  }

  @Post(':id/mapping')
  @ApiOperation({ summary: 'Définir la correspondance colonnes → champs' })
  mapping(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: { mapping: Record<string, number> }) {
    return this.service.saveMapping(req.userId!, id, body.mapping);
  }

  @Get(':id/duplicates')
  @ApiOperation({ summary: 'Lister les doublons potentiels du lot' })
  duplicates(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.duplicates(req.userId!, id);
  }

  @Post(':id/confirm')
  @ApiOperation({ summary: 'Confirmer l’import des opérations sélectionnées (atomique)' })
  confirm(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: { selectedIndexes?: number[] } | { indexes?: number[] }) {
    const indexes = ((body as any).selectedIndexes ?? (body as any).indexes ?? []) as number[];
    return this.service.confirmImport(req.userId!, id, indexes);
  }

  @Get()
  @ApiOperation({ summary: 'Historique des importations' })
  history(@Req() req: AuthenticatedRequest) { return this.service.history(req.userId!); }

  @Get(':id')
  @ApiOperation({ summary: 'Détails d’un import' })
  getBatch(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getBatch(req.userId!, id);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Annuler un lot éligible (transactions non modifiées)' })
  cancel(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.cancelBatch(req.userId!, id);
  }
}
