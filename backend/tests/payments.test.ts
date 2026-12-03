import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, getAdminAuthToken } from './helpers';
import { prisma } from '../src/config/prisma';
import { computeHmacSha256 } from '../src/utils/crypto';
import { env } from '../src/config/env';

describe('Moteur de Paiement Bénin (Vérification serveur, Idempotence, Webhooks, Échecs)', () => {
  let adminToken = '';
  let testProductId = '';
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    const auth = await getAdminAuthToken();
    adminToken = auth.token;
    const cat = await prisma.category.findFirst();
    const created = await prisma.product.create({
      data: {
        name: 'Produit Paiement Test',
        slug: `produit-paiement-test-${Date.now()}`,
        shortDescription: 'Produit de test paiements',
        description: 'Description produit test paiements',
        categoryId: cat!.id,
        priceFcfa: 8000,
        volume: '250 ml',
        sku: `PAY-SKU-${Date.now()}`,
        stock: 10,
        isActive: true,
      },
    });
    testProductId = created.id;
  });

  afterAll(async () => {
    for (const id of createdOrderIds) {
      await prisma.order.deleteMany({ where: { id } });
    }
    await prisma.stockMovement.deleteMany({ where: { productId: testProductId } });
    await prisma.product.deleteMany({ where: { id: testProductId } });
  });

  it('rejette un webhook non signé (ne confirme jamais un paiement sans preuve serveur)', async () => {
    const orderRes = await request(app)
      .post('/api/orders')
      .send({
        customerName: 'Client MoMo Test',
        customerPhone: '+229 01 97 22 33 44',
        deliveryAddress: 'Akpakpa',
        city: 'Cotonou',
        district: 'Akpakpa',
        paymentMethod: 'MTN_MOMO',
        idempotencyKey: `idem-momo-${Date.now()}`,
        items: [{ productId: testProductId, quantity: 2 }],
      })
      .expect(201);

    createdOrderIds.push(orderRes.body.order.id);
    const providerRef = orderRes.body.payment.transaction.providerReference;

    // Tentative frauduleuse sans signature valide -> 401
    await request(app)
      .post('/api/payments/webhook/feexpay')
      .set('x-feexpay-signature', 'invalid-signature')
      .send({
        status: 'SUCCESSFUL',
        reference: providerRef,
        amount: orderRes.body.order.totalFcfa,
      })
      .expect(401);

    // La commande doit rester non payée
    const checkOrder = await prisma.order.findUnique({ where: { id: orderRes.body.order.id } });
    expect(checkOrder?.paymentStatus).toBe('PROCESSING');

    // Webhook FeexPay signé valide -> confirme le paiement et décrémente le stock
    const payload = {
      status: 'SUCCESSFUL',
      reference: providerRef,
      amount: orderRes.body.order.totalFcfa,
      reseau: 'MTN BJ',
    };
    const raw = JSON.stringify(payload);
    const sig = computeHmacSha256(raw, env.SANDBOX_WEBHOOK_SECRET);

    const whRes = await request(app)
      .post('/api/payments/webhook/feexpay')
      .set('x-feexpay-signature', sig)
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(200);

    expect(whRes.body.paymentStatus).toBe('PAID');

    const paidOrder = await prisma.order.findUnique({ where: { id: orderRes.body.order.id } });
    expect(paidOrder?.paymentStatus).toBe('PAID');
    expect(paidOrder?.status).toBe('CONFIRMED');
    expect(paidOrder?.stockStatus).toBe('DEDUCTED');

    const prodAfterPay = await prisma.product.findUnique({ where: { id: testProductId } });
    expect(prodAfterPay?.stock).toBe(8);
    expect(prodAfterPay?.reservedStock).toBe(0);

    // Protection contre les doubles paiements sur une commande déjà payée -> 409
    await request(app)
      .post('/api/payments/initiate')
      .send({ orderId: orderRes.body.order.id, idempotencyKey: `double-${Date.now()}` })
      .expect(409);

    // Rejeu du même webhook -> idempotent, ne re-décrémente PAS le stock
    const replayRes = await request(app)
      .post('/api/payments/webhook/feexpay')
      .set('x-feexpay-signature', sig)
      .set('Content-Type', 'application/json')
      .send(raw)
      .expect(200);

    expect(replayRes.body.alreadyProcessed).toBe(true);
    const prodAfterReplay = await prisma.product.findUnique({ where: { id: testProductId } });
    expect(prodAfterReplay?.stock).toBe(8);
  });

  it('protège contre les doubles initiations via idempotencyKey et gère les échecs de paiement', async () => {
    const idemKey = `idem-fail-${Date.now()}`;
    const orderRes = await request(app)
      .post('/api/orders')
      .send({
        customerName: 'Client Celtiis Fail',
        customerPhone: '+229 01 97 22 33 55',
        deliveryAddress: 'Calavi',
        city: 'Abomey-Calavi',
        district: 'Godomey',
        paymentMethod: 'CELTIIS_CASH',
        idempotencyKey: idemKey,
        items: [{ productId: testProductId, quantity: 1 }],
      })
      .expect(201);

    createdOrderIds.push(orderRes.body.order.id);
    const providerRef = orderRes.body.payment.transaction.providerReference;

    // Même idempotencyKey -> retourne la transaction existante sans doublon
    const dupRes = await request(app)
      .post('/api/payments/initiate')
      .send({ orderId: orderRes.body.order.id, idempotencyKey: idemKey })
      .expect(200);
    expect(dupRes.body.duplicatePrevented).toBe(true);

    // Simulation d'échec via admin sandbox -> libère le stock réservé
    const failRes = await request(app)
      .post('/api/payments/sandbox/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ providerReference: providerRef, outcome: 'FAILED', failureReason: 'Solde insuffisant' })
      .expect(200);

    expect(failRes.body.transaction.status).toBe('FAILED');
    expect(failRes.body.order.paymentStatus).toBe('FAILED');
    expect(failRes.body.order.stockStatus).toBe('RELEASED');

    const prod = await prisma.product.findUnique({ where: { id: testProductId } });
    expect(prod?.reservedStock).toBe(0);
  });
});
