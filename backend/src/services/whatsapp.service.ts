export function buildWhatsAppUrl(whatsappNumber: string, message: string): string {
  const cleanNumber = whatsappNumber.replace(/[^\d]/g, '');
  return `https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`;
}

export function buildOrderWhatsAppMessage(order: {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  city: string;
  district: string;
  deliveryAddress: string;
  totalFcfa: number;
  paymentMethod: string;
  items: Array<{ productName: string; variantLabel: string; quantity: number; totalFcfa: number }>;
}): string {
  const lines = order.items.map(
    (item) =>
      `• ${item.productName} (${item.variantLabel}) x${item.quantity} — ${item.totalFcfa.toLocaleString('fr-FR')} FCFA`
  );
  return [
    `Bonjour AURIE, je viens de passer la commande *${order.orderNumber}* :`,
    '',
    ...lines,
    '',
    `*Total :* ${order.totalFcfa.toLocaleString('fr-FR')} FCFA`,
    `*Paiement :* ${order.paymentMethod}`,
    `*Client :* ${order.customerName} (${order.customerPhone})`,
    `*Livraison :* ${order.deliveryAddress}, ${order.district}, ${order.city}`,
  ].join('\n');
}
