import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app, getAdminAuthToken } from './helpers';
import { prisma } from '../src/config/prisma';

describe('Gestion des Produits & Stock Automatisé', () => {
  let adminToken = '';
  let testCategoryId = '';
  let testProductId = '';
  let createdOrderId = '';

  beforeAll(async () => {
    const auth = await getAdminAuthToken();
    adminToken = auth.token;
    const cat = await prisma.category.findFirst();
    testCategoryId = cat!.id;
  });

  afterAll(async () => {
    if (createdOrderId) {
      await prisma.order.deleteMany({ where: { id: createdOrderId } });
    }
    if (testProductId) {
      await prisma.stockMovement.deleteMany({ where: { productId: testProductId } });
      await prisma.product.deleteMany({ where: { id: testProductId } });
    }
  });

  it('crée un produit depuis l’admin et le rend consultable en boutique', async () => {
    const sku = `TEST-SKU-${Date.now()}`;
    const res = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Huile de Coco Test Unitaire',
        shortDescription: 'Produit de test automatisé pour vérifier le stock.',
        description: 'Description détaillée du produit de test automatisé AURIE.',
        categoryId: testCategoryId,
        priceFcfa: 5000,
        volume: '200 ml',
        sku,
        stock: 5,
        lowStockThreshold: 2,
        isActive: true,
        images: ['/images/product-bottle-250ml.jpg'],
      })
      .expect(201);

    testProductId = res.body.product.id;
    expect(res.body.product.stock).toBe(5);

    const publicRes = await request(app)
      .get(`/api/storefront/products/${res.body.product.slug}`)
      .expect(200);
    expect(publicRes.body.product.availableStock).toBe(5);
  });

  it('empêche de commander au-delà du stock disponible', async () => {
    await request(app)
      .post('/api/orders')
      .send({
        customerName: 'Client Survente',
        customerPhone: '+229 01 97 12 34 56',
        deliveryAddress: 'Rue 10',
        city: 'Cotonou',
        district: 'Akpakpa',
        paymentMethod: 'MTN_MOMO',
        items: [{ productId: testProductId, quantity: 6 }],
      })
      .expect(409);
  });

  it('réserve le stock à la commande, décrémente à confirmation et libère à annulation', async () => {
    // 1. Commande de 3 unités -> stock physique 5, réservé 3, disponible 2
    const orderRes = await request(app)
      .post('/api/orders')
      .send({
        customerName: 'Client Stock Test',
        customerPhone: '+229 01 97 12 34 57',
        deliveryAddress: 'Rue 12',
        city: 'Cotonou',
        district: 'Haie Vive',
        paymentMethod: 'MTN_MOMO',
        items: [{ productId: testProductId, quantity: 3 }],
      })
      .expect(201);

    createdOrderId = orderRes.body.order.id;

    let prod = await prisma.product.findUnique({ where: { id: testProductId } });
    expect(prod?.stock).toBe(5);
    expect(prod?.reservedStock).toBe(3);

    // 2. Confirmation par l'admin -> stock physique passe à 2, réservé 0 (alerte stock faible déclenchée <= 2)
    await request(app)
      .patch(`/api/admin/orders/${createdOrderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CONFIRMED', note: 'Confirmée par test' })
      .expect(200);

    prod = await prisma.product.findUnique({ where: { id: testProductId } });
    expect(prod?.stock).toBe(2);
    expect(prod?.reservedStock).toBe(0);

    // 3. Annulation -> stock restitué à 5
    await request(app)
      .patch(`/api/admin/orders/${createdOrderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CANCELLED', note: 'Annulée par test' })
      .expect(200);

    prod = await prisma.product.findUnique({ where: { id: testProductId } });
    expect(prod?.stock).toBe(5);
    expect(prod?.reservedStock).toBe(0);
  });

  it('permet un ajustement manuel de stock et enregistre l’historique', async () => {
    await request(app)
      .post('/api/admin/stock/adjust')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        productId: testProductId,
        type: 'IN',
        quantity: 10,
        reason: 'Réapprovisionnement test',
      })
      .expect(201);

    const prod = await prisma.product.findUnique({ where: { id: testProductId } });
    expect(prod?.stock).toBe(15);

    const stockRes = await request(app)
      .get('/api/admin/stock')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(stockRes.body.movements.length).toBeGreaterThan(0);
  });
});
