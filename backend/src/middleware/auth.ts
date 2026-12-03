import { NextFunction, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { prisma } from '../config/prisma';
import { verifyAuthToken } from '../utils/crypto';
import { AppError } from './errorHandler';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      authSource?: 'cookie' | 'bearer';
    }
  }
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    let token: string | undefined;
    let source: 'cookie' | 'bearer' | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
      source = 'bearer';
    } else if (req.cookies?.aurie_token) {
      token = req.cookies.aurie_token;
      source = 'cookie';
    }

    if (!token || !source) {
      throw new AppError(401, 'Authentification requise.', 'UNAUTHORIZED');
    }

    let payload;
    try {
      payload = verifyAuthToken(token);
    } catch {
      throw new AppError(401, 'Session expirée ou jeton invalide.', 'INVALID_TOKEN');
    }

    // Protection CSRF pour les requêtes authentifiées par cookie
    if (source === 'cookie' && MUTATING_METHODS.has(req.method.toUpperCase())) {
      const csrfHeader = req.headers['x-csrf-token'];
      if (typeof csrfHeader !== 'string' || !csrfHeader || csrfHeader !== payload.csrf) {
        throw new AppError(403, 'Jeton CSRF manquant ou invalide.', 'CSRF_INVALID');
      }
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        phone: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'Compte désactivé ou introuvable.', 'ACCOUNT_INACTIVE');
    }

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      phone: user.phone,
    };
    req.authSource = source;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentification requise.', 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(403, 'Accès refusé : privilèges insuffisants.', 'FORBIDDEN')
      );
    }
    return next();
  };
}

export const requireAdmin = requireRoles(
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.MANAGER
);
