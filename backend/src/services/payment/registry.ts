import { PaymentMethod } from '@prisma/client';
import { PaymentProvider, ProviderConfigStatus } from './types';
import { FeexPayProvider } from './providers/feexpay.provider';
import { CashOnDeliveryProvider } from './providers/cod.provider';

class PaymentProviderRegistry {
  private readonly providers = new Map<string, PaymentProvider>();

  constructor() {
    // FeexPay est la passerelle Mobile Money unique d'AURIE au Bénin
    this.register(new FeexPayProvider());
    this.register(new CashOnDeliveryProvider());
  }

  register(provider: PaymentProvider): void {
    this.providers.set(provider.id, provider);
  }

  getById(id: string): PaymentProvider | undefined {
    return this.providers.get(id);
  }

  resolveForMethod(method: PaymentMethod, preferredProviderId?: string): PaymentProvider {
    if (method === PaymentMethod.CASH_ON_DELIVERY) {
      return this.providers.get('cod')!;
    }
    if (preferredProviderId) {
      const preferred = this.providers.get(preferredProviderId);
      if (preferred && preferred.supportedMethods.includes(method)) {
        return preferred;
      }
    }
    const feexpay = this.providers.get('feexpay');
    if (feexpay && feexpay.supportedMethods.includes(method)) {
      return feexpay;
    }
    throw new Error(`Aucun prestataire FeexPay disponible pour ${method}`);
  }

  listStatuses(): ProviderConfigStatus[] {
    return Array.from(this.providers.values()).map((p) => p.getConfigurationStatus());
  }
}

export const paymentRegistry = new PaymentProviderRegistry();
