import crypto from 'crypto';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import { env } from '../../../config/env';
import { computeHmacSha256, timingSafeEqualHex } from '../../../utils/crypto';
import {
  InitiatePaymentInput,
  InitiatePaymentResult,
  ParsedWebhookEvent,
  PaymentProvider,
  ProviderConfigStatus,
  VerifyPaymentResult,
} from '../types';

const METHOD_TO_FEEXPAY_CHANNEL: Partial<Record<PaymentMethod, string>> = {
  [PaymentMethod.MTN_MOMO]: 'mtn',
  [PaymentMethod.MOOV_MONEY]: 'moov',
  [PaymentMethod.CELTIIS_CASH]: 'celtiis_bj',
};

/**
 * Prestataire unique Mobile Money pour AURIE : FeexPay Bénin.
 * Supporte MTN Mobile Money, Moov Money et Celtiis Cash via l'API officielle FeexPay.
 * Endpoints officiels :
 * - POST /api/transactions/public/requesttopay/{mtn|moov|celtiis_bj}
 * - GET  /api/transactions/public/single/status/{reference}
 */
export class FeexPayProvider implements PaymentProvider {
  readonly id = 'feexpay';
  readonly label = 'FeexPay Bénin (MTN MoMo, Moov Money, Celtiis Cash)';
  readonly supportedMethods: PaymentMethod[] = [
    PaymentMethod.MTN_MOMO,
    PaymentMethod.MOOV_MONEY,
    PaymentMethod.CELTIIS_CASH,
  ];

  private getBaseUrl(): string {
    return env.FEEXPAY_ENV === 'live'
      ? 'https://api-v2.feexpay.me'
      : 'https://sandbox-api.feexpay.me';
  }

  private isApiConfigured(): boolean {
    return Boolean(
      env.FEEXPAY_API_KEY &&
        env.FEEXPAY_API_KEY.trim().length > 8 &&
        env.FEEXPAY_SHOP_ID &&
        env.FEEXPAY_SHOP_ID.trim().length > 2
    );
  }

  getConfigurationStatus(): ProviderConfigStatus {
    const missing: string[] = [];
    if (!env.FEEXPAY_API_KEY) missing.push('FEEXPAY_API_KEY');
    if (!env.FEEXPAY_SHOP_ID) missing.push('FEEXPAY_SHOP_ID');
    if (!env.FEEXPAY_WEBHOOK_SECRET) missing.push('FEEXPAY_WEBHOOK_SECRET');

    return {
      id: this.id,
      label: this.label,
      supportedMethods: this.supportedMethods,
      configured: missing.length === 0,
      mode: this.isApiConfigured() && env.PAYMENT_MODE === 'live' ? 'live' : 'sandbox',
      missingEnvVars: missing,
      description:
        'Passerelle unique AURIE au Bénin (MTN Mobile Money, Moov Money, Celtiis Cash). Configurez FEEXPAY_API_KEY, FEEXPAY_SHOP_ID et FEEXPAY_WEBHOOK_SECRET dans .env.',
    };
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    const channel = METHOD_TO_FEEXPAY_CHANNEL[input.paymentMethod] || 'mtn';

    if (this.isApiConfigured()) {
      const response = await fetch(
        `${this.getBaseUrl()}/api/transactions/public/requesttopay/${channel}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.FEEXPAY_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: input.amountFcfa,
            phoneNumber: input.customerPhone,
            shop: env.FEEXPAY_SHOP_ID,
            description: `Commande AURIE ${input.orderNumber}`,
            callback_info: {
              orderId: input.orderId,
              orderNumber: input.orderNumber,
              idempotencyKey: input.idempotencyKey,
            },
          }),
        }
      );

      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        throw new Error(
          `FeexPay requesttopay error (${response.status}): ${JSON.stringify(data)}`
        );
      }

      const providerRef = String(
        data.reference ?? data.order_id ?? data.id ?? `FXP-${Date.now()}`
      );
      const remoteStatus = String(data.status ?? 'PENDING').toUpperCase();
      let status: PaymentStatus = PaymentStatus.PROCESSING;
      if (remoteStatus === 'FAILED' || remoteStatus === 'DECLINED') {
        status = PaymentStatus.FAILED;
      }

      return {
        providerReference: providerRef,
        status,
        checkoutUrl: typeof data.payment_url === 'string' ? data.payment_url : undefined,
        instructions:
          'Une demande de paiement FeexPay vient d’être envoyée sur votre téléphone Mobile Money. Validez avec votre code PIN ; la confirmation sera vérifiée automatiquement côté serveur.',
        mode: env.FEEXPAY_ENV === 'live' ? 'live' : 'sandbox',
        rawResponse: data,
      };
    }

    // Mode sandbox intégré en attendant les identifiants FeexPay (FEEXPAY_API_KEY / FEEXPAY_SHOP_ID)
    const sandboxRef = `FXP-SBX-${input.orderNumber}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    return {
      providerReference: sandboxRef,
      status: PaymentStatus.PROCESSING,
      mode: 'sandbox',
      instructions:
        'Paiement FeexPay initialisé (mode sandbox en attente de vos clés FEEXPAY_API_KEY & FEEXPAY_SHOP_ID). La validation est strictement effectuée côté serveur via webhook ou vérification FeexPay.',
      rawResponse: {
        provider: 'feexpay',
        channel,
        sandbox: true,
        phoneNumber: input.customerPhone,
        amountFcfa: input.amountFcfa,
      },
    };
  }

  async verifyPaymentServerSide(providerReference: string): Promise<VerifyPaymentResult> {
    if (this.isApiConfigured() && !providerReference.startsWith('FXP-SBX-')) {
      const response = await fetch(
        `${this.getBaseUrl()}/api/transactions/public/single/status/${encodeURIComponent(
          providerReference
        )}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${env.FEEXPAY_API_KEY}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        return {
          providerReference,
          status: PaymentStatus.PENDING,
          verifiedServerSide: false,
          failureReason: `Erreur vérification FeexPay (${response.status})`,
          rawResponse: data,
        };
      }

      const remoteStatus = String(data.status ?? '').toUpperCase();
      let status: PaymentStatus = PaymentStatus.PROCESSING;
      if (remoteStatus === 'SUCCESSFUL' || remoteStatus === 'SUCCESS' || remoteStatus === 'PAID') {
        status = PaymentStatus.PAID;
      } else if (
        remoteStatus === 'FAILED' ||
        remoteStatus === 'CANCELLED' ||
        remoteStatus === 'DECLINED'
      ) {
        status = PaymentStatus.FAILED;
      }

      return {
        providerReference,
        status,
        verifiedServerSide: true,
        amountFcfa: typeof data.amount === 'number' ? data.amount : Number(data.amount) || undefined,
        failureReason:
          status === PaymentStatus.FAILED
            ? String(data.reason ?? `Statut FeexPay : ${remoteStatus}`)
            : undefined,
        rawResponse: data,
      };
    }

    return {
      providerReference,
      status: PaymentStatus.PROCESSING,
      verifiedServerSide: true,
      rawResponse: {
        provider: 'feexpay',
        sandbox: true,
        note: 'En attente de confirmation serveur FeexPay (webhook signé ou vérification live)',
      },
    };
  }

  verifyWebhookSignature(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>
  ): boolean {
    const secret =
      env.FEEXPAY_WEBHOOK_SECRET ||
      (env.PAYMENT_MODE === 'sandbox' ? env.SANDBOX_WEBHOOK_SECRET : '');
    if (!secret) return false;

    const rawSig =
      headers['x-feexpay-signature'] ??
      headers['x-webhook-signature'] ??
      headers['x-aurie-webhook-signature'];
    const sigHeader = Array.isArray(rawSig) ? rawSig[0] : rawSig;
    if (!sigHeader) return false;

    if (sigHeader === secret) return true;

    const expected = computeHmacSha256(rawBody, secret);
    return timingSafeEqualHex(expected, sigHeader);
  }

  parseWebhookPayload(payload: Record<string, unknown>): ParsedWebhookEvent | null {
    const providerReference = String(
      payload.reference ?? payload.order_id ?? payload.providerReference ?? ''
    );
    if (!providerReference) return null;

    const rawStatus = String(payload.status ?? payload.event ?? '').toUpperCase();
    let status: PaymentStatus = PaymentStatus.PROCESSING;
    if (
      rawStatus === 'SUCCESSFUL' ||
      rawStatus === 'SUCCESS' ||
      rawStatus === 'PAID' ||
      rawStatus.includes('APPROVED')
    ) {
      status = PaymentStatus.PAID;
    } else if (
      rawStatus === 'FAILED' ||
      rawStatus === 'CANCELLED' ||
      rawStatus === 'DECLINED' ||
      rawStatus.includes('FAILED')
    ) {
      status = PaymentStatus.FAILED;
    }

    return {
      providerReference,
      status,
      amountFcfa:
        typeof payload.amount === 'number'
          ? payload.amount
          : Number(payload.amount) || undefined,
      failureReason:
        status === PaymentStatus.FAILED
          ? String(payload.reason ?? payload.failureReason ?? 'Paiement FeexPay refusé')
          : undefined,
      rawPayload: payload,
    };
  }
}
