import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatFcfa, resolveImageUrl } from '../lib/format';
import {
  buildSingleProductWhatsAppMessage,
  buildWhatsAppLink,
  notifyWhatsAppClickSilently,
} from '../lib/whatsapp';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { SeoHead } from '../components/common/SeoHead';
import type { Product, ProductVariant } from '../types';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { settings } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [quantity, setQuantity] = useState(1);

  // Review form state
  const [reviewForm, setReviewForm] = useState({
    authorName: '',
    authorCity: 'Cotonou',
    rating: 5,
    comment: '',
  });
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiRequest<{ product: Product }>(`/storefront/products/${slug}`)
      .then((res) => {
        setProduct(res.product);
        setSelectedImage(0);
        const def =
          res.product.variants?.find((v) => v.isDefault && v.isActive) ??
          res.product.variants?.[0] ??
          null;
        setSelectedVariant(def);
        setQuantity(1);
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div className="aspect-square rounded-3xl bg-white animate-pulse border border-[#E7DFD1]" />
          <div className="space-y-4">
            <div className="h-8 w-2/3 bg-white rounded animate-pulse" />
            <div className="h-12 w-1/3 bg-white rounded animate-pulse" />
            <div className="h-32 w-full bg-white rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <h1 className="font-display text-4xl text-[#143628]">Produit introuvable</h1>
        <Link
          to="/boutique"
          className="inline-flex items-center gap-2 mt-6 px-6 py-3 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-semibold uppercase tracking-widest"
        >
          Retour à la boutique
        </Link>
      </div>
    );
  }

  const images = (product.images?.length ? product.images : ['/images/aurie/gamme-bois-lumiere.jpg']).map(
    resolveImageUrl
  );
  const activePrice = selectedVariant ? selectedVariant.priceFcfa : product.priceFcfa;
  const activeCompare = selectedVariant
    ? selectedVariant.compareAtPriceFcfa
    : product.compareAtPriceFcfa;
  const activeStock =
    selectedVariant?.availableStock ??
    product.availableStock ??
    Math.max(0, product.stock - product.reservedStock);
  const activeLabel = selectedVariant ? selectedVariant.label : product.volume;
  const inStock = activeStock > 0;

  const buildCartPayload = () => ({
    productId: product.id,
    variantId: selectedVariant?.id ?? null,
    slug: product.slug,
    name: product.name,
    variantLabel: activeLabel,
    unitPriceFcfa: activePrice,
    quantity,
    imageUrl: images[0],
    maxStock: activeStock,
  });

  const handleAddToCart = () => {
    if (!inStock) return;
    addItem(buildCartPayload(), true);
  };

  const handleDirectOrder = () => {
    if (!inStock) return;
    addItem(buildCartPayload(), false);
    navigate('/commander');
  };

  const waMessage = buildSingleProductWhatsAppMessage({
    brandName: settings.brandName,
    productName: product.name,
    variantLabel: activeLabel,
    quantity,
    unitPriceFcfa: activePrice,
  });
  const whatsappHref = buildWhatsAppLink(settings.whatsappNumber, waMessage);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    setReviewFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>('/storefront/reviews', {
        method: 'POST',
        body: JSON.stringify({
          productId: product.id,
          ...reviewForm,
        }),
      });
      setReviewFeedback(res.message);
      setReviewForm({ authorName: '', authorCity: 'Cotonou', rating: 5, comment: '' });
    } catch (err) {
      setReviewFeedback(err instanceof Error ? err.message : 'Erreur lors de l’envoi.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead
        title={product.seoTitle || `${product.name} | AURIE Bénin`}
        description={product.seoDescription || product.shortDescription}
        image={images[0]}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.shortDescription,
          image: images,
          sku: selectedVariant?.sku || product.sku,
          brand: { '@type': 'Brand', name: settings.brandName },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'XOF',
            price: activePrice,
            availability: inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
          },
        }}
      />

      <Link
        to="/boutique"
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#5B6861] hover:text-[#143628] mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        Retour à la boutique
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="aspect-square rounded-3xl overflow-hidden bg-[#F6F0E6] border border-[#E7DFD1]">
            <img
              src={images[selectedImage] || images[0]}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  className={`aspect-square rounded-xl overflow-hidden border-2 transition cursor-pointer ${
                    selectedImage === idx
                      ? 'border-[#143628]'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`${product.name} vue ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-[#9D7C36]">
              <span>{product.category?.name}</span>
              {product.isDemo && (
                <span className="px-2 py-0.5 rounded bg-[#EDE3D2] text-[#143628] text-[10px]">
                  Fiche démo modifiable
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-5xl font-medium text-[#143628] leading-tight">
              {product.name}
            </h1>
            {product.averageRating ? (
              <div className="mt-3 flex items-center gap-2 text-xs text-[#4A5851]">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < Math.round(product.averageRating || 0)
                          ? 'fill-[#C6A45B] text-[#C6A45B]'
                          : 'text-[#D6CCBC]'
                      }`}
                    />
                  ))}
                </div>
                <span>
                  {product.averageRating}/5 ({product.reviewCount} avis)
                </span>
              </div>
            ) : null}
          </div>

          {/* Price & stock */}
          <div className="flex items-baseline gap-4 pb-5 border-b border-[#E7DFD1]">
            <span className="text-3xl font-semibold text-[#143628]">{formatFcfa(activePrice)}</span>
            {activeCompare && activeCompare > activePrice && (
              <span className="text-lg text-[#8C9691] line-through">
                {formatFcfa(activeCompare)}
              </span>
            )}
            <span
              className={`ml-auto px-3 py-1 rounded-full text-xs font-semibold ${
                inStock
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {inStock ? `${activeStock} disponible(s)` : 'Rupture de stock'}
            </span>
          </div>

          <p className="text-sm text-[#4A5851] leading-relaxed">{product.description}</p>

          {/* Variants selector */}
          {product.variants && product.variants.length > 0 && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-[0.16em] text-[#143628] mb-2.5">
                Format / Volume
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {product.variants.map((v) => {
                  const selected = selectedVariant?.id === v.id;
                  const vStock = v.availableStock ?? Math.max(0, v.stock - v.reservedStock);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariant(v);
                        setQuantity(1);
                      }}
                      className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                        selected
                          ? 'border-[#143628] bg-[#143628]/5 ring-1 ring-[#143628]'
                          : 'border-[#DFD5C5] bg-white hover:border-[#C6A45B]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#143628]">{v.label}</span>
                        <span className="text-xs font-bold text-[#9D7C36]">
                          {formatFcfa(v.priceFcfa)}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#6A7770] mt-1">
                        {vStock > 0 ? `${vStock} en stock` : 'Rupture'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity + CTAs */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-4">
              <div className="inline-flex items-center rounded-full border border-[#D9CEBC] bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-3 text-[#143628] hover:bg-[#F6F0E6] rounded-l-full cursor-pointer"
                  aria-label="Diminuer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-5 text-sm font-semibold text-[#143628]">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, activeStock), q + 1))}
                  className="p-3 text-[#143628] hover:bg-[#F6F0E6] rounded-r-full cursor-pointer"
                  aria-label="Augmenter"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!inStock}
                onClick={handleAddToCart}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-[0.16em] hover:bg-[#0D261C] disabled:opacity-40 transition cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                Ajouter au panier
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!inStock}
                onClick={handleDirectOrder}
                className="inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full bg-[#C6A45B] text-[#143628] text-xs font-bold uppercase tracking-[0.15em] hover:bg-[#D8B973] disabled:opacity-40 transition cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                Commande directe
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  notifyWhatsAppClickSilently({
                    source: 'fiche_produit_whatsapp',
                    messagePreview: waMessage,
                    productName: product.name,
                    estimatedTotalFcfa: activePrice * quantity,
                  })
                }
                className="inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-full border border-[#25D366]/50 bg-[#25D366]/10 text-[#128C7E] text-xs font-bold uppercase tracking-[0.14em] hover:bg-[#25D366]/20 transition"
              >
                <MessageCircle className="w-4 h-4" />
                Commander par WhatsApp
              </a>
            </div>
          </div>

          {/* Reassurance */}
          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-[#E7DFD1] text-xs text-[#4A5851]">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#9D7C36]" />
              <span>Livraison à partir de 500 FCFA au Bénin</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#9D7C36]" />
              <span>Paiement FeexPay (MTN, Moov, Celtiis)</span>
            </div>
          </div>

          {/* Benefits & usage */}
          {product.benefits?.length > 0 && (
            <div className="p-5 rounded-2xl bg-[#F6F0E6] border border-[#E7DFD1] space-y-2.5">
              <h2 className="font-display text-2xl font-semibold text-[#143628]">Bienfaits clés</h2>
              <ul className="space-y-2">
                {product.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-2.5 text-xs text-[#18221D]">
                    <CheckCircle2 className="w-4 h-4 text-[#9D7C36] shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(product.usageTips || product.ingredients) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {product.usageTips && (
                <div className="p-4 rounded-2xl bg-white border border-[#E7DFD1]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                    Conseils d’utilisation
                  </h3>
                  <p className="text-xs text-[#5B6861] leading-relaxed">{product.usageTips}</p>
                </div>
              )}
              {product.ingredients && (
                <div className="p-4 rounded-2xl bg-white border border-[#E7DFD1]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#143628] mb-1.5">
                    Composition
                  </h3>
                  <p className="text-xs text-[#5B6861] leading-relaxed">{product.ingredients}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-20 pt-14 border-t border-[#E7DFD1] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-3xl font-medium text-[#143628]">
            Avis clients ({product.reviews?.length ?? 0})
          </h2>
          {product.reviews && product.reviews.length > 0 ? (
            product.reviews.map((r) => (
              <div key={r.id} className="p-5 rounded-2xl bg-white border border-[#E7DFD1]">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-sm text-[#143628]">{r.authorName}</span>
                    {r.authorCity && (
                      <span className="text-xs text-[#76827B] ml-2">• {r.authorCity}</span>
                    )}
                  </div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="w-3.5 h-3.5 fill-[#C6A45B] text-[#C6A45B]" />
                    ))}
                  </div>
                </div>
                <p className="mt-2.5 text-sm text-[#4A5851] leading-relaxed">{r.comment}</p>
              </div>
            ))
          ) : (
            <p className="text-sm text-[#5B6861]">
              Soyez le ou la première à partager votre expérience avec ce produit.
            </p>
          )}
        </div>

        <div className="lg:col-span-5">
          <form
            onSubmit={handleReviewSubmit}
            className="p-6 rounded-2xl bg-white border border-[#E7DFD1] space-y-4"
          >
            <h3 className="font-display text-2xl font-semibold text-[#143628]">
              Partager votre avis
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#143628] mb-1">Votre nom *</label>
                <input
                  required
                  value={reviewForm.authorName}
                  onChange={(e) => setReviewForm({ ...reviewForm, authorName: e.target.value })}
                  placeholder="Ex: Clarisse A."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#143628] mb-1">Ville</label>
                <input
                  value={reviewForm.authorCity}
                  onChange={(e) => setReviewForm({ ...reviewForm, authorCity: e.target.value })}
                  placeholder="Cotonou"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#143628] mb-1">Note</label>
              <select
                value={reviewForm.rating}
                onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm bg-white"
              >
                <option value={5}>5 / 5 — Excellent</option>
                <option value={4}>4 / 5 — Très bien</option>
                <option value={3}>3 / 5 — Satisfaisant</option>
                <option value={2}>2 / 5 — Moyen</option>
                <option value={1}>1 / 5 — Décevant</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#143628] mb-1">Votre commentaire *</label>
              <textarea
                required
                rows={3}
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                placeholder="Parlez-nous de la texture, du parfum, de la livraison..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DFD5C5] text-sm"
              />
            </div>
            {reviewFeedback && (
              <p className="text-xs text-[#143628] bg-[#F6F0E6] p-3 rounded-xl">{reviewFeedback}</p>
            )}
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-3 rounded-full bg-[#143628] text-[#F6F0E6] text-xs font-bold uppercase tracking-widest hover:bg-[#0D261C] disabled:opacity-50 cursor-pointer"
            >
              {submittingReview ? 'Envoi...' : 'Publier mon avis'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
