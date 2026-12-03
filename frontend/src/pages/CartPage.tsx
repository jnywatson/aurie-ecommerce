import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageCircle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { formatFcfa } from '../lib/format';
import {
  buildCartWhatsAppMessage,
  buildWhatsAppLink,
  notifyWhatsAppClickSilently,
} from '../lib/whatsapp';
import { SeoHead } from '../components/common/SeoHead';

export function CartPage() {
  const { items, updateQuantity, removeItem, subtotalFcfa } = useCart();
  const { settings, deliveryZones } = useStore();
  const [selectedZoneId, setSelectedZoneId] = useState(deliveryZones[0]?.id || '');

  const zone = deliveryZones.find((z) => z.id === selectedZoneId) || deliveryZones[0];
  const rawFee = zone ? zone.feeFcfa : (settings.defaultDeliveryFeeFcfa || 500);
  const freeThreshold = settings.freeShippingThresholdFcfa ?? 0;
  const deliveryFee = freeThreshold > 0 && subtotalFcfa >= freeThreshold ? 0 : rawFee;
  const totalFcfa = subtotalFcfa + deliveryFee;

  const waMessage = buildCartWhatsAppMessage(items, subtotalFcfa, settings.brandName);
  const waHref = buildWhatsAppLink(settings.whatsappNumber, waMessage);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SeoHead
        title="Mon Panier | AURIE"
        description="Consultez votre panier AURIE, estimez vos frais de livraison au Bénin et finalisez votre commande."
      />

      <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#143628] mb-8">
        Votre Panier
      </h1>

      {items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E7DFD1] p-16 text-center">
          <ShoppingBag className="w-12 h-12 text-[#C6A45B] mx-auto mb-4" />
          <h2 className="font-display text-3xl text-[#143628]">Votre panier est vide</h2>
          <p className="mt-2 text-sm text-[#5B6861]">
            Ajoutez nos huiles de coco vierges pour commencer votre rituel.
          </p>
          <Link
            to="/boutique"
            className="inline-flex items-center gap-2 mt-6 px-8 py-3.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-widest"
          >
            Découvrir la boutique
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <div
                key={`${item.productId}-${item.variantId ?? 'base'}`}
                className="flex flex-col sm:flex-row items-start sm:items-center gap-5 p-5 rounded-2xl bg-white border border-[#E7DFD1]"
              >
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-24 h-24 rounded-xl object-cover bg-[#F6F0E6] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={`/produit/${item.slug}`}
                    className="font-display text-xl font-semibold text-[#143628] hover:text-[#9D7C36]"
                  >
                    {item.name}
                  </Link>
                  <p className="text-xs text-[#6A7770] mt-0.5">{item.variantLabel}</p>
                  <p className="text-sm font-medium text-[#9D7C36] mt-1">
                    {formatFcfa(item.unitPriceFcfa)} / unité
                  </p>
                </div>

                <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                  <div className="inline-flex items-center rounded-full border border-[#D9CEBC] bg-[#FBF8F3]">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.variantId, item.quantity - 1)}
                      className="p-2 text-[#143628] hover:bg-[#EDE3D2] rounded-l-full cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3.5 text-sm font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.productId, item.variantId, item.quantity + 1)}
                      className="p-2 text-[#143628] hover:bg-[#EDE3D2] rounded-r-full cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-right min-w-28">
                    <div className="font-semibold text-[#143628]">
                      {formatFcfa(item.unitPriceFcfa * item.quantity)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.productId, item.variantId)}
                    className="p-2 text-[#8C9691] hover:text-rose-600 cursor-pointer"
                    aria-label="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4">
            <div className="p-6 rounded-3xl bg-white border border-[#E7DFD1] space-y-5 sticky top-28">
              <h2 className="font-display text-2xl font-semibold text-[#143628]">Récapitulatif</h2>

              {deliveryZones.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#143628] mb-1.5">
                    Estimer la livraison (Bénin)
                  </label>
                  <select
                    value={selectedZoneId || deliveryZones[0]?.id}
                    onChange={(e) => setSelectedZoneId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-xs bg-[#FBF8F3]"
                  >
                    {deliveryZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.city} — {z.district} ({formatFcfa(z.feeFcfa)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-2.5 text-sm pt-2 border-t border-[#F0E9DC]">
                <div className="flex justify-between text-[#5B6861]">
                  <span>Sous-total</span>
                  <span>{formatFcfa(subtotalFcfa)}</span>
                </div>
                <div className="flex justify-between text-[#5B6861]">
                  <span>Frais de livraison</span>
                  <span>{formatFcfa(deliveryFee)}</span>
                </div>
                <p className="text-[11px] text-[#9D7C36]">
                  Livraison à partir de 500 FCFA selon votre zone au Bénin.
                </p>
                <div className="flex justify-between text-base font-bold text-[#143628] pt-3 border-t border-[#E7DFD1]">
                  <span>Total estimé</span>
                  <span>{formatFcfa(totalFcfa)}</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <Link
                  to="/commander"
                  className="flex items-center justify-center gap-2 w-full py-3.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-[0.16em] hover:bg-[#0D261C] transition"
                >
                  Passer à la commande
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    notifyWhatsAppClickSilently({
                      source: 'page_panier_whatsapp',
                      messagePreview: waMessage,
                      items,
                      estimatedTotalFcfa: subtotalFcfa,
                    })
                  }
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-full border border-[#25D366]/50 bg-[#25D366]/10 text-[#128C7E] text-xs font-semibold hover:bg-[#25D366]/20 transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  Commander par WhatsApp
                </a>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
