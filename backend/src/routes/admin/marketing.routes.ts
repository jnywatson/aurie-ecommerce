import { Router } from 'express';
import { DiscountType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { asyncHandler } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { logAdminAction } from '../../middleware/audit';
import { sanitizeText } from '../../utils/sanitize';

const router = Router();

// --- CODES PROMO ---
const promoSchema = z.object({
  code: z.string().min(2).max(40),
  description: z.string().max(300).optional().nullable(),
  discountType: z.nativeEnum(DiscountType),
  discountValue: z.coerce.number().int().positive(),
  minOrderFcfa: z.coerce.number().int().min(0).default(0),
  maxUses: z.coerce.number().int().positive().optional().nullable(),
  startsAt: z.string().datetime().optional().nullable(),
  expiresAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().default(true),
});

router.get(
  '/promos',
  asyncHandler(async (_req, res) => {
    const promos = await prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ promos });
  })
);

router.post(
  '/promos',
  validateBody(promoSchema),
  asyncHandler(async (req, res) => {
    const promo = await prisma.promoCode.create({
      data: {
        code: req.body.code.trim().toUpperCase(),
        description: req.body.description ? sanitizeText(req.body.description) : null,
        discountType: req.body.discountType,
        discountValue: req.body.discountValue,
        minOrderFcfa: req.body.minOrderFcfa,
        maxUses: req.body.maxUses ?? null,
        startsAt: req.body.startsAt ? new Date(req.body.startsAt) : null,
        expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : null,
        isActive: req.body.isActive,
      },
    });
    await logAdminAction(req, 'CREATE_PROMO', 'PromoCode', promo.id, { code: promo.code });
    res.status(201).json({ promo });
  })
);

router.put(
  '/promos/:id',
  validateBody(promoSchema.partial()),
  asyncHandler(async (req, res) => {
    const d = req.body;
    const promo = await prisma.promoCode.update({
      where: { id: req.params.id },
      data: {
        ...(d.code !== undefined ? { code: d.code.trim().toUpperCase() } : {}),
        ...(d.description !== undefined
          ? { description: d.description ? sanitizeText(d.description) : null }
          : {}),
        ...(d.discountType !== undefined ? { discountType: d.discountType } : {}),
        ...(d.discountValue !== undefined ? { discountValue: d.discountValue } : {}),
        ...(d.minOrderFcfa !== undefined ? { minOrderFcfa: d.minOrderFcfa } : {}),
        ...(d.maxUses !== undefined ? { maxUses: d.maxUses } : {}),
        ...(d.startsAt !== undefined ? { startsAt: d.startsAt ? new Date(d.startsAt) : null } : {}),
        ...(d.expiresAt !== undefined ? { expiresAt: d.expiresAt ? new Date(d.expiresAt) : null } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
      },
    });
    await logAdminAction(req, 'UPDATE_PROMO', 'PromoCode', promo.id, { code: promo.code });
    res.json({ promo });
  })
);

router.delete(
  '/promos/:id',
  asyncHandler(async (req, res) => {
    await prisma.promoCode.delete({ where: { id: req.params.id } });
    await logAdminAction(req, 'DELETE_PROMO', 'PromoCode', req.params.id);
    res.json({ success: true });
  })
);

// --- ZONES DE LIVRAISON ---
const zoneSchema = z.object({
  city: z.string().min(2).max(80),
  district: z.string().min(2).max(100),
  feeFcfa: z.coerce.number().int().min(0),
  estimatedDelay: z.string().min(2).max(80).default('2h - 24h'),
  isActive: z.boolean().default(true),
});

router.get(
  '/delivery-zones',
  asyncHandler(async (_req, res) => {
    const zones = await prisma.deliveryZone.findMany({
      orderBy: [{ city: 'asc' }, { feeFcfa: 'asc' }],
    });
    res.json({ zones });
  })
);

router.post(
  '/delivery-zones',
  validateBody(zoneSchema),
  asyncHandler(async (req, res) => {
    const zone = await prisma.deliveryZone.create({
      data: {
        city: sanitizeText(req.body.city),
        district: sanitizeText(req.body.district),
        feeFcfa: req.body.feeFcfa,
        estimatedDelay: sanitizeText(req.body.estimatedDelay),
        isActive: req.body.isActive,
      },
    });
    await logAdminAction(req, 'CREATE_DELIVERY_ZONE', 'DeliveryZone', zone.id);
    res.status(201).json({ zone });
  })
);

router.put(
  '/delivery-zones/:id',
  validateBody(zoneSchema.partial()),
  asyncHandler(async (req, res) => {
    const d = req.body;
    const zone = await prisma.deliveryZone.update({
      where: { id: req.params.id },
      data: {
        ...(d.city !== undefined ? { city: sanitizeText(d.city) } : {}),
        ...(d.district !== undefined ? { district: sanitizeText(d.district) } : {}),
        ...(d.feeFcfa !== undefined ? { feeFcfa: d.feeFcfa } : {}),
        ...(d.estimatedDelay !== undefined ? { estimatedDelay: sanitizeText(d.estimatedDelay) } : {}),
        ...(d.isActive !== undefined ? { isActive: d.isActive } : {}),
      },
    });
    await logAdminAction(req, 'UPDATE_DELIVERY_ZONE', 'DeliveryZone', zone.id);
    res.json({ zone });
  })
);

router.delete(
  '/delivery-zones/:id',
  asyncHandler(async (req, res) => {
    await prisma.deliveryZone.delete({ where: { id: req.params.id } });
    await logAdminAction(req, 'DELETE_DELIVERY_ZONE', 'DeliveryZone', req.params.id);
    res.json({ success: true });
  })
);

// --- AVIS CLIENTS ---
router.get(
  '/reviews',
  asyncHandler(async (_req, res) => {
    const reviews = await prisma.review.findMany({
      orderBy: { createdAt: 'desc' },
      include: { product: { select: { id: true, name: true } } },
    });
    res.json({ reviews });
  })
);

router.patch(
  '/reviews/:id',
  validateBody(
    z.object({
      isApproved: z.boolean().optional(),
      isFeatured: z.boolean().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const review = await prisma.review.update({
      where: { id: req.params.id },
      data: req.body,
    });
    await logAdminAction(req, 'MODERATE_REVIEW', 'Review', review.id, req.body);
    res.json({ review });
  })
);

router.delete(
  '/reviews/:id',
  asyncHandler(async (req, res) => {
    await prisma.review.delete({ where: { id: req.params.id } });
    await logAdminAction(req, 'DELETE_REVIEW', 'Review', req.params.id);
    res.json({ success: true });
  })
);

// --- MESSAGES CONTACT ---
router.get(
  '/messages',
  asyncHandler(async (_req, res) => {
    const messages = await prisma.contactMessage.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ messages });
  })
);

router.patch(
  '/messages/:id/read',
  asyncHandler(async (req, res) => {
    const message = await prisma.contactMessage.update({
      where: { id: req.params.id },
      data: { isRead: true },
    });
    res.json({ message });
  })
);

export default router;
