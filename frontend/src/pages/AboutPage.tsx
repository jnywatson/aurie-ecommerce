import { Link } from 'react-router-dom';
import { ArrowRight, Droplets, Leaf, Sparkles } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SeoHead } from '../components/common/SeoHead';

export function AboutPage() {
  const { settings } = useStore();

  return (
    <div>
      <SeoHead
        title={`À propos de ${settings.brandName} | Huile de Coco 100% Naturelle au Bénin`}
        description="Découvrez AURIE (AJ DM SERVICES) à Cotonou : notre huile végétale de coco 100% pure, limpide et pressée à froid."
      />

      <section className="bg-[#143628] text-[#F6F0E6] py-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#C6A45B]">
            La Maison {settings.brandName}
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-medium">
            {settings.slogan}
          </h1>
          <p className="text-sm sm:text-base text-[#D6DFDA] max-w-2xl mx-auto leading-relaxed">
            AURIE est une marque béninoise exploitée par <strong>{settings.companyLegalName}</strong>,
            dédiée à la production et à la commercialisation d’huile végétale de coco 100% pure,
            limpide et pressée à froid.
          </p>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <img
            src="/images/aurie/affiche-polyvalente.jpg"
            alt="Huile végétale de coco AURIE 100% naturelle et polyvalente"
            className="rounded-3xl shadow-xl border border-[#E7DFD1] w-full h-auto object-cover"
          />
          <div className="space-y-5">
            <h2 className="font-display text-4xl text-[#143628]">Notre engagement qualité</h2>
            <p className="text-sm text-[#4A5851] leading-relaxed">
              Extraite de noix de coco fraîches rigoureusement sélectionnées au Bénin, notre huile
              végétale de coco conserve toutes ses propriétés naturelles sans aucun additif ni
              conservateur. Elle vous accompagne aussi bien dans votre salle de bain que dans votre
              cuisine quotidienne.
            </p>
            <div className="text-xs text-[#4A5851] bg-[#F6F0E6] p-5 rounded-2xl border border-[#E7DFD1] space-y-1.5">
              <div className="font-bold text-[#143628] uppercase tracking-wider text-[11px]">
                Informations officielles de l’établissement
              </div>
              <p><strong>Entreprise :</strong> {settings.companyLegalName}</p>
              <p><strong>IFU :</strong> {settings.companyIfu} • <strong>RCCM :</strong> {settings.companyRccm}</p>
              <p><strong>Adresse :</strong> {settings.address}, {settings.city}, {settings.country}</p>
              <p><strong>WhatsApp & Service Client :</strong> {settings.contactPhone}</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: Leaf,
              title: '100% Naturelle',
              text: 'Sans conservateurs, sans additifs, sans mélange — une huile pure et limpide.',
            },
            {
              icon: Droplets,
              title: 'Polyvalente',
              text: 'Soin de la peau, cheveux, ongles, talons, massages et cuisine saine haute température.',
            },
            {
              icon: Sparkles,
              title: 'Proximité Bénin',
              text: 'Point de retrait à Zogbo (Cotonou), livraison rapide partout au Bénin et paiement sécurisé FeexPay.',
            },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="p-7 rounded-2xl bg-white border border-[#E7DFD1]">
              <Icon className="w-6 h-6 text-[#C6A45B] mb-4" />
              <h3 className="font-display text-2xl font-semibold text-[#143628]">{title}</h3>
              <p className="mt-2 text-sm text-[#5B6861] leading-relaxed">{text}</p>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Link
            to="/boutique"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-[0.18em] hover:bg-[#0D261C]"
          >
            Découvrir nos formats
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
