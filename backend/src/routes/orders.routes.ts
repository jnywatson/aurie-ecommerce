import { Router } from 'express';
import { OrderChannel, PaymentMethod } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';
import { createOrder, trackOrderSecurely } from '../services/order.service';
import { initiateOrderPayment } from '../services/payment/payment.service';
import { renderInvoiceHtml } from '../services/invoice.service';
import { buildOrderWhatsAppMessage, buildWhatsAppUrl } from '../services/whatsapp.service';
import { sendNewOrderResendAlert } from '../services/email.service';

const router = Router();

const createOrderSchema = z.object({
  customerName: z.string().min(2, 'Nom complet requis').max(120),
  customerPhone: z.string().min(8, 'Téléphone requis').max(25),
  paymentPhoneNumber: z.string().max(25).optional().nullable(),
  customerEmail: z.string().email('Email invalide').optional().nullable().or(z.literal('')),
  deliveryAddress: z.string().min(4, 'Adresse de livraison requise').max(250),
  city: z.string().min(2, 'Ville requise').max(80),
  district: z.string().min(2, 'Quartier requis').max(100),
  deliveryZoneId: z.string().uuid().optional().nullable(),
  deliveryInstructions: z.string().max(500).optional().nullable(),
  paymentMethod: z.nativeEnum(PaymentMethod),
  promoCode: z.string().max(40).optional().nullable(),
  channel: z.nativeEnum(OrderChannel).optional(),
  idempotencyKey: z.string().max(120).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().optional().nullable(),
        quantity: z.coerce.number().int().min(1).max(100),
      })
    )
    .min(1, 'Ajoutez au moins un produit à votre commande'),
});

router.post(
  '/',
  validateBody(createOrderSchema),
  asyncHandler(async (req, res) => {
    const order = await createOrder({
      ...req.body,
      customerEmail: req.body.customerEmail || null,
    });

    // La commande est déjà enregistrée : l'email ne doit jamais bloquer le paiement.
    void sendNewOrderResendAlert(order);

    // Initie automatiquement l'enregistrement de paiement selon le mode choisi
    const payment = await initiateOrderPayment({
      orderId: order.id,
      idempotencyKey: req.body.idempotencyKey,
      phoneNumber: req.body.paymentPhoneNumber || order.customerPhone,
    });

    const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
    const whatsappUrl = buildWhatsAppUrl(
      settings?.whatsappNumber ?? '2290195192344',
      buildOrderWhatsAppMessage(order)
    );

    res.status(201).json({
      order,
      payment,
      whatsappUrl,
    });
  })
);

const trackOrderSchema = z.object({
  orderNumber: z.string().min(4, 'Numéro de commande requis').max(40),
  phone: z.string().min(8, 'Numéro de téléphone requis').max(25),
});

router.post(
  '/track',
  validateBody(trackOrderSchema),
  asyncHandler(async (req, res) => {
    const order = await trackOrderSecurely(req.body.orderNumber, req.body.phone);
    res.json({ order });
  })
);

router.get(
  '/:orderNumber/invoice',
  asyncHandler(async (req, res) => {
    const phone = typeof req.query.phone === 'string' ? req.query.phone : '';
    if (!phone) {
      throw new AppError(400, 'Numéro de téléphone requis pour consulter la facture.', 'PHONE_REQUIRED');
    }
    const order = await trackOrderSecurely(req.params.orderNumber, phone);
    const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
    if (!settings) {
      throw new AppError(500, 'Paramètres boutique introuvables.', 'SETTINGS_MISSING');
    }
    const html = renderInvoiceHtml(order, settings);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  })
);

export default router;
