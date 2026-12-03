import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Package,
  Search,
  Truck,
} from 'lucide-react';
import { apiRequest, getApiBase } from '../lib/api';
import {
  formatDateFr,
  formatFcfa,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '../lib/format';
import { SeoHead } from '../components/common/SeoHead';
import type { Order, OrderStatus } from '../types';

const PIPELINE: OrderStatus[] = ['NEW', 'CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED'];

export function OrderTrackingPage() {
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [phone, setPhone] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const param = searchParams.get('order');
    if (param) setOrderNumber(param);
  }, [searchParams]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ order: Order }>('/orders/track', {
        method: 'POST',
        body: JSON.stringify({ orderNumber: orderNumber.trim(), phone: phone.trim() }),
      });
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de trouver cette commande. Vérifiez le numéro et le téléphone.'
      );
    } finally {
      setLoading(false);
    }
  };

  const activeIndex = order ? PIPELINE.indexOf(order.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
      <SeoHead
        title="Suivi de commande | AURIE Bénin"
        description="Suivez l’avancement de votre commande d’huile de coco AURIE en temps réel grâce à votre numéro unique et votre téléphone."
      />

      <div className="text-center max-w-xl mx-auto mb-10">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9D7C36]">
          Vérification sécurisée
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-medium text-[#143628]">
          Suivre ma commande
        </h1>
        <p className="mt-3 text-sm text-[#5B6861]">
          Renseignez votre numéro de commande AURIE ainsi que le téléphone utilisé lors de l’achat.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-white rounded-3xl border border-[#E7DFD1] p-6 sm:p-8 shadow-sm grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
      >
        <div className="sm:col-span-5">
          <label className="block text-xs font-semibold text-[#143628] mb-1.5">
            Numéro de commande *
          </label>
          <input
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value)}
            placeholder="Ex: AUR-20261202-A1B2"
            className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm uppercase font-mono"
          />
        </div>
        <div className="sm:col-span-4">
          <label className="block text-xs font-semibold text-[#143628] mb-1.5">
            Téléphone *
          </label>
          <input
            required
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+229 01 97 00 00 00"
            className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-5 rounded-xl bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-wider hover:bg-[#0D261C] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            {loading ? 'Recherche...' : 'Consulter'}
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {order && (
        <div className="mt-8 bg-white rounded-3xl border border-[#E7DFD1] p-6 sm:p-8 space-y-8 animate-fade-up">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-[#E7DFD1]">
            <div>
              <div className="text-xs uppercase tracking-widest text-[#9D7C36] font-semibold">
                Commande {order.orderNumber}
              </div>
              <h2 className="mt-1 font-display text-3xl text-[#143628]">{order.customerName}</h2>
              <p className="text-xs text-[#6A7770] mt-1">
                Passée le {formatDateFr(order.createdAt)} • {order.district}, {order.city}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                  ORDER_STATUS_META[order.status].color
                }`}
              >
                {ORDER_STATUS_META[order.status].label}
              </span>
              <span
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                  PAYMENT_STATUS_META[order.paymentStatus].color
                }`}
              >
                Paiement : {PAYMENT_STATUS_META[order.paymentStatus].label}
              </span>
            </div>
          </div>

          {/* Visual timeline */}
          {order.status !== 'CANCELLED' ? (
            <div className="grid grid-cols-5 gap-2">
              {PIPELINE.map((step, idx) => {
                const done = idx <= activeIndex;
                return (
                  <div key={step} className="text-center">
                    <div
                      className={`mx-auto w-9 h-9 rounded-full flex items-center justify-center border-2 transition ${
                        done
                          ? 'bg-[#143628] border-[#143628] text-[#F6F0E6]'
                          : 'bg-[#FBF8F3] border-[#DFD5C5] text-[#9BA6A0]'
                      }`}
                    >
                      {done ? <CheckCircle2 className="w-4 h-4" /> : <Package className="w-4 h-4" />}
                    </div>
                    <div
                      className={`mt-2 text-[11px] font-medium ${
                        done ? 'text-[#143628]' : 'text-[#8C9691]'
                      }`}
                    >
                      {ORDER_STATUS_META[step].label}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              Cette commande a été annulée.
            </div>
          )}

          {/* Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-2xl bg-[#F6F0E6] space-y-2 text-xs">
              <h3 className="font-bold uppercase tracking-wider text-[#143628] flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#9D7C36]" />
                Livraison & Paiement
              </h3>
              <p><strong>Adresse :</strong> {order.deliveryAddress}, {order.district}, {order.city}</p>
              <p><strong>Mode de paiement :</strong> {PAYMENT_METHOD_LABELS[order.paymentMethod]}</p>
              <p><strong>Total :</strong> {formatFcfa(order.totalFcfa)}</p>
            </div>

            <div className="p-5 rounded-2xl bg-[#F6F0E6] space-y-2 text-xs">
              <h3 className="font-bold uppercase tracking-wider text-[#143628]">Articles</h3>
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span>{item.productName} ({item.variantLabel}) × {item.quantity}</span>
                  <strong>{formatFcfa(item.totalFcfa)}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <a
              href={`${getApiBase()}/orders/${encodeURIComponent(order.orderNumber)}/invoice?phone=${encodeURIComponent(phone)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold hover:bg-[#0D261C]"
            >
              <FileText className="w-4 h-4" />
              Imprimer la facture
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
