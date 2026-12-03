import { Router } from 'express';
import { PaymentStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma';
import { env } from '../config/env';
import { authenticate, requireAdmin } from '../middleware/auth';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';
import { logAdminAction } from '../middleware/audit';
import {
  applyVerifiedPaymentStatus,
  getPaymentMethodsSummary,
  handleProviderWebhook,
  initiateOrderPayment,
  verifyTransactionWithProvider,
} from '../services/payment/payment.service';
import { computeHmacSha256 } from '../utils/crypto';
import { normalizeBeninPhone } from '../utils/phone';

const router = Router();

router.get(
  '/methods',
  asyncHandler(async (_req, res) => {
    const settings = await prisma.storeSettings.findUnique({ where: { id: 'default' } });
    res.json(getPaymentMethodsSummary(settings?.enabledPaymentMethods));
  })
);

const initiateSchema = z.object({
  orderId: z.string().uuid(),
  phoneNumber: z.string().min(8).max(25).optional(),
  idempotencyKey: z.string().min(6).max(120).optional(),
  providerId: z.string().max(40).optional(),
});

router.post(
  '/initiate',
  validateBody(initiateSchema),
  asyncHandler(async (req, res) => {
    const result = await initiateOrderPayment(req.body);
    res.status(result.duplicatePrevented ? 200 : 201).json(result);
  })
);

/**
 * Vérification côté serveur uniquement : demande au prestataire le vrai statut de la transaction.
 * Le navigateur ne peut JAMAIS envoyer un statut "PAID" accepté sans preuve prestataire.
 */
router.post(
  '/:transactionId/verify',
  asyncHandler(async (req, res) => {
    const phone = typeof req.body?.phone === 'string' ? normalizeBeninPhone(req.body.phone) : '';
    const tx = await prisma.paymentTransaction.findUnique({
      where: { id: req.params.transactionId },
      include: { order: true },
    });
    if (!tx) {
      throw new AppError(404, 'Transaction introuvable.', 'TRANSACTION_NOT_FOUND');
    }
    if (phone && tx.order.customerPhone !== phone) {
      throw new AppError(403, 'Vérification refusée pour cette commande.', 'FORBIDDEN');
    }

    const result = await verifyTransactionWithProvider(tx.id);
    res.json(result);
  })
);

/**
 * Réception des webhooks FeexPay Bénin.
 * En live, le statut est revérifié avec l'API FeexPay; aucun secret webhook n'est requis.
 */
router.post(
  '/webhook/:provider',
  asyncHandler(async (req, res) => {
    const rawBody =
      (req as import('express').Request & { rawBody?: string }).rawBody ??
      JSON.stringify(req.body ?? {});

    const result = await handleProviderWebhook({
      providerId: req.params.provider,
      rawBody,
      parsedBody: (req.body ?? {}) as Record<string, unknown>,
      headers: req.headers,
    });

    res.json({
      received: true,
      alreadyProcessed: result.alreadyProcessed,
      pending: result.pending,
      orderNumber: result.order.orderNumber,
      paymentStatus: result.transaction.status,
    });
  })
);

/**
 * Simulation de retour webhook signé UNIQUEMENT en mode sandbox (tests / démonstration admin).
 * Génère une vraie signature HMAC serveur et passe par la chaîne de vérification complète.
 * Désactivé automatiquement si PAYMENT_MODE === 'live'.
 */
const sandboxSimulateSchema = z.object({
  providerReference: z.string().min(3),
  outcome: z.enum(['PAID', 'FAILED']),
  failureReason: z.string().max(200).optional(),
});

router.post(
  '/sandbox/simulate',
  authenticate,
  requireAdmin,
  validateBody(sandboxSimulateSchema),
  asyncHandler(async (req, res) => {
    if (env.PAYMENT_MODE !== 'sandbox') {
      throw new AppError(
        403,
        'La simulation sandbox est désactivée en mode production (PAYMENT_MODE=live).',
        'SANDBOX_DISABLED'
      );
    }

    const tx = await prisma.paymentTransaction.findUnique({
      where: { providerReference: req.body.providerReference },
    });
    if (!tx) {
      throw new AppError(404, 'Transaction introuvable.', 'TRANSACTION_NOT_FOUND');
    }

    const simulatedPayload = {
      event: req.body.outcome === 'PAID' ? 'transaction.approved' : 'transaction.declined',
      providerReference: tx.providerReference,
      amount: tx.amountFcfa,
      status: req.body.outcome === 'PAID' ? 'SUCCESS' : 'FAILED',
      isPaymentSucces: req.body.outcome === 'PAID',
      failureReason: req.body.failureReason || (req.body.outcome === 'FAILED' ? 'Solde insuffisant (simulation sandbox)' : undefined),
    };
    const rawBody = JSON.stringify(simulatedPayload);
    const sig = computeHmacSha256(rawBody, env.SANDBOX_WEBHOOK_SECRET);

    const result = await handleProviderWebhook({
      providerId: tx.provider,
      rawBody,
      parsedBody: simulatedPayload,
      headers: { 'x-aurie-webhook-signature': sig },
    });

    await logAdminAction(req, 'SANDBOX_PAYMENT_SIMULATION', 'PaymentTransaction', tx.id, {
      outcome: req.body.outcome,
      providerReference: tx.providerReference,
    });

    res.json({
      simulated: true,
      transaction: result.transaction,
      order: result.order,
    });
  })
);

/**
 * Confirmation manuelle d'encaissement par l'administrateur (ex: Paiement à la livraison encaissé).
 */
router.post(
  '/admin/confirm-cod/:orderId',
  authenticate,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const tx = await prisma.paymentTransaction.findFirst({
      where: { orderId: req.params.orderId },
      orderBy: { createdAt: 'desc' },
    });
    if (!tx || !tx.providerReference) {
      throw new AppError(404, 'Transaction associée introuvable.', 'TRANSACTION_NOT_FOUND');
    }
    const result = await applyVerifiedPaymentStatus({
      providerReference: tx.providerReference,
      newStatus: PaymentStatus.PAID,
      verifiedByAdminUserId: req.user!.id,
    });
    await logAdminAction(req, 'CONFIRM_COD_PAYMENT', 'Order', req.params.orderId, {
      providerReference: tx.providerReference,
    });
    res.json(result);
  })
);

export default router;
