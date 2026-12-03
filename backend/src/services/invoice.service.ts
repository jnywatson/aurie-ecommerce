import { Order, OrderItem, StoreSettings } from '@prisma/client';
import { env } from '../config/env';
import { escapeHtml } from '../utils/sanitize';
import { formatPhoneForDisplay } from '../utils/phone';

const PAYMENT_LABELS: Record<string, string> = {
  MTN_MOMO: 'MTN Mobile Money',
  MOOV_MONEY: 'Moov Money',
  CELTIIS_CASH: 'Celtiis Cash',
  CASH_ON_DELIVERY: 'Paiement à la livraison',
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PENDING: 'En attente',
  PROCESSING: 'En cours',
  PAID: 'Payé',
  FAILED: 'Échoué',
  REFUNDED: 'Remboursé',
  CANCELLED: 'Annulé',
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  NEW: 'Nouvelle',
  CONFIRMED: 'Confirmée',
  PREPARING: 'En préparation',
  SHIPPED: 'Expédiée',
  DELIVERED: 'Livrée',
  CANCELLED: 'Annulée',
};

function formatFcfa(amount: number): string {
  return `${amount.toLocaleString('fr-FR')} FCFA`;
}

export function renderInvoiceHtml(
  order: Order & { items: OrderItem[] },
  settings: StoreSettings
): string {
  const dateStr = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(order.createdAt));

  const appUrl = env.APP_URL.replace(/\/$/, '');
  const apiUrl = env.API_URL.replace(/\/$/, '');
  const rawLogo = settings.logoUrl || '/images/aurie/logo-aurie.jpg';
  const resolvedLogoUrl = rawLogo.startsWith('http://') || rawLogo.startsWith('https://')
    ? rawLogo
    : rawLogo.startsWith('/images/')
      ? `${appUrl}${rawLogo}`
      : `${apiUrl}${rawLogo}`;

  const rows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 8px;border-bottom:1px solid #e7dfd1;">
          <strong>${escapeHtml(item.productName)}</strong><br/>
          <span style="color:#6b7280;font-size:12px;">${escapeHtml(item.variantLabel)}</span>
        </td>
        <td style="padding:12px 8px;border-bottom:1px solid #e7dfd1;text-align:center;">${item.quantity}</td>
        <td style="padding:12px 8px;border-bottom:1px solid #e7dfd1;text-align:right;">${formatFcfa(item.unitPriceFcfa)}</td>
        <td style="padding:12px 8px;border-bottom:1px solid #e7dfd1;text-align:right;font-weight:600;">${formatFcfa(item.totalFcfa)}</td>
      </tr>`
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Facture ${escapeHtml(order.orderNumber)} — ${escapeHtml(settings.brandName)}</title>
  <style>
    body { font-family: 'Georgia', serif; color: #1a241f; background: #faf7f2; margin: 0; padding: 24px; }
    .invoice { max-width: 820px; margin: 0 auto; background: #ffffff; border: 1px solid #e7dfd1; border-radius: 12px; padding: 40px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #143628; padding-bottom: 24px; margin-bottom: 28px; }
    .brand { font-size: 30px; letter-spacing: 0.28em; color: #143628; font-weight: 700; margin: 0; }
    .slogan { font-size: 12px; color: #8c6e32; margin-top: 6px; font-style: italic; }
    .meta { text-align: right; font-family: Arial, sans-serif; font-size: 13px; line-height: 1.6; }
    .grid { display: flex; justify-content: space-between; gap: 24px; margin-bottom: 28px; font-family: Arial, sans-serif; font-size: 13px; }
    .box { flex: 1; background: #f6f0e6; padding: 16px; border-radius: 8px; }
    .box h3 { margin: 0 0 8px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 0.12em; color: #143628; }
    table { width: 100%; border-collapse: collapse; font-family: Arial, sans-serif; font-size: 13px; margin-bottom: 24px; }
    th { background: #143628; color: #f6f0e6; padding: 10px 8px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; }
    .totals { width: 320px; margin-left: auto; font-family: Arial, sans-serif; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; padding: 6px 0; }
    .totals-total { border-top: 2px solid #143628; margin-top: 8px; padding-top: 10px; font-size: 16px; font-weight: 700; color: #143628; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 600; background: #e8f3ee; color: #143628; }
    .footer { margin-top: 36px; padding-top: 18px; border-top: 1px solid #e7dfd1; font-family: Arial, sans-serif; font-size: 11px; color: #6b7280; text-align: center; }
    .print-btn { display: inline-block; margin-bottom: 16px; background: #143628; color: #fff; border: none; padding: 10px 18px; border-radius: 6px; cursor: pointer; font-family: Arial, sans-serif; font-size: 13px; }
    @media print { body { background: #fff; padding: 0; } .invoice { border: none; padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div style="max-width:820px;margin:0 auto;" class="no-print">
    <button class="print-btn" onclick="window.print()">Imprimer / Télécharger PDF</button>
  </div>
  <div class="invoice">
    <div class="header">
      <div style="display:flex;align-items:flex-start;gap:16px;">
        <img src="${escapeHtml(resolvedLogoUrl)}" alt="${escapeHtml(settings.brandName)}" style="height:76px;width:auto;object-fit:contain;" />
        <div>
          <h1 class="brand">${escapeHtml(settings.brandName)}</h1>
          <div class="slogan">${escapeHtml(settings.slogan)}</div>
          <div style="font-family:Arial,sans-serif;font-size:12px;color:#4b5563;margin-top:10px;line-height:1.5;">
            ${escapeHtml(settings.companyLegalName)}<br/>
            ${escapeHtml(settings.address)}, ${escapeHtml(settings.city)}, ${escapeHtml(settings.country)}<br/>
            Tél : ${escapeHtml(settings.contactPhone)} | Email : ${escapeHtml(settings.contactEmail)}<br/>
            IFU : ${escapeHtml(settings.companyIfu)} | RCCM : ${escapeHtml(settings.companyRccm)}
          </div>
        </div>
      </div>
      <div class="meta">
        <div style="font-size:20px;font-weight:700;color:#143628;">FACTURE</div>
        <div><strong>N° Commande :</strong> ${escapeHtml(order.orderNumber)}</div>
        <div><strong>Date :</strong> ${escapeHtml(dateStr)}</div>
        <div><strong>Statut :</strong> <span class="badge">${escapeHtml(ORDER_STATUS_LABELS[order.status] ?? order.status)}</span></div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <h3>Client & Livraison</h3>
        <strong>${escapeHtml(order.customerName)}</strong><br/>
        Tél : ${escapeHtml(formatPhoneForDisplay(order.customerPhone))}<br/>
        ${order.customerEmail ? `Email : ${escapeHtml(order.customerEmail)}<br/>` : ''}
        Adresse : ${escapeHtml(order.deliveryAddress)}<br/>
        ${escapeHtml(order.district)}, ${escapeHtml(order.city)}
        ${order.deliveryInstructions ? `<br/><em>Note : ${escapeHtml(order.deliveryInstructions)}</em>` : ''}
      </div>
      <div class="box">
        <h3>Paiement</h3>
        <div><strong>Mode :</strong> ${escapeHtml(PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod)}</div>
        <div><strong>État :</strong> ${escapeHtml(PAYMENT_STATUS_LABELS[order.paymentStatus] ?? order.paymentStatus)}</div>
        ${order.promoCodeUsed ? `<div><strong>Code promo :</strong> ${escapeHtml(order.promoCodeUsed)}</div>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Article</th>
          <th style="text-align:center;">Qté</th>
          <th style="text-align:right;">Prix unitaire</th>
          <th style="text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-row"><span>Sous-total</span><span>${formatFcfa(order.subtotalFcfa)}</span></div>
      ${order.discountFcfa > 0 ? `<div class="totals-row" style="color:#15803d;"><span>Réduction</span><span>- ${formatFcfa(order.discountFcfa)}</span></div>` : ''}
      <div class="totals-row"><span>Frais de livraison</span><span>${order.deliveryFeeFcfa === 0 ? 'Offerte' : formatFcfa(order.deliveryFeeFcfa)}</span></div>
      <div class="totals-row totals-total"><span>Total à payer</span><span>${formatFcfa(order.totalFcfa)}</span></div>
    </div>

    <div class="footer">
      ${escapeHtml(settings.invoiceFooterNote)}
    </div>
  </div>
</body>
</html>`;
}
