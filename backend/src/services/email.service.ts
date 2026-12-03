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
