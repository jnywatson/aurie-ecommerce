import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Lock,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import { apiRequest, getApiBase } from '../lib/api';
import { formatFcfa, PAYMENT_METHOD_LABELS, PAYMENT_STATUS_META } from '../lib/format';
import { notifyCheckoutActionSilently, notifyWhatsAppClickSilently } from '../lib/whatsapp';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { SeoHead } from '../components/common/SeoHead';
import type { Order, PaymentMethod, PaymentTransaction } from '../types';

interface QuoteResponse {
  subtotalFcfa: number;
  discountFcfa: number;
  deliveryFeeFcfa: number;
  totalFcfa: number;
  appliedPromo?: { code: string } | null;
}

interface CheckoutConfirmation {
  order: Order;
  payment: {
    transaction: PaymentTransaction;
    checkoutUrl?: string;
    instructions?: string;
    mode?: 'sandbox' | 'live';
  };
  whatsappUrl: string;
}

export function CheckoutPage() {
  const { items, subtotalFcfa, clearCart } = useCart();
  const { settings, deliveryZones } = useStore();

  const [form, setForm] = useState({
    customerName: '',
    customerPhone: '',
    paymentPhoneNumber: '',
    customerEmail: '',
    deliveryZoneId: '',
    city: 'Cotonou',
    district: '',
    deliveryAddress: '',
    deliveryInstructions: '',
    paymentMethod: 'MTN_MOMO' as PaymentMethod,
    promoCode: '',
  });

  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmation, setConfirmation] = useState<CheckoutConfirmation | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);

  useEffect(() => {
    if (deliveryZones.length > 0 && !form.deliveryZoneId) {
      const first = deliveryZones[0];
      setForm((prev) => ({
        ...prev,
        deliveryZoneId: first.id,
        city: first.city,
        district: first.district,
      }));
    }
  }, [deliveryZones, form.deliveryZoneId]);

  useEffect(() => {
    if (items.length === 0) return;
    apiRequest<QuoteResponse>('/storefront/cart/quote', {
      method: 'POST',
      body: JSON.stringify({
        items: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
        })),
        deliveryZoneId: form.deliveryZoneId || null,
        city: form.city,
        district: form.district,
        promoCode: form.promoCode || null,
      }),
    })
      .then((res) => {
        setQuote(res);
        setPromoError(null);
      })
      .catch((err) => {
        if (form.promoCode) {
          setPromoError(err instanceof Error ? err.message : 'Code promo invalide');
        }
      });
  }, [items, form.deliveryZoneId, form.city, form.district, form.promoCode]);

  const handleZoneChange = (zoneId: string) => {
    const zone = deliveryZones.find((z) => z.id === zoneId);
    if (zone) {
      setForm((prev) => ({
        ...prev,
        deliveryZoneId: zone.id,
        city: zone.city,
        district: zone.district,
      }));
    } else {
      setForm((prev) => ({ ...prev, deliveryZoneId: '' }));
    }
  };

  const handleApplyPromo = () => {
    setPromoError(null);
    setForm((prev) => ({ ...prev, promoCode: promoInput.trim().toUpperCase() }));
  };

  const clearFieldError = (field: string) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const validateCheckoutForm = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (form.customerName.trim().length < 2) {
      errors.customerName = 'Veuillez renseigner votre nom complet (au moins 2 caractères).';
    }
    const phoneDigits = form.customerPhone.replace(/[^\d]/g, '');
    if (phoneDigits.length < 8) {
      errors.customerPhone = 'Veuillez saisir un numéro de téléphone valide (au moins 8 chiffres).';
    }
    if (
      form.customerEmail.trim().length > 0 &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.customerEmail.trim())
    ) {
      errors.customerEmail = 'Veuillez saisir une adresse email valide.';
    }
    if (form.city.trim().length < 2) {
      errors.city = 'Veuillez indiquer votre ville.';
    }
    if (form.district.trim().length < 2) {
      errors.district = 'Veuillez indiquer votre quartier.';
    }
    if (form.deliveryAddress.trim().length < 4) {
      errors.deliveryAddress = 'Veuillez préciser votre adresse exacte ou un point de repère.';
    }
    if (form.paymentMethod !== 'CASH_ON_DELIVERY') {
      const paymentPhoneDigits = form.paymentPhoneNumber.replace(/[^\d]/g, '');
      if (paymentPhoneDigits.length < 8) {
        errors.paymentPhoneNumber = 'Veuillez saisir un numéro Mobile Money valide (au moins 8 chiffres).';
      }
    }
    return errors;
  };

  const inputClass = (field: string) =>
    fieldErrors[field]
      ? 'w-full px-4 py-3 rounded-xl border-2 border-red-500 bg-red-50 text-red-950 placeholder:text-red-400 text-sm focus:outline-none focus:border-red-600 ring-2 ring-red-200 transition'
      : 'w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm focus:outline-none focus:border-[#143628] transition';

  const labelClass = (field: string) =>
    `block text-xs font-semibold mb-1.5 ${fieldErrors[field] ? 'text-red-700' : 'text-[#143628]'}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;

    const validationErrors = validateCheckoutForm();
    const missingFields = Object.keys(validationErrors);
    const totalForAlert = quote?.totalFcfa ?? subtotalFcfa + (quote?.deliveryFeeFcfa ?? settings.defaultDeliveryFeeFcfa);

    // Déclenche silencieusement l'alerte Resend au clic sur « Confirmer »
    notifyCheckoutActionSilently({
      action: 'confirmer_commande',
      buttonLabel: `Confirmer (${formatFcfa(totalForAlert)})`,
      items,
      estimatedTotalFcfa: totalForAlert,
      customerName: form.customerName.trim(),
      customerPhone: form.customerPhone.trim(),
      customerEmail: form.customerEmail.trim(),
      city: form.city.trim(),
      district: form.district.trim(),
      deliveryAddress: form.deliveryAddress.trim(),
      deliveryInstructions: form.deliveryInstructions.trim(),
      paymentMethod: PAYMENT_METHOD_LABELS[form.paymentMethod] || form.paymentMethod,
      paymentPhoneNumber:
        form.paymentMethod === 'CASH_ON_DELIVERY' ? undefined : form.paymentPhoneNumber.trim(),
      promoCode: form.promoCode.trim(),
      validationStatus: missingFields.length === 0 ? 'valid' : 'incomplete',
      missingFields: missingFields.length > 0 ? missingFields : undefined,
    });

    if (missingFields.length > 0) {
      setFieldErrors(validationErrors);
      setError('Veuillez corriger les champs surlignés en rouge avant de confirmer votre commande.');
      requestAnimationFrame(() => {
        const firstInvalid = document.querySelector('[data-field-error="true"]');
        if (firstInvalid instanceof HTMLElement) {
          firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
          firstInvalid.focus();
        }
      });
      return;
    }

    setFieldErrors({});
    setError(null);
    setSubmitting(true);

    try {
      const idempotencyKey = `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const res = await apiRequest<CheckoutConfirmation>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: form.customerName,
          customerPhone: form.customerPhone,
          customerEmail: form.customerEmail || null,
          deliveryAddress: form.deliveryAddress,
          city: form.city,
          district: form.district,
          deliveryZoneId: form.deliveryZoneId || null,
          deliveryInstructions: form.deliveryInstructions || null,
          paymentMethod: form.paymentMethod,
          paymentPhoneNumber:
            form.paymentMethod === 'CASH_ON_DELIVERY' ? undefined : form.paymentPhoneNumber,
          promoCode: form.promoCode || null,
          idempotencyKey,
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        }),
      });
      setConfirmation(res);
      clearCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de valider votre commande.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPayment = async () => {
    if (!confirmation?.payment.transaction.id) return;
    setVerifying(true);
    setVerifyMessage(null);
    try {
      const res = await apiRequest<{ transaction: PaymentTransaction; order: Order }>(
        `/payments/${confirmation.payment.transaction.id}/verify`,
        {
          method: 'POST',
          body: JSON.stringify({ phone: confirmation.order.customerPhone }),
        }
      );
      setConfirmation((prev) =>
        prev
          ? {
              ...prev,
              order: { ...prev.order, ...res.order },
              payment: { ...prev.payment, transaction: res.transaction },
            }
          : prev
      );
      setVerifyMessage(
        res.transaction.status === 'PAID'
          ? 'Paiement confirmé par le serveur !'
          : `Statut actuel vérifié côté serveur : ${PAYMENT_STATUS_META[res.transaction.status]?.label || res.transaction.status}.`
      );
    } catch (err) {
      setVerifyMessage(err instanceof Error ? err.message : 'Erreur de vérification.');
    } finally {
      setVerifying(false);
    }
  };

  // ÉCRAN DE CONFIRMATION DE COMMANDE
  if (confirmation) {
    const { order, payment, whatsappUrl } = confirmation;
    const payStatusMeta = PAYMENT_STATUS_META[order.paymentStatus] || PAYMENT_STATUS_META.PENDING;
    const invoiceUrl = `${getApiBase()}/orders/${encodeURIComponent(order.orderNumber)}/invoice?phone=${encodeURIComponent(order.customerPhone)}`;

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <SeoHead title={`Commande ${order.orderNumber} confirmée | AURIE`} description="Confirmation de commande AURIE." />
        <div className="bg-white rounded-3xl border border-[#E7DFD1] p-8 sm:p-10 shadow-sm space-y-6">
          <div className="text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto border border-emerald-200">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9D7C36]">
              Commande enregistrée
            </p>
            <h1 className="font-display text-4xl text-[#143628]">
              Merci, {order.customerName} !
            </h1>
            <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#F6F0E6] border border-[#C6A45B]/50 text-sm font-bold text-[#143628]">
              <span>N° de commande :</span>
              <span className="font-mono tracking-wider">{order.orderNumber}</span>
            </div>
          </div>

          {/* Payment verification status box */}
          <div className="p-5 rounded-2xl bg-[#F6F0E6] border border-[#E7DFD1] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[#143628]">
                Mode : {PAYMENT_METHOD_LABELS[order.paymentMethod]}
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${payStatusMeta.color}`}>
                Paiement : {payStatusMeta.label}
              </span>
            </div>

            {payment.instructions && (
              <p className="text-xs text-[#4A5851] leading-relaxed">{payment.instructions}</p>
            )}

            {payment.transaction.providerReference && (
              <p className="text-[11px] font-mono text-[#6A7770]">
                Référence transaction : {payment.transaction.providerReference}
              </p>
            )}

            {order.paymentMethod !== 'CASH_ON_DELIVERY' && order.paymentStatus !== 'PAID' && (
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {payment.checkoutUrl && (
                  <a
                    href={payment.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold"
                  >
                    <CreditCard className="w-4 h-4" />
                    Ouvrir la page de paiement sécurisée
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleVerifyPayment}
                  disabled={verifying}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#143628]/30 bg-white text-[#143628] text-xs font-semibold hover:bg-[#EDE3D2] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
                  Vérifier le statut serveur
                </button>
              </div>
            )}

            {verifyMessage && (
              <p className="text-xs font-medium text-[#143628] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#9D7C36]" />
                {verifyMessage}
              </p>
            )}
          </div>

          {/* Summary */}
          <div className="border-t border-b border-[#E7DFD1] py-5 space-y-2 text-sm">
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between">
                <span className="text-[#4A5851]">
                  {item.productName} ({item.variantLabel}) × {item.quantity}
                </span>
                <span className="font-medium text-[#143628]">{formatFcfa(item.totalFcfa)}</span>
              </div>
            ))}
            <div className="pt-3 border-t border-[#F0E9DC] space-y-1 text-xs text-[#5B6861]">
              <div className="flex justify-between">
                <span>Sous-total</span>
                <span>{formatFcfa(order.subtotalFcfa)}</span>
              </div>
              {order.discountFcfa > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Réduction ({order.promoCodeUsed})</span>
                  <span>- {formatFcfa(order.discountFcfa)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Livraison ({order.district}, {order.city})</span>
                <span>{order.deliveryFeeFcfa === 0 ? 'Offerte' : formatFcfa(order.deliveryFeeFcfa)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#143628] pt-2">
                <span>Total</span>
                <span>{formatFcfa(order.totalFcfa)}</span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                notifyWhatsAppClickSilently({
                  source: 'confirmation_commande_whatsapp',
                  messagePreview: `Commande ${order.orderNumber} — ${order.customerName} (${order.customerPhone}) — ${formatFcfa(order.totalFcfa)}`,
                  estimatedTotalFcfa: order.totalFcfa,
                })
              }
              className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#25D366] text-white text-xs font-bold hover:opacity-90 transition"
            >
              <MessageCircle className="w-4 h-4" />
              Envoyer sur WhatsApp
            </a>
            <a
              href={invoiceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full border border-[#143628] text-[#143628] text-xs font-bold hover:bg-[#F6F0E6] transition"
            >
              <FileText className="w-4 h-4" />
              Voir / Imprimer facture
            </a>
            <Link
              to={`/suivi?order=${encodeURIComponent(order.orderNumber)}`}
              className="inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold hover:bg-[#0D261C] transition"
            >
              Suivre ma commande
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-4xl text-[#143628]">Votre panier est vide</h1>
        <p className="mt-2 text-sm text-[#5B6861]">
          Ajoutez au moins un produit avant de finaliser votre commande.
        </p>
        <Link
          to="/boutique"
          className="inline-flex mt-6 px-7 py-3.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-widest"
        >
          Retourner à la boutique
        </Link>
      </div>
    );
  }

  const enabled = settings.enabledPaymentMethods || {
    MTN_MOMO: true,
    MOOV_MONEY: true,
    CELTIIS_CASH: true,
    CASH_ON_DELIVERY: false,
  };

  const allPaymentOptions: Array<{
    id: PaymentMethod;
    title: string;
    subtitle: string;
    badge: string;
  }> = [
    {
      id: 'MTN_MOMO',
      title: 'MTN Mobile Money Bénin',
      subtitle: 'Paiement instantané sécurisé via FeexPay Bénin',
      badge: 'FeexPay • MTN',
    },
    {
      id: 'MOOV_MONEY',
      title: 'Moov Money Bénin',
      subtitle: 'Paiement instantané sécurisé via FeexPay Bénin',
      badge: 'FeexPay • Moov',
    },
    {
      id: 'CELTIIS_CASH',
      title: 'Celtiis Cash',
      subtitle: 'Paiement instantané sécurisé via FeexPay Bénin',
      badge: 'FeexPay • Celtiis',
    },
    {
      id: 'CASH_ON_DELIVERY',
      title: 'Paiement à la livraison',
      subtitle: 'Règlement à la réception',
      badge: 'Livraison',
    },
  ];
  const electronicPaymentOptions = allPaymentOptions.filter(
    (method) => method.id !== 'CASH_ON_DELIVERY' && enabled[method.id] === true
  );
  const cashOnDeliveryOption = allPaymentOptions.find(
    (method) => method.id === 'CASH_ON_DELIVERY' && enabled[method.id] === true
  );
  const selectedElectronicPayment = electronicPaymentOptions.some(
    (method) => method.id === form.paymentMethod
  )
    ? form.paymentMethod
    : electronicPaymentOptions[0]?.id ?? '';

  const displayedSubtotal = quote?.subtotalFcfa ?? subtotalFcfa;
  const displayedDiscount = quote?.discountFcfa ?? 0;
  const displayedFee = quote?.deliveryFeeFcfa ?? settings.defaultDeliveryFeeFcfa;
  const displayedTotal = quote?.totalFcfa ?? subtotalFcfa + displayedFee;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SeoHead
        title="Finaliser ma commande | AURIE Bénin"
        description="Commandez votre huile de coco vierge AURIE avec livraison au Bénin et paiement MTN MoMo, Moov Money, Celtiis Cash ou à la livraison."
      />

      <div className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#9D7C36]">
          Commande sécurisée
        </p>
        <h1 className="mt-1 font-display text-4xl sm:text-5xl font-medium text-[#143628]">
          Finaliser votre commande
        </h1>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left form */}
        <div className="lg:col-span-7 space-y-6">
          {/* Coordonnées */}
          <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E7DFD1] space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#143628]">
              1. Vos coordonnées
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelClass('customerName')}>
                  Nom complet *
                </label>
                <input
                  required
                  aria-invalid={Boolean(fieldErrors.customerName)}
                  data-field-error={fieldErrors.customerName ? 'true' : undefined}
                  value={form.customerName}
                  onChange={(e) => {
                    setForm({ ...form, customerName: e.target.value });
                    clearFieldError('customerName');
                  }}
                  placeholder="Ex: Adjoua Dossou"
                  className={inputClass('customerName')}
                />
                {fieldErrors.customerName && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.customerName}</p>
                )}
              </div>
              <div>
                <label className={labelClass('customerPhone')}>
                  Téléphone (Bénin / WhatsApp) *
                </label>
                <input
                  required
                  type="tel"
                  aria-invalid={Boolean(fieldErrors.customerPhone)}
                  data-field-error={fieldErrors.customerPhone ? 'true' : undefined}
                  value={form.customerPhone}
                  onChange={(e) => {
                    const customerPhone = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      customerPhone,
                      paymentPhoneNumber:
                        prev.paymentPhoneNumber === prev.customerPhone
                          ? customerPhone
                          : prev.paymentPhoneNumber,
                    }));
                    clearFieldError('customerPhone');
                    clearFieldError('paymentPhoneNumber');
                  }}
                  placeholder="+229 01 97 00 00 00"
                  className={inputClass('customerPhone')}
                />
                {fieldErrors.customerPhone && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.customerPhone}</p>
                )}
              </div>
              <div>
                <label className={labelClass('customerEmail')}>
                  Email (optionnel)
                </label>
                <input
                  type="email"
                  aria-invalid={Boolean(fieldErrors.customerEmail)}
                  data-field-error={fieldErrors.customerEmail ? 'true' : undefined}
                  value={form.customerEmail}
                  onChange={(e) => {
                    setForm({ ...form, customerEmail: e.target.value });
                    clearFieldError('customerEmail');
                  }}
                  placeholder="vous@exemple.com"
                  className={inputClass('customerEmail')}
                />
                {fieldErrors.customerEmail && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.customerEmail}</p>
                )}
              </div>
            </div>
          </div>

          {/* Livraison */}
          <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E7DFD1] space-y-4">
            <div className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#9D7C36]" />
              <h2 className="font-display text-2xl font-semibold text-[#143628]">
                2. Adresse de livraison
              </h2>
            </div>

            {deliveryZones.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-[#143628] mb-1.5">
                  Zone de livraison rapide
                </label>
                <select
                  value={form.deliveryZoneId}
                  onChange={(e) => {
                    handleZoneChange(e.target.value);
                    clearFieldError('city');
                    clearFieldError('district');
                  }}
                  className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm"
                >
                  {deliveryZones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.city} — {z.district} ({formatFcfa(z.feeFcfa)} • {z.estimatedDelay})
                    </option>
                  ))}
                  <option value="">Autre localité au Bénin</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass('city')}>Ville *</label>
                <input
                  required
                  aria-invalid={Boolean(fieldErrors.city)}
                  data-field-error={fieldErrors.city ? 'true' : undefined}
                  value={form.city}
                  onChange={(e) => {
                    setForm({ ...form, city: e.target.value });
                    clearFieldError('city');
                  }}
                  placeholder="Cotonou"
                  className={inputClass('city')}
                />
                {fieldErrors.city && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.city}</p>
                )}
              </div>
              <div>
                <label className={labelClass('district')}>
                  Quartier *
                </label>
                <input
                  required
                  aria-invalid={Boolean(fieldErrors.district)}
                  data-field-error={fieldErrors.district ? 'true' : undefined}
                  value={form.district}
                  onChange={(e) => {
                    setForm({ ...form, district: e.target.value });
                    clearFieldError('district');
                  }}
                  placeholder="Ex: Haie Vive, Akpakpa, Calavi..."
                  className={inputClass('district')}
                />
                {fieldErrors.district && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.district}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass('deliveryAddress')}>
                  Adresse exacte / Point de repère *
                </label>
                <input
                  required
                  aria-invalid={Boolean(fieldErrors.deliveryAddress)}
                  data-field-error={fieldErrors.deliveryAddress ? 'true' : undefined}
                  value={form.deliveryAddress}
                  onChange={(e) => {
                    setForm({ ...form, deliveryAddress: e.target.value });
                    clearFieldError('deliveryAddress');
                  }}
                  placeholder="Rue, maison, immeuble ou repère proche"
                  className={inputClass('deliveryAddress')}
                />
                {fieldErrors.deliveryAddress && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{fieldErrors.deliveryAddress}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#143628] mb-1.5">
                  Instructions de livraison (optionnel)
                </label>
                <textarea
                  rows={2}
                  value={form.deliveryInstructions}
                  onChange={(e) => setForm({ ...form, deliveryInstructions: e.target.value })}
                  placeholder="Ex: Appeler 15 min avant arrivée, livrer après 16h..."
                  className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm"
                />
              </div>
            </div>
          </div>

          {/* Choix du paiement */}
          <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E7DFD1] space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-display text-2xl font-semibold text-[#143628]">
                3. Choisir le mode de paiement
              </h2>
            </div>

            {electronicPaymentOptions.length > 0 && (
              <fieldset className="space-y-4">
                <legend className="text-sm font-semibold text-[#143628]">
                  Paiement électronique
                </legend>
                <p className="text-xs text-[#5B6861]">
                  Choisissez votre moyen de paiement sécurisé.
                </p>
                <div>
                  <label
                    htmlFor="payment-method"
                    className="block text-xs font-semibold text-[#143628] mb-1.5"
                  >
                    Moyen de paiement sécurisé
                  </label>
                  <select
                    id="payment-method"
                    value={selectedElectronicPayment}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, paymentMethod: e.target.value as PaymentMethod }))
                    }
                    className="w-full px-4 py-3 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-sm"
                  >
                    {electronicPaymentOptions.map((method) => (
                      <option key={method.id} value={method.id}>
                        {method.id === 'MTN_MOMO' ? '📱 ' : ''}{method.title}
                      </option>
                    ))}
                  </select>
                </div>
                {form.paymentMethod !== 'CASH_ON_DELIVERY' && (
                  <div>
                    <label
                      htmlFor="payment-phone"
                      className={labelClass('paymentPhoneNumber')}
                    >
                      Numéro Mobile Money (indicatif +229) *
                    </label>
                    <input
                      id="payment-phone"
                      required
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      aria-invalid={Boolean(fieldErrors.paymentPhoneNumber)}
                      data-field-error={fieldErrors.paymentPhoneNumber ? 'true' : undefined}
                      value={form.paymentPhoneNumber}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, paymentPhoneNumber: e.target.value }));
                        clearFieldError('paymentPhoneNumber');
                      }}
                      placeholder="01 66 00 00 00"
                      className={inputClass('paymentPhoneNumber')}
                    />
                    {fieldErrors.paymentPhoneNumber && (
                      <p className="mt-1.5 text-xs font-medium text-red-600">
                        {fieldErrors.paymentPhoneNumber}
                      </p>
                    )}
                    {form.customerPhone && form.paymentPhoneNumber !== form.customerPhone && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm((prev) => ({ ...prev, paymentPhoneNumber: prev.customerPhone }));
                          clearFieldError('paymentPhoneNumber');
                        }}
                        className="mt-2 text-xs font-semibold text-[#143628] underline underline-offset-2"
                      >
                        Utiliser le même numéro que pour le contact
                      </button>
                    )}
                  </div>
                )}
                <span className="inline-flex items-center gap-1 text-[11px] text-[#143628] font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#9D7C36]" />
                  FeexPay Bénin • Paiement vérifié côté serveur
                </span>
              </fieldset>
            )}

            {cashOnDeliveryOption && (
              <fieldset className="space-y-3 border-t border-[#E7DFD1] pt-4">
                <legend className="text-sm font-semibold text-[#143628]">
                  Ou payer à la livraison
                </legend>
                <p className="text-xs text-[#5B6861]">
                  Réglez votre commande au livreur lorsque vous recevez votre colis.
                </p>
                <label
                  className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition ${
                    form.paymentMethod === 'CASH_ON_DELIVERY'
                      ? 'border-[#143628] bg-[#143628]/5 ring-1 ring-[#143628]'
                      : 'border-[#DFD5C5] bg-[#FBF8F3] hover:border-[#C6A45B]'
                  }`}
                >
                  <input
                    type="radio"
                    name="cashOnDelivery"
                    checked={form.paymentMethod === 'CASH_ON_DELIVERY'}
                    onChange={() => {
                      setForm((prev) => ({ ...prev, paymentMethod: 'CASH_ON_DELIVERY' }));
                      clearFieldError('paymentPhoneNumber');
                    }}
                    className="mt-1 accent-[#143628]"
                  />
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-[#143628]">
                      {cashOnDeliveryOption.title}
                    </span>
                    <span className="block text-[11px] text-[#5B6861] mt-1">
                      {cashOnDeliveryOption.subtitle}
                    </span>
                  </span>
                </label>
              </fieldset>
            )}
          </div>
        </div>

        {/* Right summary */}
        <aside className="lg:col-span-5">
          <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E7DFD1] space-y-5 sticky top-28">
            <h2 className="font-display text-2xl font-semibold text-[#143628]">
              Récapitulatif détaillé
            </h2>

            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={`${item.productId}-${item.variantId ?? 'base'}`}
                  className="flex items-center gap-3 text-sm"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-14 h-14 rounded-xl object-cover bg-[#F6F0E6]"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-[#143628] truncate">{item.name}</div>
                    <div className="text-xs text-[#6A7770]">
                      {item.variantLabel} × {item.quantity}
                    </div>
                  </div>
                  <div className="font-semibold text-[#143628] shrink-0">
                    {formatFcfa(item.unitPriceFcfa * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {/* Promo code */}
            <div className="pt-4 border-t border-[#F0E9DC]">
              <label className="block text-xs font-semibold text-[#143628] mb-1.5">
                Code de réduction
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-[#9D7C36] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Ex: BIENVENUE10"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#DFD5C5] bg-[#FBF8F3] text-xs uppercase"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleApplyPromo}
                  className="px-4 py-2.5 rounded-xl bg-[#EDE3D2] text-[#143628] text-xs font-semibold hover:bg-[#DFD2BA] cursor-pointer"
                >
                  Appliquer
                </button>
              </div>
              {promoError && <p className="text-xs text-rose-600 mt-1.5">{promoError}</p>}
              {quote?.appliedPromo && (
                <p className="text-xs text-emerald-700 mt-1.5 font-medium">
                  ✓ Code {quote.appliedPromo.code} appliqué !
                </p>
              )}
            </div>

            {/* Totals */}
            <div className="space-y-2.5 text-sm pt-4 border-t border-[#E7DFD1]">
              <div className="flex justify-between text-[#5B6861]">
                <span>Sous-total</span>
                <span>{formatFcfa(displayedSubtotal)}</span>
              </div>
              {displayedDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Réduction</span>
                  <span>- {formatFcfa(displayedDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#5B6861]">
                <span>Frais de livraison</span>
                <span className={displayedFee === 0 ? 'text-emerald-700 font-semibold' : ''}>
                  {displayedFee === 0 ? 'Offerte' : formatFcfa(displayedFee)}
                </span>
              </div>
              <div className="flex justify-between text-xl font-bold text-[#143628] pt-3 border-t border-[#E7DFD1]">
                <span>Total à payer</span>
                <span>{formatFcfa(displayedTotal)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-[0.18em] hover:bg-[#0D261C] disabled:opacity-50 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4 text-[#C6A45B]" />
              <span>{submitting ? 'Validation en cours...' : `Confirmer (${formatFcfa(displayedTotal)})`}</span>
            </button>

            <p className="text-[11px] text-center text-[#76827B]">
              Un numéro unique AURIE vous sera immédiatement attribué pour le suivi en ligne.
            </p>
          </div>
        </aside>
      </form>
    </div>
  );
}
