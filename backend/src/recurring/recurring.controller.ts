// API récurrents (16.1 Firefly III) : CRUD + déclenchement manuel de la génération.
import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { SessionGuard } from "../common/session.guard";
import type { AuthenticatedRequest } from "../common/session.guard";
import { RecurringService } from "./recurring.service";
import { CreateRecurringDto, UpdateRecurringDto } from "./dto";

@ApiTags("Récurrences")
@UseGuards(SessionGuard)
@Controller("/recurring")
export class RecurringController {
  constructor(private readonly service: RecurringService) {}

  @Get()
  @ApiOperation({ summary: "Liste des règles de récurrence (+ prochaine échéance calculée)" })
  list(@Req() req: AuthenticatedRequest) { return this.service.list(req.userId!); }

  @Post()
  @ApiOperation({ summary: "Créer une récurrence (rattrapage immédiat des échéances échues)" })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateRecurringDto) { return this.service.create(req.userId!, dto); }

  @Patch(":id")
  @ApiOperation({ summary: "Modifier une récurrence (isActive = pause/reprise Firefly III)" })
  update(@Req() req: AuthenticatedRequest, @Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateRecurringDto) { return this.service.update(req.userId!, id, dto); }

  @Delete(":id")
  @ApiOperation({ summary: "Supprimer une règle — transactions déjà générées conservées (recurringSourceId → null)" })
  remove(@Req() req: AuthenticatedRequest, @Param("id", ParseUUIDPipe) id: string) { return this.service.remove(req.userId!, id); }

  @Post("/run")
  @ApiOperation({ summary: "Déclencher manuellement la génération pour toutes les règles actives" })
  run(@Req() req: AuthenticatedRequest) { return this.service.runAll(req.userId!); }
}
