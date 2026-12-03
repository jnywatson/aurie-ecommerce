import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { hashPassword } from '../src/utils/crypto';
import { UserRole } from '@prisma/client';

export const app = createApp();

export async function getAdminAuthToken(): Promise<{ token: string; email: string }> {
  const email = 'test-admin@aurie-benin.test';
  const password = 'TestAdmin!Password2026';

  let admin = await prisma.user.findUnique({ where: { email } });
  if (!admin) {
    admin = await prisma.user.create({
      data: {
        email,
        fullName: 'Test Admin AURIE',
        passwordHash: await hashPassword(password),
        role: UserRole.SUPER_ADMIN,
      },
    });
  }

  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);

  return { token: res.body.token, email };
}
