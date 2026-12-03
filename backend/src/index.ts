import { createApp } from './app';
import { ensureStoreBootstrapped } from './bootstrap/seedStore';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { logger } from './utils/logger';

async function bootstrap() {
  await prisma.$connect();
  if (env.NODE_ENV !== 'test') {
    await ensureStoreBootstrapped(prisma);
  }
  const app = createApp();

  const server = app.listen(env.PORT, () => {
    logger.info(`AURIE API démarrée sur http://localhost:${env.PORT}`, {
      env: env.NODE_ENV,
      paymentMode: env.PAYMENT_MODE,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Arrêt propre suite à ${signal}...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Échec du démarrage serveur AURIE', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
