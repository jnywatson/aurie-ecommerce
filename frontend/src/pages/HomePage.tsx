import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  Heart,
  Leaf,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { buildWhatsAppLink, notifyWhatsAppClickSilently } from '../lib/whatsapp';
import { formatFcfa } from '../lib/format';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/common/ProductCard';
import { SeoHead } from '../components/common/SeoHead';
import type { Product, Review } from '../types';

export function HomePage() {
  const { settings } = useStore();
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([]);
  const [priceHighlights, setPriceHighlights] = useState<Array<{ volumeMl: number; priceFcfa: number }>>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiRequest<{ products: Product[] }>('/storefront/products'),
      apiRequest<{ reviews: Review[] }>('/storefront/reviews?featured=true'),
    ])
      .then(([pRes, rRes]) => {
        const activeProducts = (pRes.products || []).filter((product) => product.isActive);
        setFeaturedProducts(activeProducts.filter((product) => product.isFeatured).slice(0, 4));
        setReviews(rRes.reviews || []);
        const oils = activeProducts.filter(
          (product) => /huile/i.test(product.name) && !/1ère|1ere|vierge/i.test(product.name)
        );
        setPriceHighlights(
          [250, 500, 1000].flatMap((volumeMl) => {
            const variant = oils
              .flatMap((product) => product.variants || [])
              .find((item) => item.isActive && item.volumeMl === volumeMl);
            return variant ? [{ volumeMl, priceFcfa: variant.priceFcfa }] : [];
          })
        );
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const waHeroMsg = `Bonjour ${settings.brandName}, je souhaite commander de l’huile de coco 100% naturelle AURIE.`;
  const waOrderUrl = buildWhatsAppLink(settings.whatsappNumber, waHeroMsg);

  return (
    <div>
      <SeoHead
        title={`${settings.brandName} — Huile de Coco 100% Naturelle au Bénin | Le naturel auprès de vous`}
        description="Huile végétale de coco AURIE 100% pure, limpide et pressée à froid au Bénin. Découvrez nos formats disponibles et leurs prix dans la boutique. Paiement sécurisé FeexPay."
        image="/images/aurie/hero-soleil-benin.jpg"
      />

      {/* HERO IMMERSIF AVEC VRAIES PHOTOS AURIE */}
      <section className="relative overflow-hidden bg-[#143628] text-[#F6F0E6]">
        <div className="absolute inset-0">
          <img
            src="/images/aurie/gamme-bois-lumiere.jpg"
            alt="Huile végétale de coco AURIE 250ml, 500ml et 1L"
            className="h-full w-full object-cover object-center opacity-35 scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0D261C]/95 via-[#143628]/85 to-[#143628]/50" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 animate-fade-up">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#F6F0E6]/10 border border-[#C6A45B]/45 backdrop-blur-sm text-[11px] uppercase tracking-[0.22em] text-[#E5D2A3]">
                <Sparkles className="w-3.5 h-3.5 text-[#C6A45B]" />
                Fabriquée au Bénin • 100% Pure & Limpide
              </div>

              <h1 className="mt-6 font-display text-4xl sm:text-6xl lg:text-[64px] font-medium leading-[1.06] tracking-tight text-[#FBF8F3]">
                Sous le soleil du Bénin, la pureté dans{' '}
                <span className="italic text-[#E5D2A3]">chaque goutte</span>
              </h1>

              <p className="mt-5 text-base sm:text-lg text-[#DCE5E0] leading-relaxed max-w-xl">
                Huile végétale de coco AURIE 100% naturelle, pressée à froid et sans additif.
                Idéale pour la <strong>peau</strong>, les <strong>cheveux</strong>, le{' '}
                <strong>massage</strong> et la <strong>cuisine saine</strong> de toute la famille.
              </p>

              {priceHighlights.length > 0 && (
                <div className="mt-6 inline-flex flex-wrap items-center gap-2.5 p-2 rounded-2xl bg-[#0D261C]/70 border border-[#C6A45B]/35 text-xs">
                  {priceHighlights.map(({ volumeMl, priceFcfa }) => (
                    <span key={volumeMl} className="px-3 py-1.5 rounded-xl bg-[#F6F0E6]/10 text-[#F6F0E6]">
                      {volumeMl === 1000 ? '1 L' : `${volumeMl} ml`} :{' '}
                      <strong className="text-[#E5D2A3]">{formatFcfa(priceFcfa)}</strong>
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/boutique"
                  className="inline-flex items-center gap-2.5 px-8 py-4 rounded-full bg-[#C6A45B] text-[#143628] text-xs font-bold uppercase tracking-[0.18em] hover:bg-[#D8B973] transition shadow-lg shadow-black/25"
                >
                  <span>Commander maintenant</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={waOrderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    notifyWhatsAppClickSilently({
                      source: 'hero_accueil_whatsapp',
                      messagePreview: waHeroMsg,
                    })
                  }
                  className="inline-flex items-center gap-2.5 px-7 py-4 rounded-full border border-[#F6F0E6]/35 bg-[#F6F0E6]/10 backdrop-blur-sm text-[#F6F0E6] text-xs font-semibold uppercase tracking-[0.15em] hover:bg-[#F6F0E6]/20 transition"
                >
                  <MessageCircle className="w-4 h-4 text-[#25D366]" />
                  <span>Commander sur WhatsApp</span>
                </a>
              </div>
            </div>

            {/* Visuel réel AURIE en héros */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-md rounded-3xl overflow-hidden shadow-2xl border-2 border-[#C6A45B]/45 bg-[#0D261C]">
                <img
                  src="/images/aurie/hero-soleil-benin.jpg"
                  alt="AURIE — Sous le soleil du Bénin, l'huile de coco 100% naturelle"
                  className="w-full h-auto object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* REASSURANCE STRIP */}
      <section className="bg-[#F6F0E6] border-b border-[#E7DFD1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { icon: Leaf, title: '100% Pure & Naturelle', text: 'Pressée à froid, limpide, sans additif ni mélange' },
            { icon: Truck, title: 'Livraison à partir de 500 FCFA', text: 'Rapide à Cotonou, Abomey-Calavi et partout au Bénin' },
            { icon: ShieldCheck, title: 'Paiement FeexPay Sécurisé', text: 'MTN Mobile Money, Moov Money et Celtiis Cash via FeexPay' },
            { icon: Heart, title: 'Beauté & Cuisine Saine', text: 'Peau douce, cheveux forts, ongles, massages & cuisson saine' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#143628]/8 flex items-center justify-center shrink-0">
                <Icon className="w-4.5 h-4.5 text-[#143628]" />
              </div>
              <div>
                <h2 className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-[#143628]">
                  {title}
                </h2>
                <p className="text-xs text-[#5B6861] mt-1 leading-relaxed">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* PRÉSENTATION DE LA MARQUE AVEC VRAIE AFFICHE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="rounded-3xl overflow-hidden shadow-2xl border border-[#E7DFD1] bg-white">
              <img
                src="/images/aurie/affiche-principale.jpg"
                alt="Affiche officielle Huile de Coco AURIE 250ml, 500ml, 1L"
                loading="lazy"
                className="w-full h-auto object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9D7C36]">
              AURIE — Le naturel auprès de vous
            </p>
            <h2 className="font-display text-4xl sm:text-5xl font-medium text-[#143628] leading-tight">
              La pureté visible, de nos noix de coco jusqu’à votre quotidien
            </h2>
            <p className="text-sm sm:text-base text-[#4A5851] leading-relaxed">
              Extraite de la chair fraîche de noix de coco soigneusement sélectionnées au Bénin,
              l’huile végétale de coco <strong>AURIE</strong> est reconnue pour sa limpidité
              exceptionnelle et sa polyvalence : elle nourrit votre peau, répare vos cheveux,
              sublime vos massages et accompagne une cuisine saine et savoureuse.
            </p>
            <ul className="space-y-3 pt-2">
              {[
                '1ère pression à froid (vierge) & 2ème pression à froid disponibles en 250 ml, 500 ml et 1 L',
                'Haute résistance à la chaleur pour fritures, sauces, grillades et assaisonnements',
                'Soin complet : talons crevassés, vergetures, ongles, cuticules, cheveux crépus & lisses',
              ].map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm text-[#18221D]">
                  <CheckCircle2 className="w-4.5 h-4.5 text-[#9D7C36] shrink-0 mt-0.5" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <div className="pt-3 flex flex-wrap gap-4 items-center">
              <Link
                to="/boutique"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-[0.16em] hover:bg-[#0D261C] transition"
              >
                Voir tous nos formats
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/a-propos"
                className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#143628] border-b-2 border-[#C6A45B] pb-1 hover:text-[#9D7C36] transition"
              >
                En savoir plus sur AURIE
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* PRODUITS POPULAIRES */}
      <section className="bg-[#F6F0E6]/70 py-20 border-y border-[#E7DFD1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9D7C36]">
                Nos Produits Officiels
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl font-medium text-[#143628]">
                La gamme Huile de Coco AURIE
              </h2>
            </div>
            <Link
              to="/boutique"
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#143628] hover:text-[#9D7C36] transition"
            >
              Voir tout le catalogue
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-96 rounded-2xl bg-white/80 animate-pulse border border-[#E7DFD1]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredProducts.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* AVANTAGES & UTILISATIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9D7C36]">
            Polyvalence Naturelle
          </p>
          <h2 className="mt-2 font-display text-4xl sm:text-5xl font-medium text-[#143628]">
            Une huile d’exception pour chaque moment de vie
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Peau, Talons & Vergetures',
              text: 'Hydrate intensément les peaux sèches, aide à cicatriser les talons crevassés et préserve la souplesse contre les vergetures.',
            },
            {
              step: '02',
              title: 'Cheveux, Ongles & Cuticules',
              text: 'Nourrit et fortifie la fibre capillaire en profondeur, fait briller les longueurs et renforce les ongles fragiles.',
            },
            {
              step: '03',
              title: 'Cuisine Saine & Savoureuse',
              text: 'Résiste à haute température pour fritures, grillades et sauces. Digestion plus légère et saveur délicate.',
            },
            {
              step: '04',
              title: 'Massage & Bien-être',
              text: 'Texture pure et limpide appréciée pour les massages professionnels, la détente et les rituels d’onction.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="p-7 rounded-2xl bg-white border border-[#E7DFD1] hover:border-[#C6A45B] transition-all"
            >
              <div className="flex items-center justify-between mb-5">
                <span className="font-display text-3xl text-[#C6A45B]">{item.step}</span>
                <Droplets className="w-5 h-5 text-[#143628]/40" />
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#143628]">{item.title}</h3>
              <p className="mt-3 text-xs text-[#5B6861] leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* GALERIE PHOTOGRAPHIQUE OFFICIELLE AURIE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9D7C36]">
              Galerie Officielle
            </p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-medium text-[#143628]">
              Nos produits & rituels en images
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { src: '/images/aurie/tarifs-officiels.jpg', alt: 'Tarifs officiels AURIE 250ml 1300F, 500ml 2500F, 1L 4500F' },
            { src: '/images/aurie/affiche-peau-beaute.jpg', alt: 'Soin peau naturelle AURIE' },
            { src: '/images/aurie/affiche-cooking.jpg', alt: 'Cuisine saine à l’huile de coco AURIE' },
            { src: '/images/aurie/affiche-massage-spa.jpg', alt: 'Massage, soins cheveux et bien-être AURIE' },
            { src: '/images/aurie/soin-talons-crevasses.jpg', alt: 'Soin talons crevassés AURIE' },
            { src: '/images/aurie/soin-cuticules-ongles.jpg', alt: 'Soin cuticules et ongles AURIE' },
            { src: '/images/aurie/soin-anti-vergetures.jpg', alt: 'Soin anti-vergetures AURIE' },
            { src: '/images/aurie/gamme-studio-vert.jpg', alt: 'Gamme complète 250ml, 500ml et 1L AURIE' },
          ].map((img) => (
            <Link
              key={img.src}
              to="/boutique"
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#F6F0E6] border border-[#E7DFD1]"
            >
              <img
                src={img.src}
                alt={img.alt}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-[#143628]/0 group-hover:bg-[#143628]/20 transition-colors" />
            </Link>
          ))}
        </div>
      </section>

      {/* TÉMOIGNAGES CLIENTS */}
      {reviews.length > 0 && (
        <section className="bg-[#143628] text-[#F6F0E6] py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#C6A45B]">
                Témoignages
              </p>
              <h2 className="mt-2 font-display text-4xl sm:text-5xl font-medium">
                Adoptée par les familles au Bénin
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {reviews.slice(0, 3).map((review) => (
                <div
                  key={review.id}
                  className="p-7 rounded-2xl bg-[#F6F0E6]/6 border border-[#F6F0E6]/15 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-1 mb-4">
                      {Array.from({ length: review.rating }).map((_, idx) => (
                        <Star key={idx} className="w-4 h-4 fill-[#C6A45B] text-[#C6A45B]" />
                      ))}
                    </div>
                    <p className="text-sm text-[#E4ECE8] leading-relaxed italic">
                      « {review.comment} »
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-[#F6F0E6]/10">
                    <div className="text-sm font-semibold text-[#F6F0E6]">{review.authorName}</div>
                    <div className="text-xs text-[#C6A45B]">{review.authorCity || 'Cotonou'}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA FINAL */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
        <div className="rounded-3xl bg-gradient-to-br from-[#F6F0E6] via-[#EDE3D2] to-[#E6D7BE] border border-[#C6A45B]/40 p-10 sm:p-14 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9D7C36]">
            Commandez dès aujourd’hui
          </p>
          <h2 className="mt-3 font-display text-4xl sm:text-5xl font-medium text-[#143628]">
            Adoptez la pureté naturelle AURIE
          </h2>
          <p className="mt-4 text-sm text-[#4A5851] max-w-xl mx-auto">
            Livraison rapide à Cotonou (Zogbo, Haie Vive, Akpakpa, Fidjrossè…), Abomey-Calavi,
            Porto-Novo, Ouidah et Parakou. Paiement sécurisé par <strong>FeexPay</strong> (MTN MoMo,
            Moov Money, Celtiis Cash).
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              to="/boutique"
              className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-[0.18em] hover:bg-[#0D261C] transition"
            >
              Accéder à la boutique
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/suivi"
              className="inline-flex items-center gap-2 px-7 py-4 rounded-full border border-[#143628] text-[#143628] text-xs font-bold uppercase tracking-[0.15em] hover:bg-[#143628]/8 transition"
            >
              Suivre ma commande
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
