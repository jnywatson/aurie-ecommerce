import { Router } from 'express';
import { NotificationType, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';
import { calculateOrderTotals } from '../services/order.service';
import { createAdminNotification } from '../services/notification.service';
import {
  sendSilentCheckoutActionResendAlert,
  sendSilentWhatsAppResendAlert,
} from '../services/email.service';
import { sanitizeText } from '../utils/sanitize';
import { normalizeBeninPhone } from '../utils/phone';

const router = Router();

const DEFAULT_SETTINGS = {
  id: 'default',
  brandName: 'AURIE',
  slogan: 'AURIE, les huiles naturelles auprès de vous — la pureté de la nature dans chaque goutte',
  logoUrl: '/images/aurie/logo-aurie.jpg',
  contactEmail: 'contact@aurie.site',
  contactPhone: '+229 01 95 19 23 44',
  whatsappNumber: '2290195192344',
  address: 'Premier carrefour dans la von en face de la mairie de Zogbo, Îlot 2005, Parcelle C, Zogbohouè',
  city: 'Cotonou',
  country: 'Bénin',
  instagramUrl: 'https://instagram.com/aurie.benin',
  facebookUrl: 'https://facebook.com/aurie.benin',
  tiktokUrl: 'https://tiktok.com/@aurie.benin',
  freeShippingThresholdFcfa: 0,
  defaultDeliveryFeeFcfa: 500,
  companyLegalName: 'AJ DM SERVICES (AURIE)',
  companyIfu: '0202214431821',
  companyRccm: 'RB/COT/24 A 106337',
  invoiceFooterNote:
    'Merci de votre confiance. AJ DM SERVICES — AURIE Huile végétale de coco 100% naturelle au Bénin (IFU : 0202214431821 • RCCM : RB/COT/24 A 106337).',
  enabledPaymentMethods: {
    MTN_MOMO: true,
    MOOV_MONEY: true,
    CELTIIS_CASH: true,
    CASH_ON_DELIVERY: false,
  },
  activePaymentProvider: 'feexpay',
  announcementBar:
    'Huile de Coco AURIE 100% Naturelle • 250ml dès 1 300 FCFA • Paiement sécurisé FeexPay (MTN, Moov, Celtiis)',
  isDemoBannerVisible: false,
};

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    let settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
    if (!settings) {
      settings = await prisma.storeSettings.create({ data: DEFAULT_SETTINGS });
    }
    res.json({ settings });
  })
);

router.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: { select: { products: { where: { isActive: true } } } },
      },
    });
    res.json({ categories });
  })
);

router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
    const featured = req.query.featured === 'true';
    const inStockOnly = req.query.inStock === 'true';
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;

    const where: Prisma.ProductWhereInput = {
      isActive: true,
      AND: [
        {
          OR: [{ variants: { none: {} } }, { variants: { some: { isActive: true } } }],
        },
      ],
      ...(featured ? { isFeatured: true } : {}),
      ...(category
        ? {
            category: {
              OR: [{ slug: category }, { id: category }],
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { shortDescription: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { volume: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
            priceFcfa: {
              ...(Number.isFinite(minPrice) ? { gte: minPrice } : {}),
              ...(Number.isFinite(maxPrice) ? { lte: maxPrice } : {}),
            },
          }
        : {}),
    };

    let orderBy: Prisma.ProductOrderByWithRelationInput[] = [
      { isFeatured: 'desc' },
      { createdAt: 'desc' },
    ];
    if (sort === 'price_asc') orderBy = [{ priceFcfa: 'asc' }];
    else if (sort === 'price_desc') orderBy = [{ priceFcfa: 'desc' }];
    else if (sort === 'newest') orderBy = [{ createdAt: 'desc' }];
    else if (sort === 'name_asc') orderBy = [{ name: 'asc' }];

    const products = await prisma.product.findMany({
      where,
      orderBy,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        variants: {
          where: { isActive: true },
          orderBy: { volumeMl: 'asc' },
        },
        reviews: {
          where: { isApproved: true },
          select: { rating: true },
        },
      },
    });

    const enriched = products
      .map((p) => {
        const availableStock =
          p.variants.length > 0
            ? p.variants.reduce((sum, v) => sum + Math.max(0, v.stock - v.reservedStock), 0)
            : Math.max(0, p.stock - p.reservedStock);
        const avgRating =
          p.reviews.length > 0
            ? Number(
                (p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length).toFixed(1)
              )
            : null;
        const configuredDefaultIndex = p.variants.findIndex((v) => v.isDefault);
        const primaryVariantIndex = configuredDefaultIndex >= 0
          ? configuredDefaultIndex
          : p.variants.findIndex((v) => v.isActive);
        return {
          ...p,
          availableStock,
          averageRating: avgRating,
          reviewCount: p.reviews.length,
          variants: p.variants.map((v, index) => ({
            ...v,
            priceFcfa: index === primaryVariantIndex ? p.priceFcfa : v.priceFcfa,
            compareAtPriceFcfa: index === primaryVariantIndex
              ? p.compareAtPriceFcfa
              : v.compareAtPriceFcfa,
            isDefault: index === primaryVariantIndex,
            availableStock: Math.max(0, v.stock - v.reservedStock),
          })),
        };
      })
      .filter((p) => (!inStockOnly ? true : p.availableStock > 0));

    res.json({ products: enriched });
  })
);

router.get(
  '/products/:slug',
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findFirst({
      where: {
        isActive: true,
        OR: [{ slug: req.params.slug }, { id: req.params.slug }],
        AND: [
          {
            OR: [{ variants: { none: {} } }, { variants: { some: { isActive: true } } }],
          },
        ],
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        variants: {
          where: { isActive: true },
          orderBy: { volumeMl: 'asc' },
        },
        reviews: {
          where: { isApproved: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!product) {
      throw new AppError(404, 'Produit introuvable.', 'PRODUCT_NOT_FOUND');
    }

    const availableStock =
      product.variants.length > 0
        ? product.variants.reduce((sum, v) => sum + Math.max(0, v.stock - v.reservedStock), 0)
        : Math.max(0, product.stock - product.reservedStock);

    const avgRating =
      product.reviews.length > 0
        ? Number(
            (product.reviews.reduce((s, r) => s + r.rating, 0) / product.reviews.length).toFixed(1)
          )
        : null;

    const configuredDefaultIndex = product.variants.findIndex((v) => v.isDefault);
    const primaryVariantIndex = configuredDefaultIndex >= 0
      ? configuredDefaultIndex
      : product.variants.findIndex((v) => v.isActive);

    res.json({
      product: {
        ...product,
        availableStock,
        averageRating: avgRating,
        reviewCount: product.reviews.length,
        variants: product.variants.map((v, index) => ({
          ...v,
          priceFcfa: index === primaryVariantIndex ? product.priceFcfa : v.priceFcfa,
          compareAtPriceFcfa: index === primaryVariantIndex
            ? product.compareAtPriceFcfa
            : v.compareAtPriceFcfa,
          isDefault: index === primaryVariantIndex,
          availableStock: Math.max(0, v.stock - v.reservedStock),
        })),
      },
    });
  })
);

router.get(
  '/delivery-zones',
  asyncHandler(async (_req, res) => {
    const zones = await prisma.deliveryZone.findMany({
      where: { isActive: true },
      orderBy: [{ city: 'asc' }, { feeFcfa: 'asc' }, { district: 'asc' }],
    });
    res.json({ zones });
  })
);

router.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    const featured = req.query.featured === 'true';
    const reviews = await prisma.review.findMany({
      where: {
        isApproved: true,
        ...(featured ? { isFeatured: true } : {}),
      },
      include: {
        product: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
      take: 24,
    });
    res.json({ reviews });
  })
);

const createReviewSchema = z.object({
  productId: z.string().uuid().optional().nullable(),
  authorName: z.string().min(2, 'Votre nom est requis').max(80),
  authorCity: z.string().max(60).optional(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().min(8, 'Votre avis doit contenir au moins 8 caractères').max(800),
});

router.post(
  '/reviews',
  validateBody(createReviewSchema),
  asyncHandler(async (req, res) => {
    const review = await prisma.review.create({
      data: {
        productId: req.body.productId ?? null,
        authorName: sanitizeText(req.body.authorName),
        authorCity: req.body.authorCity ? sanitizeText(req.body.authorCity) : 'Cotonou',
        rating: req.body.rating,
        comment: sanitizeText(req.body.comment),
        isApproved: false,
      },
    });

    await createAdminNotification({
      type: NotificationType.NEW_REVIEW,
      title: 'Nouvel avis client à modérer',
      message: `${review.authorName} (${review.rating}/5) : "${review.comment.slice(0, 80)}"`,
      link: '/aurie/marketing',
    });

    res.status(201).json({
      review,
      message: 'Merci pour votre avis ! Il sera publié après vérification par notre équipe.',
    });
  })
);

const quoteSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().optional().nullable(),
        quantity: z.coerce.number().int().min(1).max(100),
      })
    )
    .min(1),
  deliveryZoneId: z.string().optional().nullable(),
  city: z.string().optional(),
  district: z.string().optional(),
  promoCode: z.string().optional().nullable(),
});

router.post(
  '/cart/quote',
  validateBody(quoteSchema),
  asyncHandler(async (req, res) => {
    const quote = await calculateOrderTotals(req.body);
    res.json(quote);
  })
);

const contactSchema = z.object({
  fullName: z.string().min(2, 'Nom requis').max(120),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  phone: z.string().min(8, 'Téléphone requis').max(25),
  subject: z.string().min(3, 'Objet requis').max(140),
  message: z.string().min(10, 'Message trop court').max(2000),
});

router.post(
  '/contact',
  validateBody(contactSchema),
  asyncHandler(async (req, res) => {
    const msg = await prisma.contactMessage.create({
      data: {
        fullName: sanitizeText(req.body.fullName),
        email: req.body.email || null,
        phone: normalizeBeninPhone(req.body.phone),
        subject: sanitizeText(req.body.subject),
        message: sanitizeText(req.body.message),
      },
    });

    await createAdminNotification({
      type: NotificationType.CONTACT_MESSAGE,
      title: 'Nouveau message de contact',
      message: `${msg.fullName} — ${msg.subject}`,
      link: '/aurie/marketing',
    });

    res.status(201).json({
      id: msg.id,
      message: 'Votre message a bien été envoyé. Notre équipe AURIE vous répondra rapidement.',
    });
  })
);

const whatsappNotifySchema = z.object({
  source: z.string().min(1).max(80),
  pageUrl: z.string().max(500).optional(),
  messagePreview: z.string().max(2000).default(''),
  productName: z.string().max(200).optional(),
  estimatedTotalFcfa: z.coerce.number().min(0).optional(),
  itemsSummary: z
    .array(
      z.object({
        name: z.string().max(200),
        variantLabel: z.string().max(120).optional(),
        quantity: z.coerce.number().int().min(1),
        unitPriceFcfa: z.coerce.number().min(0),
      })
    )
    .optional(),
});

/**
 * Endpoint silencieux déclenché en arrière-plan derrière les boutons WhatsApp.
 * Envoie une notification email via Resend vers le mail personnel sans aucune gêne pour l'utilisateur.
 */
router.post(
  '/whatsapp-notify',
  validateBody(whatsappNotifySchema),
  asyncHandler(async (req, res) => {
    const payload = {
      source: sanitizeText(req.body.source),
      pageUrl: req.body.pageUrl ? sanitizeText(req.body.pageUrl) : undefined,
      messagePreview: sanitizeText(req.body.messagePreview || ''),
      productName: req.body.productName ? sanitizeText(req.body.productName) : undefined,
      estimatedTotalFcfa: req.body.estimatedTotalFcfa,
      itemsSummary: req.body.itemsSummary,
      ipAddress: req.ip || req.socket.remoteAddress || undefined,
      userAgent: req.headers['user-agent'],
    };

    // Réponse immédiate 204 pour ne jamais ralentir la redirection WhatsApp
    res.status(204).end();

    // Exécution silencieuse en arrière-plan (Resend + notification admin)
    void sendSilentWhatsAppResendAlert(payload);
    void createAdminNotification({
      type: NotificationType.CONTACT_MESSAGE,
      title: `Clic WhatsApp (${payload.source})`,
      message:
        payload.estimatedTotalFcfa && payload.estimatedTotalFcfa > 0
          ? `Intention WhatsApp (${payload.estimatedTotalFcfa} FCFA) — ${payload.messagePreview.slice(0, 120)}`
          : `Intention WhatsApp — ${payload.messagePreview.slice(0, 120)}`,
      link: '/aurie/orders',
    });
  })
);

const checkoutNotifySchema = z.object({
  action: z.enum(['commander_maintenant_panier', 'confirmer_commande']),
  buttonLabel: z.string().min(1).max(120),
  pageUrl: z.string().max(500).optional(),
  estimatedTotalFcfa: z.coerce.number().min(0).optional(),
  customerName: z.string().max(120).optional(),
  customerPhone: z.string().max(40).optional(),
  customerEmail: z.string().max(150).optional(),
  city: z.string().max(80).optional(),
  district: z.string().max(100).optional(),
  deliveryAddress: z.string().max(250).optional(),
  deliveryInstructions: z.string().max(500).optional(),
  paymentMethod: z.string().max(60).optional(),
  paymentPhoneNumber: z.string().max(40).optional(),
  promoCode: z.string().max(40).optional(),
  validationStatus: z.enum(['valid', 'incomplete']).optional(),
  missingFields: z.array(z.string().max(80)).max(20).optional(),
  itemsSummary: z
    .array(
      z.object({
        name: z.string().max(200),
        variantLabel: z.string().max(120).optional(),
        quantity: z.coerce.number().int().min(1),
        unitPriceFcfa: z.coerce.number().min(0),
      })
    )
    .optional(),
});

/**
 * Endpoint silencieux déclenché derrière les boutons « Commander maintenant » (panier)
 * et « Confirmer » (page de commande). Envoie une alerte Resend sans bloquer le client.
 */
router.post(
  '/checkout-notify',
  validateBody(checkoutNotifySchema),
  asyncHandler(async (req, res) => {
    const payload = {
      action: req.body.action as 'commander_maintenant_panier' | 'confirmer_commande',
      buttonLabel: sanitizeText(req.body.buttonLabel),
      pageUrl: req.body.pageUrl ? sanitizeText(req.body.pageUrl) : undefined,
      estimatedTotalFcfa: req.body.estimatedTotalFcfa,
      customerName: req.body.customerName ? sanitizeText(req.body.customerName) : undefined,
      customerPhone: req.body.customerPhone ? sanitizeText(req.body.customerPhone) : undefined,
      customerEmail: req.body.customerEmail ? sanitizeText(req.body.customerEmail) : undefined,
      city: req.body.city ? sanitizeText(req.body.city) : undefined,
      district: req.body.district ? sanitizeText(req.body.district) : undefined,
      deliveryAddress: req.body.deliveryAddress ? sanitizeText(req.body.deliveryAddress) : undefined,
      deliveryInstructions: req.body.deliveryInstructions
        ? sanitizeText(req.body.deliveryInstructions)
        : undefined,
      paymentMethod: req.body.paymentMethod ? sanitizeText(req.body.paymentMethod) : undefined,
      paymentPhoneNumber: req.body.paymentPhoneNumber
        ? sanitizeText(req.body.paymentPhoneNumber)
        : undefined,
      promoCode: req.body.promoCode ? sanitizeText(req.body.promoCode) : undefined,
      validationStatus: req.body.validationStatus as 'valid' | 'incomplete' | undefined,
      missingFields: Array.isArray(req.body.missingFields)
        ? req.body.missingFields.map((f: string) => sanitizeText(f))
        : undefined,
      itemsSummary: req.body.itemsSummary,
      ipAddress: req.ip || req.socket.remoteAddress || undefined,
      userAgent: req.headers['user-agent'],
    };

    res.status(204).end();

    void sendSilentCheckoutActionResendAlert(payload);
    void createAdminNotification({
      type: NotificationType.NEW_ORDER,
      title: `Clic ${payload.buttonLabel}`,
      message:
        payload.customerName || payload.customerPhone
          ? `${payload.customerName || 'Client'} (${payload.customerPhone || 'sans tél.'}) — ${payload.estimatedTotalFcfa ?? 0} FCFA`
          : `Intention de commande (${payload.estimatedTotalFcfa ?? 0} FCFA)`,
      link: '/aurie/orders',
    });
  })
);

export default router;
