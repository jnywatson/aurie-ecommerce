import type { OrderStatus, PaymentMethod, PaymentStatus } from '../types';

export function formatFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}

export function formatDateFr(dateStr: string | Date): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(dateStr));
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; color: string; dot: string }
> = {
  NEW: { label: 'Nouvelle', color: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  CONFIRMED: { label: 'Confirmée', color: 'bg-emerald-50 text-emerald-800 border-emerald-200', dot: 'bg-emerald-600' },
  PREPARING: { label: 'En préparation', color: 'bg-sky-50 text-sky-800 border-sky-200', dot: 'bg-sky-600' },
  SHIPPED: { label: 'Expédiée', color: 'bg-indigo-50 text-indigo-800 border-indigo-200', dot: 'bg-indigo-600' },
  DELIVERED: { label: 'Livrée', color: 'bg-[#143628]/10 text-[#143628] border-[#143628]/25', dot: 'bg-[#143628]' },
  CANCELLED: { label: 'Annulée', color: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-500' },
};

export const PAYMENT_STATUS_META: Record<PaymentStatus, { label: string; color: string }> = {
  PENDING: { label: 'En attente', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  PROCESSING: { label: 'En cours', color: 'bg-blue-50 text-blue-800 border-blue-200' },
  PAID: { label: 'Payé', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  FAILED: { label: 'Échoué', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  REFUNDED: { label: 'Remboursé', color: 'bg-slate-100 text-slate-700 border-slate-200' },
  CANCELLED: { label: 'Annulé', color: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  MTN_MOMO: 'MTN Mobile Money (FeexPay)',
  MOOV_MONEY: 'Moov Money (FeexPay)',
  CELTIIS_CASH: 'Celtiis Cash (FeexPay)',
  CASH_ON_DELIVERY: 'Paiement à la livraison',
};

export function resolveImageUrl(url?: string | null): string {
  if (!url) return '/images/aurie/gamme-bois-lumiere.jpg';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/images/')) {
    return url;
  }
  const apiBase = (import.meta.env.VITE_API_URL || '/api').replace(/\/api\/?$/, '');
  return `${apiBase}${url}`;
}
