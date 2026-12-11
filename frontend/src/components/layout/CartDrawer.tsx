import { Link } from 'react-router-dom';
import { ArrowRight, MessageCircle, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { formatFcfa } from '../../lib/format';
import {
  buildCartWhatsAppMessage,
  buildWhatsAppLink,
  notifyCheckoutActionSilently,
  notifyWhatsAppClickSilently,
} from '../../lib/whatsapp';

export function CartDrawer() {
  const {
    items,
    drawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
    subtotalFcfa,
    itemCount,
  } = useCart();
  const { settings } = useStore();

  if (!drawerOpen) return null;

  const waMessage = buildCartWhatsAppMessage(items, subtotalFcfa, settings.brandName);
  const whatsappUrl = buildWhatsAppLink(settings.whatsappNumber, waMessage);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label="Panier">
      <div
        className="fixed inset-0 bg-[#0D261C]/50 backdrop-blur-[2px]"
        onClick={() => setDrawerOpen(false)}
      />

      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FBF8F3] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#E7DFD1] bg-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#143628]" />
            <h2 className="font-display text-2xl font-semibold text-[#143628]">
              Votre Panier ({itemCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="p-2 rounded-full hover:bg-[#F6F0E6] text-[#143628] cursor-pointer"
            aria-label="Fermer le panier"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Info livraison */}
        {items.length > 0 && (
          <div className="px-6 py-3 bg-[#F6F0E6] border-b border-[#E7DFD1]">
            <p className="text-xs text-[#143628]">
              ✦ Livraison rapide au Bénin{' '}
              <strong className="text-[#9D7C36]">à partir de 500 FCFA</strong> selon votre zone.
            </p>
          </div>
        )}

        {/* Items list */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-full bg-[#EDE3D2] flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7 text-[#143628]" />
              </div>
              <p className="font-display text-2xl text-[#143628]">Votre panier est vide</p>
              <p className="mt-2 text-xs text-[#5B6861] max-w-xs">
                Découvrez nos huiles de coco vierges pures, baumes apothicaires et coffrets cadeaux.
              </p>
              <Link
                to="/boutique"
                onClick={() => setDrawerOpen(false)}
                className="mt-6 px-6 py-3 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-medium uppercase tracking-widest hover:bg-[#0D261C] transition"
              >
                Explorer la boutique
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}-${item.variantId ?? 'base'}`}
                className="flex gap-4 p-3.5 rounded-2xl bg-white border border-[#E7DFD1]"
              >
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-20 h-20 rounded-xl object-cover bg-[#F6F0E6] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/produit/${item.slug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="font-display text-base font-semibold text-[#143628] leading-tight hover:text-[#9D7C36]"
                    >
                      {item.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId, item.variantId)}
                      className="text-[#8C9691] hover:text-rose-600 p-1 cursor-pointer"
                      aria-label="Retirer du panier"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[11px] text-[#76827B] mt-0.5">{item.variantLabel}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#D9CEBC] rounded-full bg-[#FBF8F3]">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.variantId, item.quantity - 1)}
                        className="p-1.5 text-[#143628] hover:bg-[#EDE3D2] rounded-l-full cursor-pointer"
                        aria-label="Diminuer la quantité"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-2.5 text-xs font-semibold text-[#143628]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.variantId, item.quantity + 1)}
                        className="p-1.5 text-[#143628] hover:bg-[#EDE3D2] rounded-r-full cursor-pointer"
                        aria-label="Augmenter la quantité"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#143628]">
                      {formatFcfa(item.unitPriceFcfa * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer CTA */}
        {items.length > 0 && (
          <div className="border-t border-[#E7DFD1] bg-white p-6 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5B6861]">Sous-total</span>
              <span className="font-semibold text-lg text-[#143628]">{formatFcfa(subtotalFcfa)}</span>
            </div>
            <p className="text-[11px] text-[#76827B]">
              Frais de livraison calculés à l’étape suivante selon votre quartier au Bénin.
            </p>
            <div className="grid grid-cols-1 gap-2.5 pt-1">
              <Link
                to="/commander"
                onClick={() => {
                  notifyCheckoutActionSilently({
                    action: 'commander_maintenant_panier',
                    buttonLabel: 'Commander maintenant',
                    items,
                    estimatedTotalFcfa: subtotalFcfa,
                  });
                  setDrawerOpen(false);
                }}
                className="flex items-center justify-center gap-2 w-full py-3.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-semibold uppercase tracking-[0.16em] hover:bg-[#0D261C] transition"
              >
                <span>Commander maintenant</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/panier"
                  onClick={() => setDrawerOpen(false)}
                  className="text-center py-2.5 rounded-full border border-[#143628]/25 text-[#143628] text-xs font-medium hover:bg-[#F6F0E6] transition"
                >
                  Voir le panier
                </Link>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    notifyWhatsAppClickSilently({
                      source: 'tiroir_panier_whatsapp',
                      messagePreview: waMessage,
                      items,
                      estimatedTotalFcfa: subtotalFcfa,
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full bg-[#25D366]/12 text-[#128C7E] border border-[#25D366]/30 text-xs font-semibold hover:bg-[#25D366]/20 transition"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
