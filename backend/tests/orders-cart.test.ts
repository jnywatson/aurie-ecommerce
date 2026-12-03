import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, getAdminAuthToken } from './helpers';
import { prisma } from '../src/config/prisma';

describe('Panier, Calcul des Montants, Commandes & Suivi Sécurisé', () => {
  let productId = '';
  let variantId: string | null = null;
  let unitPrice = 0;
  let zoneId = '';
  let zoneFee = 0;
  let createdOrderId = '';
  let createdOrderNumber = '';
  const customerPhone = '+229 01 97 55 44 33';

  beforeAll(async () => {
    const product = await prisma.product.findFirst({
      where: { isActive: true },
      include: { variants: { where: { isActive: true } } },
    });
    productId = product!.id;
    const defVar = product!.variants.find((v) => v.isDefault) ?? product!.variants[0] ?? null;
    variantId = defVar?.id ?? null;
    unitPrice = defVar?.priceFcfa ?? product!.priceFcfa;

    const zone = await prisma.deliveryZone.findFirst({ where: { isActive: true } });
    zoneId = zone!.id;
    zoneFee = zone!.feeFcfa;
  });

  afterAll(async () => {
    if (createdOrderId) {
      const { token } = await getAdminAuthToken();
      await request(app)
        .patch(`/api/admin/orders/${createdOrderId}/status`)
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'CANCELLED' });
      await prisma.order.deleteMany({ where: { id: createdOrderId } });
    }
  });

  it('calcule correctement sous-total, code promo BIENVENUE10 et frais de livraison', async () => {
    const qty = Math.max(2, Math.ceil(11000 / unitPrice));
    const res = await request(app)
      .post('/api/storefront/cart/quote')
      .send({
        items: [{ productId, variantId, quantity: qty }],
        deliveryZoneId: zoneId,
        promoCode: 'BIENVENUE10',
      })
      .expect(200);

    const expectedSubtotal = unitPrice * qty;
    const expectedDiscount = Math.round(expectedSubtotal * 0.1);
    const net = expectedSubtotal - expectedDiscount;

    expect(res.body.subtotalFcfa).toBe(expectedSubtotal);
    expect(res.body.discountFcfa).toBe(expectedDiscount);
    expect(res.body.deliveryFeeFcfa).toBe(zoneFee);
    expect(res.body.totalFcfa).toBe(net + zoneFee);
  });

  it('applique les frais de livraison de la zone quel que soit le montant (livraison à partir de 500 FCFA)', async () => {
    const qty = Math.ceil(30000 / unitPrice);
    const res = await request(app)
      .post('/api/storefront/cart/quote')
      .send({
        items: [{ productId, variantId, quantity: qty }],
        deliveryZoneId: zoneId,
      })
      .expect(200);

    expect(res.body.deliveryFeeFcfa).toBe(zoneFee);
    expect(res.body.deliveryFeeFcfa).toBeGreaterThanOrEqual(500);
    expect(res.body.totalFcfa).toBe(res.body.subtotalFcfa + zoneFee);
  });

  it('crée une commande en PostgreSQL avec numéro unique et génère le lien WhatsApp', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({
        customerName: 'Nadia Agossou',
        customerPhone,
        deliveryAddress: 'Lot 234, Fidjrossè Plage',
        city: 'Cotonou',
        district: 'Haie Vive / Cadjèhoun / Fidjrossè',
        deliveryZoneId: zoneId,
        deliveryInstructions: 'Sonner au portail vert',
        paymentMethod: 'MTN_MOMO',
        items: [{ productId, variantId, quantity: 1 }],
      })
      .expect(201);

    createdOrderId = res.body.order.id;
    createdOrderNumber = res.body.order.orderNumber;

    expect(createdOrderNumber).toMatch(/^AUR-\d{8}-[A-F0-9]{4}$/);
    expect(res.body.whatsappUrl).toContain('https://wa.me/');
    expect(res.body.payment.transaction.status).toBe('PROCESSING');
    expect(res.body.payment.transaction.verifiedServerSide).toBe(false);
  });

  it('autorise le suivi de commande uniquement avec le bon téléphone (sécurisé)', async () => {
    // Mauvais téléphone -> refusé
    await request(app)
      .post('/api/orders/track')
      .send({ orderNumber: createdOrderNumber, phone: '+229 01 99 99 99 99' })
      .expect(404);

    // Bon téléphone (format différent normalisé) -> accepté
    const okRes = await request(app)
      .post('/api/orders/track')
      .send({ orderNumber: createdOrderNumber, phone: '0197554433' })
      .expect(200);

    expect(okRes.body.order.orderNumber).toBe(createdOrderNumber);
    expect(okRes.body.order.items.length).toBe(1);
  });

  it('génère la facture HTML imprimable pour le client vérifié', async () => {
    const invRes = await request(app)
      .get(`/api/orders/${createdOrderNumber}/invoice?phone=0197554433`)
      .expect(200);

    expect(invRes.text).toContain('FACTURE');
    expect(invRes.text).toContain(createdOrderNumber);
  });
});
