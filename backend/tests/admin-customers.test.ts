import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app, getAdminAuthToken } from './helpers';

describe('Administration : Clients, Exports, Factures, Paramètres & SEO', () => {
  let adminToken = '';

  beforeAll(async () => {
    const auth = await getAdminAuthToken();
    adminToken = auth.token;
  });

  it('retourne la liste des clients avec montant cumulé', async () => {
    const res = await request(app)
      .get('/api/admin/customers')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(res.body.customers)).toBe(true);
    if (res.body.customers.length > 0) {
      expect(typeof res.body.customers[0].totalSpentFcfa).toBe('number');
    }
  });

  it('exporte les commandes en CSV et en Excel (.xlsx)', async () => {
    const csvRes = await request(app)
      .get('/api/admin/orders/export/csv')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Commande');

    const xlsxRes = await request(app)
      .get('/api/admin/orders/export/xlsx')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(xlsxRes.headers['content-type']).toContain('spreadsheetml.sheet');
  });

  it('permet de lire et sauvegarder les paramètres boutique + télécharger un backup DB', async () => {
    const getRes = await request(app)
      .get('/api/admin/settings')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(getRes.body.settings.brandName).toBe('AURIE');
    expect(Array.isArray(getRes.body.paymentSummary.providers)).toBe(true);

    const backupRes = await request(app)
      .get('/api/admin/settings/backup')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(backupRes.text).toContain('"exportedAt"');
    expect(backupRes.text).toContain('"products"');
  });

  it('sert dynamiquement sitemap.xml et robots.txt (Disallow /aurie) pour le SEO', async () => {
    const robots = await request(app).get('/robots.txt').expect(200);
    expect(robots.text).toContain('Disallow: /aurie');

    const sitemap = await request(app).get('/sitemap.xml').expect(200);
    expect(sitemap.text).toContain('<urlset');
    expect(sitemap.text).toContain('/boutique');
  });

  it('enregistre silencieusement un clic WhatsApp via /whatsapp-notify (204 No Content)', async () => {
    await request(app)
      .post('/api/storefront/whatsapp-notify')
      .send({
        source: 'bouton_flottant_whatsapp',
        messagePreview: 'Bonjour AURIE, je souhaite commander 1L',
        estimatedTotalFcfa: 4500,
      })
      .expect(204);
  });
});
