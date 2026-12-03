import { Link } from 'react-router-dom';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { AurieLogo } from '../common/AurieLogo';
import { useStore } from '../../context/StoreContext';
import { buildWhatsAppLink, notifyWhatsAppClickSilently } from '../../lib/whatsapp';

export function Footer() {
  const { settings } = useStore();
  const waMsg = `Bonjour ${settings.brandName}, je souhaite contacter votre service commercial.`;
  const waHref = buildWhatsAppLink(settings.whatsappNumber, waMsg);

  return (
    <footer className="bg-[#143628] text-[#F6F0E6] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand column */}
          <div className="space-y-4">
            <AurieLogo variant="light" size="md" showTagline />
            <p className="text-sm text-[#D6DFDA] leading-relaxed italic font-display text-lg">
              « {settings.slogan} »
            </p>
            <p className="text-xs text-[#B6C5BE] leading-relaxed">
              Huile végétale de coco 100% pure & naturelle, pressée à froid au Bénin pour la peau,
              les cheveux, la cuisine saine et le bien-être de toute la famille.
            </p>
            <div className="text-[11px] text-[#A8B9B1] space-y-0.5 pt-1">
              <div>{settings.companyLegalName}</div>
              <div>IFU : {settings.companyIfu}</div>
              <div>RCCM : {settings.companyRccm}</div>
            </div>
          </div>

          {/* Navigation */}
          <div>
            <h3 className="text-xs font-sans font-semibold uppercase tracking-[0.2em] text-[#C6A45B] mb-4">
              Boutique
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D6DFDA]">
              <li><Link to="/boutique" className="hover:text-[#C6A45B] transition">Tous les produits</Link></li>
              <li><Link to="/boutique?category=huile-coco-premiere-pression" className="hover:text-[#C6A45B] transition">1ère Pression (Vierge)</Link></li>
              <li><Link to="/boutique?category=huile-coco-deuxieme-pression" className="hover:text-[#C6A45B] transition">Formats 250ml, 500ml & 1L</Link></li>
              <li><Link to="/boutique?category=packs-formats-famille" className="hover:text-[#C6A45B] transition">Packs Famille</Link></li>
              <li><Link to="/suivi" className="hover:text-[#C6A45B] transition">Suivi de commande</Link></li>
            </ul>
          </div>

          {/* Informations & Légal */}
          <div>
            <h3 className="text-xs font-sans font-semibold uppercase tracking-[0.2em] text-[#C6A45B] mb-4">
              Informations
            </h3>
            <ul className="space-y-2.5 text-sm text-[#D6DFDA]">
              <li><Link to="/a-propos" className="hover:text-[#C6A45B] transition">À propos d’AURIE</Link></li>
              <li><Link to="/faq" className="hover:text-[#C6A45B] transition">Questions fréquentes (FAQ)</Link></li>
              <li><Link to="/livraison-retours" className="hover:text-[#C6A45B] transition">Livraison & Retours</Link></li>
              <li><Link to="/cgv" className="hover:text-[#C6A45B] transition">Conditions générales de vente</Link></li>
              <li><Link to="/confidentialite" className="hover:text-[#C6A45B] transition">Politique de confidentialité</Link></li>
            </ul>
          </div>

          {/* Contact & Paiement FeexPay */}
          <div>
            <h3 className="text-xs font-sans font-semibold uppercase tracking-[0.2em] text-[#C6A45B] mb-4">
              Service Client — Bénin
            </h3>
            <ul className="space-y-3 text-sm text-[#D6DFDA]">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C6A45B] shrink-0 mt-0.5" />
                <span>{settings.address}, {settings.city}, {settings.country}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#C6A45B] shrink-0" />
                <span>{settings.contactPhone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#C6A45B] shrink-0" />
                <span>{settings.contactEmail}</span>
              </li>
              <li>
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    notifyWhatsAppClickSilently({
                      source: 'footer_whatsapp',
                      messagePreview: waMsg,
                    })
                  }
                  className="inline-flex items-center gap-2 mt-1 px-4 py-2 rounded-full bg-[#C6A45B] text-[#143628] text-xs font-semibold hover:bg-[#D8B973] transition"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Écrire sur WhatsApp
                </a>
              </li>
            </ul>

            <div className="mt-6 pt-4 border-t border-[#F6F0E6]/15">
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#C6A45B] mb-2">
                Paiement sécurisé par FeexPay
              </p>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="px-2.5 py-1 rounded bg-[#C6A45B]/20 text-[#E5D2A3] font-semibold">FeexPay</span>
                <span className="px-2.5 py-1 rounded bg-[#F6F0E6]/10 text-[#F6F0E6]">MTN MoMo</span>
                <span className="px-2.5 py-1 rounded bg-[#F6F0E6]/10 text-[#F6F0E6]">Moov Money</span>
                <span className="px-2.5 py-1 rounded bg-[#F6F0E6]/10 text-[#F6F0E6]">Celtiis Cash</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#F6F0E6]/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A8B9B1]">
          <p>
            © {new Date().getFullYear()} {settings.brandName} — {settings.companyLegalName}. Tous droits réservés.
          </p>
          <div className="flex items-center gap-5">
            <Link to="/contact" className="hover:text-[#F6F0E6] transition">Contact</Link>
            <Link to="/suivi" className="hover:text-[#F6F0E6] transition">Suivi Commande</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
