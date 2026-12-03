import * as XLSX from 'xlsx';
import { Order, OrderItem } from '@prisma/client';

type ExportOrder = Order & { items: OrderItem[] };

function toFlatRow(order: ExportOrder) {
  return {
    'N° Commande': order.orderNumber,
    Date: new Date(order.createdAt).toISOString(),
    Client: order.customerName,
    Téléphone: order.customerPhone,
    Email: order.customerEmail ?? '',
    Ville: order.city,
    Quartier: order.district,
    Adresse: order.deliveryAddress,
    Articles: order.items
      .map((i) => `${i.productName} (${i.variantLabel}) x${i.quantity}`)
      .join(' | '),
    'Sous-total (FCFA)': order.subtotalFcfa,
    'Réduction (FCFA)': order.discountFcfa,
    'Livraison (FCFA)': order.deliveryFeeFcfa,
    'Total (FCFA)': order.totalFcfa,
    'Code Promo': order.promoCodeUsed ?? '',
    'Mode Paiement': order.paymentMethod,
    'Statut Paiement': order.paymentStatus,
    'Statut Commande': order.status,
  };
}

export function exportOrdersToCsv(orders: ExportOrder[]): string {
  const rows = orders.map(toFlatRow);
  const headers =
    rows.length > 0
      ? Object.keys(rows[0])
      : [
          'N° Commande',
          'Date',
          'Client',
          'Téléphone',
          'Ville',
          'Quartier',
          'Total (FCFA)',
          'Mode Paiement',
          'Statut Paiement',
          'Statut Commande',
        ];

  const escapeCsv = (val: unknown) => {
    const s = String(val ?? '');
    if (/[",\n;]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [
    headers.map(escapeCsv).join(';'),
    ...rows.map((row) => headers.map((h) => escapeCsv((row as Record<string, unknown>)[h])).join(';')),
  ];

  // BOM UTF-8 pour compatibilité Excel français
  return '\uFEFF' + lines.join('\r\n');
}

export function exportOrdersToXlsx(orders: ExportOrder[]): Buffer {
  const rows = orders.map(toFlatRow);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Commandes AURIE');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
