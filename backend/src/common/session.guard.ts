// Guard de session : lit le cookie 'session', résout l'utilisateur et l'attache à la requête.
// RG-010 : toute ressource est ensuite filtrée par userId côté service.
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { sha256 } from '../common/security';

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = (req as any).cookies?.session;
    if (!token) throw new UnauthorizedException('Session requise.');

    const session = await this.prisma.session.findUnique({ where: { tokenHash: sha256(token) } });
    if (!session || session.expiresAt < new Date()) throw new UnauthorizedException('Session expirée.');

    req.userId = session.userId;
    return true;
  }
}
