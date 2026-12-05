import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { CategoriesService } from './categories.service';

@ApiTags('Categories')
@UseGuards(SessionGuard)
@Controller('/categories')
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest) { return this.service.list(req.userId!); }

  @Post()
  create(@Req() req: AuthenticatedRequest, @Body() body: any) {
    return this.service.create(req.userId!, body);
  }

  @Patch(':id')
  update(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.service.update(req.userId!, id, body);
  }

  @Delete(':id')
  remove(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(req.userId!, id);
  }
}
