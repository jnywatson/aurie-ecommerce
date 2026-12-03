import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { logger } from '../utils/logger';
import { env } from '../config/env';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, code = 'APP_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Données invalides',
      code: 'VALIDATION_ERROR',
      details: err.flatten().fieldErrors,
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        error: 'Cette valeur existe déjà (doublon détecté).',
        code: 'UNIQUE_CONSTRAINT',
        details: err.meta,
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        error: 'Ressource introuvable.',
        code: 'NOT_FOUND',
      });
    }
  }

  if (err instanceof Error && err.message.startsWith('UPLOAD_')) {
    return res.status(400).json({
      error: err.message.replace(/^UPLOAD_/, ''),
      code: 'UPLOAD_ERROR',
    });
  }

  logger.error('Unhandled server error', {
    path: req.path,
    method: req.method,
    error: err instanceof Error ? err.message : String(err),
    stack: err instanceof Error ? err.stack : undefined,
  });

  return res.status(500).json({
    error:
      env.NODE_ENV === 'production'
        ? 'Une erreur interne est survenue.'
        : err instanceof Error
          ? err.message
          : 'Erreur interne',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
