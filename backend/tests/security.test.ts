import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, getAdminAuthToken } from './helpers';

describe('Sécurité API (Auth, CSRF, XSS, Validation, Upload)', () => {
  let adminToken = '';

  beforeAll(async () => {
    const auth = await getAdminAuthToken();
    adminToken = auth.token;
  });

  it('bloque tout accès non authentifié aux routes /api/admin/*', async () => {
    await request(app).get('/api/admin/dashboard').expect(401);
    await request(app).get('/api/admin/orders').expect(401);
    await request(app).get('/api/admin/settings').expect(401);
  });

  it('exige un jeton CSRF valide lors des mutations authentifiées par cookie', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test-admin@aurie-benin.test',
        password: 'TestAdmin!Password2026',
      })
      .expect(200);

    const cookies = loginRes.headers['set-cookie'];
    const csrfToken = loginRes.body.csrfToken;

    // Sans X-CSRF-Token -> bloqué 403
    await request(app)
      .post('/api/admin/settings/notifications/mark-read')
      .set('Cookie', cookies)
      .expect(403);

    // Avec X-CSRF-Token valide -> autorisé 200
    await request(app)
      .post('/api/admin/settings/notifications/mark-read')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrfToken)
      .expect(200);
  });

  it('nettoie les balises XSS dans les champs texte (formulaire de contact)', async () => {
    const res = await request(app)
      .post('/api/storefront/contact')
      .send({
        fullName: '<script>alert("xss")</script>Jean',
        phone: '+229 01 97 00 11 22',
        subject: '<b>Question</b>',
        message: 'Bonjour <img src=x onerror=alert(1)> je veux commander.',
      })
      .expect(201);

    expect(res.body.id).toBeTruthy();

    const msgsRes = await request(app)
      .get('/api/admin/marketing/messages')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    const saved = msgsRes.body.messages.find((m: { id: string }) => m.id === res.body.id);
    expect(saved.fullName).not.toContain('<script>');
    expect(saved.message).not.toContain('<img');
  });

  it('rejette le téléversement d’un faux fichier image (magic bytes invalides)', async () => {
    await request(app)
      .post('/api/admin/products/upload')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('images', Buffer.from('<?php echo "hack"; ?>'), {
        filename: 'evil.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);
  });

  it('résiste aux tentatives d’injection SQL sur la recherche produits', async () => {
    const res = await request(app)
      .get("/api/storefront/products?search=' OR 1=1; DROP TABLE \"Order\"; --")
      .expect(200);

    expect(Array.isArray(res.body.products)).toBe(true);
  });
});
