import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const prisma = new PrismaClient();

async function backup() {
  const backupsDir = path.resolve(process.cwd(), '../backups');
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  const [
    settings,
    categories,
    products,
    deliveryZones,
    promoCodes,
    customers,
    orders,
    payments,
    stockMovements,
    reviews,
    auditLogs,
  ] = await Promise.all([
    prisma.storeSettings.findMany(),
    prisma.category.findMany(),
    prisma.product.findMany({ include: { variants: true } }),
    prisma.deliveryZone.findMany(),
    prisma.promoCode.findMany(),
    prisma.customer.findMany(),
    prisma.order.findMany({ include: { items: true, statusHistory: true } }),
    prisma.paymentTransaction.findMany(),
    prisma.stockMovement.findMany(),
    prisma.review.findMany(),
    prisma.auditLog.findMany(),
  ]);

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filePath = path.join(backupsDir, `aurie-backup-${timestamp}.json`);

  fs.writeFileSync(
    filePath,
    JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        data: {
          settings,
          categories,
          products,
          deliveryZones,
          promoCodes,
          customers,
          orders,
          payments,
          stockMovements,
          reviews,
          auditLogs,
        },
      },
      null,
      2
    ),
    'utf8'
  );

  console.log(`✅ Sauvegarde créée : ${filePath}`);
}

backup()
  .catch((err) => {
    console.error('❌ Erreur sauvegarde:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
