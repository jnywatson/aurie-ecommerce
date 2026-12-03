import { PaymentMethod, PaymentStatus } from '@prisma/client';
import {
  InitiatePaymentInput,
  InitiatePaymentResult,
  ParsedWebhookEvent,
  PaymentProvider,
  ProviderConfigStatus,
  VerifyPaymentResult,
} from '../types';

export class CashOnDeliveryProvider implements PaymentProvider {
  readonly id = 'cod';
  readonly label = 'Paiement à la livraison';
  readonly supportedMethods: PaymentMethod[] = [PaymentMethod.CASH_ON_DELIVERY];

  getConfigurationStatus(): ProviderConfigStatus {
    return {
      id: this.id,
      label: this.label,
      supportedMethods: this.supportedMethods,
      configured: true,
      mode: 'live',
      missingEnvVars: [],
      description: 'Encaissement en espèces ou Mobile Money à la remise du colis au client.',
    };
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    return {
      providerReference: `COD-${input.orderNumber}`,
      status: PaymentStatus.PENDING,
      mode: 'live',
      instructions:
        'Votre commande est enregistrée. Vous réglerez le montant directement au livreur lors de la réception.',
      rawResponse: { method: 'CASH_ON_DELIVERY', orderNumber: input.orderNumber },
    };
  }

  async verifyPaymentServerSide(providerReference: string): Promise<VerifyPaymentResult> {
    // Le paiement à la livraison est confirmé par l'administrateur lors de la livraison effective
    return {
      providerReference,
      status: PaymentStatus.PENDING,
      verifiedServerSide: true,
      rawResponse: { note: 'Confirmation manuelle par l’administrateur à la livraison' },
    };
  }

  verifyWebhookSignature(): boolean {
    return false;
  }

  parseWebhookPayload(): ParsedWebhookEvent | null {
    return null;
  }
}
