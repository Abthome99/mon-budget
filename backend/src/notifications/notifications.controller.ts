import { Controller, Get, Param, ParseUUIDPipe, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@UseGuards(SessionGuard)
@Controller('/notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get() list(@Req() req: AuthenticatedRequest, @Query('unreadOnly') unreadOnly = 'false') {
    return this.service.list(req.userId!, unreadOnly === 'true');
  }

  @Patch(':id/read') markRead(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.markRead(req.userId!, id);
  }
}
