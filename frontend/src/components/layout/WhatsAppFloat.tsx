import { MessageCircle } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import {
  buildCartWhatsAppMessage,
  buildWhatsAppLink,
  notifyWhatsAppClickSilently,
} from '../../lib/whatsapp';

export function WhatsAppFloat() {
  const { items, subtotalFcfa } = useCart();
  const { settings } = useStore();

  const message = buildCartWhatsAppMessage(items, subtotalFcfa, settings.brandName);
  const href = buildWhatsAppLink(settings.whatsappNumber, message);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        notifyWhatsAppClickSilently({
          source: 'bouton_flottant_whatsapp',
          messagePreview: message,
          items,
          estimatedTotalFcfa: subtotalFcfa,
        })
      }
      aria-label="Contacter ou commander sur WhatsApp"
      className="fixed bottom-5 right-5 z-30 group inline-flex items-center gap-2.5 pl-4 pr-5 py-3 rounded-full bg-[#143628] text-[#F6F0E6] shadow-[0_12px_30px_rgba(20,54,40,0.35)] border border-[#C6A45B]/50 hover:bg-[#0D261C] hover:scale-105 transition-all"
    >
      <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366] text-white">
        <MessageCircle className="w-4.5 h-4.5" />
      </span>
      <span className="text-xs font-medium tracking-wide hidden sm:inline">
        {items.length > 0 ? 'Commander par WhatsApp' : 'Besoin d’aide ? WhatsApp'}
      </span>
    </a>
  );
}
