import { PaymentMethod, PaymentStatus } from '@prisma/client';

export interface InitiatePaymentInput {
  orderId: string;
  orderNumber: string;
  amountFcfa: number;
  currency: 'XOF';
  paymentMethod: PaymentMethod;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  idempotencyKey: string;
  callbackUrl: string;
}

export interface InitiatePaymentResult {
  providerReference: string;
  status: PaymentStatus;
  checkoutUrl?: string;
  instructions: string;
  mode: 'sandbox' | 'live';
  rawResponse?: Record<string, unknown>;
}

export interface VerifyPaymentResult {
  providerReference: string;
  status: PaymentStatus;
  verifiedServerSide: boolean;
  amountFcfa?: number;
  failureReason?: string;
  rawResponse?: Record<string, unknown>;
}

export interface ParsedWebhookEvent {
  providerReference: string;
  status: PaymentStatus;
  amountFcfa?: number;
  failureReason?: string;
  rawPayload: Record<string, unknown>;
}

export interface ProviderConfigStatus {
  id: string;
  label: string;
  supportedMethods: PaymentMethod[];
  configured: boolean;
  mode: 'sandbox' | 'live';
  missingEnvVars: string[];
  description: string;
}

export interface PaymentProvider {
  readonly id: string;
  readonly label: string;
  readonly supportedMethods: PaymentMethod[];
  getConfigurationStatus(): ProviderConfigStatus;
  initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;
  verifyPaymentServerSide(providerReference: string): Promise<VerifyPaymentResult>;
  verifyWebhookSignature(rawBody: string, headers: Record<string, string | string[] | undefined>): boolean;
  parseWebhookPayload(payload: Record<string, unknown>): ParsedWebhookEvent | null;
}
