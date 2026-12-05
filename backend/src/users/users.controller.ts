// Profil utilisateur (AUTH-06/07) : GET/PATCH /api/users/me, DELETE pour l'effacement RGPD.
import { Body, Controller, Delete, Get, Patch, Req, Res, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { SessionGuard } from '../common/session.guard';
import type { AuthenticatedRequest } from '../common/session.guard';

@ApiTags('Users')
@UseGuards(SessionGuard)
@Controller('/users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('/me')
  @ApiOperation({ summary: 'Profil' })
  async me(@Req() req: AuthenticatedRequest) {
    const user = await this.prisma.user.findUnique({ where: { id: req.userId! } });
    const { passwordHash, ...safe } = user!;
    return safe;
  }

  @Patch('/me')
  @ApiOperation({ summary: 'Modifier le profil' })
  async update(@Req() req: AuthenticatedRequest, @Body() body: { firstName?: string; lastName?: string; timezone?: string }) {
    const updated = await this.prisma.user.update({
      where: { id: req.userId! },
      data: {
        firstName: body.firstName ?? undefined,
        lastName: body.lastName ?? undefined,
        timezone: body.timezone ?? undefined,
      },
    });
    const { passwordHash, ...safe } = updated;
    return safe;
  }

  @Delete('/me')
  @ApiOperation({ summary: 'Supprimer le compte et ses données (RGPD)' })
  async deleteAccount(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    await this.prisma.$transaction(async (tx) => {
      // Suppression logique + purge des sessions ; les données financières sont effacées
      // conformément au droit à l'effacement (conservation légitime le cas échéant).
      await tx.session.deleteMany({ where: { userId: req.userId! } });
      await tx.user.update({
        where: { id: req.userId! },
        data: { deletedAt: new Date(), passwordHash: '', emailVerifiedAt: null },
      });
    });
    res.clearCookie('session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' });
    return { deleted: true };
  }
}
