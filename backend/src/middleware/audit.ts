import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { prisma } from '../config/prisma';
import { logger } from '../utils/logger';

export async function logAdminAction(
  req: Request,
  action: string,
  entityType: string,
  entityId?: string,
  details?: Record<string, unknown>
) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: req.user?.id,
        userEmail: req.user?.email,
        action,
        entityType,
        entityId,
        details: details ? (details as Prisma.InputJsonValue) : undefined,
        ipAddress: req.ip || req.socket.remoteAddress || null,
      },
    });
  } catch (err) {
    logger.warn('Failed to write audit log', {
      action,
      entityType,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
