import { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { logger } from '../utils/logger';

type DbClient = Prisma.TransactionClient | typeof prisma;

function normalizeSafeDbText(text: string): string {
  return text.replace(/[\u202f\u00a0]/g, ' ');
}

export async function createAdminNotification(
  params: {
    type: NotificationType;
    title: string;
    message: string;
    link?: string;
  },
  _db?: DbClient
) {
  try {
    // Utilise le client prisma principal afin qu'une notification ne puisse jamais annuler une transaction métier
    return await prisma.adminNotification.create({
      data: {
        type: params.type,
        title: normalizeSafeDbText(params.title),
        message: normalizeSafeDbText(params.message),
        link: params.link,
      },
    });
  } catch (err) {
    logger.warn('Failed to create admin notification', {
      type: params.type,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
