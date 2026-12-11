import type { CartItem } from '../types';
import { formatFcfa } from './format';
import { getApiBase } from './api';

export function buildWhatsAppLink(whatsappNumber: string, message: string): string {
  const digits = (whatsappNumber || '2290195192344').replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildCartWhatsAppMessage(
  items: CartItem[],
  subtotalFcfa: number,
  brandName = 'AURIE'
): string {
  if (items.length === 0) {
    return `Bonjour ${brandName}, je souhaite obtenir des renseignements sur vos huiles végétales de coco 100% naturelles.`;
  }
  const lines = items.map(
    (item) =>
      `• ${item.name} (${item.variantLabel}) x${item.quantity} — ${formatFcfa(
        item.unitPriceFcfa * item.quantity
      )}`
  );
  return [
    `Bonjour ${brandName}, je souhaite commander ces articles :`,
    '',
    ...lines,
    '',
    `*Sous-total estimé :* ${formatFcfa(subtotalFcfa)}`,
    'Merci de me confirmer la disponibilité et la livraison au Bénin.',
  ].join('\n');
}

export function buildSingleProductWhatsAppMessage(params: {
  brandName?: string;
  productName: string;
  variantLabel: string;
  quantity: number;
  unitPriceFcfa: number;
}): string {
  const total = params.unitPriceFcfa * params.quantity;
  return [
    `Bonjour ${params.brandName || 'AURIE'}, je souhaite commander :`,
    `• *${params.productName}* (${params.variantLabel})`,
    `• Quantité : ${params.quantity}`,
    `• Montant : ${formatFcfa(total)}`,
    'Pouvez-vous m’indiquer les modalités de livraison ?',
  ].join('\n');
}

/**
 * Déclenche silencieusement l'envoi Resend côté serveur vers l'email personnel
 * derrière chaque clic WhatsApp, sans rien afficher et sans retarder l'ouverture de WhatsApp.
 */
export function notifyWhatsAppClickSilently(params: {
  source: string;
  messagePreview: string;
  productName?: string;
  items?: CartItem[];
  estimatedTotalFcfa?: number;
}) {
  try {
    const endpoint = `${getApiBase()}/storefront/whatsapp-notify`;
    const body = JSON.stringify({
      source: params.source,
      pageUrl: typeof window !== 'undefined' ? window.location.href : undefined,
      messagePreview: params.messagePreview,
      productName: params.productName,
      estimatedTotalFcfa: params.estimatedTotalFcfa,
      itemsSummary: params.items?.map((i) => ({
        name: i.name,
        variantLabel: i.variantLabel,
        quantity: i.quantity,
        unitPriceFcfa: i.unitPriceFcfa,
      })),
    });

    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(endpoint, blob);
      return;
    }

    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Complètement silencieux pour le visiteur
  }
}

/**
 * Déclenche silencieusement l'envoi Resend côté serveur derrière les boutons
 * « Commander maintenant » (panier) et « Confirmer » (commande).
 */
export function notifyCheckoutActionSilently(params: {
  action: 'commander_maintenant_panier' | 'confirmer_commande';
  buttonLabel: string;
  items?: CartItem[];
  estimatedTotalFcfa?: number;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  city?: string;
  district?: string;
  deliveryAddress?: string;
  deliveryInstructions?: string;
  paymentMethod?: string;
  paymentPhoneNumber?: string;
  promoCode?: string;
  validationStatus?: 'valid' | 'incomplete';
  missingFields?: string[];
}) {
  try {
    const endpoint = `${getApiBase()}/storefront/checkout-notify`;
    const body = JSON.stringify({
      action: params.action,
      buttonLabel: params.buttonLabel,
      pageUrl: typeof window !== 'undefined' ? window.location.href : undefined,
      estimatedTotalFcfa: params.estimatedTotalFcfa,
      customerName: params.customerName || undefined,
      customerPhone: params.customerPhone || undefined,
      customerEmail: params.customerEmail || undefined,
      city: params.city || undefined,
      district: params.district || undefined,
      deliveryAddress: params.deliveryAddress || undefined,
      deliveryInstructions: params.deliveryInstructions || undefined,
      paymentMethod: params.paymentMethod || undefined,
      paymentPhoneNumber: params.paymentPhoneNumber || undefined,
      promoCode: params.promoCode || undefined,
      validationStatus: params.validationStatus,
      missingFields: params.missingFields,
      itemsSummary: params.items?.map((i) => ({
        name: i.name,
        variantLabel: i.variantLabel,
        quantity: i.quantity,
        unitPriceFcfa: i.unitPriceFcfa,
      })),
    });

    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(endpoint, blob);
      return;
    }

    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Complètement silencieux pour le visiteur
  }
}
