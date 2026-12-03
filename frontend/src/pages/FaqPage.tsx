import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Mail, MessageCircle, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { SeoHead } from '../components/common/SeoHead';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppLink, notifyWhatsAppClickSilently } from '../lib/whatsapp';

interface FaqItem {
  category: 'Produits & Qualité' | 'Commande & Paiement' | 'Livraison & Retours';
  q: string;
  a: string;
}

const FAQS: FaqItem[] = [
  {
    category: 'Produits & Qualité',
    q: 'Qu’est-ce qui rend l’huile de coco AURIE unique ?',
    a: 'L’huile végétale de coco AURIE est 100% pure, naturelle, pressée à froid et parfaitement limpide, sans aucun additif, conservateur ni mélange. Elle est produite avec exigence au Bénin par AJ DM SERVICES pour répondre aussi bien aux besoins de la peau et des cheveux qu’à une cuisine familiale saine.',
  },
  {
    category: 'Produits & Qualité',
    q: 'Quelle est la différence entre la 1ère pression (Vierge) et la 2ème pression à froid ?',
    a: 'La 1ère pression à froid (Vierge) est extraite en premier passage : très douce et riche en nutriments, elle est idéale pour le visage, la peau sensible, les cheveux, les massages et la cuisine délicate (250 ml à 1 500 F, 500 ml à 2 800 F, 1 L à 5 000 F). La 2ème pression à froid est notre gamme polyvalente quotidienne, plébiscitée pour la cuisine saine, les fritures, les soins corps/cheveux et toute la famille (250 ml à 1 300 F, 500 ml à 2 500 F, 1 L à 4 500 F).',
  },
  {
    category: 'Produits & Qualité',
    q: 'Puis-je utiliser la même bouteille pour la cuisine, la peau et les cheveux ?',
    a: 'Oui ! Toutes les huiles AURIE sont 100% pures, de qualité alimentaire et cosmétique. Elles supportent parfaitement les hautes températures en cuisine (sautés, fritures, grillades, pâtisseries) tout en nourrissant la peau, les talons secs, les cuticules, les ongles et les cheveux.',
  },
  {
    category: 'Produits & Qualité',
    q: 'Pourquoi mon huile de coco peut-elle se figer (devenir blanche) ou rester liquide ?',
    a: 'C’est le signe authentique d’une huile de coco naturelle non raffinée ! En dessous d’environ 24°C (saison fraîche ou pièce climatisée), elle se solidifie naturellement en un baume blanc onctueux ; au-dessus de 24°C, elle redevient parfaitement liquide et transparente. Ce changement physique n’altère jamais sa qualité ni ses bienfaits.',
  },
  {
    category: 'Produits & Qualité',
    q: 'Comment bien conserver mon huile de coco AURIE ?',
    a: 'Conservez votre flacon bien refermé à température ambiante, à l’abri de l’humidité et de l’exposition directe au soleil. L’huile de coco pure est naturellement stable et se conserve plusieurs mois sans conservateur.',
  },
  {
    category: 'Commande & Paiement',
    q: 'Comment passer commande sur la boutique AURIE ?',
    a: 'Ajoutez vos formats préférés (250 ml, 500 ml, 1 L ou Pack Trio) à votre panier, cliquez sur « Passer à la commande », sélectionnez votre zone de livraison au Bénin et réglez en quelques secondes via Mobile Money (FeexPay). Vous pouvez également passer commande directement via nos boutons WhatsApp.',
  },
  {
    category: 'Commande & Paiement',
    q: 'Quels moyens de paiement sont acceptés et sont-ils sécurisés ?',
    a: 'Nous acceptons MTN Mobile Money, Moov Money et Celtiis Cash via notre passerelle agréée FeexPay Bénin. Chaque paiement est vérifié cryptographiquement côté serveur auprès de FeexPay avant confirmation définitive, avec protection anti-doublon. AURIE n’a jamais accès à votre code PIN Mobile Money.',
  },
  {
    category: 'Commande & Paiement',
    q: 'Comment suivre l’état de ma commande et obtenir ma facture ?',
    a: 'Dès la création de votre commande, un numéro unique (ex : AUR-20261203-XXXX) s’affiche. Rendez-vous sur la page « Suivi Commande » (/suivi) avec ce numéro et votre téléphone pour suivre chaque étape en temps réel et imprimer ou télécharger votre facture officielle (mentions IFU et RCCM incluses).',
  },
  {
    category: 'Livraison & Retours',
    q: 'Quels sont les tarifs et délais de livraison au Bénin ?',
    a: 'La livraison démarre à partir de 500 FCFA (Zogbo, Zogbohouè, Ménontin, Kindonou en 1h à 2h). À Cotonou, les frais varient entre 500 et 1 200 FCFA (livraison sous 2h à 5h), à Abomey-Calavi entre 1 200 et 1 500 FCFA, à Porto-Novo / Ouidah / Sèmè-Podji 2 000 FCFA, à Bohicon / Abomey 2 500 FCFA et à Parakou 3 000 FCFA (24h à 48h via transport express). Le montant exact est toujours affiché avant validation.',
  },
  {
    category: 'Livraison & Retours',
    q: 'Puis-je venir récupérer ma commande directement chez AURIE ?',
    a: 'Oui, après confirmation de votre commande, vous pouvez convenir d’un retrait à notre siège situé au premier carrefour dans la von en face de la mairie de Zogbo, Îlot 2005, Parcelle C, Zogbohouè (Cotonou). Contactez-nous simplement sur WhatsApp au +229 01 95 19 23 44.',
  },
  {
    category: 'Livraison & Retours',
    q: 'Que faire si un flacon arrive endommagé ou en cas d’erreur ?',
    a: 'Vérifiez votre colis à la réception. En cas de flacon endommagé ou d’erreur de format, contactez-nous dans les 48h par WhatsApp (+229 01 95 19 23 44) ou par email (contact@aurie.site) avec votre numéro de commande et une photo : nous procédons à un échange rapide ou à un remboursement.',
  },
  {
    category: 'Livraison & Retours',
    q: 'Proposez-vous des commandes en gros, pour revendeurs ou instituts de massage ?',
    a: 'Oui ! Nous accompagnons les salons de beauté, instituts de massage, restaurateurs et revendeurs au Bénin avec des formats adaptés et des conditions préférentielles. Écrivez-nous à contact@aurie.site ou sur WhatsApp au +229 01 95 19 23 44.',
  },
];

const CATEGORIES: Array<'Toutes' | FaqItem['category']> = [
  'Toutes',
  'Produits & Qualité',
  'Commande & Paiement',
  'Livraison & Retours',
];

export function FaqPage() {
  const { settings } = useStore();
  const [selectedCategory, setSelectedCategory] = useState<'Toutes' | FaqItem['category']>('Toutes');
  const [openQuestion, setOpenQuestion] = useState<string | null>(FAQS[0].q);

  const visibleFaqs =
    selectedCategory === 'Toutes'
      ? FAQS
      : FAQS.filter((item) => item.category === selectedCategory);

  const waMsg = `Bonjour ${settings.brandName}, j’ai une question concernant vos huiles de coco AURIE.`;
  const waHref = buildWhatsAppLink(settings.whatsappNumber, waMsg);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <SeoHead
        title="Questions Fréquentes (FAQ) | AURIE Bénin"
        description="Toutes les réponses sur l’huile de coco 100% naturelle AURIE, les tarifs officiels, la livraison à partir de 500 FCFA au Bénin et le paiement sécurisé FeexPay."
      />

      <div className="text-center space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#9D7C36]">
          Assistance Client AURIE
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#143628]">
          Questions Fréquentes
        </h1>
        <p className="text-sm text-[#5B6861] max-w-2xl mx-auto leading-relaxed">
          Retrouvez toutes les informations essentielles sur nos huiles de coco 100% naturelles,
          nos paiements Mobile Money FeexPay et la livraison à partir de 500 FCFA partout au Bénin.
        </p>
      </div>

      {/* Points clés rapides */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-[#F6F0E6] border border-[#E7DFD1] flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-[#9D7C36] shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-bold text-[#143628]">100% Pure & Limpide</div>
            <p className="text-[#5B6861] mt-0.5">Sans additif, idéale cuisine, peau & cheveux.</p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[#F6F0E6] border border-[#E7DFD1] flex items-start gap-3">
          <Truck className="w-5 h-5 text-[#9D7C36] shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-bold text-[#143628]">Livraison dès 500 FCFA</div>
            <p className="text-[#5B6861] mt-0.5">Rapide à Cotonou, Calavi & tout le Bénin.</p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[#F6F0E6] border border-[#E7DFD1] flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#9D7C36] shrink-0 mt-0.5" />
          <div className="text-xs">
            <div className="font-bold text-[#143628]">Paiement FeexPay</div>
            <p className="text-[#5B6861] mt-0.5">MTN MoMo, Moov Money & Celtiis Cash.</p>
          </div>
        </div>
      </div>

      {/* Filtres de catégories */}
      <div className="flex flex-wrap justify-center gap-2">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[#143628] text-[#F6F0E6]'
                  : 'bg-white border border-[#DFD5C5] text-[#4A5851] hover:border-[#143628]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Accordéon FAQ */}
      <div className="space-y-3">
        {visibleFaqs.map((item) => {
          const open = openQuestion === item.q;
          return (
            <div
              key={item.q}
              className="rounded-2xl bg-white border border-[#E7DFD1] overflow-hidden shadow-xs"
            >
              <button
                type="button"
                onClick={() => setOpenQuestion(open ? null : item.q)}
                className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer"
              >
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-[0.16em] text-[#9D7C36] mb-1">
                    {item.category}
                  </span>
                  <div className="font-display text-xl font-semibold text-[#143628]">
                    {item.q}
                  </div>
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-[#9D7C36] shrink-0 transition-transform ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {open && (
                <div className="px-6 pb-5 text-sm text-[#4A5851] leading-relaxed border-t border-[#F0E9DC] pt-4">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bloc contact assistance */}
      <div className="rounded-3xl bg-[#143628] text-[#F6F0E6] p-8 sm:p-10 text-center space-y-4">
        <h2 className="font-display text-3xl text-[#FBF8F3]">
          Vous n’avez pas trouvé votre réponse ?
        </h2>
        <p className="text-sm text-[#D6DFDA] max-w-xl mx-auto">
          Notre équipe AURIE à Cotonou vous répond rapidement sur WhatsApp ou par email à{' '}
          <strong className="text-[#E5D2A3]">{settings.contactEmail}</strong>.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              notifyWhatsAppClickSilently({
                source: 'page_faq_whatsapp',
                messagePreview: waMsg,
              })
            }
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#25D366] text-white text-xs font-bold uppercase tracking-[0.14em] hover:opacity-90 transition"
          >
            <MessageCircle className="w-4 h-4" />
            Écrire sur WhatsApp
          </a>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#F6F0E6]/35 bg-[#F6F0E6]/10 text-[#F6F0E6] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#F6F0E6]/20 transition"
          >
            <Mail className="w-4 h-4 text-[#C6A45B]" />
            Formulaire de contact
          </Link>
        </div>
      </div>
    </div>
  );
}
