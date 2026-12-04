import {
  DiscountType,
  NotificationType,
  OrderChannel,
  OrderStatus,
  OrderStockStatus,
  PaymentMethod,
  PaymentStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../middleware/errorHandler';
import { generateOrderNumber } from '../utils/crypto';
import { isValidBeninPhone, normalizeBeninPhone } from '../utils/phone';
import { sanitizeText } from '../utils/sanitize';
import { deductStockForOrder, releaseStockForOrder, reserveStockForOrder } from './stock.service';
import { createAdminNotification } from './notification.service';

export interface CartItemInput {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

export interface CreateOrderInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryAddress: string;
  city: string;
  district: string;
  deliveryZoneId?: string | null;
  deliveryInstructions?: string | null;
  paymentMethod: PaymentMethod;
  promoCode?: string | null;
  channel?: OrderChannel;
  items: CartItemInput[];
}

export async function calculateOrderTotals(params: {
  items: CartItemInput[];
  deliveryZoneId?: string | null;
  city?: string;
  district?: string;
  promoCode?: string | null;
}) {
  if (!params.items.length) {
    throw new AppError(400, 'Votre panier est vide.', 'EMPTY_CART');
  }

  const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
  const freeThreshold = settings?.freeShippingThresholdFcfa ?? 0;
  const defaultFee = settings?.defaultDeliveryFeeFcfa ?? 500;

  const resolvedItems: Array<{
    productId: string;
    variantId: string | null;
    productName: string;
    variantLabel: string;
    unitPriceFcfa: number;
    quantity: number;
    totalFcfa: number;
    imageUrl: string | null;
    availableStock: number;
  }> = [];

  for (const rawItem of params.items) {
    const qty = Math.floor(rawItem.quantity);
    if (!Number.isFinite(qty) || qty < 1 || qty > 100) {
      throw new AppError(400, 'Quantité invalide (entre 1 et 100).', 'INVALID_QUANTITY');
    }

    const product = await prisma.product.findUnique({
      where: { id: rawItem.productId },
      include: { variants: { orderBy: { volumeMl: 'asc' } } },
    });

    if (!product || !product.isActive) {
      throw new AppError(404, 'Un produit de votre panier n’est plus disponible.', 'PRODUCT_UNAVAILABLE');
    }

    let unitPrice = product.priceFcfa;
    let variantLabel = product.volume;
    let variantId: string | null = null;
    let availableStock = product.stock - product.reservedStock;
    const activeVariants = product.variants.filter((variant) => variant.isActive);
    const defaultVariant =
      activeVariants.find((variant) => variant.isDefault) ?? activeVariants[0];

    if (product.variants.length > 0 && !defaultVariant) {
      throw new AppError(404, `Aucun format actif pour ${product.name}.`, 'PRODUCT_UNAVAILABLE');
    }

    if (rawItem.variantId) {
      const variant = product.variants.find((v) => v.id === rawItem.variantId && v.isActive);
      if (!variant) {
        throw new AppError(404, `Format sélectionné indisponible pour ${product.name}.`, 'VARIANT_UNAVAILABLE');
      }
      unitPrice = variant.id === defaultVariant?.id ? product.priceFcfa : variant.priceFcfa;
      variantLabel = variant.label;
      variantId = variant.id;
      availableStock = variant.stock - variant.reservedStock;
    } else if (defaultVariant) {
      unitPrice = product.priceFcfa;
      variantLabel = defaultVariant.label;
      variantId = defaultVariant.id;
      availableStock = defaultVariant.stock - defaultVariant.reservedStock;
    }

    if (availableStock < qty) {
      throw new AppError(
        409,
        `Stock insuffisant pour ${product.name} (${variantLabel}). Stock disponible : ${Math.max(0, availableStock)}.`,
        'INSUFFICIENT_STOCK'
      );
    }

    resolvedItems.push({
      productId: product.id,
      variantId,
      productName: product.name,
      variantLabel,
      unitPriceFcfa: unitPrice,
      quantity: qty,
      totalFcfa: unitPrice * qty,
      imageUrl: product.images[0] ?? null,
      availableStock,
    });
  }

  const subtotalFcfa = resolvedItems.reduce((sum, item) => sum + item.totalFcfa, 0);

  // Code promo
  let discountFcfa = 0;
  let appliedPromo: { id: string; code: string } | null = null;

  if (params.promoCode && params.promoCode.trim()) {
    const codeUpper = params.promoCode.trim().toUpperCase();
    const promo = await prisma.promoCode.findUnique({ where: { code: codeUpper } });
    const now = new Date();
    if (!promo || !promo.isActive) {
      throw new AppError(400, 'Code promotionnel invalide ou inactif.', 'INVALID_PROMO');
    }
    if (promo.startsAt && promo.startsAt > now) {
      throw new AppError(400, 'Ce code promotionnel n’est pas encore actif.', 'PROMO_NOT_STARTED');
    }
    if (promo.expiresAt && promo.expiresAt < now) {
      throw new AppError(400, 'Ce code promotionnel a expiré.', 'PROMO_EXPIRED');
    }
    if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) {
      throw new AppError(400, 'Ce code promotionnel a atteint sa limite d’utilisation.', 'PROMO_EXHAUSTED');
    }
    if (subtotalFcfa < promo.minOrderFcfa) {
      throw new AppError(
        400,
        `Ce code requiert un montant minimum de ${promo.minOrderFcfa.toLocaleString('fr-FR')} FCFA.`,
        'PROMO_MIN_ORDER'
      );
    }

    if (promo.discountType === DiscountType.PERCENTAGE) {
      discountFcfa = Math.min(subtotalFcfa, Math.round((subtotalFcfa * promo.discountValue) / 100));
    } else {
      discountFcfa = Math.min(subtotalFcfa, promo.discountValue);
    }
    appliedPromo = { id: promo.id, code: promo.code };
  }

  // Zone de livraison
  let deliveryZone = null;
  if (params.deliveryZoneId) {
    deliveryZone = await prisma.deliveryZone.findFirst({
      where: { id: params.deliveryZoneId, isActive: true },
    });
  } else if (params.city && params.district) {
    deliveryZone = await prisma.deliveryZone.findFirst({
      where: {
        city: { equals: params.city.trim(), mode: 'insensitive' },
        district: { equals: params.district.trim(), mode: 'insensitive' },
        isActive: true,
      },
    });
  }

  const rawDeliveryFee = deliveryZone ? deliveryZone.feeFcfa : defaultFee;
  const netAfterDiscount = Math.max(0, subtotalFcfa - discountFcfa);
  const deliveryFeeFcfa =
    freeThreshold > 0 && netAfterDiscount >= freeThreshold ? 0 : rawDeliveryFee;

  const totalFcfa = netAfterDiscount + deliveryFeeFcfa;

  return {
    items: resolvedItems,
    subtotalFcfa,
    discountFcfa,
    deliveryFeeFcfa,
    totalFcfa,
    freeShippingThresholdFcfa: freeThreshold,
    deliveryZone,
    appliedPromo,
  };
}

export async function createOrder(input: CreateOrderInput) {
  const normalizedPhone = normalizeBeninPhone(input.customerPhone);
  if (!isValidBeninPhone(normalizedPhone)) {
    throw new AppError(
      400,
      'Numéro de téléphone invalide. Exemple : +229 01 97 00 00 00.',
      'INVALID_PHONE'
    );
  }

  const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
  const enabledMethods = (settings?.enabledPaymentMethods ?? {}) as Record<string, boolean>;
  if (enabledMethods[input.paymentMethod] === false) {
    throw new AppError(
      400,
      'Ce mode de paiement est temporairement désactivé.',
      'PAYMENT_METHOD_DISABLED'
    );
  }

  const calc = await calculateOrderTotals({
    items: input.items,
    deliveryZoneId: input.deliveryZoneId,
    city: input.city,
    district: input.district,
    promoCode: input.promoCode,
  });

  const cleanName = sanitizeText(input.customerName);
  const cleanAddress = sanitizeText(input.deliveryAddress);
  const cleanCity = sanitizeText(input.city);
  const cleanDistrict = sanitizeText(input.district);
  const cleanInstructions = input.deliveryInstructions
    ? sanitizeText(input.deliveryInstructions)
    : null;

  return prisma.$transaction(async (tx) => {
    const customer = await tx.customer.upsert({
      where: { phone: normalizedPhone },
      update: {
        fullName: cleanName,
        email: input.customerEmail ?? undefined,
        defaultAddress: cleanAddress,
        defaultCity: cleanCity,
        defaultDistrict: cleanDistrict,
      },
      create: {
        fullName: cleanName,
        phone: normalizedPhone,
        email: input.customerEmail ?? null,
        defaultAddress: cleanAddress,
        defaultCity: cleanCity,
        defaultDistrict: cleanDistrict,
      },
    });

    let orderNumber = generateOrderNumber();
    for (let attempt = 0; attempt < 5; attempt++) {
      const exists = await tx.order.findUnique({ where: { orderNumber } });
      if (!exists) break;
      orderNumber = generateOrderNumber();
    }

    const order = await tx.order.create({
      data: {
        orderNumber,
        customerId: customer.id,
        customerName: cleanName,
        customerPhone: normalizedPhone,
        customerEmail: input.customerEmail ?? null,
        deliveryAddress: cleanAddress,
        city: cleanCity,
        district: cleanDistrict,
        deliveryInstructions: cleanInstructions,
        deliveryZoneId: calc.deliveryZone?.id ?? null,
        subtotalFcfa: calc.subtotalFcfa,
        discountFcfa: calc.discountFcfa,
        deliveryFeeFcfa: calc.deliveryFeeFcfa,
        totalFcfa: calc.totalFcfa,
        promoCodeUsed: calc.appliedPromo?.code ?? null,
        status: OrderStatus.NEW,
        paymentMethod: input.paymentMethod,
        paymentStatus: PaymentStatus.PENDING,
        stockStatus: OrderStockStatus.RESERVED,
        channel: input.channel ?? OrderChannel.WEB,
        items: {
          create: calc.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            productName: item.productName,
            variantLabel: item.variantLabel,
            unitPriceFcfa: item.unitPriceFcfa,
            quantity: item.quantity,
            totalFcfa: item.totalFcfa,
            imageUrl: item.imageUrl,
          })),
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: OrderStatus.NEW,
            note: `Commande créée (${input.paymentMethod}) — Stock réservé`,
          },
        },
      },
      include: {
        items: true,
        statusHistory: true,
      },
    });

    // Réservation atomique du stock (empêche toute survente)
    await reserveStockForOrder(tx, order.id, calc.items, order.orderNumber);

    // Incrémenter l'utilisation du code promo si appliqué
    if (calc.appliedPromo) {
      await tx.promoCode.update({
        where: { id: calc.appliedPromo.id },
        data: { usedCount: { increment: 1 } },
      });
    }

    await createAdminNotification(
      {
        type: NotificationType.NEW_ORDER,
        title: 'Nouvelle commande reçue',
        message: `${order.orderNumber} — ${order.customerName} (${order.totalFcfa.toLocaleString('fr-FR')} FCFA).`,
        link: '/aurie/orders',
      },
      tx
    );

    return order;
  });
}

export async function updateOrderStatus(params: {
  orderId: string;
  status: OrderStatus;
  paymentStatus?: PaymentStatus;
  note?: string;
  adminNotes?: string;
  changedByUserId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });
    if (!order) {
      throw new AppError(404, 'Commande introuvable.', 'ORDER_NOT_FOUND');
    }

    let nextStockStatus = order.stockStatus;

    // Gestion automatique du stock selon la transition de statut
    const isConfirmingOrFulfilling =
      params.status === OrderStatus.CONFIRMED ||
      params.status === OrderStatus.PREPARING ||
      params.status === OrderStatus.SHIPPED ||
      params.status === OrderStatus.DELIVERED;

    if (isConfirmingOrFulfilling && order.stockStatus !== OrderStockStatus.DEDUCTED) {
      await deductStockForOrder(
        tx,
        order.id,
        order.items,
        order.orderNumber,
        order.stockStatus === OrderStockStatus.RESERVED,
        params.changedByUserId
      );
      nextStockStatus = OrderStockStatus.DEDUCTED;
    }

    if (
      params.status === OrderStatus.CANCELLED &&
      (order.stockStatus === OrderStockStatus.RESERVED ||
        order.stockStatus === OrderStockStatus.DEDUCTED)
    ) {
      await releaseStockForOrder(
        tx,
        order.id,
        order.items,
        order.orderNumber,
        order.stockStatus === OrderStockStatus.DEDUCTED ? 'DEDUCTED' : 'RESERVED',
        'Annulation de commande par administration',
        params.changedByUserId
      );
      nextStockStatus = OrderStockStatus.RELEASED;
    }

    let nextPaymentStatus = params.paymentStatus ?? order.paymentStatus;
    if (
      params.status === OrderStatus.DELIVERED &&
      order.paymentMethod === PaymentMethod.CASH_ON_DELIVERY &&
      !params.paymentStatus
    ) {
      nextPaymentStatus = PaymentStatus.PAID;
    }

    const updated = await tx.order.update({
      where: { id: order.id },
      data: {
        status: params.status,
        paymentStatus: nextPaymentStatus,
        stockStatus: nextStockStatus,
        adminNotes: params.adminNotes !== undefined ? sanitizeText(params.adminNotes) : order.adminNotes,
      },
      include: {
        items: true,
        payments: { orderBy: { createdAt: 'desc' } },
        statusHistory: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (params.status !== order.status || params.note) {
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: params.status,
          note: params.note ? sanitizeText(params.note) : `Statut mis à jour vers ${params.status}`,
          changedByUserId: params.changedByUserId,
        },
      });
    }

    return updated;
  });
}

export async function trackOrderSecurely(orderNumber: string, phone: string) {
  const cleanNumber = orderNumber.trim().toUpperCase();
  const normalizedPhone = normalizeBeninPhone(phone);

  if (!cleanNumber || !normalizedPhone) {
    throw new AppError(
      400,
      'Veuillez renseigner votre numéro de commande et votre numéro de téléphone.',
      'MISSING_TRACKING_CREDENTIALS'
    );
  }

  const order = await prisma.order.findUnique({
    where: { orderNumber: cleanNumber },
    include: {
      items: true,
      statusHistory: { orderBy: { createdAt: 'asc' } },
      payments: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          provider: true,
          paymentMethod: true,
          providerReference: true,
          amountFcfa: true,
          status: true,
          verifiedServerSide: true,
          verifiedAt: true,
          failureReason: true,
          createdAt: true,
        },
      },
    },
  });

  // Vérification sécurisée : numéro de commande + téléphone normalisé doivent correspondre
  if (!order || order.customerPhone !== normalizedPhone) {
    throw new AppError(
      404,
      'Aucune commande trouvée correspondant à ce numéro et ce téléphone.',
      'ORDER_NOT_FOUND'
    );
  }

  return order;
}
