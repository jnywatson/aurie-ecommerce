import { env } from '../config/env';
import { logger } from '../utils/logger';
import { escapeHtml } from '../utils/sanitize';

export interface WhatsAppAlertEmailInput {
  source: string;
  pageUrl?: string;
  messagePreview: string;
  productName?: string;
  itemsSummary?: Array<{ name: string; variantLabel?: string; quantity: number; unitPriceFcfa: number }>;
  estimatedTotalFcfa?: number;
  ipAddress?: string;
  userAgent?: string;
}

export interface CheckoutActionAlertEmailInput {
  action: 'commander_maintenant_panier' | 'confirmer_commande';
  buttonLabel: string;
  pageUrl?: string;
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
  itemsSummary?: Array<{ name: string; variantLabel?: string; quantity: number; unitPriceFcfa: number }>;
  ipAddress?: string;
  userAgent?: string;
}

export interface NewOrderEmailInput {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryAddress: string;
  city: string;
  district: string;
  deliveryInstructions?: string | null;
  paymentMethod: string;
  subtotalFcfa: number;
  discountFcfa: number;
  deliveryFeeFcfa: number;
  totalFcfa: number;
  items: Array<{
    productName: string;
    variantLabel: string;
    quantity: number;
    unitPriceFcfa: number;
    totalFcfa: number;
  }>;
}

export function getEmailServiceStatus() {
  const configured = Boolean(env.RESEND_API_KEY && env.RESEND_API_KEY.trim().length > 5);
  return {
    provider: 'Resend',
    configured,
    recipientEmail: env.PERSONAL_ALERT_EMAIL,
    fromEmail: env.RESEND_FROM_EMAIL,
    missingEnvVars: configured ? [] : ['RESEND_API_KEY'],
  };
}

/** Envoie à l'adresse AURIE configurée le détail d'une commande créée. */
export async function sendNewOrderResendAlert(order: NewOrderEmailInput): Promise<void> {
  const to = env.PERSONAL_ALERT_EMAIL;
  if (!env.RESEND_API_KEY || env.RESEND_API_KEY.trim().length < 5) {
    logger.warn('Resend order alert skipped (RESEND_API_KEY non configurée)', {
      orderNumber: order.orderNumber,
    });
    return;
  }
  if (!to) {
    logger.warn('Resend order alert skipped (PERSONAL_ALERT_EMAIL non défini)', {
      orderNumber: order.orderNumber,
    });
    return;
  }

  const money = (value: number) =>
    `${value.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} FCFA`;
  const itemsHtml = order.items
    .map(
      (item) =>
        `<tr><td style="padding:8px;border-bottom:1px solid #eee;">${escapeHtml(item.productName)} (${escapeHtml(item.variantLabel)})</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:center;">${item.quantity}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${money(item.unitPriceFcfa)}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right;">${money(item.totalFcfa)}</td></tr>`
    )
    .join('');
  const details = [
    ['Nom', order.customerName],
    ['Téléphone', order.customerPhone],
    ['Email', order.customerEmail || 'Non renseigné'],
    ['Adresse', `${order.deliveryAddress}, ${order.district}, ${order.city}`],
    ['Instructions de livraison', order.deliveryInstructions || 'Aucune'],
    ['Paiement', order.paymentMethod],
  ];
  const detailsHtml = details
    .map(
      ([label, value]) =>
        `<tr><td style="padding:7px 10px;font-weight:bold;color:#143628;">${label}</td><td style="padding:7px 10px;">${escapeHtml(value)}</td></tr>`
    )
    .join('');
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:700px;margin:0 auto;color:#18221D;">
      <div style="background:#143628;color:#F6F0E6;padding:20px 24px;border-radius:12px 12px 0 0;">
        <h2 style="margin:0;font-size:20px;">Nouvelle commande AURIE</h2>
        <p style="margin:8px 0 0;color:#E5D2A3;">Commande ${escapeHtml(order.orderNumber)}</p>
      </div>
      <div style="padding:22px;border:1px solid #e7dfd1;border-top:0;border-radius:0 0 12px 12px;">
        <h3 style="color:#143628;">Coordonnées et livraison</h3>
        <table style="width:100%;border-collapse:collapse;background:#FBF8F3;">${detailsHtml}</table>
        <h3 style="color:#143628;margin-top:22px;">Articles commandés</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead><tr><th style="text-align:left;padding:8px;">Article</th><th>Qté</th><th style="text-align:right;">Prix unitaire</th><th style="text-align:right;">Total</th></tr></thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <table style="margin:18px 0 0 auto;min-width:240px;border-collapse:collapse;">
          <tr><td style="padding:5px 8px;">Sous-total</td><td style="padding:5px 8px;text-align:right;">${money(order.subtotalFcfa)}</td></tr>
          <tr><td style="padding:5px 8px;">Réduction</td><td style="padding:5px 8px;text-align:right;">− ${money(order.discountFcfa)}</td></tr>
          <tr><td style="padding:5px 8px;">Livraison</td><td style="padding:5px 8px;text-align:right;">${money(order.deliveryFeeFcfa)}</td></tr>
          <tr><td style="padding:8px;font-weight:bold;color:#143628;">Total</td><td style="padding:8px;text-align:right;font-weight:bold;color:#143628;">${money(order.totalFcfa)}</td></tr>
        </table>
      </div>
    </div>`;

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [to],
        subject: `[AURIE] Nouvelle commande ${order.orderNumber} — ${money(order.totalFcfa)}`,
        html,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      logger.warn('Resend API error for new order alert', {
        status: response.status,
        orderNumber: order.orderNumber,
        errText: await response.text().catch(() => ''),
      });
      return;
    }

    logger.info('Resend new order alert sent', { orderNumber: order.orderNumber });
  } catch (error) {
    logger.warn('Resend network error for new order alert', {
      orderNumber: order.orderNumber,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Envoie silencieusement une alerte email via Resend vers l'adresse AURIE
 * (contact@aurie.site) lors d'un clic sur un bouton WhatsApp.
 * Ne bloque jamais l'utilisateur et n'expose rien au frontend.
 */
export async function sendSilentWhatsAppResendAlert(
  input: WhatsAppAlertEmailInput
): Promise<{ sent: boolean; reason?: string }> {
  const to = env.PERSONAL_ALERT_EMAIL;
  if (!to) {
    return { sent: false, reason: 'PERSONAL_ALERT_EMAIL non défini' };
  }

  const nowStr = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date());

  const itemsHtml =
    input.itemsSummary && input.itemsSummary.length > 0
      ? `<h3 style="color:#143628;margin:16px 0 8px;">Articles dans le panier</h3>
         <ul style="padding-left:18px;margin:0;color:#333;">
           ${input.itemsSummary
             .map(
               (i) =>
                 `<li><strong>${escapeHtml(i.name)}</strong> ${
                   i.variantLabel ? `(${escapeHtml(i.variantLabel)})` : ''
                 } × ${i.quantity} — ${(i.unitPriceFcfa * i.quantity).toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} FCFA</li>`
             )
             .join('')}
         </ul>`
      : '';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e7dfd1;border-radius:12px;overflow:hidden;">
      <div style="background:#143628;color:#F6F0E6;padding:20px 24px;">
        <h2 style="margin:0;font-size:18px;letter-spacing:0.12em;">AURIE — Alerte Clic WhatsApp</h2>
        <p style="margin:6px 0 0;font-size:12px;color:#C6A45B;">Notification automatique silencieuse</p>
      </div>
      <div style="padding:24px;background:#ffffff;font-size:14px;line-height:1.6;color:#18221D;">
        <p>Un visiteur vient de cliquer sur un bouton <strong>WhatsApp</strong> sur la boutique AURIE.</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;background:#FBF8F3;border-radius:8px;">
          <tr><td style="padding:8px 12px;font-weight:bold;color:#143628;">Date / Heure</td><td style="padding:8px 12px;">${escapeHtml(nowStr)}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:bold;color:#143628;">Source du clic</td><td style="padding:8px 12px;">${escapeHtml(input.source)}</td></tr>
          ${input.productName ? `<tr><td style="padding:8px 12px;font-weight:bold;color:#143628;">Produit</td><td style="padding:8px 12px;">${escapeHtml(input.productName)}</td></tr>` : ''}
          ${typeof input.estimatedTotalFcfa === 'number' && input.estimatedTotalFcfa > 0 ? `<tr><td style="padding:8px 12px;font-weight:bold;color:#143628;">Montant estimé</td><td style="padding:8px 12px;"><strong>${input.estimatedTotalFcfa.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} FCFA</strong></td></tr>` : ''}
          ${input.pageUrl ? `<tr><td style="padding:8px 12px;font-weight:bold;color:#143628;">Page</td><td style="padding:8px 12px;">${escapeHtml(input.pageUrl)}</td></tr>` : ''}
        </table>
        ${itemsHtml}
        <h3 style="color:#143628;margin:16px 0 8px;">Message WhatsApp prérempli</h3>
        <pre style="white-space:pre-wrap;background:#F6F0E6;padding:12px;border-radius:8px;font-family:Arial,sans-serif;font-size:13px;margin:0;">${escapeHtml(input.messagePreview)}</pre>
      </div>
    </div>
  `;

  if (!env.RESEND_API_KEY || env.RESEND_API_KEY.trim().length < 5) {
    logger.info('WhatsApp silent Resend alert logged (RESEND_API_KEY non configurée)', {
      to,
      source: input.source,
      estimatedTotalFcfa: input.estimatedTotalFcfa,
    });
    return { sent: false, reason: 'RESEND_API_KEY non configurée' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [to],
        subject: `[AURIE WhatsApp] Nouveau clic (${input.source})${
          input.estimatedTotalFcfa ? ` — ${input.estimatedTotalFcfa} FCFA` : ''
        }`,
        html,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      logger.warn('Resend API error for WhatsApp alert', {
        status: response.status,
        errText,
      });
      return { sent: false, reason: `Resend HTTP ${response.status}` };
    }

    logger.info('Silent Resend email sent for WhatsApp click', {
      to,
      source: input.source,
    });
    return { sent: true };
  } catch (err) {
    logger.warn('Resend network error for WhatsApp alert', {
      error: err instanceof Error ? err.message : String(err),
    });
    return { sent: false, reason: 'Erreur réseau Resend' };
  }
}

/**
 * Envoie silencieusement une alerte email via Resend lorsqu'un client clique sur
 * « Commander maintenant » (panier) ou « Confirmer » (page commande).
 * Ne bloque jamais l'utilisateur et n'expose rien au frontend.
 */
export async function sendSilentCheckoutActionResendAlert(
  input: CheckoutActionAlertEmailInput
): Promise<{ sent: boolean; reason?: string }> {
  const to = env.PERSONAL_ALERT_EMAIL;
  if (!to) {
    return { sent: false, reason: 'PERSONAL_ALERT_EMAIL non défini' };
  }

  const nowStr = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date());

  const money = (value: number) =>
    `${value.toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} FCFA`;

  const actionTitle =
    input.action === 'commander_maintenant_panier'
      ? 'Clic « Commander maintenant » (Panier)'
      : 'Clic « Confirmer » (Formulaire de commande)';

  const rows: Array<[string, string]> = [
    ['Date / Heure', nowStr],
    ['Bouton cliqué', input.buttonLabel],
  ];

  if (typeof input.estimatedTotalFcfa === 'number' && input.estimatedTotalFcfa > 0) {
    rows.push(['Montant estimé', money(input.estimatedTotalFcfa)]);
  }
  if (input.customerName) rows.push(['Nom client', input.customerName]);
  if (input.customerPhone) rows.push(['Téléphone', input.customerPhone]);
  if (input.customerEmail) rows.push(['Email', input.customerEmail]);
  if (input.city || input.district || input.deliveryAddress) {
    const addressParts = [input.deliveryAddress, input.district, input.city].filter(Boolean);
    rows.push(['Livraison', addressParts.join(', ')]);
  }
  if (input.deliveryInstructions) rows.push(['Instructions', input.deliveryInstructions]);
  if (input.paymentMethod) rows.push(['Mode de paiement', input.paymentMethod]);
  if (input.paymentPhoneNumber) rows.push(['N° Mobile Money', input.paymentPhoneNumber]);
  if (input.promoCode) rows.push(['Code promo', input.promoCode]);
  if (input.validationStatus) {
    rows.push([
      'État du formulaire',
      input.validationStatus === 'valid'
        ? 'Complet (validation OK)'
        : `Incomplet (${(input.missingFields || []).join(', ') || 'champs manquants'})`,
    ]);
  }
  if (input.pageUrl) rows.push(['Page', input.pageUrl]);

  const rowsHtml = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:8px 12px;font-weight:bold;color:#143628;border-bottom:1px solid #f0e9dc;">${escapeHtml(label)}</td><td style="padding:8px 12px;border-bottom:1px solid #f0e9dc;">${escapeHtml(value)}</td></tr>`
    )
    .join('');

  const itemsHtml =
    input.itemsSummary && input.itemsSummary.length > 0
      ? `<h3 style="color:#143628;margin:16px 0 8px;">Articles dans le panier</h3>
         <ul style="padding-left:18px;margin:0;color:#333;">
           ${input.itemsSummary
             .map(
               (i) =>
                 `<li><strong>${escapeHtml(i.name)}</strong> ${
                   i.variantLabel ? `(${escapeHtml(i.variantLabel)})` : ''
                 } × ${i.quantity} — ${money(i.unitPriceFcfa * i.quantity)}</li>`
             )
             .join('')}
         </ul>`
      : '';

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e7dfd1;border-radius:12px;overflow:hidden;">
      <div style="background:#143628;color:#F6F0E6;padding:20px 24px;">
        <h2 style="margin:0;font-size:18px;letter-spacing:0.08em;">AURIE — ${escapeHtml(actionTitle)}</h2>
        <p style="margin:6px 0 0;font-size:12px;color:#C6A45B;">Notification automatique Resend</p>
      </div>
      <div style="padding:24px;background:#ffffff;font-size:14px;line-height:1.6;color:#18221D;">
        <p>Un client vient de cliquer sur <strong>${escapeHtml(input.buttonLabel)}</strong> sur la boutique AURIE.</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;background:#FBF8F3;border-radius:8px;">
          ${rowsHtml}
        </table>
        ${itemsHtml}
      </div>
    </div>
  `;

  if (!env.RESEND_API_KEY || env.RESEND_API_KEY.trim().length < 5) {
    logger.info('Checkout action Resend alert logged (RESEND_API_KEY non configurée)', {
      to,
      action: input.action,
      estimatedTotalFcfa: input.estimatedTotalFcfa,
    });
    return { sent: false, reason: 'RESEND_API_KEY non configurée' };
  }

  try {
    const subjectAmount =
      typeof input.estimatedTotalFcfa === 'number' && input.estimatedTotalFcfa > 0
        ? ` — ${money(input.estimatedTotalFcfa)}`
        : '';
    const subjectCustomer = input.customerName ? ` (${input.customerName})` : '';

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [to],
        subject: `[AURIE] ${actionTitle}${subjectCustomer}${subjectAmount}`,
        html,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      logger.warn('Resend API error for checkout action alert', {
        status: response.status,
        action: input.action,
        errText,
      });
      return { sent: false, reason: `Resend HTTP ${response.status}` };
    }

    logger.info('Silent Resend email sent for checkout action', {
      to,
      action: input.action,
    });
    return { sent: true };
  } catch (err) {
    logger.warn('Resend network error for checkout action alert', {
      action: input.action,
      error: err instanceof Error ? err.message : String(err),
    });
    return { sent: false, reason: 'Erreur réseau Resend' };
  }
}
