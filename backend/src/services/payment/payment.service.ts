import crypto from 'crypto';
import {
  NotificationType,
  OrderStatus,
  OrderStockStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { AppError } from '../../middleware/errorHandler';
import { logger } from '../../utils/logger';
import { normalizeBeninPhone } from '../../utils/phone';
import { deductStockForOrder, releaseStockForOrder, reserveStockForOrder } from '../stock.service';
import { createAdminNotification } from '../notification.service';
import { paymentRegistry } from './registry';

export async function initiateOrderPayment(params: {
  orderId: string;
  idempotencyKey?: string;
  phoneNumber?: string;
  providerId?: string;
}) {
  const order = await prisma.order.findUnique({
    where: { id: params.orderId },
    include: {
      items: true,
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!order) {
    throw new AppError(404, 'Commande introuvable.', 'ORDER_NOT_FOUND');
  }

  if (order.status === OrderStatus.CANCELLED) {
    throw new AppError(400, 'Impossible de payer une commande annulée.', 'ORDER_CANCELLED');
  }

  // Protection contre les doubles paiements
  if (order.paymentStatus === PaymentStatus.PAID) {
    throw new AppError(409, 'Cette commande a déjà été payée.', 'ALREADY_PAID');
  }

  const idempotencyKey =
    params.idempotencyKey?.trim() ||
    `pay-${order.orderNumber}-${order.paymentMethod}-${crypto.randomUUID().slice(0, 8)}`;

  // Si la même clé d'idempotence a déjà créé une transaction, la retourner sans dupliquer
  const existingByKey = await prisma.paymentTransaction.findUnique({
    where: { idempotencyKey },
  });
  if (existingByKey) {
    return {
      transaction: existingByKey,
      duplicatePrevented: true,
      instructions:
        'Une tentative de paiement identique existe déjà pour cette commande (protection anti-doublon active).',
    };
  }

  // Vérifier s'il existe déjà une transaction en cours pour éviter un double débit accidentel
  const existingInFlight = order.payments.find(
    (p) =>
      p.status === PaymentStatus.PROCESSING &&
      Date.now() - new Date(p.createdAt).getTime() < 2 * 60 * 1000
  );
  if (existingInFlight && !params.idempotencyKey) {
    return {
      transaction: existingInFlight,
      duplicatePrevented: true,
      instructions:
        'Un paiement est déjà en cours de traitement pour cette commande. Patientez ou vérifiez son statut.',
    };
  }

  // Si le stock avait été libéré suite à un échec précédent, re-réserver le stock avant de retenter le paiement
  if (order.stockStatus === OrderStockStatus.RELEASED || order.stockStatus === OrderStockStatus.NONE) {
    await prisma.$transaction(async (tx) => {
      await reserveStockForOrder(tx, order.id, order.items, order.orderNumber);
      await tx.order.update({
        where: { id: order.id },
        data: { stockStatus: OrderStockStatus.RESERVED },
      });
    });
  }

  const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
  const preferredProvider = params.providerId || settings?.activePaymentProvider || 'feexpay';
  const provider = paymentRegistry.resolveForMethod(order.paymentMethod, preferredProvider);

  const phone = params.phoneNumber ? normalizeBeninPhone(params.phoneNumber) : order.customerPhone;

  const initResult = await provider.initiatePayment({
    orderId: order.id,
    orderNumber: order.orderNumber,
    amountFcfa: order.totalFcfa,
    currency: 'XOF',
    paymentMethod: order.paymentMethod,
    customerName: order.customerName,
    customerPhone: phone,
    customerEmail: order.customerEmail,
    idempotencyKey,
    callbackUrl: `${env.APP_URL}/suivi?order=${encodeURIComponent(order.orderNumber)}`,
  });

  const transaction = await prisma.$transaction(async (tx) => {
    const created = await tx.paymentTransaction.create({
      data: {
        orderId: order.id,
        provider: provider.id,
        paymentMethod: order.paymentMethod,
        idempotencyKey,
        providerReference: initResult.providerReference,
        amountFcfa: order.totalFcfa,
        currency: 'XOF',
        phoneNumber: phone,
        status: initResult.status,
        verifiedServerSide: false,
        rawResponse: initResult.rawResponse
          ? (initResult.rawResponse as Prisma.InputJsonValue)
          : undefined,
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: { paymentStatus: initResult.status },
    });

    return created;
  });

  logger.info('Payment initiated', {
    orderNumber: order.orderNumber,
    provider: provider.id,
    providerReference: transaction.providerReference,
    status: transaction.status,
  });

  return {
    transaction,
    checkoutUrl: initResult.checkoutUrl,
    instructions: initResult.instructions,
    mode: initResult.mode,
    duplicatePrevented: false,
  };
}

/**
 * Applique un statut de paiement UNIQUEMENT après vérification serveur (webhook signé ou appel API prestataire).
 */
export async function applyVerifiedPaymentStatus(params: {
  providerReference: string;
  newStatus: PaymentStatus;
  verifiedAmountFcfa?: number;
  failureReason?: string;
  webhookPayload?: Record<string, unknown>;
  verifiedByAdminUserId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const transaction = await tx.paymentTransaction.findUnique({
      where: { providerReference: params.providerReference },
      include: {
        order: { include: { items: true } },
      },
    });

    if (!transaction) {
      throw new AppError(404, 'Transaction de paiement introuvable.', 'TRANSACTION_NOT_FOUND');
    }

    // Idempotence : si déjà payée, ne pas retraiter ni re-décrémenter le stock
    if (transaction.status === PaymentStatus.PAID && params.newStatus === PaymentStatus.PAID) {
      return { transaction, order: transaction.order, alreadyProcessed: true };
    }

    // Vérification du montant si le prestataire le retourne
    if (
      params.newStatus === PaymentStatus.PAID &&
      typeof params.verifiedAmountFcfa === 'number' &&
      params.verifiedAmountFcfa < transaction.amountFcfa
    ) {
      throw new AppError(
        400,
        `Montant vérifié (${params.verifiedAmountFcfa} FCFA) inférieur au montant attendu (${transaction.amountFcfa} FCFA).`,
        'AMOUNT_MISMATCH'
      );
    }

    const updatedTx = await tx.paymentTransaction.update({
      where: { id: transaction.id },
      data: {
        status: params.newStatus,
        verifiedServerSide: true,
        verifiedAt: new Date(),
        failureReason: params.failureReason ?? null,
        webhookPayload: params.webhookPayload
          ? (params.webhookPayload as Prisma.InputJsonValue)
          : undefined,
      },
    });

    let updatedOrder = transaction.order;

    if (params.newStatus === PaymentStatus.PAID) {
      // Décrémenter le stock si pas encore déduit
      let nextStockStatus = transaction.order.stockStatus;
      if (transaction.order.stockStatus !== OrderStockStatus.DEDUCTED) {
        await deductStockForOrder(
          tx,
          transaction.order.id,
          transaction.order.items,
          transaction.order.orderNumber,
          transaction.order.stockStatus === OrderStockStatus.RESERVED,
          params.verifiedByAdminUserId
        );
        nextStockStatus = OrderStockStatus.DEDUCTED;
      }

      const nextOrderStatus =
        transaction.order.status === OrderStatus.NEW
          ? OrderStatus.CONFIRMED
          : transaction.order.status;

      updatedOrder = await tx.order.update({
        where: { id: transaction.order.id },
        data: {
          paymentStatus: PaymentStatus.PAID,
          status: nextOrderStatus,
          stockStatus: nextStockStatus,
        },
        include: { items: true },
      });

      if (nextOrderStatus !== transaction.order.status) {
        await tx.orderStatusHistory.create({
          data: {
            orderId: transaction.order.id,
            fromStatus: transaction.order.status,
            toStatus: nextOrderStatus,
            note: `Paiement vérifié côté serveur (${transaction.provider} — réf. ${transaction.providerReference})`,
            changedByUserId: params.verifiedByAdminUserId,
          },
        });
      }

      await createAdminNotification(
        {
          type: NotificationType.PAYMENT_CONFIRMED,
          title: 'Paiement confirmé',
          message: `Commande ${transaction.order.orderNumber} payée (${transaction.amountFcfa.toLocaleString('fr-FR')} FCFA via ${transaction.paymentMethod}).`,
          link: `/aurie/orders`,
        },
        tx
      );
    } else if (
      params.newStatus === PaymentStatus.FAILED ||
      params.newStatus === PaymentStatus.CANCELLED
    ) {
      let nextStockStatus = transaction.order.stockStatus;
      if (transaction.order.stockStatus === OrderStockStatus.RESERVED) {
        await releaseStockForOrder(
          tx,
          transaction.order.id,
          transaction.order.items,
          transaction.order.orderNumber,
          'RESERVED',
          'Libération suite à échec de paiement'
        );
        nextStockStatus = OrderStockStatus.RELEASED;
      }

      updatedOrder = await tx.order.update({
        where: { id: transaction.order.id },
        data: {
          paymentStatus: params.newStatus,
          stockStatus: nextStockStatus,
        },
        include: { items: true },
      });

      await createAdminNotification(
        {
          type: NotificationType.PAYMENT_FAILED,
          title: 'Échec de paiement',
          message: `Le paiement de la commande ${transaction.order.orderNumber} a échoué (${params.failureReason ?? 'Refusé'}).`,
          link: `/aurie/orders`,
        },
        tx
      );
    }

    return { transaction: updatedTx, order: updatedOrder, alreadyProcessed: false };
  });
}

/**
 * Vérification serveur explicite auprès du prestataire (jamais sur la foi du client).
 */
export async function verifyTransactionWithProvider(transactionId: string) {
  const txRecord = await prisma.paymentTransaction.findUnique({
    where: { id: transactionId },
    include: { order: true },
  });
  if (!txRecord || !txRecord.providerReference) {
    throw new AppError(404, 'Transaction introuvable.', 'TRANSACTION_NOT_FOUND');
  }

  if (txRecord.status === PaymentStatus.PAID) {
    return { transaction: txRecord, order: txRecord.order, alreadyProcessed: true };
  }

  const provider = paymentRegistry.getById(txRecord.provider);
  if (!provider) {
    throw new AppError(400, `Prestataire inconnu : ${txRecord.provider}`, 'UNKNOWN_PROVIDER');
  }

  const verification = await provider.verifyPaymentServerSide(txRecord.providerReference);
  if (!verification.verifiedServerSide) {
    throw new AppError(
      502,
      verification.failureReason || 'Impossible de vérifier le paiement auprès du prestataire.',
      'VERIFICATION_UNAVAILABLE'
    );
  }

  if (verification.status === PaymentStatus.PAID || verification.status === PaymentStatus.FAILED) {
    return applyVerifiedPaymentStatus({
      providerReference: txRecord.providerReference,
      newStatus: verification.status,
      verifiedAmountFcfa: verification.amountFcfa,
      failureReason: verification.failureReason,
      webhookPayload: verification.rawResponse,
    });
  }

  return { transaction: txRecord, order: txRecord.order, alreadyProcessed: false };
}

export async function handleProviderWebhook(params: {
  providerId: string;
  rawBody: string;
  parsedBody: Record<string, unknown>;
  headers: Record<string, string | string[] | undefined>;
}) {
  const provider = paymentRegistry.getById(params.providerId);
  if (!provider) {
    throw new AppError(404, 'Prestataire de paiement inconnu.', 'UNKNOWN_PROVIDER');
  }

  const event = provider.parseWebhookPayload(params.parsedBody);
  if (!event) {
    throw new AppError(400, 'Payload webhook non reconnu.', 'INVALID_WEBHOOK_PAYLOAD');
  }

  if (params.providerId === 'feexpay' && env.PAYMENT_MODE === 'live') {
    const transaction = await prisma.paymentTransaction.findUnique({
      where: { providerReference: event.providerReference },
      include: { order: true },
    });
    if (!transaction || transaction.provider !== 'feexpay') {
      throw new AppError(404, 'Transaction FeexPay introuvable.', 'TRANSACTION_NOT_FOUND');
    }

    // FeexPay ne requiert pas de secret webhook : le payload reçu n'est jamais cru.
    // Le statut et le montant sont relus directement auprès de l'API FeexPay avec la clé privée.
    const verification = await provider.verifyPaymentServerSide(event.providerReference);
    if (!verification.verifiedServerSide) {
      throw new AppError(
        502,
        verification.failureReason || 'Impossible de vérifier le paiement auprès de FeexPay.',
        'FEEXPAY_VERIFICATION_UNAVAILABLE'
      );
    }

    if (verification.status !== PaymentStatus.PAID && verification.status !== PaymentStatus.FAILED) {
      logger.info('FeexPay webhook received while transaction is still pending', {
        providerReference: event.providerReference,
      });
      return { transaction, order: transaction.order, alreadyProcessed: false, pending: true };
    }

    if (verification.status === PaymentStatus.PAID && typeof verification.amountFcfa !== 'number') {
      throw new AppError(
        502,
        'FeexPay n’a pas retourné le montant vérifié de la transaction.',
        'FEEXPAY_AMOUNT_UNAVAILABLE'
      );
    }

    const verifiedResult = await applyVerifiedPaymentStatus({
      providerReference: event.providerReference,
      newStatus: verification.status,
      verifiedAmountFcfa: verification.amountFcfa,
      failureReason: verification.failureReason,
      webhookPayload: verification.rawResponse,
    });
    return { ...verifiedResult, pending: false };
  }

  const isSignatureValid = provider.verifyWebhookSignature(params.rawBody, params.headers);
  if (!isSignatureValid) {
    logger.warn('Rejected payment webhook with invalid signature', {
      provider: params.providerId,
    });
    throw new AppError(401, 'Signature webhook invalide.', 'INVALID_WEBHOOK_SIGNATURE');
  }

  const signedResult = await applyVerifiedPaymentStatus({
    providerReference: event.providerReference,
    newStatus: event.status,
    verifiedAmountFcfa: event.amountFcfa,
    failureReason: event.failureReason,
    webhookPayload: event.rawPayload,
  });
  return { ...signedResult, pending: false };
}

export function getPaymentMethodsSummary(enabledConfig: unknown) {
  const providers = paymentRegistry.listStatuses();
  return {
    paymentMode: env.PAYMENT_MODE,
    providers,
    enabledMethods: enabledConfig ?? {
      MTN_MOMO: true,
      MOOV_MONEY: true,
      CELTIIS_CASH: true,
      CASH_ON_DELIVERY: false,
    },
    methods: [
      {
        code: PaymentMethod.MTN_MOMO,
        label: 'MTN Mobile Money (via FeexPay)',
        description: 'Paiement instantané sécurisé MTN MoMo Bénin via FeexPay',
      },
      {
        code: PaymentMethod.MOOV_MONEY,
        label: 'Moov Money (via FeexPay)',
        description: 'Paiement instantané sécurisé Moov Money Bénin via FeexPay',
      },
      {
        code: PaymentMethod.CELTIIS_CASH,
        label: 'Celtiis Cash (via FeexPay)',
        description: 'Paiement instantané sécurisé Celtiis Cash Bénin via FeexPay',
      },
      {
        code: PaymentMethod.CASH_ON_DELIVERY,
        label: 'Paiement à la livraison',
        description: 'Option désactivée par défaut (paiement FeexPay privilégié)',
      },
    ],
  };
}
