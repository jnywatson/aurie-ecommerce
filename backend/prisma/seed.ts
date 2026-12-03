import dotenv from 'dotenv';
import path from 'path';
import { PrismaClient, UserRole } from '@prisma/client';
import { hashPassword } from '../src/utils/crypto';
import { syncOfficialCatalog } from '../src/bootstrap/seedStore';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const prisma = new PrismaClient();

async function main() {
  console.log('🌿 Mise à jour des données officielles AURIE (AJ DM SERVICES)...');

  await syncOfficialCatalog(prisma, { overwriteExisting: true });

  // Compte administrateur initial via .env (jamais de mot de passe codé en dur en prod)
  const adminEmail = process.env.ADMIN_INITIAL_EMAIL;
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD;

  if (adminEmail && adminPassword && adminPassword.length >= 8) {
    const existingAdmin = await prisma.user.findUnique({
      where: { email: adminEmail.toLowerCase() },
    });
    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          email: adminEmail.toLowerCase(),
          fullName: 'Joany ADELAKOUN — AURIE',
          phone: '2290195192344',
          passwordHash: await hashPassword(adminPassword),
          role: UserRole.SUPER_ADMIN,
        },
      });
      console.log(`✅ Compte SUPER_ADMIN prêt (${adminEmail})`);
    }
  }

  console.log('✅ Catalogue réel AURIE, tarifs officiels, FeexPay et coordonnées AJ DM SERVICES chargés !');
}

main()
  .catch((err) => {
    console.error('❌ Erreur seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
