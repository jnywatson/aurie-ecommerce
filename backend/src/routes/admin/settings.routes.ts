import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { AppError, asyncHandler } from '../../middleware/errorHandler';
import { validateBody } from '../../middleware/validate';
import { imageUpload, saveValidatedImage } from '../../middleware/upload';
import { logAdminAction } from '../../middleware/audit';
import { getPaymentMethodsSummary } from '../../services/payment/payment.service';
import { getEmailServiceStatus } from '../../services/email.service';
import { sanitizeText } from '../../utils/sanitize';

const router = Router();

const updateSettingsSchema = z.object({
  brandName: z.string().min(1).max(80).optional(),
  slogan: z.string().min(2).max(200).optional(),
  logoUrl: z.string().max(400).optional().nullable(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().min(6).max(40).optional(),
  whatsappNumber: z.string().min(8).max(25).optional(),
  address: z.string().min(2).max(250).optional(),
  city: z.string().min(2).max(80).optional(),
  country: z.string().min(2).max(80).optional(),
  instagramUrl: z.string().max(300).optional().nullable(),
  facebookUrl: z.string().max(300).optional().nullable(),
  tiktokUrl: z.string().max(300).optional().nullable(),
  freeShippingThresholdFcfa: z.coerce.number().int().min(0).optional(),
  defaultDeliveryFeeFcfa: z.coerce.number().int().min(0).optional(),
  companyLegalName: z.string().min(2).max(160).optional(),
  companyIfu: z.string().max(80).optional(),
  companyRccm: z.string().max(80).optional(),
  invoiceFooterNote: z.string().max(500).optional(),
  enabledPaymentMethods: z
    .object({
      MTN_MOMO: z.boolean(),
      MOOV_MONEY: z.boolean(),
      CELTIIS_CASH: z.boolean(),
      CASH_ON_DELIVERY: z.boolean(),
    })
    .optional(),
  activePaymentProvider: z.enum(['feexpay']).optional(),
  announcementBar: z.string().max(250).optional().nullable(),
  isDemoBannerVisible: z.boolean().optional(),
});

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
    const paymentSummary = getPaymentMethodsSummary(settings?.enabledPaymentMethods);
    const emailService = getEmailServiceStatus();
    res.json({ settings, paymentSummary, emailService });
  })
);

router.put(
  '/',
  validateBody(updateSettingsSchema),
  asyncHandler(async (req, res) => {
    const d = req.body;
    const data: Prisma.StoreSettingsUpdateInput = {
      ...(d.brandName !== undefined ? { brandName: sanitizeText(d.brandName) } : {}),
      ...(d.slogan !== undefined ? { slogan: sanitizeText(d.slogan) } : {}),
      ...(d.logoUrl !== undefined ? { logoUrl: d.logoUrl } : {}),
      ...(d.contactEmail !== undefined ? { contactEmail: d.contactEmail.trim() } : {}),
      ...(d.contactPhone !== undefined ? { contactPhone: sanitizeText(d.contactPhone) } : {}),
      ...(d.whatsappNumber !== undefined
        ? { whatsappNumber: d.whatsappNumber.replace(/[^\d]/g, '') }
        : {}),
      ...(d.address !== undefined ? { address: sanitizeText(d.address) } : {}),
      ...(d.city !== undefined ? { city: sanitizeText(d.city) } : {}),
      ...(d.country !== undefined ? { country: sanitizeText(d.country) } : {}),
      ...(d.instagramUrl !== undefined ? { instagramUrl: d.instagramUrl } : {}),
      ...(d.facebookUrl !== undefined ? { facebookUrl: d.facebookUrl } : {}),
      ...(d.tiktokUrl !== undefined ? { tiktokUrl: d.tiktokUrl } : {}),
      ...(d.freeShippingThresholdFcfa !== undefined
        ? { freeShippingThresholdFcfa: d.freeShippingThresholdFcfa }
        : {}),
      ...(d.defaultDeliveryFeeFcfa !== undefined
        ? { defaultDeliveryFeeFcfa: d.defaultDeliveryFeeFcfa }
        : {}),
      ...(d.companyLegalName !== undefined
        ? { companyLegalName: sanitizeText(d.companyLegalName) }
        : {}),
      ...(d.companyIfu !== undefined ? { companyIfu: sanitizeText(d.companyIfu) } : {}),
      ...(d.companyRccm !== undefined ? { companyRccm: sanitizeText(d.companyRccm) } : {}),
      ...(d.invoiceFooterNote !== undefined
        ? { invoiceFooterNote: sanitizeText(d.invoiceFooterNote) }
        : {}),
      ...(d.enabledPaymentMethods !== undefined
        ? { enabledPaymentMethods: d.enabledPaymentMethods as Prisma.InputJsonValue }
        : {}),
      ...(d.activePaymentProvider !== undefined
        ? { activePaymentProvider: d.activePaymentProvider }
        : {}),
      ...(d.announcementBar !== undefined
        ? { announcementBar: d.announcementBar ? sanitizeText(d.announcementBar) : null }
        : {}),
      ...(d.isDemoBannerVisible !== undefined
        ? { isDemoBannerVisible: d.isDemoBannerVisible }
        : {}),
    };

    const settings = await prisma.storeSettings.update({
      where: { id: 'default' },
      data,
    });
    await logAdminAction(req, 'UPDATE_SETTINGS', 'StoreSettings', 'default');
    res.json({ settings });
  })
);

router.post(
  '/logo',
  imageUpload.single('logo'),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) {
      throw new AppError(400, 'Aucun fichier logo fourni.', 'NO_FILE');
    }
    const logoUrl = await saveValidatedImage(file);
    const settings = await prisma.storeSettings.update({
      where: { id: 'default' },
      data: { logoUrl },
    });
    await logAdminAction(req, 'UPLOAD_BRAND_LOGO', 'StoreSettings', 'default', { logoUrl });
    res.json({ logoUrl, settings });
  })
);

router.get(
  '/notifications',
  asyncHandler(async (_req, res) => {
    const notifications = await prisma.adminNotification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
    });
    res.json({ notifications });
  })
);

router.post(
  '/notifications/mark-read',
  asyncHandler(async (_req, res) => {
    await prisma.adminNotification.updateMany({
      where: { isRead: false },
      data: { isRead: true },
    });
    res.json({ success: true });
  })
);

router.get(
  '/audit-logs',
  asyncHandler(async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ logs });
  })
);

router.get(
  '/backup',
  asyncHandler(async (req, res) => {
    const [
      settings,
      categories,
      products,
      deliveryZones,
      promoCodes,
      customers,
      orders,
      payments,
      stockMovements,
      reviews,
    ] = await Promise.all([
      prisma.storeSettings.findMany(),
      prisma.category.findMany(),
      prisma.product.findMany({ include: { variants: true } }),
      prisma.deliveryZone.findMany(),
      prisma.promoCode.findMany(),
      prisma.customer.findMany(),
      prisma.order.findMany({ include: { items: true, statusHistory: true } }),
      prisma.paymentTransaction.findMany(),
      prisma.stockMovement.findMany(),
      prisma.review.findMany(),
    ]);

    await logAdminAction(req, 'DATABASE_BACKUP_DOWNLOAD', 'System');

    const snapshot = {
      exportedAt: new Date().toISOString(),
      version: '1.0.0',
      data: {
        settings,
        categories,
        products,
        deliveryZones,
        promoCodes,
        customers,
        orders,
        payments,
        stockMovements,
        reviews,
      },
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="aurie-backup-${new Date().toISOString().slice(0, 10)}.json"`
    );
    res.send(JSON.stringify(snapshot, null, 2));
  })
);

export default router;
