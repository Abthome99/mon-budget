// Contrôleur d'authentification (API 6.1) - endpoints publics + profil protégé.
import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto';

const COOKIE_NAME = 'session';
// Cookies : HttpOnly + SameSite=Lax (protection CSRF basique).
// Secure = dynamique : activé UNIQUEMENT si la requête arrive en HTTPS
// (derrière nginx TLS via X-Forwarded-Proto) ou si COOKIE_SECURE=true.
// Bug corrigé : avec NODE_ENV=production fixe, le cookie était rejeté
// par le navigateur en HTTP -> session jamais ouverte.
function cookieOptions(req?: Request) {
  const proto = String((req?.headers['x-forwarded-proto'] as string | undefined) ?? '');
  const secure = process.env.COOKIE_SECURE === 'true' ? true : proto === 'https';
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax' as const,
    maxAge: 7 * 24 * 3600 * 1000,
    path: '/',
  };
}

@ApiTags('Auth')
@Controller('/auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'AUTH-01 - Inscription' })
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = await this.auth.register(dto);
    // Connexion automatique après inscription pour ouvrir la session immédiatement.
    const { sessionToken } = await this.auth.login(dto.email, dto.password, req.ip ?? 'unknown');
    res.cookie(COOKIE_NAME, sessionToken, cookieOptions(req));
    return user;
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'AUTH-02 - Connexion' })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { sessionToken, user } = await this.auth.login(dto.email, dto.password, req.ip ?? 'unknown');
    res.cookie(COOKIE_NAME, sessionToken, cookieOptions(req));
    return user;
  }

  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'AUTH-03 - Déconnexion' })
  async logout(@Req() req: Request & { cookies?: Record<string, string> }, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[COOKIE_NAME] ?? '');
    res.clearCookie(COOKIE_NAME, cookieOptions(req));
  }

  // AUTH-04/05 : à connecter au service d'envoi d'e-mail en production.
  @Post('forgot-password')
  @HttpCode(202)
  @ApiOperation({ summary: 'AUTH-04 - Réinitialisation du mot de passe (e-mail)' })
  forgotPassword() { return { message: 'Si un compte existe, un e-mail a été envoyé.' }; }

  @Post('reset-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Réinitialisation via token' })
  resetPassword() { return { message: 'Non implémenté sans service e-mail en V1.' }; }
}
