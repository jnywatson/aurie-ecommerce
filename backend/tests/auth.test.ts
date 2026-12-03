import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { app, getAdminAuthToken } from './helpers';
import { prisma } from '../src/config/prisma';

describe('Authentification Client & Administrateur', () => {
  const customerEmail = `client-${Date.now()}@aurie.test`;
  const customerPassword = 'ClientPassword!2026';
  let customerToken = '';

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: customerEmail } });
    await prisma.customer.deleteMany({ where: { email: customerEmail } });
  });

  it('inscrit un nouveau client avec mot de passe haché et normalisation téléphone Bénin', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Koffi Mensah',
        email: customerEmail,
        phone: '01 97 88 77 66',
        password: customerPassword,
      })
      .expect(201);

    expect(res.body.user.email).toBe(customerEmail);
    expect(res.body.user.role).toBe('CUSTOMER');
    expect(res.body.token).toBeTruthy();

    const dbUser = await prisma.user.findUnique({ where: { email: customerEmail } });
    expect(dbUser?.passwordHash).not.toBe(customerPassword);
    expect(dbUser?.passwordHash.startsWith('$2')).toBe(true);
    expect(dbUser?.phone).toBe('2290197887766');
  });

  it('refuse une inscription en doublon sur le même email', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Doublon',
        email: customerEmail,
        phone: '01 97 88 77 67',
        password: customerPassword,
      })
      .expect(409);
  });

  it('connecte le client et retourne son profil via /auth/me', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: customerEmail, password: customerPassword })
      .expect(200);

    customerToken = loginRes.body.token;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);

    expect(meRes.body.user.email).toBe(customerEmail);
  });

  it('refuse un mauvais mot de passe', async () => {
    await request(app)
      .post('/api/auth/login')
      .send({ email: customerEmail, password: 'WrongPassword123' })
      .expect(401);
  });

  it('bloque l’accès /api/admin aux clients non administrateurs (RBAC)', async () => {
    await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);
  });

  it('autorise l’accès /api/admin à un administrateur authentifié', async () => {
    const { token } = await getAdminAuthToken();
    const res = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.kpis).toBeDefined();
    expect(typeof res.body.kpis.totalRevenueFcfa).toBe('number');
  });
});
