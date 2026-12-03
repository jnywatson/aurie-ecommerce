import { useEffect, useState } from 'react';
import { Check, Star, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDateFr, formatFcfa } from '../../lib/format';
import type { DeliveryZone, Review } from '../../types';

interface PromoCode {
  id: string;
  code: string;
  description?: string | null;
  discountType: 'PERCENTAGE' | 'FIXED_FCFA';
  discountValue: number;
  minOrderFcfa: number;
  maxUses?: number | null;
  usedCount: number;
  isActive: boolean;
}

interface ContactMessage {
  id: string;
  fullName: string;
  email?: string | null;
  phone: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function AdminMarketingPage() {
  const [tab, setTab] = useState<'promos' | 'zones' | 'reviews' | 'messages'>('promos');
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [zones, setZones] = useState<DeliveryZone[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [promoForm, setPromoForm] = useState({
    code: '',
    description: '',
    discountType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED_FCFA',
    discountValue: 10,
    minOrderFcfa: 0,
    maxUses: '',
  });

  const [zoneForm, setZoneForm] = useState({
    city: 'Cotonou',
    district: '',
    feeFcfa: 1500,
    estimatedDelay: '2h - 4h',
  });

  const loadAll = async () => {
    const [pRes, zRes, rRes, mRes] = await Promise.all([
      apiRequest<{ promos: PromoCode[] }>('/admin/marketing/promos'),
      apiRequest<{ zones: DeliveryZone[] }>('/admin/marketing/delivery-zones'),
      apiRequest<{ reviews: Review[] }>('/admin/marketing/reviews'),
      apiRequest<{ messages: ContactMessage[] }>('/admin/marketing/messages'),
    ]);
    setPromos(pRes.promos || []);
    setZones(zRes.zones || []);
    setReviews(rRes.reviews || []);
    setMessages(mRes.messages || []);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const createPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/marketing/promos', {
        method: 'POST',
        body: JSON.stringify({
          ...promoForm,
          discountValue: Number(promoForm.discountValue),
          minOrderFcfa: Number(promoForm.minOrderFcfa),
          maxUses: promoForm.maxUses ? Number(promoForm.maxUses) : null,
        }),
      });
      setPromoForm({
        code: '',
        description: '',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        minOrderFcfa: 0,
        maxUses: '',
      });
      setFeedback('Code promo créé.');
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur création code promo.');
    }
  };

  const createZone = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/marketing/delivery-zones', {
        method: 'POST',
        body: JSON.stringify({ ...zoneForm, feeFcfa: Number(zoneForm.feeFcfa) }),
      });
      setZoneForm({ city: 'Cotonou', district: '', feeFcfa: 1500, estimatedDelay: '2h - 4h' });
      setFeedback('Zone de livraison ajoutée.');
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur ajout zone.');
    }
  };

  const moderateReview = async (id: string, data: { isApproved?: boolean; isFeatured?: boolean }) => {
    await apiRequest(`/admin/marketing/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    await loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#143628]">
            Gestion Commerciale
          </h1>
          <p className="text-xs text-[#6A7770] mt-1">
            Promotions, zones de livraison au Bénin, avis clients et messages reçus.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'promos', label: `Codes Promo (${promos.length})` },
            { id: 'zones', label: `Zones Livraison (${zones.length})` },
            { id: 'reviews', label: `Avis (${reviews.length})` },
            { id: 'messages', label: `Messages (${messages.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                tab === t.id ? 'bg-[#143628] text-[#F6F0E6]' : 'bg-white border border-[#E7DFD1]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#F6F0E6] border border-[#C6A45B]/50 text-xs font-medium text-[#143628]">
          {feedback}
        </div>
      )}

      {tab === 'promos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={createPromo}
            className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-3 h-fit"
          >
            <h2 className="font-display text-2xl text-[#143628]">Nouveau code promo</h2>
            <input
              required
              placeholder="Code (ex: COCO15)"
              value={promoForm.code}
              onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs uppercase font-mono"
            />
            <input
              placeholder="Description"
              value={promoForm.description}
              onChange={(e) => setPromoForm({ ...promoForm, description: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={promoForm.discountType}
                onChange={(e) =>
                  setPromoForm({
                    ...promoForm,
                    discountType: e.target.value as 'PERCENTAGE' | 'FIXED_FCFA',
                  })
                }
                className="px-3 py-2.5 rounded-xl border text-xs bg-white"
              >
                <option value="PERCENTAGE">Pourcentage (%)</option>
                <option value="FIXED_FCFA">Montant fixe (FCFA)</option>
              </select>
              <input
                required
                type="number"
                min={1}
                placeholder="Valeur"
                value={promoForm.discountValue}
                onChange={(e) => setPromoForm({ ...promoForm, discountValue: Number(e.target.value) })}
                className="px-3 py-2.5 rounded-xl border text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                placeholder="Minimum commande (FCFA)"
                value={promoForm.minOrderFcfa}
                onChange={(e) => setPromoForm({ ...promoForm, minOrderFcfa: Number(e.target.value) })}
                className="px-3 py-2.5 rounded-xl border text-xs"
              />
              <input
                type="number"
                min={1}
                placeholder="Limite utilisations"
                value={promoForm.maxUses}
                onChange={(e) => setPromoForm({ ...promoForm, maxUses: e.target.value })}
                className="px-3 py-2.5 rounded-xl border text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Créer le code promo
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E7DFD1] divide-y divide-[#F0E9DC]">
            {promos.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-mono font-bold text-sm text-[#143628]">
                    {p.code}{' '}
                    <span className="font-sans text-[11px] font-semibold text-[#9D7C36]">
                      (
                      {p.discountType === 'PERCENTAGE'
                        ? `-${p.discountValue}%`
                        : `-${formatFcfa(p.discountValue)}`}
                      )
                    </span>
                  </div>
                  <div className="text-[#6A7770]">
                    Min: {formatFcfa(p.minOrderFcfa)} • Utilisé {p.usedCount}
                    {p.maxUses ? `/${p.maxUses}` : ''} fois
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/admin/marketing/promos/${p.id}`, { method: 'DELETE' });
                    await loadAll();
                  }}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'zones' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={createZone}
            className="lg:col-span-5 p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-3 h-fit"
          >
            <h2 className="font-display text-2xl text-[#143628]">Ajouter une zone</h2>
            <input
              required
              placeholder="Ville (ex: Cotonou, Parakou)"
              value={zoneForm.city}
              onChange={(e) => setZoneForm({ ...zoneForm, city: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs"
            />
            <input
              required
              placeholder="Quartier / Secteur"
              value={zoneForm.district}
              onChange={(e) => setZoneForm({ ...zoneForm, district: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="number"
                min={0}
                placeholder="Frais (FCFA)"
                value={zoneForm.feeFcfa}
                onChange={(e) => setZoneForm({ ...zoneForm, feeFcfa: Number(e.target.value) })}
                className="px-3 py-2.5 rounded-xl border text-xs"
              />
              <input
                required
                placeholder="Délai (ex: 2h - 4h)"
                value={zoneForm.estimatedDelay}
                onChange={(e) => setZoneForm({ ...zoneForm, estimatedDelay: e.target.value })}
                className="px-3 py-2.5 rounded-xl border text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Enregistrer la zone
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E7DFD1] divide-y divide-[#F0E9DC]">
            {zones.map((z) => (
              <div key={z.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-[#143628]">
                    {z.city} — {z.district}
                  </div>
                  <div className="text-[#6A7770]">
                    {formatFcfa(z.feeFcfa)} • Délai : {z.estimatedDelay}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/admin/marketing/delivery-zones/${z.id}`, { method: 'DELETE' });
                    await loadAll();
                  }}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="bg-white rounded-2xl border border-[#E7DFD1] divide-y divide-[#F0E9DC]">
          {reviews.map((r) => (
            <div key={r.id} className="p-5 flex flex-wrap items-start justify-between gap-4 text-xs">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <strong className="text-[#143628] text-sm">{r.authorName}</strong>
                  <span className="text-[#9D7C36] font-bold">{r.rating}/5</span>
                  {r.product && <span className="text-[#6A7770]">• {r.product.name}</span>}
                </div>
                <p className="mt-1.5 text-[#4A5851]">{r.comment}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => moderateReview(r.id, { isApproved: !r.isApproved })}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-semibold cursor-pointer ${
                    r.isApproved
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  {r.isApproved ? 'Approuvé' : 'Approuver'}
                </button>
                <button
                  type="button"
                  onClick={() => moderateReview(r.id, { isFeatured: !r.isFeatured })}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-semibold cursor-pointer ${
                    r.isFeatured ? 'bg-[#C6A45B] text-[#143628]' : 'bg-[#F6F0E6] text-[#5B6861]'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  Accueil
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiRequest(`/admin/marketing/reviews/${r.id}`, { method: 'DELETE' });
                    await loadAll();
                  }}
                  className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'messages' && (
        <div className="bg-white rounded-2xl border border-[#E7DFD1] divide-y divide-[#F0E9DC]">
          {messages.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#6A7770]">Aucun message reçu.</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="p-5 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-[#143628]">
                    {m.fullName} — {m.subject}
                  </strong>
                  <span className="text-[#8C9691]">{formatDateFr(m.createdAt)}</span>
                </div>
                <div className="text-[#6A7770]">
                  Tél : {m.phone} {m.email ? `• ${m.email}` : ''}
                </div>
                <p className="text-[#4A5851] pt-1">{m.message}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
